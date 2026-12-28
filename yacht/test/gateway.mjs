// Serve just the post-authentication gateway over localhost with ephemeral
// DOs. The live portal's authentication and bindings are never part of the fixture.
import { Miniflare } from 'miniflare'
import { localOptions } from '../serve.mjs'
import { yachtPreview } from '../server/gateway.mjs'
import { strict as assert } from 'node:assert'
import { WebSocket } from 'ws'
import { once } from 'node:events'
const mf = new Miniflare({
  host: '127.0.0.1',
  port: process.argv.includes('--serve') ? Number(process.env.PORT || 3390) : 0,
  workers: [
    {
      name: 'portal',
      compatibilityDate: '2026-06-01',
      modules: true,
      script: `${yachtPreview.toString()}
  export default {fetch(req,env){
   const u=new URL(req.url)
   if(!u.pathname.startsWith('/dev/yacht'))return new Response(null,{status:404})
   return yachtPreview(req,env,u,'/* mock */')
  }}`,
      serviceBindings: { YACHT_DEV: 'isolated' },
      outboundService: () => new Response(null, { status: 403 }),
    },
    { ...localOptions(), name: 'isolated' },
  ],
})
const url = (await mf.ready).origin + '/dev/yacht'
const origin = new URL(url).origin
async function check() {
  const r = await fetch(url + '/')
  assert.equal(r.status, 200)
  assert.match(r.headers.get('x-robots-tag'), /noindex/)
  assert.match(await r.text(), /data-experimental/)
  for (const [f, mime] of [
    ['main.js', 'javascript'],
    ['rapier.wasm', 'application/wasm'],
    ['covers/tile.webp', 'image/webp'],
    ['models/ivory.glb', 'model/gltf-binary'],
    ['progress.js', 'javascript'],
    ['standings', 'application/json'],
  ]) {
    const res = await fetch(url + '/' + f)
    assert.equal(res.status, 200, f)
    assert.ok(res.headers.get('content-type').includes(mime), f)
    assert.ok((await res.arrayBuffer()).byteLength)
  }
  assert.equal((await fetch(url + '/standings', { method: 'POST' })).status, 403)
  assert.equal(
    (await fetch(url + '/room/TESTTEST', { headers: { Origin: 'https://other.invalid' } })).status,
    403,
  )
  assert.equal((await fetch(url + '/other', { method: 'POST' })).status, 405)
  const ws = new WebSocket(url.replace('http:', 'ws:') + '/room/YACHTDEV', { origin })
  await once(ws, 'open')
  ws.send(JSON.stringify({ op: 'create', token: crypto.randomUUID(), name: 'テスト' }))
  assert.equal(JSON.parse((await once(ws, 'message'))[0]).seat, 0)
  ws.close()
  console.log('Gateway PASS', url)
}
try {
  await check()
} finally {
  if (!process.argv.includes('--serve')) await mf.dispose()
}
