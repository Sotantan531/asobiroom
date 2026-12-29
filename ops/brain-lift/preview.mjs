// Only the authenticated portal can reach this service. No public subdomain.
// The build script generates files.mjs from the specified Git revision.
import { files, revision } from './files.mjs';
import { ranks } from './ranks.mjs';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = new Headers({
      'X-Preview-Build': revision,
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
    });
    const fail = (status) => new Response(null, { status, headers });
    if (url.hostname !== 'brain-lift.invalid') return fail(404);
    if (url.pathname === '/ranks' || url.pathname === '/ranks/start') {
      const result = await ranks(request, env);
      headers.set('Content-Type', 'application/json');
      return new Response(result.body, { status: result.status, headers });
    }
    if (!['GET', 'HEAD'].includes(request.method)) return fail(405);
    const key = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!Object.hasOwn(files, key)) return fail(404);
    const [type, b64] = files[key];
    headers.set('Content-Type', type);
    if (!key.endsWith('.html')) {
      const tag = '"' + revision + '"';
      headers.set('Cache-Control', 'private, no-cache');
      headers.set('ETag', tag);
      if (request.headers.get('If-None-Match') === tag) return fail(304);
    }
    if (request.method === 'HEAD') return new Response(null, { headers });
    const raw = atob(b64),
      data = new Uint8Array(raw.length);
    for (let n = 0; n < data.length; n++) data[n] = raw.charCodeAt(n);
    const stream = new Response(data).body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream, { headers });
  },
};
