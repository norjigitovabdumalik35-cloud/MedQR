import { join } from 'node:path';

export class ApiError extends Error {
  constructor(status, code, message, retryAfter = 0) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export const model = 'gemini-3.5-flash-lite';
const key = process.env.GEMINI_API_KEY?.trim();
export const apiConfigured = Boolean(key && key !== 'YOUR_NEW_API_TOKEN');
export const modelValid = (process.env.GEMINI_MODEL || model).trim().replace(/^models\//, '') === model;

function limit(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('AI limit konfiguratsiyasi noto‘g‘ri: ' + name);
  return value;
}
const parallelLimit = limit('AI_MAX_CONCURRENT', 12);
function optionalBudget(name) {
  const value = process.env[name]?.trim();
  if (!value || value.toLowerCase() === 'unlimited') return Infinity;
  return limit(name, 0);
}
const minuteLimit = optionalBudget('AI_MAX_REQUESTS_PER_MINUTE');
const dayLimit = optionalBudget('AI_MAX_REQUESTS_PER_DAY');
let inFlight = 0;
let latest = { state: 'configured', at: 0 };
export function providerStatus() {
  if (!apiConfigured || !modelValid) return 'unconfigured';
  return Date.now() - latest.at < 300000 ? latest.state : 'configured';
}

// Both workers in a rolling upgrade must spend from the same daily allowance.
// This table contains buckets and counts only. No account or conversation data.
const finiteBudgets = [[60, minuteLimit], [86400, dayLimit]].filter(([, max]) => Number.isFinite(max));
let db, increment, cleanup;
if (finiteBudgets.length) {
  const { DatabaseSync } = await import('node:sqlite');
  db = new DatabaseSync(process.env.AI_BUDGET_DIR ? join(process.env.AI_BUDGET_DIR, 'usage.sqlite') : ':memory:');
  db.exec('PRAGMA busy_timeout=500; CREATE TABLE IF NOT EXISTS usage (bucket INTEGER, span INTEGER, count INTEGER NOT NULL, PRIMARY KEY(bucket, span))');
  increment = db.prepare('INSERT INTO usage VALUES (?, ?, 1) ON CONFLICT (bucket, span) DO UPDATE SET count=count+1 WHERE count < ?');
  cleanup = db.prepare('DELETE FROM usage WHERE bucket + span <= ?');
}
function reserve() {
  if (!apiConfigured || !modelValid) throw new ApiError(503, 'PROVIDER_UNCONFIGURED', 'AI xizmati hozir sozlanmagan.');
  if (inFlight >= parallelLimit) throw new ApiError(429, 'PROVIDER_BUSY', 'AI mashg‘ulotlari band. Birozdan keyin qayta urining.', 3);
  if (!db) {
    inFlight++;
    return;
  }
  const now = Math.floor(Date.now() / 1000);
  let began = false;
  try {
    db.exec('BEGIN IMMEDIATE');
    began = true;
    cleanup.run(now);
    for (const [span, max] of finiteBudgets) {
      const bucket = Math.floor(now / span) * span;
      if (max === 0 || !increment.run(bucket, span, max).changes) {
        throw new ApiError(429, 'PROVIDER_BUDGET', span === 60 ? 'AI xizmatining daqiqalik so‘rov limiti tugadi.' : 'AI xizmatining kunlik so‘rov limiti tugadi.', bucket + span - now);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    if (began) db.exec('ROLLBACK');
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, 'BUDGET_UNAVAILABLE', 'AI xizmatiga hozir ulanib bo‘lmadi. Keyinroq qayta urining.', 5);
  }
  inFlight++;
}

function textFrom(payload, requireFinish = false) {
  const candidate = payload.candidates?.[0];
  if (payload.error) throw new Error('Provider error');
  if ((requireFinish || candidate?.finishReason) && candidate?.finishReason !== 'STOP') {
    throw new ApiError(502, 'INCOMPLETE_REPLY', 'AI ushbu javobni yakunlamadi. Savolni qayta ifodalab ko‘ring.');
  }
  return (candidate?.content?.parts || []).filter(part => typeof part.text === 'string' && !part.thought).map(part => part.text).join('');
}

async function readStream(response, onChunk) {
  const decoder = new TextDecoder();
  let buffer = '', data = [], text = '', stopped = false;
  function event() {
    if (!data.length) return;
    const raw = data.join('\n');
    data = [];
    if (raw === '[DONE]') return;
    const payload = JSON.parse(raw);
    const addition = textFrom(payload);
    if (addition) {
      text += addition;
      if (text.length > 16000) throw new Error('Response too long');
      onChunk(addition);
    }
    if (payload.candidates?.[0]?.finishReason === 'STOP') stopped = true;
  }
  function line(value) {
    if (!value) event();
    else if (value.startsWith('data:')) data.push(value.slice(5).trimStart());
  }
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    if (buffer.length > 262144) throw new Error('Provider event too long');
    let end;
    while ((end = buffer.indexOf('\n')) !== -1) {
      line(buffer.slice(0, end).replace(/\r$/, ''));
      buffer = buffer.slice(end + 1);
    }
  }
  buffer += decoder.decode();
  if (buffer) line(buffer.replace(/\r$/, ''));
  event();
  if (!stopped) throw new Error('Incomplete stream');
  return text.trim();
}

export async function generate({ systemInstruction, contents, maxOutputTokens = 2048, responseJsonSchema, signal, onChunk }) {
  signal?.throwIfAborted();
  reserve();
  const timeout = AbortSignal.timeout(45000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const method = onChunk ? 'streamGenerateContent?alt=sse' : 'generateContent';
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':' + method, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] }, contents,
        generationConfig: {
          maxOutputTokens,
          ...(responseJsonSchema ? { responseMimeType: 'application/json', responseJsonSchema } : {})
        }
      }),
      signal: requestSignal,
      redirect: 'error'
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429) throw new ApiError(429, 'PROVIDER_QUOTA', 'AI provayderining so‘rov limiti tugadi. Keyinroq qayta urining.', 60);
      throw new ApiError(503, 'PROVIDER_UNAVAILABLE', 'AI provayderi hozir javob bermayapti. Birozdan keyin qayta urining.');
    }
    const text = onChunk ? await readStream(response, onChunk) : textFrom(await response.json(), true).trim();
    if (!text || text.length > 24000) throw new Error('Invalid provider response');
    latest = { state: 'available', at: Date.now() };
    return text;
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (!(error instanceof ApiError && error.code === 'INCOMPLETE_REPLY')) latest = { state: 'unavailable', at: Date.now() };
    if (error instanceof ApiError) throw error;
    if (timeout.aborted) throw new ApiError(504, 'PROVIDER_TIMEOUT', 'AI javobini kutish vaqti tugadi. Qayta urining.');
    throw new ApiError(502, 'PROVIDER_ERROR', 'AI javobini olishda xato yuz berdi. Qayta urining.');
  } finally {
    inFlight--;
  }
}
