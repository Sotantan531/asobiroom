// Exercise the actual ranking handler against local SQLite, without Workers
// credentials or network requests. Check indexing, tie order and row changes
// independently of the CPU speed of the test host.
import { memoryDb, schema } from './memory-db.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ranks, rankSQL } from './ranks.mjs'
import { Run } from '../../ore-sushi/rules.js'

test('20,000 local bests: top twenty, ties, rank, and no repeat write for unchanged bests', async () => {
  const { sql, DB } = memoryDb()
  sql.exec(`WITH RECURSIVE cases(i) AS (
    SELECT 1 UNION ALL SELECT i+1 FROM cases WHERE i<20000
  )
  INSERT INTO sushi_dev_best(period, board, player, name, fish, score, created)
  SELECT 0,-1,printf('test-%05d',i),printf('皿%05d',i),i%6,1+(i-1)/100,i FROM cases`)
  const changes = []
  const adapter = {
    ...DB,
    async batch(commands) {
      assert.equal(commands.length, 6)
      const before = sql.prepare('SELECT total_changes() AS n').get().n
      const results = await DB.batch(commands)
      changes.push(sql.prepare('SELECT total_changes() AS n').get().n - before)
      return results
    },
  }
  let now = Date.UTC(2026, 11, 31, 12, 0)
  const request = (suffix, object) =>
    ranks(
      new Request(
        'https://ore-sushi.invalid/ranks' + suffix,
        object && {
          method: 'POST',
          body: JSON.stringify(object),
          headers: { 'Content-Type': 'application/json' },
        },
      ),
      adapter,
      now,
    )
  const player = crypto.randomUUID()
  const run = new Run(0)
  while (!run.caught) run.step(0)
  assert.equal(run.score, 28)
  for (let i = 0; i < 2; i++) {
    const { ticket } = await (await request('/start', { player, fish: 0 })).json()
    now += 5000
    const response = await request('', {
      player,
      fish: 0,
      name: '検査',
      ticket,
      score: run.score,
      ticks: run.ticks,
      inputs: [],
    })
    assert.equal(response.status, 200)
    // 100 ties per score, so the 100 existing ties at 28 share rank 17,201.
    assert.equal((await response.json()).rank, 17201)
  }
  // First finish: 4 new bests, one aggregate, one consumed ticket.
  // A tie on another run only consumes its ticket.
  assert.deepEqual(changes, [6, 1])
  const bands = sql.prepare('SELECT players,points FROM sushi_dev_bands').all()
  assert.equal(bands.length, 1)
  assert.equal(bands[0].players, 20001)
  assert.equal(Object.keys(JSON.parse(bands[0].points)).length, 200)
  assert.equal(JSON.parse(bands[0].points)[28], 101)
  const { rows } = await (await request('?period=all&fish=-1')).json()
  assert.equal(rows.length, 20)
  assert(rows.every((entry, i) => entry.score === 200 && entry.name === '皿' + (19901 + i)))
  const weekly = await (await request('?period=week&fish=0')).json()
  assert.deepEqual(weekly.rows, [{ name: '検査', score: 28, fish: 0 }])
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sushi_dev_best').get().n, 20004)
  sql.close()
})

test('256-point bands stay exact across boundaries, ties, updates, removals and earlier DEV data', () => {
  const { sql } = memoryDb()
  const add = sql.prepare("INSERT INTO sushi_dev_best VALUES(0,-1,?,'検査',1,?,0)")
  const change = sql.prepare('UPDATE sushi_dev_best SET score=? WHERE player=?')
  const fast = sql.prepare(rankSQL)
  const count = sql.prepare(`SELECT 1+COUNT(*) AS rank FROM sushi_dev_best
    WHERE period=0 AND board=-1 AND score>(SELECT score FROM sushi_dev_best
    WHERE period=0 AND board=-1 AND player=?)`)
  const check = (id) => assert.equal(fast.get(id).rank, count.get(id).rank)
  const markers = [0, 1, 9, 10, 28, 255, 256, 257, 511, 512, 513, 1024, 32767, 744928, 999999]
  markers.forEach((v, i) => add.run('edge' + i, v))
  for (let i = 0; i < 2700; i++) add.run('x' + i, (i * 127) % 1029)
  markers.forEach((_, i) => check('edge' + i))
  for (let i = 0; i < 400; i++) {
    const id = 'x' + i
    change.run(markers[i % markers.length], id)
    check(id)
  }
  sql.exec("DELETE FROM sushi_dev_best WHERE player GLOB 'x2*'")
  sql.exec("UPDATE sushi_dev_best SET board=4 WHERE player GLOB 'x1*'")
  markers.forEach((_, i) => check('edge' + i))
  sql.exec("UPDATE sushi_dev_best SET board=-1 WHERE player GLOB 'x1*'")
  markers.forEach((_, i) => check('edge' + i))
  const players = sql.prepare('SELECT sum(players) AS n FROM sushi_dev_bands').get().n
  assert.equal(players, sql.prepare('SELECT count(*) AS n FROM sushi_dev_best').get().n)
  for (const { players, points } of sql.prepare('SELECT players,points FROM sushi_dev_bands').all()) {
    const values = Object.values(JSON.parse(points))
    assert(values.length <= 256 && values.every((x) => Number.isInteger(x) && x >= 0))
    assert.equal(
      values.reduce((x, y) => x + y, 0),
      players,
    )
  }
  // Simulate applying the additive section on a local pre-upgrade database.
  const before = markers.map((_, i) => count.get('edge' + i).rank)
  sql.exec('DELETE FROM sushi_dev_bands')
  for (let i = 0; i < 2; i++) {
    sql.exec(schema)
    assert.deepEqual(
      markers.map((_, i) => fast.get('edge' + i).rank),
      before,
    )
  }
  sql.close()
})

test('failed batch preserves the ticket and rolls back all four boards and rank counters', async () => {
  const { sql, DB } = memoryDb()
  const player = crypto.randomUUID()
  const run = new Run()
  while (!run.caught) run.step(0)
  const post = (db, suffix, data, now) =>
    ranks(
      new Request('https://ore-sushi.invalid/ranks' + suffix, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
      db,
      now,
    )
  const start = Date.UTC(2027, 0, 1)
  const { ticket } = await (await post(DB, '/start', { player, fish: 0 }, start)).json()
  const body = { player, fish: 0, ticket, name: '一枚', ticks: run.ticks, inputs: [], score: run.score }
  const faulty = {
    ...DB,
    batch: (commands) =>
      DB.batch([
        ...commands,
        {
          all() {
            throw Error('last statement failed')
          },
        },
      ]),
  }
  await assert.rejects(post(faulty, '', body, start + 5000), /last statement failed/)
  assert.equal(sql.prepare('SELECT finished FROM sushi_dev_runs WHERE ticket=?').get(ticket).finished, null)
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sushi_dev_best').get().n, 0)
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sushi_dev_bands').get().n, 0)
  const result = await post(DB, '', body, start + 6000)
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { rank: 1 })
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sushi_dev_best').get().n, 4)
  assert.equal(sql.prepare('SELECT players FROM sushi_dev_bands').get().players, 1)
  assert.equal((await post(DB, '', body, start + 7000)).status, 400)
  sql.close()
})
