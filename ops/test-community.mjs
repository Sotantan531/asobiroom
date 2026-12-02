/* node ops/test-community.mjs — 既存データを壊さないコミュニティ API の基本動作テスト */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { randomUUID, webcrypto } from 'node:crypto';

import worker from './stats-worker.mjs';
import { DatabaseSync } from 'node:sqlite';
const origin = 'https://asobiroom.net';
const playerId = randomUUID();
// Use the real SQL and current schema, with a strictly in-memory database.
const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys = ON');
for (const file of ['community-schema.sql', 'identity-schema.sql']) {
  sqlite.exec(await readFile(resolve(import.meta.dirname, file), 'utf8'));
}
sqlite.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT NOT NULL, created INTEGER NOT NULL)');
const db = {
  prepare(sql) {
    const stmt = sqlite.prepare(sql);
    let args = [];
    return {
      bind(...parameters) { args = parameters; return this; },
      async first() { return stmt.get(...args) ?? null; },
      async run() { const result = stmt.run(...args); return { success: true, meta: { changes: Number(result.changes) } }; },
      async all() { return { results: stmt.all(...args) }; }
    };
  }
};
const rows = () => sqlite.prepare('SELECT * FROM community_events ORDER BY rowid').all();
const endpoint = 'https://asobiroom-stats.example/api/community';
const post = payload => worker.fetch(new Request(endpoint, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }), { DB: db });
const sessionToken = 'a'.repeat(64);
const event = { id: randomUUID(), playerId, sessionToken, name: 'テストユーザー', avatar: '🐳', game: 'darts', action: 'start' };
let response = await post(event);
assert.equal(response.status, 200);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
assert.equal(rows().length, 1);
assert.equal(rows()[0].xp, 10);
response = await post(event);
assert.equal(response.status, 200);
assert.equal((await response.json()).duplicate, true);
assert.equal(rows().length, 1, 'retransmitted UUID must not duplicate');
response = await post({ ...event, id: randomUUID(), sessionToken: 'b'.repeat(64) });
assert.equal(response.status, 401, 'wrong session must be rejected');
assert.equal(rows().length, 1);
response = await post({ ...event, id: randomUUID(), action: 'clear' });
assert.equal(response.status, 200);
assert.equal(rows()[1].xp, 25, 'server calculates fixed XP');
response = await post({ ...event, id: randomUUID(), name: '<script>' });
assert.equal(response.status, 400, 'unsafe nickname is rejected');
for (const name of ['https://example.com', 'name@example.com', '死ね', '09012345678', '\u200bhidden']) {
  response = await post({ ...event, id: randomUUID(), name });
  assert.equal(response.status, 400, `public nickname must reject: ${name}`);
}
response = await worker.fetch(new Request(endpoint, { method: 'POST', headers: { Origin: 'https://not-allowed.example' }, body: '{}' }), { DB: db });
assert.equal(response.status, 403, 'untrusted Origin is rejected');
response = await worker.fetch(new Request(endpoint + '?period=week', { headers: { Origin: origin } }), { DB: db });
const results = await response.json();
assert.equal(results.leaderboard[0].xp, 35);
assert.equal(results.leaderboard[0].name, 'テストユーザー');
assert.equal(results.feed.length, 1, 'only start events appear in feed');
assert.equal(results.feed[0].action, 'start');
sqlite.prepare('INSERT INTO community_events(id,player_id,name,avatar,game,action,xp,created) VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(), randomUUID(), 'https://unwanted.example', '🐣', 'darts', 'start', 10, Date.now() + 1);
response = await worker.fetch(new Request(endpoint + '?period=all', { headers: { Origin: origin } }), { DB: db });
const moderated = await response.json();
assert.equal(moderated.feed[0].name, '非公開ユーザー', 'old unsafe display names must be hidden');
response = await worker.fetch(new Request(endpoint + '?period=bad'), { DB: db });
assert.equal(response.status, 400);
response = await worker.fetch(new Request(endpoint.replace('/api/community', '/api/activity')), { DB: db });
assert.equal(response.status, 200, 'existing activity endpoint stays available');

const store = new Map(), listeners = new Map();
const localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
const sandbox = { crypto: webcrypto, localStorage, navigator: { onLine: false }, CustomEvent: class { constructor(type) { this.type = type; } }, addEventListener: (type, fn) => listeners.set(type, fn), dispatchEvent: () => {}, fetch: async () => { throw Error('offline'); }, Date, Math, JSON, Set, Object, Array, String, Number, Promise };
sandbox.document = { hidden: false, addEventListener() {} };
sandbox.setInterval = () => 0;
sandbox.setTimeout = () => 0;
sandbox.clearTimeout = () => {};
sandbox.window = sandbox;
runInNewContext(await readFile(resolve(import.meta.dirname, '../asobi-player.js'), 'utf8'), sandbox);
const p = sandbox.asobiPlayer;
assert.equal(p.publishCommunity(), true, 'community publishing is on by default under current rules');
assert.equal(p.setCommunityPublish(false), false);
const initialName = p.get().name;
assert.match(initialName, /^ゲスト[a-z0-9]{4}$/);
assert.equal(p.isPublicNameAllowed('そうた'), true);
assert.equal(p.publicName('contact@example.com'), '非公開ユーザー');
assert.equal(p.update({ name: 'https://unwanted.example' }), false, 'local profile must reject unsafe names');
await assert.rejects(p.updateName('https://unwanted.example'));
assert.equal(p.get().name, initialName, 'invalid profile update must not change the name');
p.record('darts', 'start');
assert.equal(p.get().xp, 10);
assert.equal(p.missions()[0].current, 1);
assert.equal(p.claim('first'), true);
assert.equal(p.get().xp, 25, 'mission bonus is local');
assert.equal(p.claim('first'), false, 'cannot claim mission twice');
assert.equal(p.achievements()[0].earned, true);
assert.equal(store.get('asobiroom-community-pending-v1'), '[]', 'no online profile event until consent');
assert.equal(p.setCommunityPublish(true), true);
p.record('zero-dive', 'start');
assert.equal(JSON.parse(store.get('asobiroom-community-pending-v1')).length, 1);
assert.equal(p.setCommunityPublish(false), false);
assert.equal(store.get('asobiroom-community-pending-v1'), '[]', 'turning off sharing discards unsent events');
sqlite.close();
console.log('Community Worker and local player tests passed');
