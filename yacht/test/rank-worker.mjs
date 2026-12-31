// Release smoke test with local workerd, local D1 and no external services.
import { Miniflare } from 'miniflare'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { start, play } from './roll-fixture.mjs'

const ops = fileURLToPath(new URL('../../ops/', import.meta.url))
const modules = [
  'stats-worker.mjs',
  'player-identity.mjs',
  'stats-rollup-queries.mjs',
  'sports-ranks.mjs',
  'yacht-replay.mjs',
  'yacht-faces.mjs',
  'yacht-faces-v3.mjs',
]
const board = 'yacht-solo-v1'
const origin = 'https://asobiroom.net'
const auth = {
  playerId: crypto.randomUUID(),
  name: 'ローカル試験',
  publish: true,
  sessionToken: crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', ''),
}

for (const signed of [false, true])
  test('workerd / D1 offline, signing enabled = ' + signed, async (t) => {
    const mf = new Miniflare({
      host: '127.0.0.1',
      port: 0,
      compatibilityDate: '2026-08-06', // pinned local workerd ceiling
      modulesRoot: ops,
      modules: modules.map((name) => ({ type: 'ESModule', path: ops + name })),
      d1Databases: ['DB'],
      d1Persist: false,
      bindings: signed ? { YACHT_ROLL_KEY: crypto.randomUUID() + crypto.randomUUID() } : {},
      outboundService: () => new Response(null, { status: 403 }),
    })
    t.after(() => mf.dispose())
    const db = await mf.getD1Database('DB')
    for (const name of ['community-schema', 'identity-schema', 'sports-schema']) {
      const sql = readFileSync(ops + name + '.sql', 'utf8')
        .replace(/--[^\n]*/g, '')
        .replace(/\s+/g, ' ')
      for (const q of sql.split(';').filter((x) => x.trim())) await db.prepare(q).run()
    }
    const call = async (body, status = 200) => {
      const res = await mf.dispatchFetch('https://stats.invalid/api/sports-ranks?board=' + board, {
        method: body ? 'POST' : 'GET',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = await res.json()
      assert.equal(res.status, status, JSON.stringify(data))
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin)
      assert.equal(res.headers.get('cache-control'), 'no-store')
      return data
    }
    const req = { ...start(auth.playerId), ...auth }
    assert.deepEqual(await call(), [])
    if (!signed) {
      assert.deepEqual(await call(req, 503), { error: 'ranking_unavailable' })
      return
    }
    for (const physics of [2, '3', 4, null]) await call({ ...req, physics }, 400)
    const legacy = await call(req)
    const next = { ...req, id: crypto.randomUUID(), physics: 3 }
    const current = await call(next)
    assert.equal(legacy.v, 1)
    assert.equal(current.v, 3)
    // An offline tab can finish a v1 match after another tab submits v3.
    const rows = [await play(current, next, 3), await play(legacy, req, 3)]
    for (const row of rows) {
      const altered = structuredClone(row)
      altered.proof.turns[9][1][3] ^= 1
      await call(altered, 400)
      await call({ ...row, proof: undefined }, 400)
      await call({ ...row, proof: { ...row.proof, v: row.proof.v === 3 ? 1 : 3 } }, 400)
    }
    assert.deepEqual(await call(), [])
    for (const row of rows) {
      assert.deepEqual(await call(row), { saved: true })
      assert.deepEqual(await call(row), { saved: true, duplicate: true })
    }
    const top = await call()
    assert.equal(top.length, 1)
    assert.equal(top[0].score, Math.max(...rows.map((r) => r.score)))
    assert.equal(top[0].name, auth.name)
    assert.doesNotMatch(JSON.stringify(top), /proof|sessionToken|playerId|turns|draws/)
  })
