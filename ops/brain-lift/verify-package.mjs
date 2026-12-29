// node ops/brain-lift/verify-package.mjs /path/to/output
// Exercise the packaged assets and the injected route with a fixture, never
// request cookies from a browser or post a score to any remote database.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { patchPortal, retargetPortal } from './portal.mjs';
const load = (p) => import(pathToFileURL(resolve(process.argv[2], p)));
const { default: preview } = await load('preview.mjs');
const { revision, files } = await load('files.mjs');
const url = 'https://brain-lift.invalid/';
const read = (path, init) => preview.fetch(new Request(url + path, init), {});
const svc = {
  fetch: async (target, init) => {
    assert.equal(init.headers.get('cookie'), null);
    assert.equal(init.headers.get('authorization'), null);
    assert.equal(new URL(target).hostname, 'brain-lift.invalid');
    return preview.fetch(new Request(target, init), {});
  },
};
for (const [path, [type]] of Object.entries(files)) {
  const r = await read(path);
  assert.equal(r.status, 200, path);
  assert.equal(r.headers.get('content-type'), type);
  assert.equal(r.headers.get('X-Preview-Build'), revision);
  assert.match(r.headers.get('X-Robots-Tag'), /noindex/);
  assert((await r.arrayBuffer()).byteLength > 25);
  if (!path.endsWith('.html')) {
    const tag = r.headers.get('ETag');
    assert.equal(tag, '"' + revision + '"');
    assert.equal((await read(path, { headers: { 'If-None-Match': tag } })).status, 304);
    assert.equal((await read(path, { method: 'HEAD', headers: { 'If-None-Match': '"old"' } })).status, 200);
  }
}
assert.match(await (await read('')).text(), /\.\/site\/asobi-runtime.js/);
assert.match(await (await read('scene.js')).text(), /\.\/site\/billiards/);
assert.equal((await preview.fetch(new Request('https://example.org/'), {})).status, 404);
assert.equal((await read('__proto__')).status, 404);
assert.equal((await read('ranks?board=bad')).status, 400);
const base = `const portalOnly = [
];
function tile(id,title,label,escape){
 if(id==='kanji-travelers')return 'unrelated';
}
return async function handler(req,env,ok){
 const RENEWAL_HOST='portal.invalid',u=new URL(req.url),p=u.pathname,headers={},page=()=>new Response(null,{status:401});
 if(!ok)return page('<h1>asobiroom DEV</h1>');
 if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/'))return new Response('unrelated');
 return new Response('fallback');
}`;
const source = patchPortal(base, revision);
const old = 'a'.repeat(40);
const bridge = retargetPortal(patchPortal(base, old), old, revision);
assert.equal(retargetPortal(bridge, old, revision, true), source);
assert.throws(() => retargetPortal(bridge, old, revision));
assert.throws(() => retargetPortal(source, old, revision));
for (const pin of [old, revision, 'b'.repeat(40)]) {
  const route = new Function(bridge)();
  const result = await route(new Request('https://portal.invalid/dev/brain-lift/'), {
    BRAIN_LIFT: { fetch: () => new Response(null, { headers: { 'X-Preview-Build': pin } }) },
  }, true);
  assert.equal(result.status, pin === old || pin === revision ? 200 : 502);
}
assert.throws(() => patchPortal(source, revision));
const handler = new Function(source)();
const request = (path, ok, extra = {}) =>
  handler(
    new Request('https://portal.invalid/dev/' + path, {
      headers: { cookie: 'dummy', authorization: 'dummy' },
      ...extra,
    }),
    { BRAIN_LIFT: svc },
    ok,
  );
assert.equal((await request('brain-lift/', false)).status, 401);
assert.equal((await request('brain-lift', true)).status, 302);
assert.match(await (await request('brain-lift/', true)).text(), /BRAIN LIFT/);
assert.equal((await request('brain-lift/ranks/start', true, { method: 'POST' })).status, 403);
assert.equal((await request('brain-lift/game.js', true, { method: 'POST' })).status, 405);
assert.equal(await (await request('kanji-travelers/', true)).text(), 'unrelated');
assert.equal(await (await request('brain-lifted', true)).text(), 'fallback');
console.log(
  'PASS',
  revision,
  Object.keys(files).length,
  'assets, revalidation, auth boundary, portal dispatch',
);
