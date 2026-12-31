// node ops/test-game-metrics.mjs (Node 22.13+). All requests stay in process.
// Exercise the Worker's actual SQL and registry with an empty, in-memory DB.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import catalog from '../home-catalog.js';
import worker from './stats-worker.mjs';
import { acquisition, localReport } from './dev-acquisition.mjs';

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
      async all() {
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
async function checkAcquisition() {
  // The report uses a half-open time range. Include the plays recorded at now.
  const end = now + 1;
  Date.now = () => end;
  for (const days of [7, 28, 90]) {
    const report = await localReport(DB, days);
    assert.equal(report.lo, Date.parse('2026-12-17T00:00:00+09:00') - (days - 1) * 86400000);
    assert.equal(report.sources.length, 1);
    assert.equal(report.sources[0].sessions, games.length);
    assert.equal(report.sources[0].played, games.length);
    assert.equal(report.trend[0].day, '2026-12-17');
    for (const rows of [report.landings, report.played]) {
      assert.deepEqual(rows.map((row) => row.game).sort(), games.map(toWorker).sort());
      assert.ok(rows.every((row) => row.sessions === 1));
    }
    const page = await acquisition(new Request('https://dev.example/?days=' + days), { DB });
    assert.ok(page.includes('100.00%'));
    for (const { id, title } of catalog.games) {
      const key = toWorker(id);
      assert.ok(!page.includes('<td>' + key + '</td>'), 'untranslated game ID ' + key);
      if (['otoshidama-gacha', 'new-year-jump', 'gravity-crash', 'reversi', 'shogi'].includes(id)) {
        assert.equal(page.split('<td>' + title + '</td>').length - 1, 2, 'landing and play labels for ' + id);
      }
    }
  }
}

// New catalog entries pass through the same publication checks and XP
// limits as the older games. Exercise those rules against actual SQLite
// rows, including a legacy display name which would no longer be accepted.
async function checkPublication() {
  const event = {
    id: randomUUID(),
    playerId: randomUUID(),
    name: '開封テスト',
    avatar: '🐣',
    game: 'otoshidama-gacha',
    action: 'start',
  };
  const origin = 'https://asobiroom.net';
  const post = (payload, headers) =>
    worker.fetch(
      new Request('https://stats.example/api/community', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }),
      { DB },
    );
  for (const headers of [{ Origin: 'https://not-allowed.example' }, {}]) {
    assert.equal((await post(event, headers)).status, 403);
  }
  const accepted = await post(event, { Origin: origin });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await accepted.json()).xp, 10);
  await request('community', { ...event, playerId: randomUUID() }, 409);
  for (const name of [
    '<script>',
    'https://example.com',
    'name@example.com',
    '死ね',
    '09012345678',
    '\u200bhidden',
  ]) {
    await request('community', { ...event, id: randomUUID(), name }, 400);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM community_events WHERE player_id=?').get(event.playerId).n, 1);
  Date.now = () => now + 2;
  const privateName = 'https://unwanted.example';
  sql
    .prepare(
      'INSERT INTO community_events(id,player_id,name,avatar,game,action,xp,created) VALUES(?,?,?,?,?,?,?,?)',
    )
    .run(randomUUID(), randomUUID(), privateName, event.avatar, event.game, 'start', 10, Date.now());
  const legacy = await request('community?period=all');
  assert.equal(legacy.feed[0].name, '非公開ユーザー');
  assert(!JSON.stringify(legacy).includes(privateName));
  await request('community?period=bad', undefined, 400);
  for (let i = 1; i < 120; i++) {
    const r = await request('community', { ...event, id: randomUUID() });
    assert.equal(r.xp, i < 60 ? 10 : 0);
  }
  const totals = sql
    .prepare('SELECT COUNT(*) AS events, SUM(xp) AS xp FROM community_events WHERE player_id=?')
    .get(event.playerId);
  assert.equal(totals.events, 120);
  assert.equal(totals.xp, 600);
  const limited = await post({ ...event, id: randomUUID() }, { Origin: origin });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  console.log('PASS publication controls: origin, nickname, legacy moderation, conflicts, XP cap, rate limit');
}

const clock = Date.now;
Date.now = () => now;
try {
  await request('activity', { kind: 'visit', id: randomUUID() });
  // Use a different number for each title to detect colliding or swapped keys.
  // Retired games retain their own historical counters but cannot appear in the playable catalog.
  assert.ok(!games.includes('choice-ten'));
  const counts = { 'choice-ten': 0 };
  for (const [index, id] of games.entries()) {
    const game = toWorker(id);
    counts[game] = index + 1;
    const start = { id: randomUUID(), playerId, name: 'テスト', avatar: '🐣', game, action: 'start' };
    await request('community', start);
    assert.equal((await request('community', start)).duplicate, true);
    assert.equal((await request('community', { ...start, id: randomUUID(), action: 'clear' })).xp, 25);
    await request('analytics-event', { id: randomUUID(), kind: 'play', game, created: now, browserId });
    await request('presence', { browserId, playing: true, game });
    const session = { sessionId: randomUUID(), browserId, game, source: 'search' };
    // Two plays on a single page are one conversion, not two search sessions.
    for (const kind of ['page', 'start', 'start', 'clear', 'play_duration']) {
      await request('dev-telemetry', { ...session, id: randomUUID(), kind, value: 38 });
    }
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
      choice_ten_play: 47,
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
    'choice-ten': 47,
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
    assert.deepEqual(Object.keys(popular.periods[period].games).sort(), [...games, 'choice-ten'].sort());
    for (const id of [...games, 'choice-ten']) {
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
  await checkAcquisition();
  await checkPublication();
  console.log(
    'PASS',
    games.length,
    'games, 4 periods, duplicate requests, prior rows, visits, XP, invalid input and 7/28/90-day acquisition',
  );
} finally {
  Date.now = clock;
  sql.close();
}
