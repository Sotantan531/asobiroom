import { DurableObject } from 'cloudflare:workers';
import { PROTOCOL, WAIT_MS, matchOptions, displayName, isEnteki } from '../kyudo-range/online-rules.js?v=kyudo20261229';
import {
  createRoom, joinRoom, presence, publicRoom, expireRoom, forfeit, nextEvent, referee, participant,
} from './kyudo-referee.mjs';

const CODE = /^[A-HJ-NP-Z2-9]{8}$/;
const TICKET = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => alphabet[v & 31]).join('');
const validOrigin = (origin, channel) => channel === 'dev' ? origin === 'https://asobiroom-dev.aza106302.workers.dev' :
  channel === 'local' ? /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin) :
  channel === 'production' && ['https://asobiroom.net', 'https://www.asobiroom.net'].includes(origin);
const protocol = (name, value) => typeof value === 'string' && name.test(value);
// A cached client cannot safely interpret simultaneous turns. Continue old
// rooms with old clocks, isolate new pairings by protocol and normalized options.
const compatible = (version, target, room) =>
  (version === PROTOCOL || version === 2 || version === 1 && !isEnteki(target)) &&
  (!room || (version >= 3) === (room.protocol >= 3));
const turnFor = (room, seat) => (room?.turns || [room?.turn]).find(t => t && (t.controller ?? t.seat) === seat);
const ticketSeat = (room, ticket) => {
  if (!protocol(TICKET, ticket)) return -1;
  const encoder = new TextEncoder();
  const bytes = encoder.encode(ticket);
  const index = room.players.findIndex(p => crypto.subtle.timingSafeEqual(encoder.encode(p.ticket), bytes));
  if (index >= 0) return index;
  const extra = room.members?.findIndex(p => !p.left && crypto.subtle.timingSafeEqual(encoder.encode(p.ticket), bytes));
  return extra >= 0 ? extra + 2 : -1;
};

// Cap the stream even without a Content-Length. A roster is only sent via
// the authenticated socket, never in an initial public HTTP request.
async function body(req) {
  const max = 2048;
  if (!req.body || !/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '') ||
      Number(req.headers.get('content-length')) > max) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let source = '', bytes = 0;
  try {
    for await (const chunk of req.body) {
      bytes += chunk.byteLength;
      if (bytes > max) return null;
      source += decoder.decode(chunk, { stream: true });
    }
    const value = JSON.parse(source + decoder.decode());
    return value && !Array.isArray(value) && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

async function allocate(env, info) {
  for (let i = 0; i < 3; i++) {
    const code = newCode();
    if (await env.ROOMS.getByName(code).create({ ...info, code })) return code;
  }
  throw Error('Room allocation failed');
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    const origin = req.headers.get('origin');
    const allowed = validOrigin(origin, env.CHANNEL);
    const headers = {
      'Cache-Control': 'no-store', 'Vary': 'Origin',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}),
    };
    const json = (value, status = 200) => Response.json(value, { status, headers });
    if (req.method === 'GET' && path === '/kyudo-online/version') {
      return json({ game: 'kyudo', protocol: PROTOCOL, channel: env.CHANNEL });
    }
    if (!allowed) return json({ error: 'この接続元は利用できません' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      const address = req.headers.get('CF-Connecting-IP');
      if (address && env.ENTRY_LIMIT && !(await env.ENTRY_LIMIT.limit({ key: address })).success) {
        return json({ error: '接続が集中しています。しばらく待って再度お試しください。' }, 429);
      }
      const socket = path.match(/^\/kyudo-online\/socket\/([A-HJ-NP-Z2-9]{8})$/);
      if (socket && req.method === 'GET' && req.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
        return await env.ROOMS.getByName(socket[1]).fetch(req);
      }
      if (req.method !== 'POST' || !['/kyudo-online/match', '/kyudo-online/leave'].includes(path)) {
        return json({ error: '経路が違います' }, 404);
      }
      const b = await body(req);
      if (!b) return json({ error: '送信情報を確認してください' }, 400);
      if (!compatible(b.protocol, b.options?.target)) return json({ error: 'ゲームを更新してください' }, 409);
      if (path === '/kyudo-online/leave') {
        if (!protocol(CODE, b.code) || !protocol(TICKET, b.ticket)) return json({ error: '参加情報が無効です' }, 400);
        await env.ROOMS.getByName(b.code).leave(b.ticket);
        return json({ ok: true });
      }
      const ticket = crypto.randomUUID();
      const name = displayName(b.name);
      let code;
      if (['join', 'watch', 'support'].includes(b.kind)) {
        code = b.code;
        const joined = protocol(CODE, code) &&
          await env.ROOMS.getByName(code).join({ kind:'private', role:b.kind, team:b.team, ticket, name, protocol:b.protocol });
        if (joined === 'upgrade') return json({ error: '通信版が異なります。ゲームを更新してください' }, 409);
        if (!joined) return json({ error: '部屋が見つからないか、すでに満員です' }, 409);
      } else if (['random', 'private'].includes(b.kind)) {
        const info = { kind: b.kind, ticket, name, protocol: b.protocol, options: matchOptions(b.options, b.protocol) };
        code = b.kind === 'random'
          ? await env.QUEUES.getByName(JSON.stringify(info.options)).match(info)
          : await allocate(env, info);
      } else return json({ error: '参加方法が無効です' }, 400);
      return json({ code, ticket });
    } catch {
      console.error({ event: 'kyudo_connection_failed', method: req.method });
      return json({ error: '道場に接続できません。もう一度お試しください。' }, 503);
    }
  },
};

// One queue per compatible rule set. Only allocation is serialized across
// room RPC calls. Never hold an input gate during an external request.
export class KyudoQueue extends DurableObject {
  async match(info) {
    const previous = this.pending || Promise.resolve();
    let done;
    this.pending = new Promise((resolve) => { done = resolve; });
    await previous;
    try {
      const { storage } = this.ctx;
      const slot = storage.kv.get('waiting');
      if (slot && slot.until > Date.now() && await this.env.ROOMS.getByName(slot.code).join(info) === true) {
        storage.kv.delete('waiting');
        await storage.deleteAlarm();
        return slot.code;
      }
      const code = await allocate(this.env, info);
      const until = Date.now() + WAIT_MS;
      storage.kv.put('waiting', { code, until });
      await storage.setAlarm(until);
      return code;
    } finally {
      done();
    }
  }

  async alarm() {
    const slot = this.ctx.storage.kv.get('waiting');
    if (slot && slot.until > Date.now()) await this.ctx.storage.setAlarm(slot.until);
    else await this.ctx.storage.deleteAll();
  }
}

function send(ws, message) {
  try {
    if (ws.readyState === 1) ws.send(JSON.stringify(message));
  } catch {
    // Close/error notification, or the turn deadline, owns disconnection.
  }
}
function close(ws, code = 1000) {
  try { ws.close(code); } catch {}
}

export class KyudoRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.room = ctx.storage.kv.get('room');
    // Hibernation preserves WebSocket attachments. Durable snapshots contain
    // turn-start data; the shooter's attachment contains only the fresher
    // stick sample and its integrated charge. No per-frame storage writes.
    for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      const t = turnFor(this.room, a?.seat);
      if (t && t.id === a.turn?.id && a.turn.movedAt >= t.movedAt &&
          (a.turn.stroke?.stamp ?? 0) >= (t.stroke?.stamp ?? 0)) Object.assign(t, a.turn);
    }
  }

  persist(room, notify = true) {
    this.ctx.storage.kv.put('room', room);
    this.room = room;
    if (notify) this.broadcast();
    return this.schedule();
  }

  schedule() {
    let due = Math.min(Date.now() + 86_400_000, nextEvent(this.room));
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a?.seat === -1 && ws.readyState === 1) due = Math.min(due, a.until);
    }
    return this.ctx.storage.setAlarm(due);
  }

  async create(info) {
    if (this.room) return false;
    await this.persist(createRoom(info, Date.now()), false);
    return true;
  }

  async join(info) {
    if (!this.room) return false;
    if (!compatible(info.protocol ?? 1, this.room.options.target, this.room)) return 'upgrade';
    const r = structuredClone(this.room);
    if (!joinRoom(r, info, Date.now())) return false;
    await this.persist(r);
    return true;
  }

  async leave(ticket) {
    if (!this.room) return;
    const r = structuredClone(this.room);
    const seat = ticketSeat(r, ticket);
    if (seat < 0) return;
    const now = Date.now(), due = expireRoom(r, now);
    if (forfeit(r, seat, 'leave', now) || due) await this.persist(r);
  }

  async fetch() {
    if (!this.room || this.ctx.getWebSockets().length >= 28) return new Response(null, { status: 409 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: -1, until: Date.now() + 8_000 });
    await this.schedule();
    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (!(a?.seat >= 0)) continue;
      if (participant(this.room,a.seat)?.left) {
        ws.serializeAttachment({seat:-2});
        close(ws,4003);
        continue;
      }
      const snapshot = publicRoom(this.room, a.seat, Date.now(), a.protocol ?? 1);
      if (a.protocol >= 3 && snapshot.phase !== 'lobby') {
        // Rosters and normalized shooting profiles don't change after ready.
        // Reconnect always gets a complete snapshot before these deltas.
        if (a.rosterSent) {
          snapshot.players.forEach(p => delete p.roster);
          snapshot.reuseRoster = true;
        } else {
          a.rosterSent = true;
          ws.serializeAttachment(a);
        }
      }
      send(ws, snapshot);
    }
  }

  async authenticate(ws, auth, packet, now) {
    if (auth.until <= now || packet?.type !== 'auth' || !compatible(packet.protocol, this.room.options.target, this.room)) {
      return close(ws, 4003);
    }
    const r = structuredClone(this.room);
    const seat = ticketSeat(r, packet.ticket);
    if (seat < 0) return close(ws, 4003);
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws && other.deserializeAttachment()?.seat === seat) {
        other.serializeAttachment({ seat: -2 });
        close(other, 4001);
      }
    }
    ws.serializeAttachment({ seat, protocol: packet.protocol, window: now, messages: 0, invalid: 0,
      turn: turnFor(r,seat) || null });
    const due = expireRoom(r, now);
    if (presence(r, seat, true, now) || due) await this.persist(r);
    else send(ws, publicRoom(r, seat, now, packet.protocol));
  }

  async webSocketMessage(ws, payload) {
    const a = ws.deserializeAttachment();
    if (!this.room || !a || a.seat < -1 || typeof payload !== 'string' || payload.length > 24576) return close(ws, 4003);
    const now = Date.now();
    let b;
    try { b = JSON.parse(payload); } catch { return close(ws, 4003); }
    if (a.seat === -1) return this.authenticate(ws, a, b, now);
    if (now - a.window >= 1000) {
      a.window = now;
      a.messages = 0;
    }
    if (++a.messages > 36) return close(ws, 4008);
    if (b?.type === 'clock') {
      ws.serializeAttachment(a);
      return send(ws, { type: 'clock', now });
    }
    const r = ['aim','stroke'].includes(b?.type) ? this.room : structuredClone(this.room);
    const result = referee(r, a.seat, b, now);
    if (result === 'invalid') {
      if (++a.invalid > 10) return close(ws, 4008);
      ws.serializeAttachment(a);
      return send(ws, { ...publicRoom(r, a.seat, now, a.protocol ?? 1), rejected: true });
    }
    a.invalid = 0;
    a.turn = turnFor(r,a.seat) || null;
    ws.serializeAttachment(a);
    if (result === 'state') return this.persist(r);
    for (const peer of this.ctx.getWebSockets()) {
      const id = peer.deserializeAttachment()?.seat;
      if (id >= 0 && id !== a.seat && !participant(r,id)?.left) send(peer, { type: 'aim', turn: a.turn, now });
    }
  }

  async disconnect(ws) {
    const seat = ws.deserializeAttachment()?.seat;
    if (!this.room || !(seat >= 0)) return;
    ws.serializeAttachment({ seat: -2 });
    const r = structuredClone(this.room);
    const now = Date.now();
    const due = expireRoom(r, now);
    if (presence(r, seat, false, now) || due) await this.persist(r);
  }

  async webSocketClose(ws) {
    await this.disconnect(ws);
    close(ws);
  }

  async webSocketError(ws) {
    await this.disconnect(ws);
    close(ws, 1011);
  }

  async alarm() {
    if (!this.room) return;
    const now = Date.now();
    const r = structuredClone(this.room);
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a?.seat === -1 && a.until <= now) {
        ws.serializeAttachment({ seat: -2 });
        close(ws, 4003);
      }
    }
    if (r.phase === 'ended' && r.expires <= now) {
      for (const ws of this.ctx.getWebSockets()) close(ws);
      this.room = undefined;
      return this.ctx.storage.deleteAll();
    }
    if (expireRoom(r, now)) await this.persist(r);
    else await this.schedule();
  }
}
