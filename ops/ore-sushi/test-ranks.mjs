// node --test ops/ore-sushi/test-ranks.mjs (Node 24). All traffic stays in
// the local Worker and SQLite. The origin header exercises the real site gate.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import worker from '../stats-worker.mjs'
import { Run } from '../../ore-sushi/rules.js'
import { memoryDb } from './memory-db.mjs'

const origin = 'https://asobiroom.net'
const monday = Date.parse('2027-01-04T00:00:00+09:00')
const player = (name) => ({
  name,
  playerId: randomUUID(),
  sessionToken: randomBytes(32).toString('hex'),
  publish: true,
})
const choice = { fish: 0, seed: 13, rice: 1, plate: 1 }
const total = 'ore-sushi-v1:all:-1'
const bands = 'ore-sushi-v1:band:'

function replay(order, stop) {
  const { fish, seed, rice, plate } = order
  const run = new Run(fish, undefined, seed, false, rice, plate)
  const inputs = []
  let held = 0
  while (!run.caught && run.laps < stop + 2) {
    const hand = run.events.find((event) => !event.plate && !event.done)
    const key =
      run.laps >= stop ? 0 : hand.pair ? (run.eta(hand) < 0.3 && !run.y ? 4 : 0) : hand.side > 0 ? 1 : 2
    if (held !== key) inputs.push(run.ticks * 8 + key)
    held = key & 3
    run.step(key)
  }
  assert.equal(run.laps, stop)
  assert.equal(run.bosses, Math.floor(stop / 4))
  return { fish, inputs, ticks: run.ticks, score: run.score }
}

function fixture(t) {
  const { DB, sql } = memoryDb()
  t.after(() => sql.close())
  let now = monday - 3600000
  const advance = (ms) => {
    now += ms
  }
  t.mock.method(Date, 'now', () => now)
  const env = { DB }
  async function send(path, body, status = 200, source = origin) {
    const headers = { 'Content-Type': 'application/json' }
    if (source) headers.Origin = source
    const req = new Request('https://stats.invalid/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: JSON.stringify(body),
    })
    const response = await worker.fetch(req, env)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    if (status) assert.equal(response.status, status, path)
    return { status: response.status, ...(await response.json()) }
  }
  const call = (suffix, ...args) => send('ore-sushi' + suffix, ...args)
  async function issue(profile, order = choice, stop = 0) {
    const { ticket } = await call('/start', { ...profile, ...order })
    const data = { ...profile, ticket, ...replay(order, stop) }
    advance(Math.ceil((data.ticks * 1000) / 120))
    return data
  }
  return { sql, env, send, call, issue, advance }
}

test('reject invalid selectors, unpublished clients and fabricated sessions before creating records', async (t) => {
  const { sql, call } = fixture(t)
  const start = { ...player('初挑戦'), ...choice }
  for (const source of [null, 'https://other.invalid']) await call('/start', start, 403, source)
  for (const change of [
    { sessionToken: '' },
    { publish: false },
    { publish: undefined },
    { name: '<script>' },
    { seed: 0 },
    { seed: 1.5 },
    { rice: 6 },
    { plate: -1 },
    { fish: 6 },
    { ticket: randomUUID() },
    { bossEvery: 5 },
    { score: 1 },
    { seed: '0'.repeat(1024) },
  ])
    await call('/start', { ...start, ...change }, 400)
  await call('/start', undefined, 405)
  await call('?period=year', undefined, 400)
  await call('?fish=6', undefined, 400)
  await call('?fish=', undefined, 400)
  assert.equal(sql.prepare('SELECT count(*) n FROM player_profiles').get().n, 0)
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_attempts').get().n, 0)
})

test('authenticated run locks route, loadout, timing and owner through the 20th-lap boss', async (t) => {
  const { sql, call, advance } = fixture(t)
  const who = player('逃げる一皿')
  const { ticket } = await call('/start', { ...who, ...choice })
  const data = { ...who, ticket, ...replay(choice, 20) }
  await call('', data, 400)
  advance(360000)
  await call('', { ...data, sessionToken: 'a'.repeat(64) }, 401)
  await call('', { ...data, ...player('別人') }, 400)
  for (const change of [
    { publish: false },
    { fish: 1 },
    { seed: 13 },
    { plate: 1 },
    { bossEvery: 4 },
    { ticket: ticket + 'a' },
    { ticket: randomUUID() },
    { ticket: ticket.slice(0, 14) + randomUUID() },
    { inputs: [0, 1] },
    { inputs: [data.ticks * 8] },
    { inputs: [] },
    { inputs: ['x'.repeat(600000)] },
    { ticks: data.ticks + 1 },
    { score: data.score - 1000 },
    { score: data.score + 1 },
  ])
    await call('', { ...data, ...change }, 400)
  const send = () => call('', { ...data, name: '偽名' }, 0)
  const replies = await Promise.all([send(), send()])
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 400])
  assert.equal(replies.find((r) => r.rank).rank, 1)
  await call('', data, 400)
  const { rows } = await call('?period=all&fish=-1')
  assert.deepEqual(rows, [{ name: who.name, score: data.score, fish: 0 }])
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_bests').get().n, 4)
  assert.equal(
    sql
      .prepare('SELECT count(*) n FROM sports_attempts WHERE data_json LIKE ?')
      .get('%' + who.sessionToken + '%').n,
    0,
  )
  const { ticket: old } = await call('/start', { ...who, ...choice })
  advance(86400001)
  await call('', { ...data, ticket: old }, 400)
})

test('profile names, per-fish records and Monday JST reset without resetting the all-time PB', async (t) => {
  const { call, issue, send, advance } = fixture(t)
  const who = player('海老')
  const first = await issue(who, choice, 4)
  await call('', first)
  advance(3600000)
  assert.deepEqual((await call('?period=week')).rows, [])
  const second = await issue(who, { ...choice, fish: 3 }, 1)
  assert.equal((await call('', second)).rank, 1)
  await send('player', {
    playerId: who.playerId,
    sessionToken: who.sessionToken,
    name: '甘海老',
    action: 'rename',
  })
  const shrimp = [{ name: '甘海老', fish: 3, score: second.score }]
  assert.deepEqual((await call('?period=week')).rows, shrimp)
  assert.deepEqual((await call('?period=week&fish=0')).rows, [])
  assert.deepEqual((await call('?period=all&fish=3')).rows, shrimp)
  assert.deepEqual((await call('?period=all')).rows, [{ name: '甘海老', fish: 0, score: first.score }])
  const third = await issue(who, { ...choice, fish: 3 }, 8)
  assert.equal((await call('', third)).rank, 1)
  assert.deepEqual((await call('?period=all')).rows, [{ name: '甘海老', fish: 3, score: third.score }])
})

test('20k players, equal scores and PB changes use indexed counters, with no repeat PB writes', async (t) => {
  const { sql, env, call, issue } = fixture(t)
  const who = player('常連客')
  sql
    .prepare(
      `WITH RECURSIVE cases(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM cases WHERE i<20000)
    INSERT INTO sports_bests(board,player_id,name,score,created)
    SELECT ?,printf('case-%05d',i),printf('皿%05d',i),1+(i-1)/100,i FROM cases`,
    )
    .run(total)
  sql
    .prepare(
      `INSERT INTO sports_attempts(id,player_id,board,data_json,created)
    SELECT ?||'00000000',?,?,json_object('n',sum(n),'points',json_group_object(score,n)),0
    FROM (SELECT score,count(*) n FROM sports_bests WHERE board=? GROUP BY score)`,
    )
    .run(bands, bands, bands, total)
  const original = env.DB.prepare
  const plans = []
  env.DB.prepare = (text) => {
    if (/AS rank|LIMIT 20/.test(text))
      plans.push(
        sql
          .prepare('EXPLAIN QUERY PLAN ' + text)
          .all()
          .map((r) => r.detail)
          .join(' '),
      )
    return original(text)
  }
  const count = sql.prepare('SELECT total_changes() n')
  const changes = []
  for (const laps of [0, 0, 1, 4, 0]) {
    const entry = await issue(who, choice, laps)
    const before = count.get().n
    const { rank } = await call('', entry)
    changes.push(count.get().n - before)
    const reference = sql
      .prepare(
        `SELECT 1+count(*) n FROM sports_bests WHERE board=?
      AND score>(SELECT score FROM sports_bests WHERE board=? AND player_id=?)`,
      )
      .get(total, total, who.playerId).n
    assert.equal(rank, reference)
    const frequencies = sql.prepare('SELECT data_json FROM sports_attempts WHERE board=?').all(bands)
    const players = frequencies.reduce((n, row) => n + JSON.parse(row.data_json).n, 0)
    assert.equal(players, 20001)
    assert.equal((await call('')).rows.length, 20)
  }
  assert.deepEqual(changes, [6, 1, 7, 7, 1])
  assert(plans.some((plan) => plan.includes('sports_bests_order')))
  assert(plans.some((plan) => plan.includes('id>? AND id<?')))
  assert(plans.every((plan) => !/(SCAN (?:sports|s\b|mine\b)|USE TEMP B-TREE)/.test(plan)))
})

test('a failed batch leaves the ticket retryable and no partial PB or counter changes', async (t) => {
  const { sql, call, issue } = fixture(t)
  const entry = await issue(player('巻き戻し'))
  sql.exec(`CREATE TEMP TRIGGER fail_weak BEFORE INSERT ON sports_bests
    WHEN NEW.board LIKE 'ore-sushi-v1:week:%' BEGIN SELECT RAISE(ABORT,'busy'); END;`)
  await call('', entry, 500)
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_bests').get().n, 0)
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_attempts WHERE board=?').get(bands).n, 0)
  sql.exec('DROP TRIGGER fail_weak')
  assert.equal((await call('', entry)).rank, 1)
})

test('Sushi and sports have separate IDs, leaderboards and submission quotas', async (t) => {
  const { sql, call, issue, send, advance } = fixture(t)
  const who = player('球技も好き')
  const start = { ...who, ...choice }
  const run = await issue(who)
  await call('', run)
  for (let i = 1; i < 120; i++) await call('/start', start)
  await call('/start', start, 429)
  const board = 'bowling-standard-v1'
  const bowling = {
    ...who,
    board,
    mode: 'ranked',
    weight: 13,
    oil: 'house',
    assist: false,
    bumpers: false,
    frames: Array.from({ length: 10 }, () => [0, 0]),
    score: 0,
  }
  await send('sports-ranks', { ...bowling, id: randomUUID() })
  const games = await send('sports-ranks?board=' + board)
  assert.equal(games[0].score, 0)
  assert.equal(games[1], undefined)
  await send('sports-ranks?board=' + total, undefined, 400)
  await send('sports-ranks', { ...bowling, id: randomUUID(), board: total }, 400)
  const fill = sql.prepare("INSERT INTO sports_attempts VALUES (?,?,?,'{}',?)")
  for (let i = 1; i < 100; i++) fill.run(randomUUID(), who.playerId, board, Date.now())
  await send('sports-ranks', { ...bowling, id: randomUUID() }, 429)
  advance(3600001)
  await call('/start', start)
  assert.equal((await call('')).rows.length, 1)
})

test('one start for activity, popularity and community, including existing optimized rollups', async (t) => {
  const { sql, env, send } = fixture(t)
  const event = { id: randomUUID(), kind: 'ore-sushi' }
  for (const optimized of [false, true]) {
    if (optimized) {
      sql.exec(readFileSync(new URL('../stats-rollups-v1.sql', import.meta.url), 'utf8'))
      env.STATS_ROLLUPS_V1 = '1'
    }
    await send('activity', event)
    await send('activity', event)
    assert.equal((await send('activity')).games['ore-sushi'], 1)
    assert.equal((await send('popularity')).periods.all.games['ore-sushi'], 1)
  }
  const { playerId, sessionToken, name } = player('寿司職人')
  const body = {
    id: randomUUID(),
    playerId,
    sessionToken,
    name,
    avatar: '🐣|classic',
    game: 'ore-sushi',
    action: 'start',
  }
  await send('community', body)
  await send('community', body)
  assert.equal(sql.prepare("SELECT count(*) n FROM community_events WHERE game='ore-sushi'").get().n, 1)
})

test('tied PBs share a rank, with the earlier player listed first regardless of fish', async (t) => {
  const { call, issue } = fixture(t)
  const salmon = player('先客')
  const tuna = player('後客')
  const a = await issue(salmon, choice)
  assert.equal((await call('', a)).rank, 1)
  const b = await issue(tuna, { ...choice, fish: 5 })
  assert.equal(a.score, b.score)
  assert.equal((await call('', b)).rank, 1)
  assert.deepEqual(
    (await call('')).rows.map(({ name }) => name),
    [salmon.name, tuna.name],
  )
})

test('session rotation immediately before the transaction cancels every write', async (t) => {
  const { call, issue, sql, env } = fixture(t)
  const data = await issue(player('端末変更'))
  const batch = env.DB.batch
  env.DB.batch = (commands) => {
    sql
      .prepare('UPDATE player_sessions SET session_hash=? WHERE player_id=?')
      .run('0'.repeat(64), data.playerId)
    return batch(commands)
  }
  await call('', data, 400)
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_bests').get().n, 0)
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_attempts WHERE board=?').get(bands).n, 0)
  assert.equal(sql.prepare("SELECT count(*) n FROM sports_attempts WHERE data_json='null'").get().n, 0)
})

test('bounded expiry touches only old tickets and stale weekly boards from this game', async (t) => {
  const { call, issue, advance, sql } = fixture(t)
  const who = player('お会計')
  const stale = await issue(who)
  await call('', stale)
  advance(2 * 86400000)
  const fresh = await issue(who)
  await call('', fresh)
  const board = 'bowling-standard-v1'
  const attempt = randomUUID()
  sql.prepare("INSERT INTO sports_attempts VALUES (?,?,?,'{}',1)").run(attempt, who.playerId, board)
  sql.prepare('INSERT INTO sports_bests VALUES (?,?,?,?,0,0,1)').run(board, who.playerId, who.name, 100)
  t.mock.method(crypto, 'randomUUID', () => '0' + randomUUID().slice(1))
  await call('/start', { ...who, ...choice })
  const row = sql.prepare('SELECT id FROM sports_attempts WHERE id=?')
  assert.equal(row.get('ore-sushi-v1:run:' + stale.ticket), undefined)
  assert(row.get('ore-sushi-v1:run:' + fresh.ticket))
  assert(row.get(attempt))
  assert.equal(
    sql.prepare("SELECT count(*) n FROM sports_bests WHERE board LIKE 'ore-sushi-v1:week:%'").get().n,
    2,
  )
  assert.equal(sql.prepare('SELECT count(*) n FROM sports_bests WHERE board=?').get(board).n, 1)
  assert.equal((await call('')).rows.length, 1)
})
