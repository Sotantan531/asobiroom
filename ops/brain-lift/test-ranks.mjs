// Node 24+. Exercise the actual preview handler with transactional SQLite
// batches. No account, D1 connection or credentials are required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { ranks } from './ranks.mjs';
import { Run } from '../../brain-lift/run.js';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const uuid = () => crypto.randomUUID();
const board = 'solo-choice-5';

function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(schema);
  sql.exec(schema);
  const DB = {
    prepare(text) {
      const stmt = sql.prepare(text);
      return {
        bind(...values) {
          return () => stmt.columns().length
            ? { results: stmt.all(...values) }
            : { meta: stmt.run(...values), results: [] };
        },
      };
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const results = statements.map(fn => fn());
        sql.exec('COMMIT');
        return results;
      } catch (err) {
        sql.exec('ROLLBACK');
        throw err;
      }
    },
  };
  async function request(path, data, expected = 200, opts = {}) {
    const response = await ranks(new Request('https://dev.invalid/dev/brain-lift/ranks' + path, {
      ...(data ? {
        method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(data),
      } : {}), ...opts,
    }), { DB });
    const value = await response.json();
    assert.equal(response.status, expected, JSON.stringify(value));
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    return value;
  }
  return {
    sql, DB, request,
    get: (key = board) => request('?board=' + key),
    start: (data, code) => request('/start', data, code),
    post: (data, code) => request('', data, code),
  };
}

// Fixture scores come from the browser's actual state machine.
function record(history, options = {}) {
  const data = { id: uuid(), playerId: uuid(), board, name: 'あそび', ...options };
  const [mode, , seconds, speed] = data.board.split('-');
  const run = new Run({ mode, seconds: +seconds, fast: !speed, players: ['a', 'b'] }, { next: () => ({ q: {} }) });
  let now = 0;
  for (const bit of history) {
    run.deal(now);
    run.arm(now);
    assert(run.submit(Boolean(bit), now + 400));
    now += 400 + run.move.duration * 1000;
  }
  run.finish(run.endless ? now : 60000);
  const { clearMs, final, best, correct, wrong, durationMs } = run;
  return { ...data, clearMs, final, best, correct, wrong, durationMs, history };
}

const streak = count => Array(count).fill(1);
test('start, finish, duplicate, late start, live counts, monotone personal best', async t => {
  const { get, post, start } = fixture(t);
  const one = record([...streak(8), 0, 1], { name: ' Ａさん　' });
  const { id, playerId } = one;
  assert.equal((await get()).plays, 0);
  assert.equal((await start({ id, playerId, board, name: one.name })).duplicate, false);
  assert.equal((await start(one)).duplicate, true);
  const pending = await get();
  assert.equal(pending.plays, 1);
  assert.equal(pending.stats.active, 1);
  assert.equal(pending.stats.finishes, 0);
  const done = await post(one);
  assert.deepEqual(done.rows, [{ name: 'Aさん', final: 2, clearMs: null }]);
  assert.equal(done.rank, 1);
  assert.equal(done.duplicate, false);
  assert.equal((await post(one)).duplicate, true);
  assert.equal((await start(one)).duplicate, true);
  assert.deepEqual(done.stats, { players: 1, active: 0, finishes: 1, clears: 0, correct: 9, wrong: 1, durationMs: 60000 });
  assert.deepEqual(done.recent, [{ name: 'Aさん', final: 2 }]);
  const two = record(streak(6), { playerId });
  await post(two);
  await post(record([0], { playerId, name: '新版' }));
  assert.equal((await start(two)).duplicate, true);
  const summary = await get();
  assert.equal(summary.rows.length, 1);
  assert.equal(summary.rows[0].final, 7);
  assert.equal(summary.rows[0].name, '新版');
  assert.equal(summary.stats.players, 1);
  assert.equal(summary.plays, 3);
  assert.equal(summary.stats.finishes, 3);
  assert.equal(summary.recent.length, 3);
  assert(!JSON.stringify(summary).includes(playerId));
});

test('sort by last floor then clear time, top 20, board isolation, disjoint endless', async t => {
  const { get, post } = fixture(t);
  const roof = record(streak(10));
  const slow = { ...roof, clearMs: 60000, durationMs: 60000, name: 'B' };
  await post(slow);
  await post({ ...roof, playerId: uuid(), id: uuid(), name: 'A' });
  const fast = await post({ ...roof, id: uuid(), name: 'C', clearMs: 8700, durationMs: 8700 });
  assert.equal(fast.rank, 1);
  assert.deepEqual(fast.rows.map(r => r.name), ['C', 'A']);
  await post({ ...slow, id: uuid() });
  for (let i = 0; i < 22; i++) await post(record(streak(i % 9 + 1)));
  const top = await get();
  assert.equal(top.rows.length, 20);
  assert.equal(top.recent.length, 5);
  assert.equal(top.rows[0].clearMs, 8700);
  assert.equal(top.rows[1].clearMs, roof.clearMs);
  assert.equal(top.rows[2].final, 10);
  assert.equal(top.stats.clears, 4);
  for (const key of ['coop-choice-5', 'battle-keyboard-20', 'solo-voice-8', 'solo-kana-12', 'solo-choice-8']) {
    assert.equal((await get(key)).plays, 0);
    const entry = await post(record(streak(8), { board: key }));
    assert.equal(entry.rank, 1);
    assert.equal(entry.plays, 1);
  }
  const endless = await post(record(streak(103), { board: 'endless-voice-5' }));
  assert.equal(endless.rows[0].final, 104);
  assert.equal(endless.rows[0].clearMs, null);
  assert.equal(endless.stats.clears, 0);
});

test('legacy and standard speeds have separate boards, clock bounds and attempts', async t => {
  const { get, post, start, request } = fixture(t);
  const playerId = uuid();
  for (const [key, riseMs] of [[board, 790], [board + '-2200', 2200]]) {
    const roof = record(streak(10), { board: key, playerId });
    // The tenth input commits the score, so only nine ascents count.
    const min = 9 * riseMs;
    assert.equal(roof.clearMs, min + 4000);
    await start(roof);
    await post({ ...roof, durationMs: min - 1, clearMs: min - 1 }, 400);
    assert.equal((await get(key)).stats.finishes, 0);
    const result = await post({ ...roof, durationMs: min, clearMs: min });
    assert.equal(result.plays, 1);
    assert.equal(result.rows[0].clearMs, min);
    const endless = record([1, 0, 1], { board: key.replace('solo-', 'endless-'), playerId });
    // The 2F fall still costs 700 ms, independent of ascent speed.
    await post({ ...endless, durationMs: riseMs + 699 }, 400);
    await post({ ...endless, durationMs: riseMs + 700 });
  }
  assert.equal((await get()).rows[0].clearMs, 7110);
  assert.equal((await get(board + '-2200')).rows[0].clearMs, 19800);
  const pending = record([1], { board, playerId });
  await start(pending);
  await post({ ...pending, board: board + '-2200' }, 409);
  assert.equal((await get(board + '-2200')).plays, 1);
  await request('?board=' + board + '-790', null, 400);
});

test('invalid results, malformed input and event conflicts cannot mutate a best or increase plays', async t => {
  const { get, post, start, request } = fixture(t);
  const one = record(streak(4));
  for (const patch of [
    { history: [] }, { history: [2, 0, 0, 0] }, { history: ['1', 1, 1, 1] }, { history: '1111' },
    { correct: 5 }, { wrong: -1 }, { clearMs: 34000 }, { final: 6 }, { best: 10 },
    { durationMs: 59999 }, { board: 'solo-choice-9' }, { board: ['solo-choice-5'] },
    { board: 'practice-voice-20' }, { board: 'battle-hack-20' },
    { board: 'solo-choice-5-2201' }, { board: 'solo-choice-5-2200-2200' },
    { name: '<script>' }, { name: '  ' }, { name: 'x'.repeat(17) }, { name: 'http://xxx' },
    { playerId: '-' }, { id: '123' }, { name: '\u202efake' },
  ]) await post({ ...one, ...patch }, 400);
  const roof = record(streak(10));
  await post({ ...roof, durationMs: 1, clearMs: 1 }, 400);
  await post({ ...roof, durationMs: 60001, clearMs: 60001 }, 400);
  await post({ ...roof, history: [...streak(10), 0], final: 1, wrong: 1, durationMs: 60000, clearMs: null }, 400);
  await post({ ...roof, board: 'endless-kana-5' }, 400);
  await request('?board=unknown', null, 400);
  await request('', null, 405, { method: 'DELETE' });
  await request('/start', null, 405);
  await request('/other', null, 404);
  await request('', one, 400, { headers: { 'content-type': 'text/plain' } });
  await request('', one, 400, { body: '{' });
  await request('', one, 400, { body: ' '.repeat(17000) + JSON.stringify(one) });
  await request('', one, 403, { headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal((await get()).plays, 0);
  await post(one);
  await post({ ...one, playerId: uuid() }, 409);
  await start({ ...one, board: 'battle-voice-12' }, 409);
  await post({ ...roof, id: one.id, playerId: one.playerId }, 409);
  const result = await get();
  assert.equal(result.plays, 1);
  assert.equal(result.stats.clears, 0);
  assert.equal(result.rows[0].final, one.final);
});

test('daily quota, stale unfinished sessions, fallback when D1 unavailable', async t => {
  const { sql, get, start, post } = fixture(t);
  const last = record([0]);
  for (let i = 0; i < 99; i++) await start({ ...last, id: uuid() });
  await start(last);
  await start({ ...last, id: uuid() }, 429);
  await post(last);
  assert.equal((await get()).stats.active, 1);
  sql.exec('UPDATE brain_lift_attempts SET started=started-90000000');
  assert.equal((await get()).stats.active, 0);
  assert.equal((await post({ ...last, id: uuid() })).plays, 101);
  const down = await ranks(new Request('https://dev.invalid/ranks?board=' + board), {});
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { error: 'unavailable' });
});

test('records.js sends only the two DEV events, keeps stable profile and degrades offline', async t => {
  const { DB } = fixture(t);
  const player = { id: uuid(), name: 'ゲスト888', sessionToken: 'production-token-placeholder' };
  const storage = new Map([['asobiroom-player-v1', JSON.stringify(player)]]);
  const calls = [];
  let offline = false;
  const env = {
    location: new URL('https://asobiroom-dev.aza106302.workers.dev/dev/brain-lift/'),
    document: { querySelectorAll: () => [] },
    window: {},
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    fetch: async (path, init) => {
      if (offline) throw Error('offline');
      calls.push({ path, ...init });
      // Pass the real client payload directly to our in-memory preview. No network.
      return ranks(new Request(new URL(path, 'https://dev.invalid/dev/brain-lift/'), init), { DB });
    },
  };
  for (const [key, value] of Object.entries(env)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  const { board: key, start, end, fetchBoard, local, player: devProfile } = await import('../../brain-lift/records.js');
  assert.notEqual(devProfile.id, player.id);
  assert.equal(devProfile.name, player.name);
  const opts = { mode: 'solo', input: 'choice', seconds: 5 };
  const legacy = { ...opts, fast: true };
  assert.equal(key(legacy), board);
  for (const fast of [undefined, false, 'true', 1]) assert.equal(key({ ...opts, fast }), board + '-2200');
  const oldKey = 'brain-lift.dev.v1.' + devProfile.id + '.' + board;
  const oldRecord = { plays: 3, best: { name: player.name, final: 11, clearMs: 8500 } };
  storage.set(oldKey, JSON.stringify(oldRecord));
  assert.deepEqual(local(legacy), oldRecord);
  assert.equal(local(opts).plays, 0);
  const run = { opts, ...record([...streak(8), 0, 1], { board: key(opts) }) };
  start(run);
  end(run);
  end(run);
  const saved = await run.post;
  assert.equal(saved.rank, 1);
  assert.deepEqual(calls.map(c => c.path), ['./ranks/start', './ranks']);
  assert(calls.every(call => JSON.parse(call.body).board === board + '-2200'));
  assert(!JSON.stringify(calls).includes(player.sessionToken));
  assert(!JSON.stringify(calls).includes(player.id));
  assert.equal(local(opts).peak, 9);
  assert.equal(local(opts).best.final, 2);
  assert.equal((await fetchBoard(opts)).rows[0].name, player.name);
  const replay = await import('../../brain-lift/records.js?reload');
  assert.equal(replay.player.id, devProfile.id);
  assert.equal(replay.local(opts).best.final, 2);
  assert.deepEqual(replay.local(legacy), oldRecord);
  offline = true;
  const two = { opts, ...record(streak(10), { board: key(opts) }) };
  start(two);
  end(two);
  assert.equal(await two.post, null);
  assert.equal(local(opts).best.final, 11);
  assert.equal(await fetchBoard(opts), null);
});
