import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { patchPortal, rollPortal } from './portal.mjs'
const build = resolve(process.argv[2])
const worker = (await import(pathToFileURL(build + '/worker.mjs'))).default
const data = (await import(pathToFileURL(build + '/assets.mjs'))).default
for (const clip of ['march', 'dining', 'reactions']) {
  assert.equal(data['/' + clip + '.mp3']?.[0], 'audio/mpeg')
  assert(data['/' + clip + '.mp3'][1].length > 1024)
}
const request = (path, host = 'ore-sushi.invalid', headers) =>
  worker.fetch(new Request('https://' + host + path, { headers }), {})
assert.equal((await request('/', 'external.invalid')).status, 404)
assert.equal((await request('/unknown')).status, 404)
let raw = 0,
  compressed = 0
for (const [name, [mime, encoded]] of Object.entries(data)) {
  const res = await request(name)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Content-Type'), mime)
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
  assert.match(res.headers.get('X-Preview-Build'), /^[0-9a-f]{40}$/)
  const file = Buffer.from(await res.arrayBuffer())
  assert.equal(file.toString('base64'), encoded)
  raw += file.length
  compressed += Math.min(file.length, gzipSync(file).length)
  if (name.endsWith('.js') && !name.startsWith('/vendor/')) {
    for (const [, relative] of file
      .toString()
      .matchAll(/(?:from\s*|import\(\s*|new URL\(\s*)['"](\.\.?\/[^'"]+)['"]/g)) {
      assert(Object.hasOwn(data, new URL(relative, 'https://ore-sushi.invalid' + name).pathname), relative)
    }
  }
}
console.log({ raw, compressed, workerGzip: gzipSync(readFileSync(build + '/assets.mjs')).length })
const src = `import {devTracker} from './dev-progress.mjs'
const portalOnly = [
];
function tile(id){if(id==='brain-lift')return 'original'}
function test(){if(!ok)return page('login');if(u.hostname===RENEWAL_HOST && (p==='/dev/brain-lift'))return;}`
const patched = patchPortal(src, 'a'.repeat(40))
assert(patched.indexOf('if(!ok)') < patched.indexOf('env.ORE_SUSHI'))
assert.equal(patched.match(/data-id="ore-sushi"/g).length, 1)
assert.throws(() => patchPortal(patched, 'a'.repeat(40)))
assert.throws(() => patchPortal(src.replace('if(!ok)', 'if(unknown)'), 'a'.repeat(40)))
assert(patched.includes("if(id==='brain-lift')return 'original'"))
console.log('DEV package checks passed')

// Run the generated branch in a minimal authenticated router. The mock records
// the stripped request before passing it into the real, host-gated worker.
const revision = (await request('/')).headers.get('X-Preview-Build')
const template = `// import {devTracker}
const portalOnly = [
];
function tile(id,title,label,escape){if(id==='brain-lift')return 'previous'}
function page(){return new Response('login',{status:401})}
const RENEWAL_HOST='test.invalid',headers={}
const devTracker='const ids=[];evalAll(true)'
return {
  portalOnly,tile,
  async fetch(req,env,ok){
    const u=new URL(req.url),p=u.pathname
    if(!ok)return page('login');
    if(u.hostname===RENEWAL_HOST && (p==='/dev/brain-lift'))return new Response('other game')
    return new Response(null,{status:404})
  }
}`
const router = Function(patchPortal(template, revision))()
const seen = []
const env = {
  ORE_SUSHI: {
    fetch: async (url, init) => {
      seen.push({ url, init })
      if (url.includes('/ranks')) return new Response('{}', { headers: { 'X-Preview-Build': revision } })
      return worker.fetch(new Request(url, init), {})
    },
  },
}
const go = (path, init = {}, ok = true) =>
  router.fetch(new Request('https://test.invalid/dev/' + path, init), env, ok)
const tile = router.tile('ore-sushi', '俺は回転寿司。', '3D', (s) => s)
assert.equal(router.portalOnly[0].devStatus, 'dev')
assert.equal(router.portalOnly[0].href, '/dev/ore-sushi/')
assert(tile.includes('href="/dev/ore-sushi/"') && tile.includes('covers/tile.webp'))
assert.equal(await (await go('brain-lift')).text(), 'other game')
for (const p of ['ore-sushi/', 'ore-sushi/ranks', 'ore-sushi/covers/tile.webp'])
  assert.equal((await go(p, {}, false)).status, 401)
assert.equal((await go('ore-sushi')).status, 302)
for (const path of ['ore-sushi/', 'ore-sushi/index.html', 'ore-sushi/test.js']) {
  assert.equal((await go(path, { method: 'POST' })).status, 405)
}
const payload = { method: 'POST', headers: { Origin: 'https://elsewhere.invalid' }, body: '{}' }
assert.equal((await go('ore-sushi/ranks', payload)).status, 403)
assert.equal((await go('ore-sushi/ranks/start', payload)).status, 403)
assert.equal(seen.length, 0)
const home = await go('ore-sushi/')
assert.equal(home.status, 200)
assert.match(await home.text(), /const ids=\['ore-sushi',\];evalAll\(false\)/)
const asset = await go('ore-sushi/covers/tile.webp', { method: 'HEAD' })
assert.equal(asset.status, 200)
assert.equal(asset.headers.get('Content-Type'), 'image/webp')
assert.equal(await asset.text(), '')
const cached = await go('ore-sushi/covers/tile.webp', {
  headers: { 'If-None-Match': asset.headers.get('ETag') },
})
assert.equal(cached.status, 304)
const post = await go('ore-sushi/ranks/start', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://test.invalid', Cookie: 'ignored=true' },
  body: '{}',
})
assert.equal(post.status, 200)
const { url, init } = seen.at(-1)
assert.equal(url, 'https://ore-sushi.invalid/ranks/start')
assert.equal(init.headers.get('Cookie'), null)
assert.equal(init.headers.get('Content-Type'), 'application/json')
const mismatch = await router.fetch(
  new Request('https://test.invalid/dev/ore-sushi/'),
  { ORE_SUSHI: { fetch: () => new Response('stale') } },
  true,
)
assert.equal(mismatch.status, 502)
console.log('Authenticated portal fixture passed')

const earlier = 'b'.repeat(40),
  older = 'e'.repeat(40)
const upgraded = rollPortal(rollPortal(patchPortal(template, older), older, earlier), earlier, revision)
assert(upgraded.includes('tile.webp?v=' + revision.slice(0, 12)))
const oldHint = '皿ごとジャンプ！客の手から逃げ続けろ。'
const newHint = '片側は横へ、両側はジャンプ！宇宙人も皿を狙う。'
assert(upgraded.includes(newHint))
const migrated = rollPortal(
  patchPortal(template, earlier).replace(newHint, oldHint) + '\n// ' + oldHint,
  earlier,
  revision,
)
assert.equal(migrated, upgraded + '\n// ' + oldHint)
assert(!upgraded.includes(older))
const next = Function(upgraded)()
for (const version of [revision, earlier, older, '']) {
  const result = await next.fetch(
    new Request('https://test.invalid/dev/ore-sushi/'),
    {
      ORE_SUSHI: { fetch: () => new Response('test', { headers: { 'X-Preview-Build': version } }) },
    },
    true,
  )
  assert.equal(result.status, [revision, earlier].includes(version) ? 200 : 502)
}
assert.throws(() => rollPortal(upgraded, earlier, revision))
assert.throws(() => rollPortal(upgraded, revision, revision))
assert.throws(() => rollPortal(upgraded.replace('if(!ok)', 'if(true)'), revision, earlier))
console.log('DEV version switch and single rollback target passed')
