import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { errorMessage, languages, requestLanguage } from './locale.js';
import { cases, fileCount, getPublicPatientCard, buildPatientSystemInstruction, buildGeminiContentsFromMessages } from './knowledge.js';
import { ApiError, apiConfigured, modelValid, generate, providerStatus } from './provider.js';
import { createInitialEvaluation, runDoctorEvaluation, runFinalSessionReport } from './evaluation.js';

import { archiveSession, claimSession, createSession, getSession, importSession, releaseSession, saveSession, sessionHistory } from './history.js';
import { readLegacySession } from './legacy.js';

const rateWindows = new Map();
const maxTurns = 30;
const deviceCookie = 'medqr_history';
const cookiePath = process.env.AI_COOKIE_PATH || '/MedQr/ai/';
if (!/^\/[A-Za-z0-9_./-]*$/.test(cookiePath)) throw new Error('AI_COOKIE_PATH konfiguratsiyasini tekshiring.');
const routes = new Map([
  ['/api/health', 'GET'], ['/api/cases', 'GET'], ['/api/session/history', 'GET'], ['/api/session/start', 'POST'], ['/api/session/reset', 'POST'], ['/api/session/resume', 'POST'],
  ['/api/patient/message', 'POST'], ['/api/doctor/evaluate', 'POST'], ['/api/session/finish', 'POST']
]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function error(status, code, message, retryAfter) { return new ApiError(status, code, message, retryAfter); }
function json(res, status, value) {
  if (res.destroyed) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
function setCookie(res, name, value, maxAge) {
  const secure = process.env.AI_COOKIE_SECURE !== 'false' ? '; Secure' : '';
  res.appendHeader('Set-Cookie', name + '=' + value + '; Path=' + cookiePath + '; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + secure);
}
function deviceOwner(res, jar) {
  const existing = jar.get(deviceCookie);
  const secret = typeof existing === 'string' && /^[A-Za-z0-9_-]{43}$/.test(existing) ? existing : randomBytes(32).toString('base64url');
  setCookie(res, deviceCookie, secret, 365 * 86400);
  return createHash('sha256').update(secret).digest('hex');
}
function cookies(req) {
  const values = new Map();
  for (const pair of (req.headers.cookie || '').split(';')) {
    const split = pair.indexOf('=');
    if (split > 0) values.set(pair.slice(0, split).trim(), pair.slice(split + 1).trim());
  }
  return values;
}
function expire(now) {
  for (const [ip, window] of rateWindows) if (window.ends <= now) rateWindows.delete(ip);
}
setInterval(() => expire(Date.now()), 60000).unref();

function limitWrites(req) {
  const client = req.headers['x-real-ip'];
  const ip = typeof client === 'string' && isIP(client) ? client : req.socket.remoteAddress;
  const now = Date.now();
  let entry = rateWindows.get(ip);
  if (!entry || entry.ends <= now) {
    if (rateWindows.size >= 8192) expire(now);
    if (!rateWindows.has(ip) && rateWindows.size >= 8192) throw error(429, 'SERVER_BUSY', 'Server band. Birozdan keyin qayta urining.', 60);
    entry = { ends: now + 60000, count: 0 };
    rateWindows.set(ip, entry);
  }
  if (++entry.count > 120) throw error(429, 'RATE_LIMIT', 'Juda ko‘p so‘rov yuborildi. Biroz kuting.', Math.ceil((entry.ends - now) / 1000));
}

async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw error(415, 'JSON_REQUIRED', 'JSON formatida yuboring.');
  const max = 16384, chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > max) {
      req.resume();
      throw error(413, 'BODY_TOO_LARGE', 'So‘rov matni juda uzun.');
    }
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* respond as invalid below */ }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw error(400, 'INVALID_JSON', 'So‘rov formati noto‘g‘ri.');
  return body;
}

// During the first durable-history release, a still-valid old session can
// be adopted only with proof from the previous service and its HttpOnly cookie.
async function adoptLegacy(owner, id, jar, res) {
  const name = 'medqr_ai_' + id;
  if (!uuid.test(id) || !jar.has(name)) return;
  const legacy = await readLegacySession(id, jar);
  if (legacy) {
    const selected = cases.find(item => item.id === legacy.patientCard?.caseId);
    if (selected && legacy.sessionId === id) {
      importSession(owner, { id, caseData: selected, messages: legacy.messages,
        evaluation: legacy.evaluation, evaluatedTurn: legacy.evaluatedTurn, report: legacy.report ?? null, requests: {} });
    }
  }
  setCookie(res, name, '', 0);
}
function newMessage(role, text) { return { id: randomUUID(), role, text, timestamp: new Date().toISOString() }; }
function startSession(res, body, owner, language, old) {
  const selected = body.caseId == null ? old?.caseData || cases[0] : cases.find(item => item.id === body.caseId);
  if (!selected) throw error(400, 'INVALID_CASE', 'Klinik holat topilmadi.');
  const opening = newMessage('patient', selected.id === 'case-pedia-06' ? languages[language].parentGreeting : languages[language].greeting);
  const s = { id: randomUUID(), language, caseData: selected, messages: [opening], evaluation: createInitialEvaluation(language),
    evaluatedTurn: 0, report: null, requests: {} };
  createSession(owner, s, old?.id);
  json(res, 201, { ...(old ? { reset: true } : {}), sessionId: s.id, language, patientCard: getPublicPatientCard(selected, language), openingMessage: opening, evaluation: s.evaluation });
}

function sendEvent(res, event, payload) {
  if (res.destroyed) return;
  if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  res.write('event: ' + event + '\ndata: ' + JSON.stringify(payload) + '\n\n');
}

async function patient(req, res, body, s, lease) {
  const text = typeof body.message === 'string' ? body.message.trim() : '';
  if (!text || text.length > 2000) throw error(400, 'INVALID_MESSAGE', 'Xabar uzunligi 1–2000 belgi bo‘lishi kerak.');
  if (body.requestId != null && (typeof body.requestId !== 'string' || !uuid.test(body.requestId))) throw error(400, 'INVALID_REQUEST_ID', 'Xabar identifikatori noto‘g‘ri.');
  const streaming = body.stream === true || (req.headers.accept || '').includes('text/event-stream');
  const deliver = result => {
    if (streaming) { sendEvent(res, 'done', result); res.end(); }
    else json(res, 200, result);
  };
  const index = s.requests[body.requestId];
  if (Number.isInteger(index)) {
    const doctorMessage = s.messages[index], patientMessage = s.messages[index + 1];
    if (text !== doctorMessage.text || index + 1 !== s.messages.length - 1) throw error(409, 'MESSAGE_CONFLICT', 'Xabar joriy so‘rovga mos emas.');
    return deliver({ doctorMessage, patientMessage, mode: 'gemini' });
  }
  if ((s.messages.length - 1) / 2 >= maxTurns) throw error(409, 'TURN_LIMIT', '30 ta savol yuborildi. Yakuniy hisobotni oching.');
  const doctor = newMessage('doctor', text);
  const reply = await generate({ systemInstruction: buildPatientSystemInstruction(s.caseData, s.language), contents: buildGeminiContentsFromMessages([...s.messages, doctor]),
    maxOutputTokens: 1024, onChunk: streaming ? chunk => sendEvent(res, 'chunk', { text: chunk }) : undefined });
  const answer = newMessage('patient', reply);
  s.messages.push(doctor, answer);
  const result = { doctorMessage: doctor, patientMessage: answer, mode: 'gemini' };
  if (body.requestId) s.requests[body.requestId] = s.messages.length - 2;
  saveSession(s, lease);
  deliver(result);
}

async function handle(req, res, language) {
  res.setHeader('Content-Language', language);
  res.setHeader('Vary', 'Accept-Language');
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const path = req.url.split('?')[0];
  const method = routes.get(path);
  if (!method) throw error(404, 'NOT_FOUND', 'API manzili topilmadi.');
  if (req.method !== method) { res.setHeader('Allow', method); throw error(405, 'METHOD', 'So‘rov usuli mos emas.'); }
  if (path === '/api/health') {
    const state = providerStatus(), healthy = state === 'configured' || state === 'available';
    return json(res, 200, { status: healthy ? 'ok' : 'degraded', product: 'MedQR AI 1.0.0', developer: languages[language].developer,
      knowledgeBase: { loaded: true, casesCount: cases.length, filesLoaded: fileCount }, apiConfigured, modelValid, providerStatus: state });
  }
  if (path === '/api/cases') return json(res, 200, { cases: cases.map(item => getPublicPatientCard(item, language)) });
  if (req.headers['sec-fetch-site'] === 'cross-site') throw error(403, 'CROSS_SITE', 'So‘rovni mashg‘ulot sahifasidan yuboring.');
  const jar = cookies(req);
  const owner = deviceOwner(res, jar);
  if (path === '/api/session/history') {
    const prefix = 'medqr_ai_';
    const legacyIds = [...jar.keys()].filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length)).filter(id => uuid.test(id));
    if (legacyIds.length) limitWrites(req);
    for (const id of legacyIds.slice(0, 12)) {
      // In-flight conversations can be imported on the next refresh.
      try { await adoptLegacy(owner, id, jar, res); }
      catch (err) { if (!['SESSION_BUSY', 'LEGACY_RETRY'].includes(err.code)) throw err; }
    }
    return json(res, 200, { sessions: sessionHistory(owner) });
  }
  limitWrites(req);
  const body = await readJson(req);
  if (path === '/api/session/start') return startSession(res, body, owner, language);
  const id = body.sessionId;
  if (typeof id !== 'string' || !uuid.test(id)) throw error(404, 'SESSION_NOT_FOUND', 'Suhbat topilmadi.');
  await adoptLegacy(owner, id, jar, res);
  if (path === '/api/session/resume') {
    const { session: s, busy } = getSession(owner, id);
    return json(res, 200, { sessionId: s.id, language: s.language ?? 'uz', patientCard: getPublicPatientCard(s.caseData, language), messages: s.messages,
      evaluation: s.evaluation, evaluatedTurn: s.evaluatedTurn, report: s.report, finished: s.report !== null, busy });
  }
  if (path === '/api/session/reset') {
    if (body.discard === true) {
      archiveSession(owner, id);
      return json(res, 200, { reset: true, discarded: true });
    }
    return startSession(res, body, owner, language, getSession(owner, id).session);
  }
  const { session: s, lease } = claimSession(owner, id);
  try {
    res.setHeader('Content-Language', s.language ?? 'uz');
    if (s.report && path !== '/api/session/finish') throw error(409, 'SESSION_FINISHED', 'Suhbat yakunlangan. Yangi mashg‘ulot boshlang.');
    if (path === '/api/patient/message') return await patient(req, res, body, s, lease);
    const turn = (s.messages.length - 1) / 2;
    if (path === '/api/doctor/evaluate') {
      if (!turn) throw error(400, 'NO_MESSAGES', 'Baholash uchun kamida bitta savol yuboring.');
      const latest = s.messages.at(-2).text;
      if (body.message != null && body.message !== latest) throw error(409, 'STALE_MESSAGE', 'Faqat joriy suhbatning oxirgi savoli baholanadi.');
      if (s.evaluatedTurn !== turn) {
        s.evaluation = await runDoctorEvaluation(s, latest);
        s.evaluatedTurn = turn;
        saveSession(s, lease);
      }
      return json(res, 200, { evaluation: s.evaluation, mode: 'gemini' });
    }
    if (!s.report) {
      s.report = await runFinalSessionReport(s);
      saveSession(s, lease);
    }
    return json(res, 200, { report: s.report, finished: true, mode: 'gemini' });
  } finally {
    releaseSession(id, lease);
  }
}

const server = http.createServer({ requestTimeout: 20000, headersTimeout: 10000 }, async (req, res) => {
  const language = requestLanguage(req.headers['accept-language']);
  try {
    await handle(req, res, language);
  } catch (err) {
    if (res.destroyed) return;
    const known = err instanceof ApiError;
    const code = known ? err.code : 'REQUEST_FAILED';
    const result = { error: errorMessage(language, code, known ? err.message : 'So‘rovni yakunlab bo‘lmadi. Qayta urining.'), code };
    if (known && err.retryAfter) result.retryAfter = err.retryAfter;
    if (res.headersSent) {
      sendEvent(res, 'error', result);
      res.end();
    } else {
      res.setHeader('Content-Language', language);
      if (result.retryAfter) res.setHeader('Retry-After', result.retryAfter);
      json(res, known ? err.status : 500, result);
    }
  }
});
server.listen(Number(process.env.PORT || 3000), '127.0.0.1');
process.on('SIGTERM', () => server.close());
