// The portal loader checks the complete ab82630 manifest. Validate the
// gameplay sources, encounter and area hooks once more here so a
// manual call cannot replace a concurrent edit or half-apply the overlay.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { sha } from '../assets.mjs'
import { wireGame } from './wire-game.mjs'
import { wireMenu } from './wire-menu.mjs'
import { wireRender } from './wire-render.mjs'

const base = 'kanji-travelers/'
const expected = {
  'game.js': '6e2b30ad326b68b8d98d8c4b031a299b45a55f88ec30bff109eb319d1e997a87',
  'index.html': 'c351d8e4473f6a06cb91c64d9104ae1d490e6a8c241fbf04aec837189508e9a5',
  'landmarks.js': 'fd43c7cee1445e48848cc5da969e8235f82391f677ba34f13e2fac3e0a408edc',
  'questions.mjs': 'c8c6756602c34df5b5e611578e220dfbbfde635ebaffabb83791e7dc47448165',
  'records.js': '22718c7087d0a7d5486caf91282a69e96ec3a3b6e0d4e7fb56f0f484f1258a84',
  'render.js': '8b3eb9c72350bb0126d11ce1abdef6a36946b9e9527120109819aeb4f2bec972',
  'world.js': 'da0821f75fc8bd250f90b7a158aa12771b34ffa8a434e0e27e8752fa980645d1',
}
const additions = [
  'voyages.js',
  'atlas.js',
  'postmarks.js',
  'atlas.css',
  'turntable.js',
  'souvenirs.js',
  'whale.js',
  'letter.js',
  'sights.js',
]
export function apply(files) {
  const edits = {}
  for (const [key, hash] of Object.entries(expected)) {
    const old = files[base + key]
    if (typeof old !== 'string' || sha(old) !== hash) throw Error('Review the DEV version of ' + key)
  }
  for (const name of additions) {
    const path = base + name
    if (Object.hasOwn(files, path)) throw Error('DEV file in use ' + path)
    edits[path] = readFileSync(new URL(name, import.meta.url), 'utf8')
  }
  function change(key, from, to) {
    const path = base + key
    const body = edits[path] ?? files[path]
    if (!expected[key] || !from || body.split(from).length !== 2)
      throw Error('Review the exact hook in ' + key + ' for ' + from.slice(0, 45))
    edits[path] = body.replace(from, () => to)
  }
  // Take the exact horizon colours from the 3D stages without pulling
  // WebGL or texture code into the itinerary screen.
  const sky = files[base + 'world.js'].match(/const skies = \[\n(?:  '[0-9a-f ]+',\n){16}\]/g)
  if (sky?.length !== 1) throw Error('Review stage palettes')
  edits[base + 'postmarks.js'] += '\n' + sky[0] + '\n'
  // Bundle the menu's small files into a single same-origin request.
  // Everything else loads on demand, notably Three.js and the illustrations.
  const { buildSync, transformSync } = createRequire(import.meta.url)('esbuild')
  const options = { target: 'es2022', charset: 'utf8', minify: true, legalComments: 'eof' }
  const entry = fileURLToPath(new URL('voyages.js', import.meta.url))
  edits[base + 'voyages.js'] = buildSync({
    ...options,
    entryPoints: [entry],
    platform: 'browser',
    write: false,
    bundle: true,
    format: 'esm',
    external: ['./atlas.js', './letter.js'],
  }).outputFiles[0].text
  for (const name of additions) {
    if (name === 'voyages.js') continue
    const path = base + name
    edits[path] = transformSync(edits[path], {
      ...options,
      loader: name.endsWith('.css') ? 'css' : 'js',
    }).code
  }
  wireMenu(change)
  wireGame(change)
  wireRender(change)
  change(
    'landmarks.js',
    'const { sin, cos, PI } = Math',
    "import { sunKite, orbitClock } from './sights.js'\nconst { sin, cos, PI } = Math",
  )
  change(
    'landmarks.js',
    '    10: { satellite },',
    '    9: { sunKite },\n    10: { satellite },\n    11: { orbitClock },',
  )
  change(
    'landmarks.js',
    '        case 10:',
    `        case 9:
          if (i===1||i===6)
            place('sunKite',sign*(i===1?5.8:8.1),sign*(i===1?2.8:-3.4),z-5*sign,1.24,-sign*.31,sign*.22)
          break
        case 11:
          if (i===2||i===7)
            place('orbitClock',sign*6.17,sign*(i===2?3.16:-3.61),z+4*sign,1.55,-sign*.41,sign*.28)
          break
        case 10:`,
  )
  Object.assign(files, edits)
}
