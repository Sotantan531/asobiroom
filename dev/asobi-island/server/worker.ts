import { online } from './room';
export { IslandRoom } from './room';
// Private service binding. User-facing sessions and cookies stay in the
// authenticated Asobiroom DEV portal. No public endpoint or production API.
declare const BUILD: string;
export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace;
}
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const headers = new Headers({
      'X-Preview-Build': BUILD,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    });
    const fail = (status: number) => new Response(null, { headers, status });
    if (
      url.origin !== 'https://island.invalid' ||
      url.search ||
      req.headers.has('Cookie') ||
      req.headers.has('Authorization')
    )
      return fail(404);
    if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
    if (req.headers.has('Upgrade') || url.pathname.startsWith('/online/'))
      return online(req, url.pathname, env);
    if (!/^\/(?:[a-zA-Z0-9_@-]+\/)*[a-zA-Z0-9_.@-]*$/.test(url.pathname) || url.pathname.includes('..'))
      return fail(404);
    if (url.pathname === '/build.json') {
      headers.set('Content-Type', 'application/json');
      return new Response(
        req.method === 'HEAD' ? null : JSON.stringify({ game: 'asobi-island', revision: BUILD }),
        { headers },
      );
    }
    const asset = await env.ASSETS.fetch(new Request(url, { method: req.method, redirect: 'manual' }));
    if (!asset.ok || asset.status !== 200) return fail(404);
    const type = asset.headers.get('Content-Type') || 'application/octet-stream';
    if (url.pathname !== '/' && type.startsWith('text/html')) return fail(404);
    headers.set('Content-Type', type);
    return new Response(req.method === 'HEAD' ? null : asset.body, { headers });
  },
} satisfies ExportedHandler<Env>;
