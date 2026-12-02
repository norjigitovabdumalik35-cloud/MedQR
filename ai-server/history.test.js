import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

// Only the child's outgoing Gemini requests are mocked. Browser requests go
// through the real HTTP server, cookies, database and evaluation code.
const mockProvider = `import { appendFileSync } from 'node:fs';
import { once } from 'node:events';
globalThis.fetch = async (url, options) => {
  if (new URL(url).hostname !== 'generativelanguage.googleapis.com') throw new Error('Unexpected URL in test');
  const request = JSON.parse(options.body);
  const schema = request.generationConfig.responseJsonSchema;
  const kind = schema ? (schema.properties.oxirgi_izoh ? 'grade' : 'report') : 'patient';
  appendFileSync(process.env.TEST_PROVIDER_CALLS, kind + '\\n');
  if (!schema && request.contents.at(-1).parts[0].text === 'Parallel sinov') {
    const release = once(process, 'message');
    process.send('provider-started');
    await release;
  }
  const policy = request.systemInstruction.parts[0].text;
  const localized = policy.includes('Conversation language: English') ? 'It started yesterday.'
    : policy.includes('Conversation language: Russian') ? 'Началось вчера.' : 'Kecha boshlandi.';
  let text = localized;
  if (schema) {
    const values = { integer: 1, string: localized, array: [localized], boolean: false };
    const fields = Object.entries(schema.properties).map(([key, property]) => [key, values[property.type]]);
    text = JSON.stringify(Object.fromEntries(fields));
  }
  return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] });
};`;

async function availablePort() {
  const listener = net.createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}

// A fresh instance represents a different browser. The jar survives server restarts.
function browser(base, jar = new Map(), language = 'uz') {
  return async (route, body, status) => {
    const headers = { 'Accept-Language': language, Cookie: [...jar].map(([key, value]) => key + '=' + value).join('; ') };
    const options = { headers, signal: AbortSignal.timeout(3000) };
    if (body !== undefined) {
      options.method = 'POST';
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(base + route, options);
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';', 1)[0];
      const split = pair.indexOf('=');
      const name = pair.slice(0, split);
      if (/;\s*Max-Age=0(?:;|$)/i.test(cookie)) jar.delete(name);
      else jar.set(name, pair.slice(split + 1));
    }
    const json = await response.json();
    assert.equal(response.status, status ?? 200, route + ': ' + (json.code || response.statusText));
    return json;
  };
}

test('history, grading and message replay survive restart and remain private to each browser', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'medqr-history-test-'));
  const preload = join(dir, 'provider.mjs');
  const calls = join(dir, 'calls');
  const port = await availablePort();
  const base = 'http://127.0.0.1:' + port + '/api/';
  const children = new Set();
  async function start(workerPort) {
    const child = spawn(process.execPath, ['server.js'], {
      cwd: import.meta.dirname,
      env: {
        HOME: dir, PORT: String(workerPort), NODE_OPTIONS: '--import=' + pathToFileURL(preload).href,
        GEMINI_API_KEY: 'test-key', AI_HISTORY_DIR: dir, AI_COOKIE_PATH: '/api/',
        AI_COOKIE_SECURE: 'false', TEST_PROVIDER_CALLS: calls
      },
      stdio: ['ignore', 'ignore', 'pipe', 'ipc']
    });
    children.add(child);
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error('Test server exited: ' + stderr);
      try {
        const res = await fetch('http://127.0.0.1:' + workerPort + '/api/health', { signal: AbortSignal.timeout(500) });
        if ((await res.json()).status === 'ok') return child;
      } catch { /* Still starting. */ }
      await delay(25);
    }
    throw new Error('Test server did not start: ' + stderr);
  }
  async function stop(child) {
    children.delete(child);
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const stopped = once(child, 'exit');
    child.kill('SIGKILL'); // Simulate an abrupt restart after the last HTTP acknowledgement.
    await stopped;
  }

  try {
    await writeFile(preload, mockProvider);
    let primary = await start(port);
    const aliceCookies = new Map();
    const alice = browser(base, aliceCookies), bob = browser(base);
    assert.deepEqual((await alice('session/history')).sessions, []);
    assert.deepEqual((await bob('session/history')).sessions, []);
    const { cases } = await alice('cases');
    const { sessionId } = await alice('session/start', { caseId: cases[0].caseId }, 201);
    const first = { sessionId };
    const question = { sessionId, message: 'Qachondan beri?', requestId: randomUUID() };
    const reply = await alice('patient/message', question);
    const grade = await alice('doctor/evaluate', first);
    await alice('session/reset', { ...first, discard: true });
    const second = await alice('session/start', { caseId: cases[1].caseId }, 201);
    await alice('patient/message', { sessionId: second.sessionId, message: 'Ahvolingiz qanday?', requestId: randomUUID() });
    const { report } = await alice('session/finish', { sessionId: second.sessionId });
    const other = await bob('session/start', { caseId: cases[0].caseId }, 201);
    await bob('patient/message', { sessionId: other.sessionId, message: 'Qayeringiz og‘riyapti?', requestId: randomUUID() });
    const before = await readFile(calls, 'utf8');

    await stop(primary);
    // Model the previous release's database: no language column and no
    // conversation-language field inside its snapshots.
    const old = new DatabaseSync(join(dir, 'conversations.sqlite'));
    old.exec("ALTER TABLE conversations DROP COLUMN language; UPDATE conversations SET payload=json_remove(payload, '$.language')");
    old.close();
    primary = await start(port);
    const history = (await alice('session/history')).sessions;
    assert.deepEqual(new Set(history.map(h => h.sessionId)), new Set([sessionId, second.sessionId]));
    for (const entry of history) {
      assert.equal(entry.language, 'uz');
      assert.equal(entry.turnCount, 1);
      assert.equal(entry.finished, entry.sessionId === second.sessionId);
      assert.equal(entry.caseId, cases[entry.finished ? 1 : 0].caseId);
      assert.ok(entry.updatedAt);
    }
    assert.deepEqual((await bob('session/history')).sessions.map(h => h.sessionId), [other.sessionId]);
    assert.equal((await bob('session/resume', first, 404)).code, 'SESSION_NOT_FOUND');
    assert.equal((await alice('session/finish', { sessionId: other.sessionId }, 404)).code, 'SESSION_NOT_FOUND');

    const resumed = await alice('session/resume', first);
    assert.deepEqual(resumed.messages.slice(1), [reply.doctorMessage, reply.patientMessage]);
    assert.equal(resumed.messages.length, 3);
    assert.deepEqual(resumed.evaluation, grade.evaluation);
    assert.equal(resumed.evaluatedTurn, 1);
    assert.deepEqual(await alice('patient/message', question), reply);
    assert.deepEqual(await alice('doctor/evaluate', first), grade);
    assert.deepEqual((await alice('session/resume', { sessionId: second.sessionId })).report, report);
    assert.deepEqual((await alice('session/finish', { sessionId: second.sessionId })).report, report);
    assert.equal(await readFile(calls, 'utf8'), before, 'replaying a committed turn or a grade/report called the provider again');
    const otherPort = await availablePort();
    await start(otherPort);
    const peer = browser('http://127.0.0.1:' + otherPort + '/api/', aliceCookies);
    const parallel = { sessionId, message: 'Parallel sinov', requestId: randomUUID() };
    const generating = once(primary, 'message', { signal: AbortSignal.timeout(2000) });
    const pending = alice('patient/message', parallel);
    try {
      assert.equal((await generating)[0], 'provider-started');
      assert.equal((await peer('session/resume', first)).busy, true);
      assert.equal((await peer('patient/message', parallel, 409)).code, 'SESSION_BUSY');
    } finally {
      primary.send('release');
      await pending;
    }
    const latest = await peer('session/resume', first);
    assert.equal(latest.busy, false);
    assert.equal(latest.messages.length, 5);
    assert.deepEqual(await peer('patient/message', parallel), await pending);

    for (const [language, specialty, opening, replyText, diagnosis] of [
      ['en', 'Paediatrics', 'Hello, doctor.', 'It started yesterday.', 'Acute obstructive bronchitis'],
      ['ru', 'Педиатрия', 'Здравствуйте, доктор.', 'Началось вчера.', 'Острый обструктивный бронхит']
    ]) {
      const jar = new Map();
      const client = browser(base, jar, language);
      const catalog = (await client('cases')).cases;
      assert.equal(catalog.length, 6);
      assert.equal(catalog.at(-1).specialty, specialty);
      assert.ok(catalog.every(card => !('criticalCheckpoints' in card) && !('trueDiagnosis' in card)));
      const started = await client('session/start', { caseId: catalog.at(-1).caseId }, 201);
      assert.equal(started.language, language);
      assert.ok(started.openingMessage.text.startsWith(opening));
      const appointment = { sessionId: started.sessionId };
      const differentUI = browser(base, jar, 'uz');
      const continued = await differentUI('patient/message', { ...appointment, message: '…' });
      assert.equal(continued.patientMessage.text, replyText);
      assert.equal((await differentUI('doctor/evaluate', appointment)).evaluation.oxirgi_izoh, replyText);
      const { report: result } = await differentUI('session/finish', appointment);
      assert.equal(result.klinik_holat_tashxisi, diagnosis);
      assert.ok(result.muhim_nuqtalar.length);
      assert.deepEqual(result.keyingi_mashgulot_uchun_tavsiyalar, [replyText]);
      const restored = await differentUI('session/resume', appointment);
      assert.equal(restored.language, language);
      assert.equal(restored.patientCard.specialty, 'Pediatriya');
      assert.deepEqual(restored.report, result);
      assert.equal((await client('session/history')).sessions[0].language, language);
      const err = await client('patient/message', { sessionId: randomUUID(), message: '…' }, 404);
      assert.match(err.error, language === 'ru' ? /Беседа/ : /conversation/);
    }
  } finally {
    await Promise.all([...children].map(stop));
    await rm(dir, { recursive: true, force: true });
  }
});
