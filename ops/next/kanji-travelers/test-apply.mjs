// Pristine tree under root/kanji-travelers and the existing Three.js under
// root/kanji-travelers-common/billiards/vendor. No Workers or remote calls.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pack, sha } from '../assets.mjs'
import { materialize } from '../portal/overlay.mjs'
import { build } from '../build.mjs'
import { apply } from './apply.mjs'

const id = 'kanji-travelers'
const [root, target] = process.argv.slice(2)
if (!root || !target) throw Error('Expected source snapshot root and new scratch output path')
process.env.NEXT_EXTRA_ROOT = resolve(root)
const original = materialize(id, root)
assert.equal(Object.keys(original).length, 19)

const entry = id + '/index.html'
const guards = [
  entry,
  ...['game.js', 'render.js', 'world.js', 'landmarks.js', 'records.js', 'questions.mjs'].map(
    (k) => id + '/' + k,
  ),
]
for (const key of [...guards, id + '/whale.js', id + '/voyages.js']) {
  for (const mutate of [
    (o) => {
      delete o[key]
    },
    (o) => {
      o[key] = (o[key] ?? '') + '// Concurrent work'
    },
  ]) {
    const tentative = { ...original }
    mutate(tentative)
    if (!Object.hasOwn(original, key) && !Object.hasOwn(tentative, key)) continue
    const clone = { ...tentative }
    assert.throws(() => apply(tentative))
    assert.deepEqual(tentative, clone)
  }
}
const changed = { ...original }
assert.equal(apply(changed), undefined)
const clone = { ...changed }
assert.throws(() => apply(changed))
assert.deepEqual(changed, clone)
const shared = await build({}, [id])
const delta = Object.fromEntries(Object.entries(shared).filter(([k]) => k.startsWith('next/' + id + '/')))
const full = { ...original }
for (const [name, src] of Object.entries(delta)) {
  const key = name.slice(5)
  if (key !== entry) assert.equal(changed[key], src)
  assert.equal(typeof src, 'string')
  assert.match(key, /^kanji-travelers\/[\w-]+\.(?:js|mjs|css|html)$/)
  assert.notEqual(src, original[key])
  full[key] = src
}
assert.equal(Object.keys(full).length, Object.keys(changed).length)
assert.equal(
  full[id + '/world.js']
    .replace(', nextCourse=course)', ')')
    .replace('if (nextCourse!=null) preloadWorld(nextCourse, level + 1)', 'preloadWorld(course, level + 1)'),
  original[id + '/world.js'],
)
const html = full[entry]
assert.ok(
  html.includes('src="/dev/refresh/next/core/start.js"') && html.includes('name="robots" content="noindex'),
)
assert.equal(html.split('data-game="' + id + '"').length, 2)
for (const [key, text] of Object.entries(full)) {
  if (!/\.m?js$/.test(key)) continue
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: text,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, key + '\n' + result.stderr)
  assert.ok(!text.includes('../billiards/vendor/'))
  for (const [, path] of text.matchAll(/(?:from\s*|import\()['"]\.\/([\w/-]+\.m?js)['"]/g)) {
    if (path.startsWith('vendor/')) continue
    assert.ok(Object.hasOwn(full, id + '/' + path), key + ' → ' + path)
  }
}
for (const key of [
  'audio.js',
  'reading.js',
  'rules.mjs',
  'models.js',
  'encounters.js',
  'questions.mjs',
  'flight.mjs',
])
  assert.equal(full[id + '/' + key], original[id + '/' + key], key)
const manifest = Object.fromEntries(
  Object.entries(delta).map(([key, source]) => [key, { bytes: Buffer.byteLength(source), sha: sha(source) }]),
)
const body = pack(delta, '0'.repeat(40))
mkdirSync(target)
const emit = (key, data) => writeFileSync(join(target, key), data, { flag: 'wx' })
emit('delta.json', JSON.stringify(manifest, null, 2))
emit('original.json', JSON.stringify(original))
emit('candidate.json', JSON.stringify({ ...shared, ...full }))
const output = join(target, 'modules')
mkdirSync(output)
for (const [key, data] of Object.entries(full))
  if (/\.m?js$/.test(key)) {
    writeFileSync(join(output, key.slice(id.length + 1)), data, { flag: 'wx' })
  }
mkdirSync(join(output, 'vendor'))
for (const file of ['three.module.min.js', 'three.core.min.js']) {
  writeFileSync(
    join(output, 'vendor', file),
    readFileSync(join(root, id + '-common/billiards/vendor', file)),
    { flag: 'wx' },
  )
}
const bytes = (input) => Object.values(input).reduce((s, v) => s + Buffer.byteLength(v), 0)
console.log('PASS', {
  original: bytes(original),
  candidate: bytes(full),
  updated: Object.keys(delta).length,
  rawPatch: bytes(delta),
  assetWorkerTestGzip: body.bytes,
  entry: sha(html),
})
