import { ranks } from './ranks.mjs'
import assets from './assets.mjs'

const build = '__REVISION__'
function decode(data) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data)
  const binary = atob(data),
    out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}
const headers = {
  'X-Preview-Build': build,
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cache-Control': 'private, no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url)
    if (u.hostname !== 'ore-sushi.invalid') return new Response(null, { status: 404, headers })
    if (['/ranks', '/ranks/start'].includes(u.pathname)) {
      const response = await ranks(req, env.DB)
      response.headers.set('X-Preview-Build', build)
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
      return response
    }
    const path = u.pathname === '/' ? '/index.html' : u.pathname
    if (!['GET', 'HEAD'].includes(req.method) || !Object.hasOwn(assets, path))
      return new Response(null, { status: 404, headers })
    const [mime, data] = assets[path],
      etag = '"' + build + '"'
    const out = { ...headers, 'Content-Type': mime, ETag: etag }
    if (req.headers.get('If-None-Match') === etag && !mime.startsWith('text/html'))
      return new Response(null, { status: 304, headers: out })
    const body = req.method === 'HEAD' ? null : decode(data)
    return new Response(body, { headers: out })
  },
}
