// Exercise the actual ranking handler against local SQLite, without Workers
// credentials or network requests. Check indexing, tie order and row changes
// independently of the CPU speed of the test host.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ranks } from './ranks.mjs'
import { Run } from '../../ore-sushi/rules.js'

test('20,000 local bests: top twenty, ties, rank, and no repeat write for unchanged bests', async () => {
  const sql = new DatabaseSync(':memory:')
  sql.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))
  sql.exec(`WITH RECURSIVE cases(i) AS (
    SELECT 1 UNION ALL SELECT i+1 FROM cases WHERE i<20000
  )
  INSERT INTO sushi_dev_best(period, board, player, name, fish, score, created)
  SELECT 0,-1,printf('test-%05d',i),printf('皿%05d',i),i%6,1+(i-1)/100,i FROM cases`)
  const changes = []
  const adapter = {
    prepare(query) {
      const stmt = sql.prepare(query)
      return {
        bind: (...args) => ({
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        }),
      }
    },
    batch(commands) {
      assert.equal(commands.length, 5)
      const before = sql.prepare('SELECT total_changes() AS n').get().n
      const results = commands.map((command) => command.all())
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
  assert.deepEqual(changes, [4, 0])
  const { rows } = await (await request('?period=all&fish=-1')).json()
  assert.equal(rows.length, 20)
  assert(rows.every((entry, i) => entry.score === 200 && entry.name === '皿' + (19901 + i)))
  const weekly = await (await request('?period=week&fish=0')).json()
  assert.deepEqual(weekly.rows, [{ name: '検査', score: 28, fish: 0 }])
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM sushi_dev_best').get().n, 20004)
  sql.close()
})
