import { PROTOCOL, REJOIN_MS } from './online-rules.js?v=kyudo20261229';

const SESSION = 'asobiroom-kyudo-room-v1';
const resolveOrigin = () => {
  const { hostname, origin } = location;
  if (hostname === 'asobiroom.net' || hostname === 'www.asobiroom.net') {
    return 'https://asobiroom-kyudo-online.aza106302.workers.dev';
  }
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'http://' + hostname + ':8791';
  // The authenticated portal is responsible for DEV access. Do not fall
  // through to a public Worker when the isolated preview route is unavailable.
  return origin;
};
const base = resolveOrigin() + '/kyudo-online/';
const valid = (value) => !!value && typeof value.ticket === 'string' && /^[a-f0-9-]{36}$/.test(value.ticket) &&
  typeof value.code === 'string' && /^[A-HJ-NP-Z2-9]{8}$/.test(value.code);

export function storedSeat() {
  try {
    const seat = JSON.parse(sessionStorage.getItem(SESSION));
    if (valid(seat) && seat.base === base && seat.expires > Date.now()) return seat;
  } catch {}
  return null;
}

async function post(path, data) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12_000);
  try {
    const response = await fetch(base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      cache: 'no-store', credentials: 'same-origin',
      keepalive: path === 'leave', signal: abort.signal,
      body: JSON.stringify({ protocol: PROTOCOL, ...data }),
    });
    const result = await response.json();
    if (!response.ok || result?.error) return { error: result?.error || '接続できませんでした。' };
    return result;
  } catch {
    return { error: '対戦に接続できません。通信状況を確認し、もう一度お試しください。' };
  } finally {
    clearTimeout(timer);
  }
}

function releaseSeat({ code, ticket }) {
  return post('leave', { code, ticket });
}

export class OnlineConnection {
  constructor(handlers) {
    this.events = handlers;
    this.generation = 0;
    this.busy = false;
    this.ready = false;
    this.offset = Date.now() - performance.now();
    window.addEventListener('online', () => {
      if (this.seat && !this.ready) this.connect();
    });
    window.addEventListener('pagehide', () => {
      // Reload and BFCache are a temporary absence, not a resignation.
      clearTimeout(this.retry);
      this.closeSocket();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.seat) this.connect();
    });
  }

  now() {
    return performance.now() + this.offset;
  }

  persist() {
    try {
      if (this.seat) sessionStorage.setItem(SESSION, JSON.stringify(this.seat));
      else sessionStorage.removeItem(SESSION);
    } catch {}
  }

  async enter(data) {
    if (this.busy || this.seat) return;
    const generation = ++this.generation;
    this.busy = true;
    const result = await post('match', data);
    if (generation !== this.generation) {
      if (valid(result)) await releaseSeat(result);
      return;
    }
    this.busy = false;
    if (!valid(result)) return this.events.lost(result.error || '参加情報が無効です。');
    this.resume({ ...result, kind: data.kind, expires: Date.now() + REJOIN_MS, base });
  }

  resume(seat) {
    if (this.seat || this.busy || !valid(seat)) return;
    this.seat = seat;
    this.persist();
    this.backoff = 500;
    this.lastOK = performance.now();
    this.revision = 0;
    this.rosters = null;
    this.connect();
  }

  connect() {
    clearTimeout(this.retry);
    this.closeSocket();
    this.events.link(false);
    let ws;
    try {
      ws = this.ws = new WebSocket(base.replace(/^http/, 'ws') + 'socket/' + this.seat.code);
    } catch {
      return this.disconnected();
    }
    this.guard = setTimeout(() => {
      if (ws !== this.ws) return;
      this.closeSocket();
      this.disconnected();
    }, 10_000);
    ws.onopen = () => {
      if (ws !== this.ws) return;
      this.started = performance.now();
      ws.send(JSON.stringify({ type: 'auth', protocol: PROTOCOL, ticket: this.seat.ticket }));
    };
    ws.onmessage = (event) => {
      if (ws !== this.ws) return;
      this.lastOK = performance.now();
      if (event.data === 'pong') return;
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      if (!packet || !Number.isFinite(packet.now)) return;
      if (packet.type === 'clock') {
        // Estimate half the transit time, with the lowest RTT sample. A
        // browser's wall clock can be out by minutes, or change mid-shot.
        const rtt = this.lastOK - this.probe;
        if (rtt >= 0 && rtt < this.best) {
          this.best = rtt;
          this.offset = packet.now + rtt / 2 - this.lastOK;
        }
        return;
      }
      if (packet.type === 'aim') {
        if (this.ready) this.events.aim(packet.turn, packet.now);
        return;
      }
      if (packet.type !== 'state' || packet.protocol !== PROTOCOL ||
          packet.code !== this.seat.code || packet.rev < this.revision) return;
      if (!this.ready) {
        this.ready = true;
        clearTimeout(this.guard);
        this.backoff = 500;
        this.best = Infinity;
        this.offset = packet.now + Math.min(250, (this.lastOK - this.started) / 2) - this.lastOK;
        this.events.link(true);
        this.sync();
        this.heartbeat = setInterval(() => {
          if (performance.now() - this.lastOK > 24_000) {
            this.closeSocket();
            this.disconnected();
          } else if (ws.readyState === 1) {
            ws.send('ping');
          }
        }, 10_000);
      }
      if (packet.reuseRoster) {
        if (!this.rosters) return this.connect();
        packet.players.forEach((p,i) => p.roster = this.rosters[i]);
      } else this.rosters = packet.players.map(p => p.roster);
      this.revision = packet.rev;
      this.grace = (packet.options.reconnect ?? 45) * 1000;
      this.seat.expires = Date.now() + Math.max(10_000, this.grace, packet.expires - packet.now);
      this.persist();
      this.events.state(packet);
    };
    ws.onclose = (event) => {
      if (ws !== this.ws) return;
      this.closeSocket();
      if ([4001, 4003, 4008].includes(event.code)) {
        this.fail(event.code === 4001 ? '別の画面で対戦を再開しました。' : '参加情報または操作が無効です。');
      } else this.disconnected();
    };
  }

  sync() {
    this.probe = performance.now();
    this.send({ type: 'clock' });
  }

  disconnected() {
    if (!this.seat) return;
    if (performance.now() - this.lastOK > (this.grace ?? REJOIN_MS) || this.seat.expires < Date.now()) {
      this.fail('対戦への再接続に失敗しました。');
      return;
    }
    this.events.link(false);
    this.retry = setTimeout(() => this.connect(), this.backoff);
    this.backoff = Math.min(4_000, this.backoff * 1.65);
  }

  send(data) {
    if (!this.ready || this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify(data));
    return true;
  }

  closeSocket() {
    clearInterval(this.heartbeat);
    clearTimeout(this.guard);
    this.ready = false;
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  fail(reason) {
    this.leave(false);
    this.events.lost(reason);
  }

  leave(resign = true) {
    ++this.generation;
    clearTimeout(this.retry);
    const old = this.seat;
    this.seat = null;
    this.persist();
    this.busy = false;
    if (old && resign && !this.send({ type: 'leave' })) void releaseSeat(old);
    this.closeSocket();
  }
}
