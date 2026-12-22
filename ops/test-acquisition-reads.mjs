// node --test ops/test-acquisition-reads.mjs (Node 22.13+). No network or D1 writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { acquisition, localReport } from './dev-acquisition.mjs';

const DAY = 86400000;
const now = Date.parse('2027-01-03T11:30:00+09:00');
const today = Date.parse('2027-01-03T00:00:00+09:00');
const week = today - 6 * DAY;

// Frozen pre-change queries to check attribution, order and all response fields.
function reference(sql, days) {
  const lo = today - (days - 1) * DAY;
  const cte = `WITH window_pages AS (
    SELECT DISTINCT session_id FROM dev_telemetry
    WHERE kind='page' AND created>=? AND created<? AND session_id!=''
  ), ranked AS (
    SELECT t.session_id,t.source,t.game,t.created,
      ROW_NUMBER() OVER(PARTITION BY t.session_id ORDER BY t.created,t.id) rn
    FROM dev_telemetry t JOIN window_pages w USING(session_id)
    WHERE t.kind='page' AND t.created<?
  ), entries AS (
    SELECT session_id,source,game,created FROM ranked WHERE rn=1 AND created>=?
  ), plays AS (
    SELECT DISTINCT e.session_id,t.game FROM entries e JOIN dev_telemetry t
      ON t.session_id=e.session_id AND t.kind='start' AND t.created>=e.created AND t.created<?
  ) `;
  const run = query => sql.prepare(cte + query).all(lo, now, now, lo, now).map(row => ({ ...row }));
  const counts = 'COUNT(*) sessions,SUM(EXISTS(SELECT 1 FROM plays p WHERE p.session_id=e.session_id)) played';
  return {
    lo,
    sources: run(`SELECT e.source,${counts} FROM entries e GROUP BY e.source ORDER BY sessions DESC`),
    landings: run(`SELECT e.game,${counts} FROM entries e WHERE e.source='search' GROUP BY e.game ORDER BY sessions DESC`),
    played: run(`SELECT p.game,COUNT(*) sessions FROM plays p JOIN entries e USING(session_id)
      WHERE e.source='search' GROUP BY p.game ORDER BY sessions DESC`),
    trend: run(`SELECT date(e.created/1000,'unixepoch','+9 hours') day,${counts}
      FROM entries e WHERE e.source='search' GROUP BY day ORDER BY day`),
  };
}

function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER)');
  sql.exec(readFileSync(new URL('dev-usage-schema.sql', import.meta.url), 'utf8'));
  const insert = sql.prepare('INSERT INTO dev_telemetry(id,session_id,kind,created,game,source) VALUES(?,?,?,?,?,?)');
  let serial = 0;
  const add = (session, kind, time, game = '', source = 'search', id = String(++serial)) =>
    insert.run(id, session, kind, time, game, source);
  const calls = [];
  const DB = {
    prepare(query) {
      return {
        bind(...args) {
          return {
            async all() {
              const results = sql.prepare(query).all(...args);
              const plan = sql.prepare('EXPLAIN QUERY PLAN ' + query).all(...args).map(r => r.detail);
              calls.push({ plan, results });
              return { results };
            },
          };
        },
      };
    },
  };
  async function compare(days) {
    calls.length = 0;
    const actual = await localReport(DB, days, now);
    assert.deepEqual(actual, reference(sql, days));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].results.length,
      actual.sources.length + actual.landings.length + actual.played.length + actual.trend.length);
    return actual;
  }
  return { sql, DB, add, compare, calls };
}

test('JST windows, entry ties, old sessions, start boundaries, repeats and multiple games', async t => {
  const { add, compare } = fixture(t);
  assert.deepEqual(await compare(7), { lo: week, sources: [], landings: [], played: [], trend: [] });
  add('old', 'page', week - 1, 'kyudo', 'direct');
  add('old', 'page', week, 'darts');
  add('old', 'start', week, 'kyudo');
  add('tied', 'page', week, 'kyudo', 'social', 'z');
  add('tied', 'page', week, '', 'search', 'a');
  add('tied', 'start', week - 1, 'kyudo');
  add('tied', 'start', week, 'darts');
  add('tied', 'start', week + 1, 'darts');
  add('tied', 'start', now - 1, 'shogi');
  add('tied', 'start', now, 'bowling');
  add('midnight', 'page', today, 'shogi');
  add('midnight', 'start', now, 'shogi');
  add('social', 'page', now - 1, 'gunman', 'social');
  add('social', 'start', now - 1, 'gunman');
  add('later', 'page', now);
  add('', 'page', week);
  add('orphan', 'start', week, 'kyudo');
  const result = await compare(7);
  assert.deepEqual(result.sources, [
    { source: 'search', sessions: 2, played: 1 },
    { source: 'social', sessions: 1, played: 1 },
  ]);
  assert.deepEqual(result.trend, [
    { day: '2026-12-28', sessions: 1, played: 1 },
    { day: '2027-01-03', sessions: 1, played: 0 },
  ]);
  assert.deepEqual(result.played.map(r => r.game).sort(), ['darts', 'shogi']);
  await compare(28);
  await compare(90);
});

test('large history uses time and session searches and returns aggregate rows only', async t => {
  const { add, compare, calls } = fixture(t);
  for (let i = 0; i < 1000; i++) {
    const at = today - (i % 120) * DAY;
    const game = ['darts', 'kyudo', 'shogi'][i % 3];
    add('s' + i, 'page', at, game, i % 2 ? 'search' : 'direct');
    add('s' + i, 'duration', at + 1);
    if (i % 4) add('s' + i, 'start', at + 2, game);
    if (i % 7 === 0) add('s' + i, 'page', today, game);
  }
  for (const days of [7, 28, 90]) {
    await compare(days);
    const { results, plan } = calls[0];
    assert.ok(results.length <= 2 + 3 + 3 + days);
    assert.ok(results.every(row => !Object.hasOwn(row, 'session_id')));
    assert.ok(plan.some(line => /SEARCH dev_telemetry .*created>.*created</.test(line)), plan.join('\n'));
    for (const alias of ['prior', 't']) {
      assert.ok(plan.some(line => line.startsWith('SEARCH ' + alias + ' ') && line.includes('session_id=')), plan.join('\n'));
    }
  }
});

test('report failure remains distinguishable from zero traffic', async () => {
  const request = new Request('https://dev.example/dev/control/acquisition/?days=7');
  const DB = { prepare() { throw new Error('offline'); } };
  const body = await acquisition(request, { DB });
  assert.match(body, /取得失敗。DEV/);
  assert.doesNotMatch(body, /計測新規セッション/);
});
