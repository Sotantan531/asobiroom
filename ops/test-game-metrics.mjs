// node ops/test-game-metrics.mjs (Node 22.13+). All requests stay in process.
// Exercise the Worker's actual SQL and registry with an empty, in-memory DB.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import catalog from '../home-catalog.js';
import worker from './stats-worker.mjs';

const sql = new DatabaseSync(':memory:');
sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER);');
for (const file of ['community-schema.sql', 'identity-schema.sql', 'dev-usage-schema.sql']) {
  sql.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
}
const DB = {
  prepare(text) {
    const query = sql.prepare(text);
    let args = [];
    return {
      bind(...values) {
        args = values;
        return this;
      },
      first() {
        return query.get(...args) ?? null;
      },
      all() {
        return { results: query.all(...args) };
      },
      run() {
        return { success: true, meta: query.run(...args) };
      },
    };
  },
  batch(statements) {
    return statements.map((statement) => statement.run());
  },
};
async function request(route, data, status = 200) {
  const headers = { Origin: 'https://asobiroom.net', 'Content-Type': 'application/json' };
  const req = new Request(
    'https://stats.example/api/' + route,
    data ? { method: 'POST', headers, body: JSON.stringify(data) } : { headers },
  );
  const response = await worker.fetch(req, { DB });
  assert.equal(response.status, status, route + ' ' + JSON.stringify(data));
  return response.json();
}
const toWorker = (id) => (id === 'sector-01' ? 'sector-09' : id);
const games = catalog.games.map(({ id }) => id);
const browserId = randomUUID(),
  playerId = randomUUID();
const now = Date.parse('2026-12-17T10:00:00+09:00');
const clock = Date.now;
Date.now = () => now;
try {
  await request('activity', { kind: 'visit', id: randomUUID() });
  // Use a different number for each title to detect colliding or swapped keys.
  const counts = {};
  for (const [index, id] of games.entries()) {
    const game = toWorker(id);
    counts[game] = index + 1;
    const start = { id: randomUUID(), playerId, name: 'テスト', avatar: '🐣', game, action: 'start' };
    await request('community', start);
    assert.equal((await request('community', start)).duplicate, true);
    assert.equal((await request('community', { ...start, id: randomUUID(), action: 'clear' })).xp, 25);
    await request('analytics-event', { id: randomUUID(), kind: 'play', game, created: now, browserId });
    await request('presence', { browserId, playing: true, game });
    await request('dev-telemetry', { id: randomUUID(), kind: 'start', sessionId: randomUUID(), browserId, game });
    for (let i = 0; i < counts[game]; i++) {
      const data =
        game === 'zero-dive' ? [{ id: randomUUID(), delta: { plays: 1 } }] : { id: randomUUID(), kind: game };
      const path = game === 'zero-dive' ? 'records' : 'activity';
      await request(path, data);
      await request(path, data);
    }
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM community_events').get().n, 2 * games.length);
  const community = await request('community');
  assert.equal(community.leaderboard[0].xp, games.length * 35);
  assert.ok(community.feed.length > 0 && community.feed.every((row) => row.action === 'start'));
  // A pre-existing row predates this week but belongs to this calendar month.
  sql.prepare('INSERT INTO zero_events VALUES(?,?,?)').run(
    randomUUID(),
    JSON.stringify({
      otoshidama_gacha_play: 12,
      hanger_toss_play: 4,
      new_year_jump_play: 7,
      reversi_play: 2,
      shogi_play: 1,
      gravity_crash_play: 3,
      site_visit: 2,
      unused: 250,
    }),
    now - 9 * 86400000,
  );
  const previous = {
    'otoshidama-gacha': 12,
    'hanger-toss': 4,
    'new-year-jump': 7,
    reversi: 2,
    shogi: 1,
    'gravity-crash': 3,
  };
  const popular = await request('popularity');
  for (const [activity, period, include] of [
    ['day', 'today', false],
    ['week', 'week', false],
    ['month', 'month', true],
    ['all', 'all', true],
  ]) {
    const result = await request('activity?period=' + activity);
    assert.equal(result.visits, include ? 3 : 1);
    assert.deepEqual(Object.keys(result.games).sort(), Object.keys(counts).sort());
    assert.deepEqual(Object.keys(popular.periods[period].games).sort(), [...games].sort());
    for (const id of games) {
      const key = toWorker(id);
      const expected = counts[key] + (include ? previous[key] || 0 : 0);
      assert.equal(result.games[key], expected, activity + ' ' + key);
      assert.equal(popular.periods[period].games[id], expected, period + ' ' + id);
    }
  }
  for (const kind of ['missing', 'toString', '__proto__', 'plays', 'zero-dive']) {
    await request('activity', { id: randomUUID(), kind }, 400);
  }
  await request('activity?period=bad', undefined, 400);
  await request(
    'community',
    { id: randomUUID(), playerId, name: 'テスト', avatar: '🐣', game: 'visit', action: 'start' },
    400,
  );
  console.log(
    'PASS',
    games.length,
    'games, 4 periods, duplicate requests, prior rows, visits, XP and invalid input',
  );
} finally {
  Date.now = clock;
  sql.close();
}
