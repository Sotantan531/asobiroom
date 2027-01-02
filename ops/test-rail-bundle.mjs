// Verify that the private Worker returns the exact build assets, no real traffic.
// node ops/test-rail-bundle.mjs <bundle.mjs> <git revision> [local staging folder] [private audio folder]
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { bank, tripleBank, choose } from '../treasure-rail/quiz.mjs'
const [bundle, rev, target, previewAudio] = process.argv.slice(2)
const worker = (await import(pathToFileURL(bundle))).default
const files = JSON.parse(fs.readFileSync(bundle, 'utf8').split('\n')[1].slice('const files='.length, -1))
const base = 'https://rail-assets.invalid'
const overrides = new Map()
if (previewAudio) {
  overrides.set('/score.js', 'ops/rail-preview/score.js')
  for (const name of ['expedition.mp3', 'roll.mp3']) {
    overrides.set('/' + name, path.join(previewAudio, name))
  }
  for (const name of overrides.keys()) assert(files[name], name)
}
// No orphan art or missing comparison cards, including the SVG diagrams.
const expectedArt = new Set()
for (const row of [...bank, ...tripleBank].flat()) {
  for (const src of choose([row]).images || []) {
    const key = new URL(src, base).pathname
    expectedArt.add(key)
    assert(files[key], row.id + ' ' + src)
  }
}
assert.deepEqual(new Set(Object.keys(files).filter((name) => name.startsWith('/answers/'))), expectedArt)
for (const name of ['/timbering.js', '/comparisons.mjs', '/ui/correct.svg', '/ui/logo-three.webp', '/triples.mjs', '/choices.mjs']) {
  assert(files[name], name)
}
for (const name of ['/ui/correct.webp', '/win.mp3']) {
  assert.equal((await worker.fetch(new Request(base + name))).status, 404, name)
}
for (const name of Object.keys(files)) {
  assert(/^\/[a-z0-9._/-]+$/i.test(name) && !name.includes('..'))
  const res = await worker.fetch(new Request(base + name))
  assert(res.ok, name)
  assert.equal(res.headers.get('X-Preview-Build'), rev)
  assert.match(res.headers.get('Cache-Control'), /no-store/)
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
  const data = Buffer.from(await res.arrayBuffer())
  const local = name === '/asobi-runtime.js'
    ? 'asobi-runtime.js'
    : name.startsWith('/vendor/')
      ? 'billiards' + name
      : 'treasure-rail' + name
  const ref = fs.readFileSync(overrides.get(name) ?? local)
  const content = name.endsWith('.js')
    ? Buffer.from(ref.toString().replaceAll('../billiards/vendor/', './vendor/'))
    : name.endsWith('.html')
      ? Buffer.from(
          ref
            .toString()
            .replace('../asobi-runtime.js', './asobi-runtime.js')
            .replace(
              '</head>',
              '<script data-game="treasure-rail" src="/dev/refresh/next/core/start.js"></script></head>',
            ),
        )
      : ref
  assert(data.equals(content), name)
  if (target) {
    const file = path.join(target, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, data)
  }
}
for (const req of [
  new Request('https://example.invalid/'),
  new Request(base + '/api/player'),
  new Request(base, { method: 'POST' }),
]) {
  assert.equal((await worker.fetch(req)).status, 404)
}
const root = await worker.fetch(new Request(base))
const html = await root.text()
assert(html.includes('<title>2択ラッシュ | asobiroom DEV</title>'))
assert(html.includes('alt="2択ラッシュ"'))
assert(html.includes('alt="3択ラッシュ"') && html.includes('id="middle"'))
assert(html.includes('<img src="./ui/correct.svg" alt="正解"'))
assert(html.includes('id="explanation" role="status"'))
assert(!html.includes('トロッコアドベンチャー'))
assert.equal((await worker.fetch(new Request(base + '/express/'))).status, 404)
assert(!Object.keys(files).some((n) => n.startsWith('/express/')))
assert.equal((await worker.fetch(new Request(base, { method: 'HEAD' }))).body, null)
console.log(Object.keys(files).length, 'items ok, HEAD, root, denial, private/no-store/noindex')
