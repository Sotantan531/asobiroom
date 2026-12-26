/** Build a standalone viewer from this checkout. Run from dev/asobi-island.
 * First: PORT=5129 python tools/characters/beach.py test-results/cove.webp
 * Next:  node tools/characters/album.mjs test-results/cove.webp test-results/explorers.html
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [cove, out] = process.argv.slice(2);
if (!cove || !out) throw Error('Expected a beach capture and the HTML output path.');
const b64 = (file) => readFileSync(file, 'base64');
const inline = (file, mime = 'image/webp') => 'data:' + mime + ';base64,' + b64(file);
const occlusion = Object.fromEntries(
  readdirSync('public/models')
    .filter((f) => f.endsWith('.bin'))
    .map((f) => ['./models/' + f, b64('public/models/' + f)]),
);
// Confine fetch replacement to this bundle. The viewer makes no network or file requests.
const binary =
  'const samples=' +
  JSON.stringify(occlusion) +
  ';async function embedded(path){const v=samples[path];if(!v)throw Error("Unknown model data");return new Response(Uint8Array.from(atob(v),c=>c.charCodeAt(0)))}';
const compiled = await build({
  entryPoints: ['tools/characters/explorers.ts'],
  format: 'iife',
  bundle: true,
  minify: true,
  platform: 'browser',
  target: 'es2022',
  write: false,
  legalComments: 'inline',
  define: { fetch: 'embedded' },
  banner: { js: binary },
});
const names = ['カイ', 'マリン', 'ロイ', 'ルナ'];
const colors = ['#e9313b', '#2187ee', '#219c77', '#ffc020'];
const cast = names
  .map(
    (name, i) =>
      '<button style="--accent:' +
      colors[i] +
      '"><img alt="" src="' +
      inline('public/art/portraits/' + i + '.webp') +
      '">' +
      name +
      '</button>',
  )
  .join('');
const licenses = ['node_modules/three/LICENSE', 'public/fonts/nunito.txt', 'public/fonts/m-plus-rounded-1c.txt']
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n\n');
const content = readFileSync('tools/characters/explorers.html', 'utf8')
  .replace('@@COVE@@', inline(cove))
  .replace('@@LATIN@@', inline('public/fonts/nunito.woff2', 'font/woff2'))
  .replace('@@ROUNDED@@', inline('public/fonts/island.woff2', 'font/woff2'))
  .replace('@@CAST@@', cast)
  .replace('@@APP@@', () => compiled.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('</body>', () => '<script type="text/plain" id="licenses">' + licenses + '</script>\n</body>');
if (/@@[A-Z]+@@/.test(content)) throw Error('Unfilled template variable');
writeFileSync(out, content);
console.log(out, Buffer.byteLength(content), 'bytes');
