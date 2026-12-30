import { build } from 'esbuild'
import { readFile, writeFile, copyFile, mkdir, cp, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
const revision =
  process.env.YACHT_REV ||
  execFileSync('git', ['rev-parse', '--short=10', 'HEAD'], { encoding: 'utf8' }).trim()
const release = process.argv.includes('--release')
const dir = release ? 'compiled' : 'dist/public',
  vendor = 'node_modules/@dimforge/rapier3d-compat/'
const common = { format: 'esm', bundle: true, minify: true, target: 'es2022', legalComments: 'eof' }
// The pinned compat build inlines a second base64 copy of the same wasm.
// Use its exact .wasm as a separate cacheable asset / precompiled Worker module.
const rapier = (server) => ({
  name: 'rapier',
  setup(b) {
    b.onLoad({ filter: /rapier\.mjs$/ }, async (a) => {
      const src = await readFile(a.path, 'utf8')
      const code = src.replace(/Lg\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer/, (_, data) => {
        if (!Buffer.from(data, 'base64').equals(wasm)) throw Error('WASM mismatch')
        return server
          ? '{module_or_path:wasmModule}'
          : "{module_or_path:fetch(new URL('./rapier.wasm',import.meta.url))}"
      })
      if (code === src) throw Error('Unexpected Rapier build')
      return { contents: (server ? "import wasmModule from './rapier.wasm';" : '') + code, loader: 'js' }
    })
  },
})
const wasm = await readFile(vendor + 'rapier_wasm3d_bg.wasm')
await mkdir('dist', { recursive: true })
await writeFile('dist/rapier.wasm', wasm)
await build({
  ...common,
  entryPoints: ['server/worker.ts'],
  outfile: release ? 'dist/rooms.js' : 'dist/worker.js',
  define: { __YACHT_PUBLIC__: String(release) },
  platform: 'neutral',
  mainFields: ['module', 'main'],
  external: ['cloudflare:workers', './rapier.wasm'],
  plugins: [rapier(true)],
})
if (!process.argv.includes('--server')) {
  if (!release) await rm(dir, { force: true, recursive: true })
  await mkdir(dir, { recursive: true })
  await build({
    ...common,
    entryPoints: ['src/main.ts', 'src/brain.ts', 'src/thrower.ts'],
    outdir: dir,
    plugins: [rapier(false)],
    define: { __REV__: JSON.stringify(revision), __YACHT_PUBLIC__: String(release) },
  })
  await copyFile('dist/rapier.wasm', dir + '/rapier.wasm')
  if (!release) {
    const page = await readFile('index.html', 'utf8')
    const start = page.indexOf('    <meta name="theme-color"')
    const end = page.indexOf('    <main id="app"')
    if (start < 0 || end <= start) throw Error('Unexpected page layout')
    const preview = page.slice(0, start) + (await readFile('preview.head', 'utf8')) + page.slice(end)
    if (!preview.includes('noindex') || preview.includes('/asobi-player.js')) throw Error('Invalid preview')
    await writeFile(dir + '/index.html', preview)
    await writeFile(
      dir + '/progress.js',
      '/* DEV portal supplies the authenticated progress adapter here. */',
    )
    for (const name of [
      'asobi-controls.js',
      'asobi-controls.css',
      'asobi-stage.css',
      'asobi-runtime.js',
      'icon-192.png',
    ])
      await copyFile('../' + name, dir + '/' + name)
    for (const name of ['audio', 'models', 'covers', 'style.css', 'guide.js', 'logo.svg', 'paper.webp'])
      if (existsSync(name)) await cp(name, dir + '/' + name, { recursive: true })
  }
  await writeFile(
    dir + '/licenses.txt',
    (
      await Promise.all(['node_modules/three/LICENSE', 'RAPIER-LICENSE.txt'].map((f) => readFile(f, 'utf8')))
    ).join('\n'),
  )
  await writeFile(dir + '/revision.txt', revision)
}
