import { join } from 'node:path';

export const local = 'http://127.0.0.1:8765';
const cdn = 'https://cdn.jsdelivr.net/npm/';
const assets = new Map([
  ['three@0.170.0/build/three.module.js', 'build/three.module.js'],
  ['three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/utils/BufferGeometryUtils.js'],
  ['three@0.170.0/examples/jsm/environments/RoomEnvironment.js', 'examples/jsm/environments/RoomEnvironment.js'],
  ['cannon-es@0.20.0/dist/cannon-es.js', 'dist/cannon-es.js'],
]);

export async function isolate(context) {
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const read = request.method() === 'GET' || request.method() === 'HEAD';
    if (read && url.origin === local) return route.continue();
    const asset = url.href.startsWith(cdn) && assets.get(url.href.slice(cdn.length));
    if (read && asset) {
      const mirror = process.env.ASOBI_TEST_CDN_DIR;
      return mirror
        ? route.fulfill({
          path: join(mirror, asset),
          contentType: 'application/javascript',
          headers: { 'access-control-allow-origin': local },
        })
        : route.continue();
    }
    return route.abort('blockedbyclient');
  });
}
