/* Network-first PWA cache; never touches localStorage, IndexedDB or remote records. */
const CACHE = 'asobiroom-shell-v37';
// Use the same URLs as the HTML. A versioned request must never fall
// back to an unrelated script from an earlier release.
const SHELL = [
  '/',
  '/games.html',
  '/info.css?v=20261222',
  '/official-links.css?v=channels1',
  '/home-daily.css?v=case1',
  '/home-daily.js?v=case1',
  '/game-list.css?v=20261222',
  '/game-finder.css?v=lesson1',
  '/game-finder.js?v=lesson1',
  '/asobi-theme.js?v=20261117pocket',
  '/home-dashboard.css?v=ee44029c883f',
  '/home-community.css?v=awards1',
  '/asobi-theme.css?v=6bd220c0eb90',
  '/home-catalog.css?v=perf20261208',
  '/home-theater.css?v=32ca299bf837',
  '/home-library.css?v=play20261220',
  '/home-play.css?v=sector0320261228',
  '/home-preview.css?v=sector0320261228',
  '/assets/home/play/kyudo.webp?v=scene1',
  '/asobi-config.js?v=a87cac02b74a',
  '/asobi-player.js?v=sector0320261228',
  '/asobi-activity.js?v=sector0320261228',
  '/home-dashboard.js?v=case1',
  '/home-community.js?v=d1prep20261226',
  '/home-theme.js?v=20261222',
  '/home-catalog.js?v=sector0320261228',
  '/home-theater.js?v=sector0320261228',
  '/asobi-guides.js?v=sector0320261228',
  '/home-preview.js?v=sector0320261228',
  '/home-play.js?v=sector0320261228',
  '/home-library.js?v=case1',
  '/manifest.webmanifest',
  '/icon-192.png',
];
const pinned = new Set(SHELL.map(path => new URL(path, self.location.origin).href));
const MAX_ENTRIES = 128;
const MAX_ITEM_BYTES = 2 * 1024 * 1024;
const excluded = path => /^\/(?:api|dev|ops|scripts|share-test|sector-\d+-preview)(?:\/|$)/.test(path);
let queue = Promise.resolve();
function remember(cache, request, response) {
  const job = queue.then(async () => {
    const declared=Number(response.headers.get('Content-Length')||0);
    if(declared>MAX_ITEM_BYTES || (await response.clone().blob()).size > MAX_ITEM_BYTES) return;
    await cache.put(request, response);
    const keys = await cache.keys();
    const url = new URL(request.url);
    for (const key of keys) {
      const old = new URL(key.url);
      if (old.pathname === url.pathname && old.href !== url.href && (old.searchParams.has('v') || url.searchParams.has('v')) && [...old.searchParams.keys(), ...url.searchParams.keys()].every(k => k === 'v')) await cache.delete(key);
    }
    const remaining = await cache.keys();
    const removable = remaining.filter(key => !pinned.has(key.url));
    for (let i = 0; i < remaining.length - MAX_ENTRIES && i < removable.length; i++) await cache.delete(removable[i]);
  });
  queue = job.catch(() => {});
  return queue;
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(SHELL.map(path => cache.add(new Request(path, {cache:'reload'}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('asobiroom-shell-') && key !== CACHE).map(key => caches.delete(key)))), self.clients.claim()]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || excluded(url.pathname)) return;
  if (!['document', 'script', 'style', 'image', 'manifest'].includes(request.destination)) return;
  if (request.headers.has('Authorization') || request.headers.has('Range')) return;
  // Only static resources and public game options belong in the app cache.
  if ([...url.searchParams.keys()].some(key => !['v', 'level', 'model'].includes(key))) return;
  event.respondWith((async () => {
    try {
      // Online navigation and executable assets must revalidate against the network.
      const response = await fetch(request, {cache: ['document','script','style'].includes(request.destination) ? 'reload' : 'default'});
      if (response.ok && response.status === 200 && response.type === 'basic' && !response.redirected && !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
        // Return the fresh network response immediately; cache writes must not delay the first paint.
        const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>remember(cache,request,copy)).catch(()=>{}));
      }
      return response;
    } catch {
      try { return await (await caches.open(CACHE)).match(request) || Response.error(); } catch { return Response.error(); }
    }
  })());
});
