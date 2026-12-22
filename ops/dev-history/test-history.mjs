// Run from the repo root with node --test ops/dev-history/test-history.mjs.
// All rows, names, UI and portal code below are local test fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { mountHistory } from './mount.mjs';
import { HISTORY_GAMES, parseHistory, readHistory, historyView, isDailyLimit } from './play-history.mjs';

const path = 'https://test.invalid/dev/stats/history/';
const ms = (date, time = '00:00:00') => Date.parse(date + 'T' + time + '+09:00');
const now = ms('2026-12-23', '14:15:16');
const midnight = ms('2026-12-23');
const options = (query = '', at = now) => parseHistory(path + '?' + query, at);
const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');

function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(source('../community-schema.sql') + '\n' + source('../identity-schema.sql'));
  sql.exec(
    "INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES ('merged','現プレイヤー','merged',0,0); INSERT INTO player_aliases VALUES('first','merged');",
  );
  const insert = sql.prepare('INSERT INTO community_events VALUES (?,?,?,?,?,?,?,?)');
  let seq = 0;
  function add(when, player = 'guest', name = 'テスト', game = 'kyudo', action = 'start', id = String(++seq)) {
    insert.run(id, player, name, '🎯|classic', game, action, action === 'start' ? 10 : 25, when);
  }
  const queries = [];
  function prepare(text, params = []) {
    assert.match(text, /^SELECT /);
    const read = () => {
      queries.push({ text, params });
      return sql
        .prepare(text)
        .all(...params)
        .map((record) => ({ ...record }));
    };
    return {
      bind: (...values) => prepare(text, values),
      first: async () => read()[0] ?? null,
      all: async () => ({ results: read() }),
    };
  }
  const DB = { prepare, batch: (qs) => Promise.all(qs.map((q) => q.all())) };
  const read = (query = '', previous, at = now) => readHistory(DB, options(query, at), at, previous);
  return {
    add,
    queries,
    DB,
    read,
    plan: ({ text, params }) =>
      sql
        .prepare('EXPLAIN QUERY PLAN ' + text)
        .all(...params)
        .map((x) => x.detail)
        .join('\n'),
  };
}

test('JST boundaries include the whole end date and start weeks on Monday', () => {
  assert.equal(options().since, midnight);
  assert.equal(options('period=yesterday').until, midnight);
  assert.equal(options('period=week').since, ms('2026-12-21'));
  assert.equal(options('period=month').since, ms('2026-12-01'));
  assert.equal(options('period=all').since, null);
  assert.equal(options('period=custom').since, midnight);
  const sunday = ms('2027-01-04') - 1;
  assert.equal(options('period=week', sunday).since, ms('2026-12-28'));
  assert.equal(options('period=week', sunday + 1).since, sunday + 1);
  assert.equal(options('period=month', sunday).since, ms('2027-01-01'));
  const dates = options('period=today&from=2026-12-10&to=2026-12-12');
  assert.equal(dates.period, 'custom');
  assert.equal(dates.since, ms('2026-12-10'));
  assert.equal(dates.until, ms('2026-12-13'));
  assert.equal(options('period=month&to=2026-11-30').since, null);
  assert.equal(options('from=2026-10-10').until, now + 1);
  assert.equal(options('to=2030-01-01').until, now + 1);
  assert.equal(options('from=2024-02-29').error, '');
  for (const bad of ['from=2025-02-29', 'from=2026-02-30', 'to=invalid', 'from=2026-10-11&to=2026-10-10']) {
    assert.ok(options(bad).error, bad);
  }
});

test('search by current or historical names, correct alias totals and exact preset/date boundaries', async (t) => {
  const { add, read } = fixture(t);
  add(midnight - 86400000, 'former', '前日A');
  add(midnight - 1, 'former', '前日B');
  add(midnight, 'first', '以前の名前', 'sector-09');
  add(now, 'merged', 'もう一つの名前', 'sector-09', 'clear');
  add(now - 1, 'other', 'Another');
  add(now + 1, 'other', '未来');
  assert.deepEqual((await read()).stats, { n: 3, starts: 2, clears: 1, players: 2 });
  const report = await read('name=現プレイヤー');
  assert.deepEqual(report.stats, { n: 2, starts: 1, clears: 1, players: 1 });
  assert.equal(report.items[0].action, 'clear');
  assert.equal(report.items[1].name, '現プレイヤー');
  assert.equal(report.items[1].recorded_name, '以前の名前');
  assert.equal((await read('name=以前')).stats.n, 1);
  assert.equal((await read('name=another')).stats.n, 1);
  assert.equal((await read('game=sector-09&action=start')).stats.n, 1);
  assert.equal((await read('period=all')).stats.n, 5);
  assert.equal((await read('period=yesterday')).stats.n, 2);
  assert.equal((await read('period=today&from=2026-12-22&to=2026-12-22')).stats.n, 2);
  assert.equal((await read('to=2026-12-21')).stats.n, 0);
  assert.deepEqual((await read('game=missing')).stats, { n: 0, starts: 0, clears: 0, players: 0 });
  const field = "%' OR 1=1 -- ";
  assert.equal((await read(new URLSearchParams({ game: field }))).stats.n, 0);
  assert.equal((await read(new URLSearchParams({ name: field }))).stats.n, 0);
});

test('bounded, stable pages and all five sorts, even for ties and invalid input', async (t) => {
  const { read, add } = fixture(t);
  for (let i = 1; i <= 55; i++)
    add(
      midnight + i,
      'u' + i,
      'User ' + String(56 - i).padStart(2, '0'),
      i === 2 ? 'darts' : 'shogi',
      i === 3 ? 'clear' : 'start',
    );
  const first = await read('size=25');
  assert.equal(first.pages, 3);
  assert.equal(first.items.length, 25);
  assert.equal(first.items[0].name, 'User 01');
  assert.equal((await read('size=25&page=2')).items[0].name, 'User 26');
  assert.equal((await read('size=25&page=10000')).items.length, 5);
  assert.equal((await read('sort=old')).items[0].name, 'User 55');
  assert.equal((await read('sort=game')).items[0].game, 'darts');
  assert.equal((await read('sort=xp')).items[0].xp, 25);
  assert.equal((await read('sort=name')).items[0].name, 'User 01');
  const unusual = options('sort=__proto__&period=constructor&page=Infinity&action=null&size=-2');
  assert.equal(unusual.filters.sort, 'new');
  assert.equal(unusual.filters.action, '');
  assert.equal(unusual.period, 'today');
  assert.equal(unusual.page, 1);
  assert.equal(unusual.size, 50);
  add(now, 'g', 'tie-a', 'kyudo', 'start', 'a');
  add(now, 'g', 'tie-b', 'kyudo', 'start', 'b');
  assert.deepEqual(
    (await read()).items.slice(0, 2).map((x) => x.name),
    ['tie-b', 'tie-a'],
  );
});

test('unchanged poll touches only the time index, revalidates ties, new events and JST rollover', async (t) => {
  const { read, add, queries, plan } = fixture(t);
  const empty = await read();
  assert.equal(empty.stats.n, 0);
  assert.equal(await read('', empty.version), null);
  add(now - 20);
  queries.length = 0;
  const full = await read();
  assert.equal(queries.length, 3);
  assert.match(plan(queries[0]), /USING COVERING INDEX community_by_time/);
  assert.match(plan(queries[1]), /SEARCH c USING INDEX community_by_time/);
  assert.match(plan(queries[2]), /SEARCH c USING INDEX community_by_time/);
  assert.doesNotMatch(queries[1].text, /player_profiles/);
  queries.length = 0;
  assert.equal(await read('', full.version), null);
  assert.equal(queries.length, 1);
  assert.doesNotMatch(queries[0].text, /player|name|avatar|game|JOIN/);
  add(now - 20);
  const changed = await read('', full.version);
  assert.equal(changed.stats.n, 2);
  add(now - 1);
  const latest = await read('', changed.version);
  assert.equal(latest.stats.n, 3);
  assert.ok(await read('', latest.version, now + 300000));
  const before = await read('', null, midnight + 86400000 - 1);
  assert.equal((await read('', before.version, midnight + 86400000)).stats.n, 0);
  assert.ok(await read('', 'corrupt'));
});

const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const ui = {
  H: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  GAMES: {},
  esc,
  fmt: String,
  av: esc,
  safeName: (s) => (s.includes('<') ? '非公開ユーザー' : s),
  badge: esc,
  box: (title, value) => title + value,
  kpi: (label, value) => label + value,
  empty: esc,
  opts: (list) => list.map(([key, label]) => esc(key) + esc(label)).join('|'),
  shell: (req, mode, title, description, body) =>
    new Response(body, { headers: { ...ui.H, 'Content-Type': 'text/html; charset=utf-8' } }),
  filterBox: (_path, _p, _from, _to, fields) => fields,
};
const view = (DB, params = '', init) => historyView(new Request(path + '?' + params, init), { DB }, ui);

test('page view distinguishes legitimate empty, invalid, unavailable, and login-independent cache validation', async (t) => {
  const { DB, add, queries } = fixture(t);
  const method = await view(DB, '', { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('Allow'), 'GET, HEAD');
  const bad = await view(DB, 'from=bad');
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /日付を確認/);
  assert.equal(queries.length, 0);
  const empty = await view(DB);
  assert.equal(empty.status, 200);
  assert.match(await empty.text(), /該当する履歴はありません/);
  const head = await view(DB, '', { method: 'HEAD' });
  assert.equal(head.body, null);
  assert.equal(head.status, 200);
  for (const r of [method, bad, empty, head]) {
    assert.match(r.headers.get('Cache-Control'), /private, no-store/);
    assert.match(r.headers.get('X-Robots-Tag'), /noindex/);
  }
  add(Date.now() - 1, 'only-a-private-id', '<malformed>', '__proto__');
  const response = await view(DB, 'period=all');
  const body = await response.text();
  assert.match(body, /非公開ユーザー/);
  assert.match(body, /__proto__/);
  assert.doesNotMatch(body, /only-a-private-id|<malformed>|\[object Object\]/);
  const version = body.match(/data-version="([^"]+)"/)[1];
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const fresh = await view(DB, 'period=all', { headers: { 'X-Asobi-History': version } });
  assert.equal(fresh.status, 204);
  assert.equal(fresh.body, null);
  assert.equal((await view(DB, 'period=all')).status, 200);
  const markup = '<img src=fake>';
  const filtered = await view(DB, new URLSearchParams({ name: markup, game: markup }));
  assert.doesNotMatch(await filtered.text(), /<img/);
});

test('D1 quota cause, retry at 09:00 JST and a transient outage return distinct private 503s', async (t) => {
  const time = ms('2027-01-01', '08:59:30');
  t.mock.method(Date, 'now', () => time);
  const log = t.mock.method(console, 'error', () => {});
  const detail = new Error("Your account has exceeded D1's free tier daily row read limit.");
  const cause = new Error('D1_ERROR: synthetic context', { cause: detail });
  const unavailable = (e) => ({
    prepare() {
      throw e;
    },
  });
  assert.ok(isDailyLimit(cause));
  assert.ok(isDailyLimit('Exceeded the daily write limit'));
  assert.ok(!isDailyLimit(new Error('Query exceeded timeout')));
  const quota = await view(unavailable(cause));
  assert.equal(quota.status, 503);
  assert.equal(quota.headers.get('Retry-After'), '30');
  assert.match(quota.headers.get('Cache-Control'), /no-store/);
  const quotaBody = await quota.text();
  assert.match(quotaBody, /data-state="limit"/);
  assert.match(quotaBody, /1月1日 午前9時/);
  assert.doesNotMatch(quotaBody, /D1_ERROR|synthetic context|該当する履歴はありません/);
  assert.equal(log.mock.calls.length, 0);
  const failure = await view(unavailable(new Error('private query detail')));
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get('Retry-After'), '60');
  const errorBody = await failure.text();
  assert.match(errorBody, /data-state="retry"/);
  assert.doesNotMatch(errorBody, /private query detail|本日のデータベース利用上限|該当する履歴はありません/);
  assert.equal(log.mock.calls.length, 1);
  assert.doesNotMatch(String(log.mock.calls[0].arguments), /private query detail/);
});

test('injection refuses stale or ambiguous modules and preserves the existing client on other views', () => {
  const example = [
    'const preserved=42;',
    'export async function history(req,env){',
    " const q='SELECT id FROM community_events';return shell(req,'history',q);",
    '}',
    'export function overview(){return preserved;}',
    'export function liveScript(){return new Response("\\n(()=>{globalThis.ran++})();")}',
    '',
  ].join('\n');
  const built = mountHistory(example);
  assert.match(built, /import .*play-history.mjs/);
  assert.equal(built.includes('SELECT id FROM community_events'), false);
  assert.ok(built.includes('export function overview(){return preserved;}'));
  for (const unexpected of [
    built,
    example + example,
    example.replace('FROM community_events', 'FROM unrelated'),
    example.replace('function liveScript', 'function other'),
  ]) {
    assert.throws(() => mountHistory(unexpected));
  }
  const code =
    JSON.parse(built.match(/liveScript\(\)\{return new Response\((".*")\+/)[1]) + '\n(()=>{globalThis.ran++})();';
  for (const page of ['live', 'overview', 'history']) {
    const context = { ran: 0, document: { body: { dataset: { page } }, getElementById: () => null } };
    runInNewContext(code, context);
    assert.equal(context.ran, page === 'history' ? 0 : 1);
  }
});

test('the DEV selector covers the full catalog, retaining the original Sector 01 event key', async () => {
  const { default: catalog } = await import('../../home-catalog.js');
  assert.deepEqual(
    HISTORY_GAMES,
    Object.fromEntries(catalog.games.map(({ id, title }) => [id === 'sector-01' ? 'sector-09' : id, title])),
  );
});
