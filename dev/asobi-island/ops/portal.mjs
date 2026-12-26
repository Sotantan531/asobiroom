/**
 * Merge just this game's route into the current authenticated preview.
 * The live portal is read just before staging a version. Never deploy a
 * checkout of the shared site, its secrets, or a previous full snapshot.
 */
export function islandPreview(req, env, u, tracker) {
  const privateHeaders = {
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; form-action 'none'; base-uri 'none'",
  };
  const fail = (status) => new Response(null, { status, headers: privateHeaders });
  const base = '/dev/asobi-island';
  const { pathname } = u;
  if (u.hostname !== 'asobiroom-dev.aza106302.workers.dev' || u.protocol !== 'https:') return fail(404);
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
  if (pathname === base)
    return new Response(null, {
      status: 307,
      headers: { ...privateHeaders, Location: base + '/' + u.search },
    });
  if (!pathname.startsWith(base + '/')) return fail(404);
  const part = pathname.slice(base.length);
  if (!/^\/(?:[a-zA-Z0-9_@-]+\/)*[a-zA-Z0-9_.@-]*$/.test(part) || part.includes('..')) return fail(404);
  const ws = part.startsWith('/online/');
  const headers = {};
  if (ws) {
    if (req.headers.get('Origin') !== u.origin || req.method !== 'GET') return fail(403);
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return fail(426);
    if (!/^\/online\/(?:new|[A-Z2-9]{6})$/.test(part)) return fail(404);
    headers.Upgrade = 'websocket';
    headers.Origin = u.origin;
  } else if (req.headers.has('Upgrade')) return fail(400);
  if (part === '/progress.js') {
    return new Response(req.method === 'HEAD' ? null : tracker, {
      headers: { ...privateHeaders, 'Content-Type': 'application/javascript; charset=utf-8' },
    });
  }
  const asset = part === '/index.html' ? '/' : part;
  // A new request drops session cookies, authentication, CF Access tokens,
  // client IP and other personal information. The binding has no public route.
  return env.ISLAND_PREVIEW.fetch(
    new Request('https://island.invalid' + asset, {
      method: req.method,
      headers,
      redirect: 'manual',
    }),
  )
    .then(async (res) => {
      if (ws && res.status === 101 && res.webSocket) return res;
      if (!res.ok) return fail([400, 403, 404, 409, 426, 429, 503].includes(res.status) ? res.status : 502);
      const revision = res.headers.get('X-Preview-Build');
      const type = res.headers.get('Content-Type');
      if (!/^[a-f0-9]{40}$/.test(revision || '') || !type || ws) return fail(502);
      const responseHeaders = { ...privateHeaders, 'X-Asobiroom-Preview': revision, 'Content-Type': type };
      if (req.method === 'HEAD') return new Response(null, { headers: responseHeaders });
      if (asset === '/') {
        if (!type.startsWith('text/html')) return fail(502);
        const source = await res.text();
        if (!source.includes('</head>')) return fail(502);
        return new Response(source.replace('</head>', '<script src="./progress.js"></script></head>'), {
          headers: responseHeaders,
        });
      }
      return new Response(res.body, { headers: responseHeaders });
    })
    .catch(() => fail(502));
}

export function patchPreview(modules, route = islandPreview.toString()) {
  const main = 'worker.js',
    tracker = 'dev-progress.mjs',
    library = 'home-library.mjs';
  let app = modules[main],
    activity = modules[tracker],
    shelf = modules[library];
  const replace = (source, needle, value) => {
    const i = source.indexOf(needle);
    if (i < 0 || source.lastIndexOf(needle) !== i) throw new Error('DEV drift: ' + needle.slice(0, 60));
    return source.slice(0, i) + value + source.slice(i + needle.length);
  };
  const entry = 'export default {async fetch(req,env)';
  const after = 'if(u.hostname===RENEWAL_HOST){const gameResponse=refreshGames(req,u,devTracker)';
  let offset = -1;
  for (const check of [
    "const RENEWAL_HOST='asobiroom-dev.aza106302.workers.dev';",
    entry,
    'devsession=',
    'Number(exp)>Date.now()&&sig===await sign(env,exp)',
    "if(p==='/dev/login'&&req.method==='POST')",
    'if(!ok)return page(',
    after,
  ]) {
    const i = app.indexOf(check, offset + 1);
    if (i < 0) throw new Error('Missing DEV gate: ' + check);
    offset = i;
  }
  if (!route.startsWith('function islandPreview(')) throw Error('Unexpected route');
  if ([app, activity, shelf].some((x) => x.includes('asobi-island') || x.includes('ISLAND_PREVIEW')))
    throw Error('Preview already registered');
  app = replace(app, entry, '\n' + route + '\n' + entry);
  app = replace(
    app,
    after,
    "if(u.hostname===RENEWAL_HOST&&(p==='/dev/asobi-island'||p.startsWith('/dev/asobi-island/')))return islandPreview(req,env,u,devTracker);" +
      after,
  );
  for (const [kind, label] of [
    ['game-row', 'game-play'],
    ['tile', 'tail'],
  ]) {
    const first = '<a class=\\"' + kind + '\\" href=\\"/dev/sector-03/\\">';
    const row =
      first.replace('sector-03', 'asobi-island') +
      '<span><b>ASOBI ISLAND</b><small>冒険島すごろくとミニゲーム・1〜4人</small></span><span class=\\"' +
      label +
      '\\">試遊 ↗</span></a>';
    const heading = kind === 'tile' ? '新規開発中 <small>' : '新規開発中<span class=\\"game-count\\">';
    const j = app.indexOf(heading),
      k = app.indexOf(first);
    const count = app.slice(j + heading.length, k).match(/^([1-9]\d*)作品/);
    if (j < 0 || k < j || !count || k - j > 195)
      throw Error('DEV list changed. Check the group and its count.');
    app = replace(app, heading + count[0], heading + (Number(count[1]) + 1) + '作品');
    app = replace(app, first, row + first);
  }
  const entryKey = '{\\"id\\":\\"sector-11\\"';
  const entryImg = '\\"sector-11\\":\\"';
  const order = [...shelf.matchAll(/\\"recommended\\":(\d+)/g)].map((m) => Number(m[1]));
  if (!order.length) throw new Error('Missing order');
  const card = {
    id: 'asobi-island',
    href: '/dev/asobi-island/',
    title: 'ASOBI ISLAND',
    alias: 'アソビアイランド 冒険島すごろく',
    how: 'ミニゲームの順位でサイコロとコインを獲得。毎回の手番にアイテムを使って、黄金神殿を目指そう。',
    tip: '8・32・48・61マスは近道のチャンス。関門に備えてコインを取っておこう。',
    genre: 'ボード',
    stage: '開発中',
    description: '南国ビーチからジャングル、火山を駆け抜ける全80マスの3Dすごろく。1〜4人で遊べます。',
    dev: true,
    tracked: true,
    recommended: Math.max(...order) + 1,
  };
  shelf = replace(shelf, entryKey, JSON.stringify(JSON.stringify(card)).slice(1, -1) + ',' + entryKey);
  shelf = replace(
    shelf,
    entryImg,
    '\\"asobi-island\\":\\"/dev/asobi-island/thumbs/asobi-island-tile.webp\\",' + entryImg,
  );
  activity = replace(activity, "'crystal-pop','trick-shot']", "'crystal-pop','asobi-island','trick-shot']");
  activity = replace(
    activity,
    "'trick-shot':['初成功'",
    "'asobi-island':['はじめての冒険','島の常連'],'trick-shot':['初成功'",
  );
  const result = { ...modules, [main]: app, [tracker]: activity, [library]: shelf };
  for (const f of [main, tracker, library]) {
    if (!result[f].includes('asobi-island') || result[f].length <= modules[f].length)
      throw Error('Incomplete DEV patch');
  }
  return result;
}
