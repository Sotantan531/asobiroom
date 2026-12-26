// Loopback test fixture, never a deployment script. Serve only the listed games
// and its shared game controls. No account, score, telemetry or service worker.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = '/dev/refresh/';
export const life = root + 'labs/life-jackpot/';
export const classicLife = life + 'classic.html';
export const choices = {
  'life-jackpot': '人生スロット',
  'baseball-jackpot': 'BASEBALL JACKPOT',
  'dungeon-jackpot': 'ダンジョン・ジャックポット',
  'sky-stack': 'SKY STACK',
  'medal-pusher': 'MEDAL PUSHER',
  'trick-shot-room': 'HANGER TOSS 練習スタジオ',
  'sector-04': '隔離区画 04　消灯区画',
};
const modules = new Set([...Object.keys(choices), 'jackpot', 'arcade']);
const shell = new Set([
  'asobi-runtime.js',
  'asobi-mesh.js',
  'asobi-raster.js',
  'asobi-stage.css',
  'asobi-controls.js',
  'asobi-controls.css',
  'icon-192.png',
]);
const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'none'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'",
};
// Permit the exact pre-existing Three/Cannon files for 3D cabinets only.
// The Worker is same-origin and receives its own copy of the policy.
const jsdelivr = 'https://cdn.jsdelivr.net/npm/';
export const enginePaths = ['three@0.170.0/build/three.module.js', 'cannon-es@0.20.0/dist/cannon-es.js'];
export const spatial = new Set(['medal-pusher', 'trick-shot-room']);
const allow3D = {
  'Content-Security-Policy': headers['Content-Security-Policy']
    .replace("worker-src 'none'", "worker-src 'self'")
    .replace("script-src 'self'", "script-src 'self' " + enginePaths.map((path) => jsdelivr + path).join(' ')),
};
export async function preview(port = 0) {
  const server = createServer(async (req, res) => {
    function end(status, body, meta = {}) {
      res.writeHead(status, { ...headers, ...meta });
      res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (!['GET', 'HEAD'].includes(req.method)) return end(405);
    try {
      const path = new URL(req.url, 'http://127.0.0.1/').pathname;
      if (path === '/') return end(302, '', { Location: life });
      if (path === '/dev/home-library/') {
        const nav = Object.entries(choices)
          .map(([id, title]) => '<p><a href="' + root + 'labs/' + id + '/">' + title + '</a></p>')
          .join('');
        return end(
          200,
          '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DEV</title><body>' +
            nav +
            '<a href="' +
            life +
            '?effects=1">演出一覧</a></body></html>',
          { 'Content-Type': types['.html'] },
        );
      }
      const key = path.slice(root.length);
      let file;
      if (path.startsWith(root) && shell.has(key)) file = '../../' + key;
      if (
        path.startsWith(root) &&
        (/^hanger-toss\/[a-z-]+\.(js|css)$/.test(key) ||
          key === 'bowling/cannon-es.js' ||
          key === 'billiards/vendor/three.module.min.js' ||
          key === 'billiards/vendor/three.core.min.js')
      )
        file = '../../' + key;
      if (path.startsWith(root + 'labs/')) {
        const [, id, name, extra] = key.split('/');
        if (/^labs\/life-jackpot\/forty\/(?:[a-z]+\/)?[a-z0-9-]+\.(js|css|webp)$/.test(key)) file = key.slice(5);
        if (modules.has(id) && extra === undefined) {
          const entry = Object.hasOwn(choices, id);
          if (name === undefined && entry) return end(302, '', { Location: path + '/' });
          if (name === '' && entry) file = id + '/index.html';
          else if (name && /^[a-z][a-z0-9-]*\.(?:js|css|html)$/.test(name)) file = id + '/' + name;
        }
      }
      if (!file) return end(404);
      const bytes = await readFile(new URL(file, import.meta.url));
      end(200, bytes, {
        'Content-Type': types[extname(file)],
        ...(spatial.has(file.split('/')[0]) ? allow3D : {}),
      });
    } catch {
      end(404);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { url } = await preview(Number(process.argv[2] ?? 4177));
  console.log('人生スロット', url + life);
  console.log('演出一覧', url + life + '?effects=1');
}
