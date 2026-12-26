import test from 'node:test';
import assert from 'node:assert/strict';
import { harness, cookie, fixtureId, makeFixtures, site, mount } from '../../ops/preview-harness.mjs';
import { patchPreview } from '../../ops/portal.mjs';

test('DEV patch guards the original gate, both catalog sections, favorites and tracker', () => {
  const modules = makeFixtures();
  const next = patchPreview(modules);
  const main = next['worker.js'];
  assert.equal(main.match(/7作品/g)?.length, 2);
  assert.equal(main.match(/試遊/g)?.length, 2);
  assert.equal(next['other.mjs'], modules['other.mjs']);
  assert.ok(next['home-library.mjs'].includes('thumbs/asobi-island-tile.webp'));
  assert.ok(next['dev-progress.mjs'].includes('はじめての冒険'));
  assert.throws(() => patchPreview(next));
  for (const key of ['sign(env,exp)', 'devsession=', 'if(!ok)', '新規開発中', '/dev/sector-03/']) {
    assert.throws(() =>
      patchPreview({ ...modules, 'worker.js': modules['worker.js'].replaceAll(key, 'changed') }),
    );
  }
});

test('workerd checks an authenticated portal and a private game service before any asset', async (t) => {
  const hits: string[] = [];
  const mf = await harness(async (req: Request) => {
    const u = new URL(req.url);
    hits.push(u.pathname);
    if (
      req.headers.has('Cookie') ||
      req.headers.has('Authorization') ||
      u.search ||
      u.hostname !== 'island.invalid'
    )
      return new Response(null, { status: 418 });
    if (u.pathname === '/')
      return new Response(req.method === 'HEAD' ? null : '<html><head></head><body>PLAY</body></html>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    if (u.pathname === '/room/controls.js')
      return new Response('controls', { headers: { 'Content-Type': 'application/javascript' } });
    return new Response(null, { status: 404 });
  });
  t.after(() => mf.dispose());
  const opts = { headers: { cookie: cookie(), Authorization: 'test-only' } };
  const path = site + mount;
  const get = (url: string, options: Record<string, unknown> = {}) =>
    mf.dispatchFetch(url, { redirect: 'manual', ...options });
  for (const sub of [
    '',
    'build.json',
    'progress.js',
    'room/controls.js',
    'online/new',
    'thumbs/asobi-island-tile.webp',
  ]) {
    for (const value of ['', 'devsession=1.fixture-1', 'devsession=9999999999999.fake']) {
      const r = await get(path + sub, { headers: { cookie: value } });
      assert.match(await r.text(), /開発者専用ログイン/);
    }
  }
  assert.deepEqual(hits, []);
  assert.equal((await get(path.slice(0, -1), opts)).headers.get('Location'), mount);
  assert.equal((await get(path, { ...opts, method: 'POST' })).status, 405);
  assert.equal((await get(path + 'other', opts)).status, 404);
  const play = await get(path + '?x=unused', opts);
  assert.equal(play.status, 200);
  assert.equal(play.headers.get('X-Asobiroom-Preview'), fixtureId);
  assert.match(play.headers.get('Cache-Control')!, /no-store/);
  assert.match(play.headers.get('X-Robots-Tag')!, /noindex/);
  assert.equal(play.headers.get('Set-Cookie'), null);
  assert.match(await play.text(), /progress.js.*PLAY/);
  const head = await get(path, { ...opts, method: 'HEAD' });
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('X-Asobiroom-Preview'), fixtureId);
  assert.equal(await (await get(path + 'room/controls.js', opts)).text(), 'controls');
  assert.match(await (await get(path + 'progress.js', opts)).text(), /devArcade/);
  const build = await (await get(path + 'build.json', opts)).json();
  assert.deepEqual(build, { game: 'asobi-island', revision: fixtureId });
  assert.equal(
    (await get(path + 'online/new', { headers: { ...opts.headers, Origin: 'https://example.invalid' } }))
      .status,
    403,
  );
  const service = await mf.getWorker('island');
  assert.equal((await service.fetch('https://public.example/')).status, 404);
  assert.equal((await service.fetch('https://island.invalid/', opts)).status, 404);
});
