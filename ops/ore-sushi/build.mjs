// node ops/ore-sushi/build.mjs <empty output directory> [validated git SHA]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
const out = resolve(process.argv[2])
const revision = process.argv[3] || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
if (!/^[\da-f]{40}$/.test(revision)) throw Error('Bad revision')
const root = fileURLToPath(new URL('../../', import.meta.url))
const file = (name) => readFileSync(resolve(root, name))
const content = (name) => file(name).toString()
mkdirSync(out, { recursive: true })
if (readdirSync(out).length) throw Error('Use an empty build directory')
const mimes = {
  '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}
const assets = {}
function add(name, input) {
  const mime = mimes[extname(name)]
  if (!mime) throw Error(name)
  let data = file(input)
  if (mime.startsWith('text'))
    data = Buffer.from(
      data
        .toString()
        .replaceAll('../billiards/vendor/', './vendor/')
        .replaceAll('../icon-192.png', './icon-192.png')
        .replaceAll('../asobi-theme.js', './asobi-theme.js'),
    )
  assets['/' + name] = [mime, data.toString('base64')]
}
for (const item of readdirSync(resolve(root, 'ore-sushi'), { recursive: true, withFileTypes: true })) {
  if (item.isFile()) {
    const name = resolve(item.parentPath, item.name).slice(resolve(root, 'ore-sushi').length + 1)
    add(name, 'ore-sushi/' + name)
  }
}
for (const name of ['three.module.min.js', 'three.core.min.js'])
  add('vendor/' + name, 'billiards/vendor/' + name)
add('icon-192.png', 'icon-192.png')
add('asobi-theme.js', 'asobi-theme.js')
const modules = {
  'worker.mjs': content('ops/ore-sushi/worker.mjs').replace('__REVISION__', revision),
  'rules.mjs': content('ore-sushi/rules.js'),
  'ranks.mjs': content('ops/ore-sushi/ranks.mjs').replace('../../ore-sushi/rules.js', './rules.mjs'),
  'assets.mjs': 'export default ' + JSON.stringify(assets),
}
for (const [name, body] of Object.entries(modules)) writeFileSync(resolve(out, name), body)
console.log('DEV', revision, Object.keys(assets).length, 'files')
