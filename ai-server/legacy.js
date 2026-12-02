import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError } from './provider.js';

// Only installed releases participate; local previews cannot contact a live slot.
const release = dirname(fileURLToPath(import.meta.url));
const backends = dirname(release);
const store = dirname(backends);
const port = Number(process.env.PORT);
const readerPorts = [8482, 8483, 8484];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function migration() {
  if (!readerPorts.includes(port) || basename(backends) !== 'ai-backends') return null;
  try {
    const marker = JSON.parse(await readFile(join(store, 'ai-legacy.json'), 'utf8'));
    const expectedReader = marker.readers?.[port] || marker.reader;
    if (expectedReader !== basename(release) || ![8482, 8483].includes(marker.port) || marker.port === port ||
        !Number.isSafeInteger(marker.until) || marker.until <= Date.now() || !/^[a-f0-9]{64}$/.test(marker.backend)) return null;
    const slots = join(store, 'ai-slots');
    if (await realpath(join(slots, String(port))) !== release) return null;
    return await realpath(join(slots, String(marker.port))) === join(backends, marker.backend) ? marker : null;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function retryLater() {
  return new ApiError(503, 'LEGACY_RETRY', 'Oldingi suhbatni hozir yuklab bo‘lmadi. Yana urinib ko‘ring.', 3);
}

export async function readLegacySession(id, jar) {
  if (typeof id !== 'string' || !uuid.test(id)) return null;
  const name = 'medqr_ai_' + id;
  const credential = jar.get(name);
  if (typeof credential !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(credential)) return null;
  try {
    const draining = await migration();
    if (!draining) return null;
    const response = await fetch('http://127.0.0.1:' + draining.port + '/api/session/resume', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: name + '=' + credential },
      body: JSON.stringify({ sessionId: id }), redirect: 'error', signal: AbortSignal.timeout(3000)
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) return null;
      throw retryLater();
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > 4 * 1024 * 1024) throw retryLater();
      chunks.push(chunk);
    }
    const session = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const current = await migration();
    if (!current || current.id !== draining.id || current.port !== draining.port || current.backend !== draining.backend) return null;
    if (session.sessionId !== id || !session.patientCard?.caseId || !Array.isArray(session.messages)) throw retryLater();
    if (session.busy === true) throw new ApiError(409, 'SESSION_BUSY', 'Oldingi so‘rov tugashini kuting.', 3);
    if (session.busy !== false) throw retryLater();
    return session;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw retryLater();
  }
}
