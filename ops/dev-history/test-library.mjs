import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceEvents, deviceHistoryPanel } from './library-history.mjs';
import { createPopularityReader } from './popularity.mjs';
import { deviceProgress, mountProgress } from './progress-read.mjs';
import { mountLibrary } from './mount-library.mjs';
import catalog from '../../home-catalog.js';
const playerOnly = ['otoshidama-gacha', 'new-year-jump', 'gravity-crash', 'shogi', 'reversi', 'hanger-toss'];
const games = catalog.games.map(({ id, title }) => ({ id, title, tracked: !playerOnly.includes(id), dev: false }));
games.push(
  { id: 'example', title: '未連携の試作', dev: true, tracked: false },
  { id: 'sector-04', title: '連携済みの試作', dev: true, tracked: true },
);
const event = (game, time, action = 'start') => ({ game, time, action });
function store(seed = {}) {
  const bag = new Map(Object.entries(seed));
  return { getItem: (k) => bag.get(k) ?? null, setItem: (k, v) => bag.set(k, String(v)), bag };
}
function stubStorage(t, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
}

test('all published games and supported prototypes without double-counting a tracked action', () => {
  const tracked = games
    .filter((x) => x.tracked)
    .map((g, i) => event(g.id, i + 1))
    .reverse();
  const recent = games.map((g, i) => event(g.id === 'sector-01' ? 'sector-09' : g.id, i + 500));
  const before = JSON.stringify({ tracked, recent });
  const result = deviceEvents(games, tracked, recent);
  assert.equal(result.length, catalog.games.length + 1);
  assert.deepEqual(new Set(result.map((e) => e.game)), new Set([...catalog.games.map((x) => x.id), 'sector-04']));
  assert.ok(result.slice(0, 6).every((e) => playerOnly.includes(e.game)));
  assert.equal(result.filter((e) => e.game === 'sector-01').length, 1);
  assert.equal(JSON.stringify({ tracked, recent }), before);
});
test('actual starts / clears only, no fake starts for opens or unregistered prototypes', () => {
  const records = deviceEvents(
    games,
    [null, event('sector-09', 3000), event('kyudo', 0)],
    [
      event('shogi', 510, 'clear'),
      event('shogi', 510, 'clear'),
      event('reversi', 510),
      event('example', 560),
      event('kyudo', 3001),
      event('shogi', 510, 'open'),
      event('shogi', Number.MAX_SAFE_INTEGER),
      event('visitor', 430),
      null,
    ],
  );
  assert.deepEqual(records, [
    event('sector-01', 3000),
    event('reversi', 510),
    event('shogi', 510, 'clear'),
    event('shogi', 510, 'clear'),
  ]);
  assert.deepEqual(deviceEvents(games, null, {}), []);
});
test('device view pages through older records and does not persist or expose profile fields', (t) => {
  const playerKey = 'asobiroom-player-v1';
  const source = JSON.stringify({
    recent: [...Array.from({ length: 123 }, (_, i) => event('shogi', i + 1)), event('reversi', 234, 'clear')],
    name: 'PRIVATE_NAME',
    avatar: 'PRIVATE_AVATAR',
  });
  const saved = store({ [playerKey]: source });
  stubStorage(t, saved);
  const state = { page: 1, game: '' };
  const render = () => deviceHistoryPanel(games, [], state, String, 'back');
  const first = render();
  assert.match(first, /1〜50件 \/ 全124件/);
  assert.equal(first.match(/<time /g).length, 50);
  assert.match(first, /data-log-page="2"/);
  assert.doesNotMatch(first, /PRIVATE_/);
  state.page = 99;
  assert.match(render(), /101〜124件/);
  assert.equal(state.page, 3);
  state.game = 'reversi';
  assert.match(render(), /1〜1件 \/ 全1件/);
  assert.equal(state.page, 1);
  assert.equal(saved.getItem(playerKey), source);
  assert.equal(saved.bag.size, 1);
  saved.setItem(playerKey, 'malformed');
  assert.match(render(), /端末記録を読み込めません/);
});
test('invalid DEV history stays byte-for-byte unchanged even on automatic sync', (t) => {
  const key = 'progress',
    playerKey = 'player',
    saved = store({ player: JSON.stringify({ recent: [event('sector-09', 4), event('shogi', 5), null] }) });
  stubStorage(t, saved);
  const access = () =>
    deviceProgress(
      key,
      playerKey,
      ['kyudo', 'sector-01'],
      (id) => (id === 'sector-09' ? 'sector-01' : id),
      (k, d) => JSON.parse(saved.getItem(k)) ?? d,
      (k, v) => saved.setItem(k, JSON.stringify(v)),
    );
  for (const raw of [
    '{"games":{"kyudo":{"start":12,"clear":0}},"unlocked":{"test":100}}',
    '{"history":{},"games":{},"unlocked":{}}',
    'undefined',
    'null',
    '[null]',
  ]) {
    saved.setItem(key, raw);
    const io = access();
    const view = io.load(null);
    assert.ok(io.limited());
    assert.deepEqual(view.history, [event('sector-01', 4)]);
    if (raw.includes('kyudo')) {
      assert.equal(view.games.kyudo.start, 12);
      assert.equal(view.unlocked.test, 100);
    }
    view.history.push(event('kyudo', 11));
    io.store(view);
    assert.equal(saved.getItem(key), raw);
    assert.equal(io.load(view).history.length, 2);
  }
  const valid = { games: {}, history: [event('kyudo', 3)], unlocked: {}, untouched: 'supported' };
  saved.setItem(key, JSON.stringify(valid));
  const io = access(),
    v = io.load(null);
  assert.equal(io.limited(), false);
  assert.deepEqual(v, valid);
  io.store(v);
  assert.equal(saved.getItem(key), JSON.stringify(valid));
});
test('private storage restrictions are nonfatal', (t) => {
  const denied = () => {
    throw Error('disabled');
  };
  stubStorage(t, { getItem: denied, setItem: denied });
  const io = deviceProgress('k', 'o', [], String, () => null, denied);
  assert.deepEqual(io.load(null).history, []);
  assert.ok(io.limited());
  assert.doesNotThrow(() => io.store({}));
  assert.match(deviceHistoryPanel(games, [event('kyudo', 123)], {}, String, ''), /一射の間/);
});
const periods = ['today', 'week', 'month', 'all'];
const counts = () => ({
  unrelated: 'MUST_NOT_RETAIN',
  periods: Object.fromEntries(
    periods.map((name, i) => [
      name,
      {
        games: {
          ...Object.fromEntries(
            games.filter((g) => !g.dev).map((g) => [g.id === 'sector-01' ? 'sector-09' : g.id, i + 1]),
          ),
          other: 99,
        },
        unused: 'MUST_NOT_RETAIN',
      },
    ]),
  ),
});
test('one in-flight aggregate read, numeric published IDs only, no stale counts after JST rollover', async () => {
  let n = 0,
    time = Date.parse('2026-12-23T14:58:00Z');
  const mem = store(),
    fetch = async () => {
      n++;
      return counts();
    };
  const reader = () =>
    createPopularityReader(
      games,
      fetch,
      () => mem,
      () => time,
    );
  const read = reader();
  const [a, b] = await Promise.all([read(), read()]);
  assert.equal(n, 1);
  assert.deepEqual(a, b);
  assert.equal(a.periods.month.games['sector-01'], 3);
  const saved = [...mem.bag.values()].join('');
  assert.doesNotMatch(saved, /MUST_NOT_RETAIN|other|example|sector-09/);
  assert.equal(Object.keys(a.periods.today.games).length, catalog.games.length);
  time += 119999;
  assert.deepEqual(await reader()(), a);
  assert.equal(n, 1);
  time += 1;
  await read();
  assert.equal(n, 2);
  time += 300000;
  await read();
  assert.equal(n, 3);
  time -= 1000;
  await read();
  assert.equal(n, 4);
});
test('invalid periods, blocked sessionStorage, failures and a date change during a request', async () => {
  let time = Date.parse('2026-12-23T14:59:59Z'),
    calls = 0;
  const fetch = async () => {
    calls++;
    if (calls === 1) throw Error('offline');
    if (calls === 2) {
      const data = counts();
      data.periods.all.games.shogi = -1;
      return data;
    }
    if (calls === 3) time += 2000;
    return counts();
  };
  const read = createPopularityReader(
    games,
    fetch,
    () => {
      throw Error('forbidden');
    },
    () => time,
  );
  await assert.rejects(read(), /offline/);
  await assert.rejects(read(), /Invalid popularity/);
  await assert.rejects(read(), /Date changed/);
  assert.equal((await read()).periods.all.games.shogi, 4);
  await read();
  assert.equal(calls, 4);
});
test('refuses incompatible portal or tracker modules', () => {
  assert.throws(() => mountLibrary('export const libraryHtml = "legacy";'));
  assert.throws(() => mountProgress('export const devTracker="unknown";'));
});
