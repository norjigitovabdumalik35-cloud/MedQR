import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ApiError } from './provider.js';

// Both deployment slots open the same private database. A short write lease allows
// provider calls outside a transaction while preventing overlapping turns.
const directory = process.env.AI_HISTORY_DIR || process.env.STATE_DIRECTORY || join(homedir(), '.local', 'state', 'medqr-ai');
mkdirSync(directory, { recursive: true, mode: 0o700 });
const filename = join(directory, 'conversations.sqlite');
const db = new DatabaseSync(filename);
chmodSync(filename, 0o600);
db.exec(`PRAGMA busy_timeout=2000;
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, case_id TEXT NOT NULL, updated INTEGER NOT NULL,
    turns INTEGER NOT NULL, finished INTEGER NOT NULL, active INTEGER NOT NULL,
    payload TEXT NOT NULL, language TEXT NOT NULL DEFAULT 'uz', lease TEXT, lease_until INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS conversation_history ON conversations(owner, updated DESC);
  CREATE INDEX IF NOT EXISTS conversation_active ON conversations(active, updated);
`);

// Older installations store Uzbek-only conversations. Both deployment slots
// may start together, so check the schema while holding the migration lock.
db.exec('BEGIN IMMEDIATE');
try {
  if (!db.prepare("SELECT 1 FROM pragma_table_info('conversations') WHERE name='language'").get()) {
    db.exec("ALTER TABLE conversations ADD COLUMN language TEXT NOT NULL DEFAULT 'uz'");
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

const maxSessions = Number(process.env.AI_MAX_SESSIONS ?? 256);
if (!Number.isSafeInteger(maxSessions) || maxSessions < 1) throw new Error('AI_MAX_SESSIONS konfiguratsiyasini tekshiring.');
const insert = db.prepare(`INSERT INTO conversations (id,owner,case_id,updated,turns,finished,active,payload,language)
  VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`);
const byId = db.prepare('SELECT payload, lease_until FROM conversations WHERE id=? AND owner=?');
const counts = db.prepare('SELECT count(*) AS total, count(CASE WHEN owner=? THEN 1 END) AS device FROM conversations WHERE active=1 AND updated>?');
const list = db.prepare('SELECT id,case_id,updated,turns,finished,language FROM conversations WHERE owner=? ORDER BY updated DESC, rowid DESC');
const lock = db.prepare('UPDATE conversations SET lease=?, lease_until=? WHERE id=? AND owner=? AND lease_until<=? RETURNING payload');
const unlock = db.prepare('UPDATE conversations SET lease=NULL,lease_until=0 WHERE id=? AND lease=?');
const commit = db.prepare('UPDATE conversations SET payload=?,updated=?,turns=?,finished=?,active=?,lease=NULL,lease_until=0 WHERE id=? AND lease=?');
const deactivate = db.prepare('UPDATE conversations SET active=0 WHERE id=? AND owner=? AND lease_until<=?');
function notFound() { return new ApiError(404, 'SESSION_NOT_FOUND', 'Suhbat ushbu brauzer tarixidan topilmadi.'); }
function busy() { return new ApiError(409, 'SESSION_BUSY', 'Avvalgi so‘rov tugashini kuting.'); }
function turns(s) { return (s.messages.length - 1) / 2; }

export function sessionHistory(owner) {
  return list.all(owner).map(row => ({
    sessionId: row.id, caseId: row.case_id, updatedAt: new Date(row.updated).toISOString(),
    turnCount: row.turns, finished: Boolean(row.finished), language: row.language
  }));
}

export function getSession(owner, id) {
  const row = byId.get(id, owner);
  if (!row) throw notFound();
  return { session: JSON.parse(row.payload), busy: row.lease_until > Date.now() };
}

export function archiveSession(owner, id) {
  if (deactivate.run(id, owner, Date.now()).changes) return;
  if (!byId.get(id, owner)) throw notFound();
  throw busy();
}

export function createSession(owner, s, replacing) {
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (replacing) archiveSession(owner, replacing);
    // The two-hour window is a capacity limit on recent activity. Older
    // conversations stay in history and can still be read and continued.
    const count = counts.get(owner, now - 2 * 3600000);
    if (count.total >= maxSessions) throw new ApiError(503, 'SESSION_CAPACITY', 'Mashg‘ulotlar band. Birozdan keyin qayta urining.', 60);
    if (count.device >= 12) throw new ApiError(429, 'SESSION_LIMIT', 'Tarixdan suhbatni oching yoki «Qayta boshlash» tugmasidan foydalaning.');
    if (!insert.run(s.id, owner, s.caseData.id, now, 0, 0, 1, JSON.stringify(s), s.language ?? 'uz').changes) throw new Error('Session ID already in use');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function importSession(owner, s) {
  const stamp = Date.parse(s.messages.at(-1)?.timestamp);
  insert.run(s.id, owner, s.caseData.id, Number.isFinite(stamp) ? stamp : Date.now(),
    turns(s), Number(Boolean(s.report)), 0, JSON.stringify(s), s.language ?? 'uz');
}

export function claimSession(owner, id) {
  const lease = randomUUID();
  const now = Date.now();
  const row = lock.get(lease, now + 90000, id, owner, now);
  if (row) return { session: JSON.parse(row.payload), lease };
  if (!byId.get(id, owner)) throw notFound();
  throw busy();
}

export function saveSession(s, lease) {
  const finished = Number(Boolean(s.report));
  if (!commit.run(JSON.stringify(s), Date.now(), turns(s), finished, 1 - finished, s.id, lease).changes) throw busy();
}

export function releaseSession(id, lease) {
  unlock.run(id, lease);
}
