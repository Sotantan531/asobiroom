import { DurableObject } from 'cloudflare:workers';
import { Table, type Peer } from './table';
import type { Env } from './worker';
const origin = 'https://asobiroom-dev.aza106302.workers.dev';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => alphabet[v & 31]).join('');
}
export function online(request: Request, path: string, env: Env) {
  if (request.method !== 'GET' || request.headers.get('Origin') !== origin)
    return new Response(null, { status: 403 });
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
  if (!/^\/online\/(new|[A-Z2-9]{6})$/.test(path)) return new Response(null, { status: 404 });
  const fresh = path === '/online/new',
    code = fresh ? makeCode() : path.slice(-6);
  return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(
    'https://island.invalid/' + (fresh ? 'create' : 'join') + '/' + code,
    { headers: { Upgrade: 'websocket' } },
  );
}

// Ephemeral DEV rooms. No email, stable ID, profile or session cookie enters
// this object. Stop the loop on the last disconnect. No persistent match data.
export class IslandRoom extends DurableObject<Env> {
  private table?: Table;
  private peers = new Set<Peer>();
  private pulse?: ReturnType<typeof setInterval>;
  private expires = 0;
  async fetch(request: Request) {
    const [, method, code] = new URL(request.url).pathname.split('/');
    if (this.table && !this.peers.size && Date.now() > this.expires) this.table = undefined;
    if (method === 'create') {
      if (this.table) return new Response(null, { status: 409 });
      this.table = new Table(code);
    }
    const table = this.table;
    if (!table || code !== table.code) return new Response(null, { status: 404 });
    if (this.peers.size >= 8) return new Response(null, { status: 429 });
    const pair = new WebSocketPair(),
      client = pair[0],
      server = pair[1];
    server.accept();
    let windowStart = Date.now(),
      count = 0,
      joined = false;
    const clean = () => {
      if (!this.peers.delete(peer)) return;
      table.disconnect(peer);
      if (!this.peers.size) {
        if (this.pulse !== undefined) clearInterval(this.pulse);
        this.pulse = undefined;
        this.expires = Date.now() + 90000;
      }
    };
    const peer: Peer = {
      send: (msg) => {
        try {
          server.send(JSON.stringify(msg));
          if (msg.type === 'welcome') joined = true;
        } catch {
          clean();
        }
      },
      close: () => {
        clean();
        try {
          server.close(1000, 'closed');
        } catch {}
      },
    };
    this.peers.add(peer);
    server.addEventListener('close', clean);
    server.addEventListener('error', clean);
    const helloTimer = setTimeout(() => {
      if (!joined) peer.close();
    }, 6500);
    server.addEventListener('message', (ev) => {
      if (!this.peers.has(peer)) return;
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        count = 0;
      }
      if (typeof ev.data !== 'string' || ev.data.length > 768 || ++count > 150) return peer.close();
      try {
        table.receive(peer, JSON.parse(ev.data), now);
        if (joined) clearTimeout(helloTimer);
      } catch {
        peer.close();
      }
    });
    if (!this.pulse) {
      table.lastTick = Date.now();
      this.pulse = setInterval(() => table.tick(Date.now()), 50);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}
