// Optional integration test. Arguments are the local build and the directory
// containing an installed miniflare package. No Cloudflare account or network
// target is used. The simulated login is only part of this in-memory portal.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { patchPortal, rollPortal } from './portal.mjs'
import { rankSQL } from './ranks.mjs'
import { Run } from '../../ore-sushi/rules.js'

const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = require(
  require.resolve('miniflare', { paths: [resolve(process.argv[3] || '.')] }),
)
const dir = resolve(process.argv[2])
const rev = readFileSync(resolve(dir, 'worker.mjs'), 'utf8').match(/const build = '([a-f0-9]{40})'/)[1]
const prev = 'b'.repeat(40)
const portal = rollPortal(
  patchPortal(
    `// import {devTracker}
const devTracker='const ids=[];evalAll(true)'
const portalOnly = [
];
function tile(id,title,label,escape){if(id==='brain-lift')return 'other'}
function page(){return new Response('Local test session required',{status:401})}
const RENEWAL_HOST='local.invalid'
export default {
 async fetch(req,env) {
 const u=new URL(req.url),p=u.pathname,headers={},ok=req.headers.get('Cookie')==='fixture=yes'
 if(!ok)return page();
 if(u.hostname===RENEWAL_HOST && (p==='/dev/brain-lift'))return new Response('other')
 return new Response(null,{status:404})
 }
}`,
    prev,
  ),
  prev,
  rev,
)
const shared = {
  modules: true,
  compatibilityDate: '2026-11-25',
  outboundService: () => {
    throw Error('Unexpected egress')
  },
}
const opts = {
  host: '127.0.0.1',
  port: 0,
  cf: false,
  d1Persist: false,
  workers: [
    { ...shared, name: 'local-gate', script: portal, serviceBindings: { ORE_SUSHI: 'game' } },
    {
      ...shared,
      name: 'game',
      modulesRoot: dir,
      modules: ['worker.mjs', 'ranks.mjs', 'rules.mjs', 'assets.mjs'].map((name) => ({
        type: 'ESModule',
        path: resolve(dir, name),
      })),
      d1Databases: { DB: 'ore-sushi-local' },
    },
  ],
}
const mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(opts) : opts)
const base = 'https://local.invalid/dev/ore-sushi/'
const dispatch = (path, data, cookie = true, origin = 'https://local.invalid') =>
  mf.dispatchFetch(base + path, {
    headers: { Cookie: cookie ? 'fixture=yes' : '', Origin: origin, 'Content-Type': 'application/json' },
    method: data ? 'POST' : 'GET',
    ...(data ? { body: JSON.stringify(data) } : {}),
    redirect: 'manual',
  })
try {
  const db = await mf.getD1Database('DB', 'game')
  const lines = readFileSync(new URL('schema.sql', import.meta.url), 'utf8').split('\n')
  const statements = []
  let statement = ''
  for (let line of lines) {
    line = line.trim()
    if (!line || line.startsWith('--')) continue
    statement += (statement ? ' ' : '') + line
    if (line.endsWith(';') && (!statement.startsWith('CREATE TRIGGER') || line === 'END;')) {
      statements.push(db.prepare(statement))
      statement = ''
    }
  }
  assert.equal(statement, '')
  await db.batch(statements)
  console.log('Miniflare schema', statements.length, 'statements')
  const denied = await dispatch('', null, false)
  assert.equal(denied.status, 401)
  assert.equal((await dispatch('ranks/start', {}, true, 'https://other.invalid')).status, 403)
  const home = await dispatch('')
  assert.equal(home.status, 200)
  assert.equal(home.headers.get('X-Preview-Build'), rev)
  assert(home.headers.get('X-Robots-Tag').includes('noindex'))
  assert((await home.text()).includes("const ids=['ore-sushi',];evalAll(false)"))
  const tile = await dispatch('covers/tile.webp')
  assert.equal(tile.status, 200)
  assert.deepEqual(
    Buffer.from(await tile.arrayBuffer()),
    readFileSync(new URL('../../ore-sushi/covers/tile.webp', import.meta.url)),
  )
  const guest = await mf.getWorker('game')
  assert.equal((await guest.fetch('https://local.invalid/')).status, 404)
  console.log('login, cross-site rejection, revision, service binding, tile, private origin OK', rev)
  const player = crypto.randomUUID(),
    fish = 0,
    run = new Run(fish)
  while (!run.caught) run.step(0)
  const post = async () => {
    const started = await dispatch('ranks/start', { player, fish })
    assert.equal(started.status, 200)
    const { ticket } = await started.json()
    // Backdate only this ephemeral fixture's test ticket to avoid sleeping.
    await db.prepare('UPDATE sushi_dev_runs SET started=started-5000 WHERE ticket=?').bind(ticket).run()
    return { ticket, player, fish, inputs: [], score: run.score, ticks: run.ticks, name: '動作確認' }
  }
  const a = await post()
  assert.equal((await dispatch('ranks', { ...a, score: 7777 })).status, 400)
  const two = await Promise.all([dispatch('ranks', a), dispatch('ranks', a)])
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 400])
  assert.equal((await two.find((r) => r.status === 200).json()).rank, 1)
  const weekly = await (await dispatch('ranks?period=week&fish=0')).json()
  assert.deepEqual(weekly.rows, [{ name: a.name, fish, score: run.score }])
  console.log('local D1: verified submission, concurrent duplicate, weekly/sushi result OK')
  await db
    .prepare(
      `WITH RECURSIVE cases(i) AS (
 SELECT 1 UNION ALL SELECT i+1 FROM cases WHERE i<20000)
 INSERT INTO sushi_dev_best(period,board,player,name,fish,score,created)
 SELECT 0,-1,printf('test-%05d',i),'試験',0,1+(i-1)/100,i FROM cases`,
    )
    .run()
  const tie = await dispatch('ranks', await post())
  assert.equal(tie.status, 200)
  assert.equal((await tie.json()).rank, 17201)
  const top = (await (await dispatch('ranks?period=all&fish=-1')).json()).rows
  assert(top.length === 20 && top.every((row) => row.score === 200))
  const baseline = await db
    .prepare(
      'SELECT 1+COUNT(*) AS rank FROM sushi_dev_best WHERE period=0 AND board=-1 AND score>(SELECT score FROM sushi_dev_best WHERE period=0 AND board=-1 AND player=?)',
    )
    .bind(player)
    .all()
  const fast = await db.prepare(rankSQL).bind(player).all()
  assert.deepEqual(fast.results, baseline.results)
  console.log('local D1, 20,000 existing bests', fast.results[0], {
    before: baseline.meta.rows_read,
    after: fast.meta.rows_read,
  })
  assert.equal(fast.results[0].rank, 17201)
  assert(fast.meta.rows_read < baseline.meta.rows_read)
  for (const seed of [0, '13', -1, 3.5, null, 2 ** 32]) {
    assert.equal((await dispatch('ranks/start', { player, fish, seed })).status, 400)
  }
  const seeded = await dispatch('ranks/start', { player, fish, seed: 13 })
  const { ticket } = await seeded.json()
  assert.match(ticket, /:0000000d$/)
  const cat = new Run(fish, undefined, 13)
  while (!cat.caught) cat.step(0)
  assert.equal(cat.caught.move, 'cat')
  await db.prepare('UPDATE sushi_dev_runs SET started=started-5000 WHERE ticket=?').bind(ticket).run()
  const fresh = { ...a, ticket, score: cat.score, ticks: cat.ticks }
  for (const invalid of [
    { ...a, ticket },
    { ...fresh, seed: 13 },
    { ...fresh, ticket: ticket.slice(0, -1) + 'e' },
    { ...fresh, ticket: ticket.slice(0, 36) },
    { ...fresh, score: fresh.score + 1 },
  ])
    assert.equal((await dispatch('ranks', invalid)).status, 400)
  assert.equal((await dispatch('ranks', fresh)).status, 200)
  assert.equal((await dispatch('ranks', fresh)).status, 400)
  const updated = await db
    .prepare('SELECT score FROM sushi_dev_best WHERE period=0 AND board=-1 AND player=?')
    .bind(player)
    .first()
  assert.equal(updated.score, cat.score)
  console.log('local D1: route fixed by issued ticket, altered seed and stale replay rejected, PB updated')
  // Restore the exact same jump from a still-open old ticket and a newly
  // issued one. Only the old run is allowed to pass the opening reach.
  function jumped(seed, old) {
    const game = new Run(fish, undefined, seed, old)
    const first = game.events.find((e) => !e.plate)
    while (game.eta(first) > 0.29) game.step(0)
    const inputs = [game.ticks * 8 + 4]
    game.step(4)
    while (!game.caught) game.step(0)
    assert.equal(game.avoids, Number(old))
    return { player, fish, name: '空中判定', inputs, score: game.score, ticks: game.ticks }
  }
  for (const seed of [0, 6, 13]) {
    const args = { player, fish, ...(seed ? { seed } : {}) }
    assert.equal((await dispatch('ranks/start', { ...args, legacyJump: true })).status, 400)
    const current = (await (await dispatch('ranks/start', args)).json()).ticket
    assert.equal(current.slice(36), ':' + seed.toString(16).padStart(8, '0'))
    await db.prepare('UPDATE sushi_dev_runs SET started=started-10000 WHERE ticket=?').bind(current).run()
    const old = crypto.randomUUID() + (seed ? '.' + current.slice(37) : '')
    await db
      .prepare('INSERT INTO sushi_dev_runs(ticket, player, fish, started) VALUES(?,?,?,?)')
      .bind(old, player, fish, Date.now() - 10000)
      .run()
    const airborne = jumped(seed, false),
      bypass = jumped(seed, true)
    for (const wrong of [
      { ...bypass, ticket: current },
      { ...bypass, ticket: current, legacyJump: true },
      { ...bypass, ticket: current.replace(':', '.') },
      { ...airborne, ticket: old },
    ])
      assert.equal((await dispatch('ranks', wrong)).status, 400)
    for (const valid of [
      { ...airborne, ticket: current },
      { ...bypass, ticket: old },
    ]) {
      assert.equal((await dispatch('ranks', valid)).status, 200)
      assert.equal((await dispatch('ranks', valid)).status, 400)
    }
  }
  console.log('local D1: single-hand air catches, old tickets, version and duplicate rejection OK')
  console.log('workerd / D1 PASS')
} finally {
  await mf.dispose()
}
