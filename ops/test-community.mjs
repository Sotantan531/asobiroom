// node ops/test-community.mjs (Node 22.13+). No network or persistent database.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import {play, start as beginSolo} from '../yacht/test/roll-fixture.mjs';
import worker from './stats-worker.mjs';

const origin = 'https://asobiroom.net';
const api = 'https://stats.example/api/';
const now = Date.parse('2026-12-17T10:00:00+09:00');
const unsafeNames = ['<script>', 'https://example.com', 'name@example.com', '死ね', '09012345678', '\u200bhidden', 'ｗｗｗ．例.jp'];
const guest = () => ({ playerId: randomUUID(), sessionToken: randomBytes(32).toString('hex') });
const start = { name: 'そうた', avatar: '🐳|ocean', game: 'darts', action: 'start' };

function fixture(t) {
  t.mock.method(Date, 'now', () => now);
  const YACHT_ROLL_KEY = randomUUID();
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  // The activity table predates the repository's additive D1 schemas.
  sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER)');
  for (const file of ['community-schema.sql', 'identity-schema.sql', 'sports-schema.sql', 'dev-usage-schema.sql']) {
    sql.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
  }

  // Adapt D1's result envelopes only. SQLite executes every Worker statement.
  const DB = {
    prepare(text) {
      const stmt = sql.prepare(text);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        first() { return stmt.get(...args) ?? null; },
        all() { return { results: stmt.all(...args) }; },
        run() { return { success: true, meta: stmt.run(...args) }; },
      };
    },
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const result = statements.map(stmt => stmt.run());
        sql.exec('COMMIT');
        return result;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };

  function send(url, options = {}, source = origin) {
    const headers = new Headers(options.headers);
    if (source) headers.set('Origin', source);
    return worker.fetch(new Request(url, { ...options, headers }), { DB, YACHT_ROLL_KEY });
  }
  async function request(route, data, status = 200, source = origin) {
    const options = data === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    };
    const response = await send(api + route, options, source);
    assert.equal(response.status, status, route);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), status === 403 ? null : source || origin);
    return response.json();
  }
  return { sql, send, request };
}

test('community validates submissions, counts each event once and publishes starts only', async t => {
  const { sql, request } = fixture(t);
  const owner = guest();
  const event = { ...start, ...owner, id: randomUUID() };
  for (const source of [null, 'https://not-allowed.example']) {
    await request('community', event, 403, source);
  }
  for (const name of unsafeNames) await request('community', { ...event, name }, 400);
  for (const fields of [{ xp: 100 }, { role: 'admin' }, { avatar: '🐳|invalid' }, { game: 'visit' }, { action: 'win' }]) {
    await request('community', { ...event, ...fields }, 400);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM community_events').get().n, 0);
  await request('player', { ...owner, action: 'sync', name: start.name, avatar: '🐳', frame: 'ocean' });
  assert.deepEqual(await request('community', event), { saved: true, xp: 10 });
  assert.deepEqual(await request('community', event), { saved: true, duplicate: true, xp: 10 });
  assert.deepEqual(await request('community', { ...event, ...guest() }, 409), { error: 'event_conflict' });
  const clear = { ...event, id: randomUUID(), action: 'clear' };
  assert.deepEqual(await request('community', clear), { saved: true, xp: 25 });
  assert.deepEqual(await request('community', clear), { saved: true, duplicate: true, xp: 25 });
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM community_events').get().n, 2);

  // Exact public shapes prevent accidental exposure of IDs, credentials or saved progress.
  const profile = { name: start.name, avatar: start.avatar, role: 'player' };
  assert.deepEqual(await request('community?period=week'), {
    period: 'week',
    leaderboard: [{ ...profile, xp: 35 }],
    feed: [{ ...profile, game: 'darts', action: 'start', created: now }],
  });
  await request('community?period=bad', undefined, 400);
  const activity = { id: randomUUID(), kind: 'darts' };
  await request('activity', activity);
  await request('activity', activity);
  assert.equal((await request('activity', undefined, 200, null)).games.darts, 1);
});

test('JST periods, linked historical scores and moderation without rewriting existing rows', async t => {
  const { sql, request } = fixture(t);
  const owner = guest();
  const oldId = randomUUID();
  await request('player', { ...owner, name: '旧名' });
  sql.prepare('INSERT INTO player_aliases(alias_id,player_id) VALUES(?,?)').run(oldId, owner.playerId);
  const insert = sql.prepare(
    'INSERT INTO community_events(id,player_id,name,avatar,game,action,xp,created) VALUES(?,?,?,?,?,?,?,?)',
  );
  const month = Date.parse('2026-12-01T00:00:00+09:00');
  const week = Date.parse('2026-12-14T00:00:00+09:00');
  for (const created of [month - 1, month, week - 1, week]) {
    insert.run(randomUUID(), oldId, '旧名', '🐣', 'darts', 'start', 10, created);
  }
  const legacy = randomUUID();
  insert.run(randomUUID(), legacy, 'www.example.jp', '🐣', 'bowling', 'start', 10, now - 1);
  insert.run(randomUUID(), legacy, 'www.example.jp', '🐣', 'bowling', 'clear', 25, now);
  const existing = () => sql.prepare('SELECT * FROM community_events WHERE player_id IN (?,?) ORDER BY id').all(oldId, legacy);
  const before = existing();
  await request('community', { ...start, ...owner, id: randomUUID() });
  await request('player', { ...owner, action: 'rename', name: '新しい名前', avatar: '🐈', frame: 'mint' });
  const hidden = { name: '非公開ユーザー', avatar: '🐣|classic', role: 'player', xp: 35 };
  for (const [period, xp] of [['week', 20], ['month', 40], ['all', 50]]) {
    const result = await request('community?period=' + period);
    const current = { name: '新しい名前', avatar: '🐈|mint', role: 'player', xp };
    assert.deepEqual(result.leaderboard, xp > 35 ? [current, hidden] : [hidden, current]);
    // Changing the XP period must not filter the live feed.
    assert.deepEqual(result.feed.map(row => row.created), [now, now - 1, week, week - 1, month, month - 1]);
    assert.deepEqual(result.feed.map(row => row.name), [current.name, hidden.name, ...Array(4).fill(current.name)]);
    assert.ok(result.feed.every(row => row.action === 'start'));
    assert.ok(!JSON.stringify(result).includes('www.example.jp'));
  }
  assert.deepEqual(existing(), before);
});

const playerSource = readFileSync(new URL('../asobi-player.js', import.meta.url), 'utf8');
const queueKey = 'asobiroom-community-pending-v1';
const publishKey = 'asobiroom-community-publish-v1';
function storage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
  };
}

// Each VM runs the shipped player script. Pass the same localStorage to simulate
// tabs on one device. Browser requests go directly to the in-process Worker.
function browser({ send }, localStorage = storage(), privacy = { globalPrivacyControl: true }, path='/darts/', clock=performance) {
  const events = new EventTarget();
  const traffic = [];
  const connection = { onLine: true, ...privacy };
  const sandbox = {
    crypto: webcrypto, location: new URL(path, origin), navigator: connection,
    localStorage, sessionStorage: storage(), document: new EventTarget(),
    Date, URL, performance: clock, AbortController, AbortSignal, CustomEvent, setTimeout, clearTimeout,
    setInterval() {}, // No background polling between test cases.
    addEventListener: events.addEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    asobiApi: path => new URL(path, api).href,
    async fetch(url, options) {
      if (!connection.onLine) throw new TypeError('offline');
      const route = new URL(url).pathname;
      const call = { route, data: options.body && JSON.parse(options.body) };
      traffic.push(call);
      const response = await send(url, options);
      call.status = response.status;
      if (connection.loseReply && route === '/api/community' && options.method === 'POST') {
        connection.loseReply = false;
        throw new TypeError('connection lost after commit');
      }
      return response;
    },
  };
  sandbox.window = sandbox;
  runInNewContext(playerSource, sandbox, { filename: 'asobi-player.js' });
  const activity = readFileSync(new URL('../asobi-activity.js', import.meta.url), 'utf8');
  runInNewContext(activity, sandbox, { filename: 'asobi-activity.js' });
  return {
    sandbox, activity: sandbox.asobiActivity, player: sandbox.asobiPlayer, connection, traffic, localStorage,
    pending: () => JSON.parse(localStorage.getItem(queueKey) || '[]'),
    storageEvent: key => events.dispatchEvent(Object.assign(new Event('storage'), { key })),
  };
}

test('publication is on by default, opt-out clears queued events across tabs and survives reload', async t => {
  const db = fixture(t);
  const tab = browser(db);
  const player = tab.player;
  await player.ready();
  const initial = player.get();
  assert.match(initial.name, /^ゲスト[a-z0-9]{4}$/);
  assert.ok(player.isPublicNameAllowed(start.name));
  assert.equal(player.update({ name: 'https://unwanted.example' }), false);
  for (const name of unsafeNames) {
    assert.equal(player.publicName(name), '非公開ユーザー');
    await assert.rejects(player.updateName(name), /16文字以内/);
  }
  assert.equal(player.get().name, initial.name);
  await player.updateName(start.name);
  assert.equal(player.publishCommunity(), true);
  const other = browser(db, tab.localStorage);
  await other.player.ready();
  tab.connection.onLine = false;
  other.connection.onLine = false;
  player.record('darts');
  assert.equal(tab.pending().length, 1);
  assert.equal(player.get().xp, 10);
  assert.equal(player.missions()[0].current, 1);
  assert.equal(player.claim('first'), true);
  assert.equal(player.claim('first'), false);
  await assert.rejects(player.ready(), /offline/);
  assert.equal(player.get().xp, 25);
  assert.equal(player.achievements()[0].earned, true);

  // Explicitly enable in the first tab to exercise invalidation of its local override.
  player.setCommunityPublish(true);
  other.storageEvent('asobiroom-player-v1');
  assert.equal(other.player.setCommunityPublish(false), false);
  tab.storageEvent(publishKey);
  assert.equal(player.publishCommunity(), false);
  assert.deepEqual(tab.pending(), []);
  player.record('zero-dive');
  player.record('zero-dive', 'clear');
  assert.deepEqual(tab.pending(), []);
  tab.connection.onLine = true;
  await player.flush();
  assert.ok(!tab.traffic.some(call => call.route === '/api/community'));

  const reload = browser(db, tab.localStorage);
  const saved = await reload.player.ready();
  assert.equal(saved.id, initial.id);
  assert.equal(saved.name, start.name);
  assert.equal(saved.xp, 60);
  assert.equal(saved.starts, 2);
  assert.equal(saved.clears, 1);
  assert.equal(reload.player.claim('first'), false);
  assert.equal(reload.player.publishCommunity(), false);
  assert.equal(reload.player.setCommunityPublish(true), true);
  await reload.player.flush();
  assert.deepEqual(await reload.player.community(), { period: 'week', leaderboard: [], feed: [] });
  reload.connection.onLine = false;
  reload.player.record('darts', 'start', true);
  assert.deepEqual(reload.pending(), [], 'local-only plays never enter the public queue');
  reload.player.record('zero-dive');
  assert.equal(reload.pending().length, 1);
  // Opting out while identity sync is in flight must stop the subsequent POST.
  reload.connection.onLine = true;
  const flushing = reload.player.flush();
  reload.player.setCommunityPublish(false);
  await flushing;
  assert.ok(!reload.traffic.some(call => call.route === '/api/community' && call.data));
  assert.deepEqual(reload.pending(), []);
  assert.equal(tab.localStorage.getItem(publishKey), 'off');
});

test('offline records retain IDs through a lost reply, and private XP stays separate from public XP', async t => {
  const db = fixture(t);
  const tab = browser(db);
  const p = tab.player;
  await p.ready();
  await p.updateName(start.name);
  tab.connection.onLine = false;
  p.record('darts');
  p.record('darts', 'clear');
  assert.ok(p.claim('first'));
  await assert.rejects(p.ready(), /offline/);
  const queued = tab.pending();
  assert.equal(queued.length, 2);
  assert.ok(queued.every(row => !('sessionToken' in row)));
  tab.connection.onLine = true;
  tab.connection.loseReply = true;
  await p.flush();
  assert.deepEqual(tab.pending(), queued);
  assert.equal(db.sql.prepare('SELECT COUNT(*) n FROM community_events').get().n, 1);
  await p.flush();
  assert.deepEqual(tab.pending(), []);
  const posts = tab.traffic.filter(call => call.route === '/api/community');
  assert.deepEqual(posts.map(call => call.data.id), [queued[0].id, queued[0].id, queued[1].id]);
  assert.ok(posts.every(call => call.status === 200));
  p.setCommunityPublish(false);
  p.record('bowling');
  await p.ready();
  assert.equal(p.get().xp, 60);
  const published = await p.community();
  assert.deepEqual(published.leaderboard, [{ name: start.name, avatar: '🐣|classic', role: 'player', xp: 35 }]);
  assert.deepEqual(published.feed.map(row => [row.game, row.action]), [['darts', 'start']]);
});

test('profile recovery preserves progress, rotates the session and keeps the same game ranking', async t => {
  const db = fixture(t);
  const original = browser(db);
  const p = original.player;
  await p.ready();
  await p.updateName('プレイヤーＡ');
  for (const name of ['プレイヤー a', 'sotantan']) {
    assert.deepEqual(await db.request('player', { ...guest(), name, action: 'rename' }, 409), { error: 'name_taken' });
  }
  p.setCommunityPublish(false);
  p.record('bowling');
  assert.ok(p.claim('first'));
  const old = p.credentials();
  const first = await p.createBackup();
  const latest = await p.createBackup();
  const session = db.sql.prepare('SELECT * FROM player_sessions WHERE player_id=?').get(old.playerId);
  assert.match(session.session_hash, /^[a-f0-9]{64}$/);
  assert.notEqual(session.session_hash, old.sessionToken);
  assert.match(session.recovery_hash, /^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(session).includes(latest.key));

  // Per-game rankings are independent of the device's community opt-out.
  const board = 'bowling-standard-v1';
  const result = {
    id: randomUUID(), ...old, board, publish: true, mode: 'ranked', weight: 13, oil: 'house',
    assist: false, bumpers: false, name: '別の名前', frames: Array(10).fill([5, 0]), score: 50,
  };
  await db.request('sports-ranks', { ...result, publish: false }, 400);
  await db.request('sports-ranks', { ...result, score: 300 }, 400);
  assert.deepEqual(await db.request('sports-ranks', result), { saved: true });
  assert.deepEqual(await db.request('sports-ranks', result), { saved: true, duplicate: true });
  const ranking = () => db.request('sports-ranks?board=' + board);
  assert.deepEqual(await ranking(), [{ name: 'プレイヤーA', score: 50, hrs: 0, maxDistance: 0, created: now, role: 'player' }]);

  const next = browser(db).player;
  await next.ready();
  await assert.rejects(next.restoreBackup(first.key), /使用済み/);
  const restored = await next.restoreBackup(latest.key);
  assert.equal(restored.id, old.playerId);
  assert.notEqual(next.credentials().sessionToken, old.sessionToken);
  assert.equal(restored.xp, 25);
  assert.equal(restored.games.bowling, 1);
  assert.equal(next.claim('first'), false);
  assert.equal(next.publishCommunity(), true, 'community setting stays on the original device');
  await assert.rejects(next.restoreBackup(latest.key), /使用済み/);

  // Assert the expected rejection logs as well as the HTTP and client outcomes.
  const logs = [];
  t.mock.method(console, 'error', line => logs.push(JSON.parse(line)));
  await assert.rejects(p.ready(), /ログアウト/);
  assert.equal(p.get().loggedOut, true);
  await db.request('community', { ...start, ...old, id: randomUUID() }, 401);
  await db.request('sports-ranks', { ...result, id: randomUUID() }, 401);
  assert.deepEqual(logs, ['/api/player', '/api/community', '/api/sports-ranks'].map(path => ({
    message: 'asobiroom stats request failed', path, error: 'session_revoked',
  })));
  assert.deepEqual(await next.community(), { period: 'week', leaderboard: [], feed: [] });
  await next.updateName('引継ぎ後');
  assert.equal((await ranking())[0].name, '引継ぎ後');
  const perfect = [...Array(9).fill([10]), [10, 10, 10]];
  await db.request('sports-ranks', { ...result, ...next.credentials(), id: randomUUID(), frames: perfect, score: 300 });
  await db.request('sports-ranks', { ...result, ...next.credentials(), id: randomUUID() });
  assert.deepEqual(await ranking(), [{ name: '引継ぎ後', score: 300, hrs: 0, maxDistance: 0, created: now, role: 'player' }]);
});

test('anonymous measurements exclude profile data and respect browser and site opt-outs', async t => {
  const db = fixture(t);
  for (const setting of ['enabled', 'site', 'DNT', 'GPC']) {
    const local = storage();
    local.setItem(publishKey, 'off');
    if (setting === 'site') local.setItem('asobiroom-analytics-optout', '1');
    const { player, traffic } = browser(db, local, {
      doNotTrack: setting === 'DNT' ? '1' : '0', globalPrivacyControl: setting === 'GPC',
    });
    await player.ready();
    player.record('darts');
    await player.ready();
    const usage = traffic.filter(call => call.route !== '/api/player');
    if (setting !== 'enabled') {
      assert.deepEqual(usage, [], setting);
      assert.equal(local.getItem('asobiroom-analytics-browser'), null);
      continue;
    }
    const browserId = local.getItem('asobiroom-analytics-browser');
    assert.ok(browserId && browserId !== player.get().id);
    assert.deepEqual(new Set(usage.map(call => call.route)), new Set(['/api/analytics-event', '/api/presence', '/api/dev-telemetry']));
    for (const { data, status } of usage) {
      assert.equal(status, 200);
      assert.equal(data.browserId, browserId);
      for (const value of [player.get().id, player.get().name, player.credentials().sessionToken]) {
        assert.ok(!JSON.stringify(data).includes(value));
      }
    }
  }
  assert.equal(db.sql.prepare("SELECT COUNT(*) n FROM dev_usage_events WHERE kind='play' AND game='darts'").get().n, 1);
  assert.equal(db.sql.prepare('SELECT COUNT(*) n FROM community_events').get().n, 0);
});


for (const [id,title] of [['sector-03','隔離区画03｜無音倉庫'], ['yacht','ヨット']])
test(id + ' shares profile, feed and usage without awarding a clear for abandonment', async t => {
  const db = fixture(t);
  let elapsed = 50;
  const clock = { now: () => elapsed };
  const { player, activity, traffic, localStorage, pending } = browser(db, storage(), {}, '/'+id+'/', clock);
  async function settled() {
    // Session validation uses Web Crypto on a separate thread.
    for (let attempt = 0; attempt < 1000; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2));
      if (!pending().length && traffic.every(call => call.status)) return;
    }
    assert.fail('In-memory requests did not settle');
  }
  await player.ready();
  assert.equal(player.GAMES[id].name, title);
  assert.equal(player.GAMES[id].href, '/'+id+'/');
  for (const [end, seconds] of [['end', 8], ['clear', 47]]) {
    activity.play(id);
    await settled();
    assert.equal(db.sql.prepare('SELECT playing FROM dev_presence WHERE game=?').get(id).playing, 1);
    elapsed += seconds * 1000;
    player.record(id, end);
    await settled();
    assert.equal(db.sql.prepare('SELECT playing FROM dev_presence WHERE game=?').get(id).playing, 0);
    if (end === 'end') {
      assert.equal(player.get().clears, 0);
      assert.equal(player.get().xp, 10);
    }
    elapsed += 5000; // Time spent on the result screen must not count.
  }
  assert.equal(player.get().games[id], 2);
  assert.equal(player.get().clears, 1);
  assert.equal(player.get().xp, 45);
  assert.equal(JSON.parse(localStorage.getItem('asobiroom.catalog.recent.v1'))[id], now);
  const { feed, leaderboard } = await player.community();
  assert.deepEqual(feed.map(row => [row.game, row.action]), [[id, 'start'], [id, 'start']]);
  assert.equal(leaderboard[0].xp, 45);
  assert.equal((await activity.summary()).games[id], 2);
  assert.equal((await db.request('popularity')).periods.today.games[id], 2);
  const events = traffic.filter(row => row.route === '/api/dev-telemetry');
  assert.ok(events.every(row => row.data.game === id));
  assert.deepEqual(events.map(row => row.data.kind), ['page','start','play_duration','start','clear','play_duration']);
  assert.deepEqual(events.filter(row => row.data.kind === 'play_duration').map(row => row.data.value), [8, 47]);
  assert.ok(traffic.every(row => row.status === 200));
});

test('Yacht solo ranks use one authenticated best, reject malformed cards and redact private data', async t => {
  const {sql,request} = fixture(t);
  const owner = guest(), other = guest();
  const board = 'yacht-solo-v1';
  const ranks = () => request('sports-ranks?board=' + board);
  const hands = Array.from({length:12}, (_,i) => [i,[1,2,3,4,5]]);
  const entry = {id:randomUUID(), ...owner, name:'偽の申告名', board, mode:'solo', hands, score:75, publish:true};
  await request('player', {...owner, name:'マリン'});
  await request('player', {...other, name:'ヨット'});
  assert.deepEqual(await ranks(), []);
  for (const invalid of [
    {score:76}, {score:'75'}, {score:326}, {mode:'cpu'}, {publish:false}, {sessionToken:null},
    {hands:hands.slice(1)}, {hands:hands.with(1,hands[0])}, {hands:hands.with(1,[12,hands[1][1]])},
    {hands:hands.with(1,['1',hands[1][1]])}, {hands:hands.with(1,[1,[2]])},
    ...[0,7,2.5,'2',null].map(v=>({hands:hands.with(1,[1,[v,2,3,4,5]])})),
  ]) await request('sports-ranks', {...entry,...invalid}, 400);
  assert.deepEqual(await ranks(), []);
  await request('sports-ranks', entry, 400); // hands alone never qualify
  async function game(person) {
    const req = {...beginSolo(person.playerId), ...person, publish:true, name:entry.name};
    return play(await request('sports-ranks', req),req,1);
  }
  const [low, mid, best] = (await Promise.all([game(owner),game(owner),game(owner)])).sort((a,b)=>a.score-b.score);
  const second = await game(other);
  for (const invalid of [{...low,...other}, {...low,id:randomUUID()}, {...low,score:low.score+1}])
    await request('sports-ranks', invalid, 400);
  await request('sports-ranks', {...low,sessionToken:other.sessionToken}, 401);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sports_attempts').get().n, 0);
  assert.deepEqual(await request('sports-ranks', low), {saved:true});
  assert.deepEqual(await request('sports-ranks', low), {saved:true,duplicate:true});
  const clash = {...beginSolo(other.playerId,low.id), ...other, publish:true, name:entry.name};
  await request('sports-ranks', await play(await request('sports-ranks',clash),clash,1), 409);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sports_attempts').get().n, 1);
  assert.equal((await ranks())[0].name, 'マリン');
  for (const row of [second,best,mid]) await request('sports-ranks', row);
  await request('player', {...owner, action:'rename', name:'新しい名前'});
  const result = (name,score) => ({name,score,hrs:0,maxDistance:0,created:now,role:'player'});
  const expected = [result('新しい名前',best.score),result('ヨット',second.score)];
  assert.deepEqual(await ranks(), expected.sort((a,b)=>b.score-a.score || (owner.playerId < other.playerId ? 1 : -1)));
  const stored = sql.prepare('SELECT data_json FROM sports_attempts').all();
  assert.equal(stored.length, 4);
  assert.ok(stored.every(row=>!/hands|sessionToken|proof|draws|turns/.test(row.data_json)));
  assert.deepEqual(await request('sports-ranks?board=bowling-standard-v1'), []);
});

test('Yacht historical best survives a valid lower match, forged replay, expired ticket and daily limit',async t=>{
  const {sql,request} = fixture(t);
  const owner = guest();
  const name = '先輩';
  await request('player',{...owner,name});
  const init = {...beginSolo(owner.playerId), ...owner, name, publish:true};
  sql.prepare('INSERT INTO sports_bests VALUES(?,?,?,?,?,?,?)').run(init.board,owner.playerId,name,325,0,0,now-1000);
  const ranks = ()=>request('sports-ranks?board='+init.board);
  const before = await ranks();
  assert.equal(before[0].score,325);
  const ticket = await request('sports-ranks',init);
  const row = await play(ticket,init);
  const copy = structuredClone(row);
  copy.proof.turns[0][0][3] ^= 1;
  await request('sports-ranks',copy,400);
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_attempts').get().n,0);
  await request('sports-ranks',row);
  const later = {...init,id:randomUUID()};
  const more = await play(await request('sports-ranks',later),later,1);
  const insert = sql.prepare('INSERT INTO sports_attempts VALUES(?,?,?,?,?)');
  for(let i=0;i<99;i++)insert.run(randomUUID(),owner.playerId,init.board,'{}',now-1);
  await request('sports-ranks',more,429);
  assert.deepEqual(await request('sports-ranks',row),{saved:true,duplicate:true});
  const clock=t.mock.method(Date,'now',()=>now+86400001);
  await request('sports-ranks',more,400);
  clock.mock.restore();
  assert.deepEqual(await ranks(),before);
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_attempts').get().n,100);
});

test('a slow Yacht opening can still obtain its v3 ticket without a second start', async t => {
  const db = fixture(t);
  const {sandbox,player,traffic} = browser(db);
  await player.ready();
  const {setTimeout: delay} = await import('node:timers/promises');
  const send = sandbox.fetch;
  sandbox.fetch = async (url, options) => {
    if (new URL(url).pathname === '/api/sports-ranks') {
      // The first board render can delay delivery beyond the old 2.5s cutoff.
      await delay(3000, undefined, {signal: options.signal});
    }
    return send(url, options);
  };
  const src = readFileSync(new URL('../sports-ranking.js', import.meta.url), 'utf8');
  const startYacht = runInNewContext(src.replace(/^export /gm,'')+'\n;startYacht',sandbox);
  const id = randomUUID();
  const ticket = await startYacht(id, 3);
  assert.equal(ticket.v, 3);
  const starts = traffic.filter(x => x.route === '/api/sports-ranks');
  assert.equal(starts.length, 1);
  assert.equal(starts[0].data.id, id);
  assert.equal(starts[0].data.physics, 3);
});

test('Yacht uploads survive offline play and stop on opt-out, leaving bowling enabled', async t => {
  const db = fixture(t);
  const {sandbox,player,connection,traffic,localStorage} = browser(db);
  await player.ready();
  const adapter = readFileSync(new URL('../sports-ranking.js',import.meta.url),'utf8');
  const {submitSports,flushSports,getSportsRankings,pendingCount} = runInNewContext(
    adapter.replace(/^export /gm,'')+'\n;({submitSports,flushSports,getSportsRankings,pendingCount})',
    sandbox, {filename:'sports-ranking.js'});
  const board = 'yacht-solo-v1';
  const init = beginSolo(player.get().id);
  const ticket = await db.request('sports-ranks',{...init,...player.credentials(),name:player.get().name,publish:true});
  const record = await play(ticket,init,1);
  connection.onLine = false;
  assert.equal((await submitSports(record)).queued, true);
  assert.equal((await submitSports(record)).queued, true);
  assert.equal(pendingCount(), 1);
  assert.ok(!localStorage.getItem('asobiroom-yacht-pending-v1').includes('sessionToken'));
  await assert.rejects(getSportsRankings(board), /offline/);
  connection.onLine = true;
  await flushSports();
  assert.equal(pendingCount(), 0);
  assert.equal((await getSportsRankings(board))[0].name, player.get().name);
  await assert.rejects(submitSports({...record,id:randomUUID(),score:999}), /登録/);
  connection.onLine = false;
  await submitSports({...record,id:randomUUID()});
  const bowling = {id:randomUUID(), board:'bowling-standard-v1', mode:'ranked', weight:13, oil:'house',
    assist:false,bumpers:false,frames:Array(10).fill([5,0]),score:50};
  await submitSports(bowling);
  assert.equal(pendingCount(), 2);
  connection.onLine = true;
  const sending = flushSports();
  player.setCommunityPublish(false);
  await sending;
  assert.equal((await submitSports({...record,id:randomUUID()})).private, true);
  assert.equal(pendingCount(), 0);
  assert.equal((await getSportsRankings(bowling.board))[0].score, 50);
  assert.equal(traffic.filter(call => call.data?.board===board && call.status===200).length,1);
});

test('Yacht cutover retains the unsigned local best and sends the next signed score once',async t=>{
  const db=fixture(t);
  const {sandbox,player,connection,traffic,localStorage}=browser(db);
  await player.ready();
  const id=player.get().id;
  const bestKey='asobiroom.yacht.v1.soloBest.'+id;
  const queue='asobiroom-yacht-pending-v1';
  const legacy={id:randomUUID(),board:'yacht-solo-v1',mode:'solo',playerId:id,score:205};
  localStorage.setItem(bestKey,'183');
  localStorage.setItem(queue,JSON.stringify([legacy]));
  connection.onLine=false;
  const src=readFileSync(new URL('../sports-ranking.js',import.meta.url),'utf8');
  const api=runInNewContext(src.replace(/^export /gm,'')+'\n;({startYacht,submitSports,flushSports,pendingCount})',sandbox);
  const req=beginSolo(id);
  await assert.rejects(api.startYacht(req.id),/local/);
  connection.onLine=true;
  const ticket=await api.startYacht(req.id);
  const signed=await play(ticket,req,1);
  const saved=await api.submitSports(signed);
  assert.equal(saved.queued,false);
  assert.equal(localStorage.getItem(bestKey),'205');
  assert.equal(api.pendingCount(),0);
  assert.deepEqual(traffic.filter(x=>x.route==='/api/sports-ranks').map(x=>x.data.id),[req.id,req.id]);
  assert.equal(db.sql.prepare('SELECT score FROM sports_bests').get().score,signed.score);
  localStorage.setItem(queue,JSON.stringify([{...legacy,score:10}]));
  await api.flushSports();
  assert.equal(localStorage.getItem(bestKey),'205');
  assert.equal(api.pendingCount(),0);
  player.setCommunityPublish(false);
  await assert.rejects(api.startYacht(randomUUID()),/local/);
});
