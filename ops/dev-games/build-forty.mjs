// Create the scoped update for the portal's refresh-assets.mjs. No credentials,
// deploy operation or changes outside the life-jackpot tree.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const dir = fileURLToPath(new URL('./life-jackpot', import.meta.url)),
  input = process.argv[2],
  prod = process.argv.includes('--release-check');
assert(input, 'Specify an output path (.json.gz)');
const files = {};
const prefix = 'labs/life-jackpot/';
function load(name) {
  let source = readFileSync(resolve(dir, name), name.endsWith('.webp') ? 'base64' : 'utf8');
  if (prod) {
    if (name === 'index.html')
      source = source
        .replace('<a href="./classic.html" id="classic">旧版で遊ぶ</a>', '')
        .replace(/<!-- DEV_ONLY -->\s*<script[^>]*lab.js[^>]*><\/script>/, '');
    if (name === 'forty/main.js')
      source = source.replace(/const test\s*=[^;\n]*[\n;]/, 'const test = false;\n').split('export const lab')[0];
    if (name === 'forty/engine/index.js')
      source = source.replace('timingSuccess = false, force = {}) {', 'timingSuccess = false) {\n  const force = {};');
  }
  files[prefix + name] = source;
}
load('index.html');
if (!prod) load('classic.html');
else {
  load('foley.js');
  load('bearings.js');
}
for (const name of readdirSync(resolve(dir, 'forty'), { recursive: true }).sort()) {
  if (!/\.(js|css|webp)$/.test(name) || (prod && ['lab.js', 'engine/preview.js'].includes(name))) continue;
  load('forty/' + name);
}
for (const [name, src] of Object.entries(files)) {
  if (name.endsWith('.js'))
    for (const m of src.matchAll(/(?:from\s*|import\(\s*)['"](\.\.?\/[^'"]+\.js)['"]/g)) {
      const key = relative('/stage', resolve('/stage', dirname(name), m[1]));
      assert(files[key] || (!prod && ['../../foley.js', '../../bearings.js'].includes(m[1])), m[1]);
    }
}
assert(!files[prefix + 'index.html'].includes('id="drums"'));
assert(!Object.keys(files).some((k) => /forty\/reels\/(gpu|index|raster|transport|window)\.js$/.test(k)));
if (prod) {
  assert(!files[prefix + 'index.html'].includes('lab.js'));
  assert(!files[prefix + 'forty/main.js'].includes('export const lab'));
  assert(!files[prefix + 'forty/engine/index.js'].includes('timingSuccess = false, force'));
}
const raw = Buffer.from(JSON.stringify(files));
const compressed = gzipSync(raw, { level: 9 });
writeFileSync(input, compressed);
console.log(
  JSON.stringify({
    prod,
    files: Object.keys(files).length,
    bytes: raw.length,
    gzip: compressed.length,
    sha256: createHash('sha256').update(raw).digest('hex'),
  }),
);
