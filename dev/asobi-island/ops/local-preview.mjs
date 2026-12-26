// Local-only. Exercise the same portal patch, private service, headers and
// game bundle in workerd without holding credentials or contacting Cloudflare.
import http from 'node:http';
import { cookie, fileSource, harness, site, mount } from './preview-harness.mjs';
const mf = await harness(fileSource('dist-dev'));
await mf.ready;
const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://127.0.0.1');
    if (path.pathname === '/fixture-login' && req.method === 'POST') {
      res.writeHead(204, { 'Set-Cookie': cookie() + '; Path=/dev/; HttpOnly; SameSite=Strict' });
      return res.end();
    }
    const response = await mf.dispatchFetch(site + path.pathname + path.search, {
      method: req.method,
      headers: { cookie: req.headers.cookie || '' },
      redirect: 'manual',
    });
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(new Uint8Array(await response.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
});
function halt() {
  server.close();
  mf.dispose().then(() => process.exit(0));
}
server.listen(Number(process.env.PORT || 5141), '127.0.0.1', () => {
  console.log('Local workerd test server', server.address().port, mount);
});
process.once('SIGTERM', halt);
process.once('SIGINT', halt);
