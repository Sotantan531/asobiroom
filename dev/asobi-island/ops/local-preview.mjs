// Local-only. Exercise the same portal patch, private service, headers and
// game bundle in workerd without holding credentials or contacting Cloudflare.
import http from 'node:http';
import { WebSocketServer } from 'ws';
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
// Translate just the local test origin to the origin seen by the fixture
// worker. The normal portal authentication and websocket checks still run.
const ws = new WebSocketServer({ noServer: true, maxPayload: 768 });
server.on('upgrade', async (req, socket, head) => {
  const reject = () => {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  };
  const origin = 'http://127.0.0.1:' + server.address().port;
  if (req.headers.origin !== origin || !req.url?.startsWith(mount + 'online/')) return reject();
  try {
    const res = await mf.dispatchFetch(site + req.url, {
      headers: { Origin: site, Upgrade: 'websocket', cookie: req.headers.cookie || '' },
    });
    if (res.status !== 101 || !res.webSocket) return reject();
    const remote = res.webSocket;
    ws.handleUpgrade(req, socket, head, (local) => {
      remote.addEventListener('message', (e) => {
        if (local.readyState === 1) local.send(e.data);
      });
      remote.addEventListener('close', () => local.close());
      remote.addEventListener('error', () => local.close());
      local.on('message', (raw) => {
        try {
          remote.send(raw.toString());
        } catch {
          local.close();
        }
      });
      local.on('close', () => {
        try {
          remote.close(1000, 'closed');
        } catch {}
      });
      local.on('error', () => local.close());
      remote.accept();
    });
  } catch {
    reject();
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
