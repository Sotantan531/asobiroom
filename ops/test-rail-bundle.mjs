// Verify that the private Worker returns the exact build assets, no real traffic.
// node ops/test-rail-bundle.mjs <bundle.mjs> <git revision> [local staging folder]
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { bank, choose } from '../treasure-rail/quiz.mjs'
const [bundle, rev, target] = process.argv.slice(2)
const worker = (await import(pathToFileURL(bundle))).default
const files = JSON.parse(fs.readFileSync(bundle, 'utf8').split('\n')[1].slice('const files='.length, -1))
const base = 'https://rail-assets.invalid'
// All deals must work without the retired art, including the text-only
// fallback for photo questions that still have a separate diagram.
for (const row of bank.flat()) {
  for (const src of choose([row]).images || []) {
    assert(files[new URL(src, base).pathname], row.id + ' ' + src)
  }
}
for (const [, name] of fs.readFileSync('treasure-rail/quiz.mjs', 'utf8').matchAll(/'([\w-]+\.svg)'/g)) {
  assert(files['/answers/' + name], name)
}
for (const name of Object.keys(files)) {
  assert(/^\/[a-z0-9._/-]+$/i.test(name) && !name.includes('..'))
  const res = await worker.fetch(new Request(base + name))
  assert(res.ok, name)
  assert.equal(res.headers.get('X-Preview-Build'), rev)
  assert.match(res.headers.get('Cache-Control'), /no-store/)
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/)
  const data = Buffer.from(await res.arrayBuffer())
  const ref = fs.readFileSync(
    name === '/asobi-runtime.js'
      ? 'asobi-runtime.js'
      : name.startsWith('/vendor/')
        ? 'billiards' + name
        : 'treasure-rail' + name,
  )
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
assert((await root.text()).includes('トロッコアドベンチャー'))
assert.equal((await worker.fetch(new Request(base + '/express/'))).status, 404)
assert(!Object.keys(files).some((n) => n.startsWith('/express/')))
assert.equal((await worker.fetch(new Request(base, { method: 'HEAD' }))).body, null)
console.log(Object.keys(files).length, 'items ok, HEAD, root, denial, private/no-store/noindex')
