import type { Session } from '../game/session';
import type { Decision } from '../game/state';
import { encode } from '../game/tape';
import type { Input } from '../contracts';
import { protocol, validRoom, type Lobby, type Command, type EventData, type Frame } from './protocol';
import { receiveFrame } from './playback';
interface Rejoin {
  code: string;
  ticket: string;
}
const store = 'asobi-island.dev.seat.v1';
export function savedSeat(): Rejoin | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(store) ?? 'null');
    return r && validRoom.test(r.code) && /^[a-f0-9-]{36}$/.test(r.ticket) ? r : null;
  } catch {
    return null;
  }
}
export interface Delegate {
  lobby: (playing: boolean) => void;
  stage: (m: Frame, fresh: boolean) => void;
  message: (text: string) => void;
  lost: () => void;
  current: () => Session | undefined;
}
export class Link {
  lobby?: Lobby;
  seat = -1;
  connecting = false;
  room?: Rejoin;
  roundId = -1;
  private ws?: WebSocket;
  private wait = 0;
  private retries = 0;
  private ping = 0;
  private last = -1;
  private pending: Frame[] = [];
  private sync = false;
  private lastActivity = 0;
  private connectedAt = 0;
  private inputTime = 0;
  constructor(private cb: Delegate) {}
  get host() {
    return !!this.lobby && this.seat === this.lobby.host;
  }
  private clear() {
    window.clearTimeout(this.wait);
    window.clearInterval(this.ping);
    const old = this.ws;
    this.ws = undefined;
    old?.close();
  }
  leave(forget = true) {
    if (forget && this.room) {
      this.send({ type: 'leave' });
      try {
        if (savedSeat()?.code === this.room.code) sessionStorage.removeItem(store);
      } catch {}
    }
    this.clear();
    this.connecting = false;
    this.seat = -1;
    this.room = undefined;
    this.lobby = undefined;
    this.pending = [];
    this.roundId = -1;
    this.retries = 0;
  }
  send(data: Command) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(data));
  }
  connect(code: string, token?: string) {
    if (code !== 'new' && !validRoom.test(code)) {
      this.cb.message('6文字のルームコードを入力してください。');
      return;
    }
    this.clear();
    this.connecting = true;
    if (token) this.room = { code, ticket: token };
    const url = new URL('./online/' + code, location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    let s: WebSocket;
    try {
      s = this.ws = new WebSocket(url);
    } catch {
      this.failed();
      return;
    }
    this.connectedAt = Date.now();
    this.ping = window.setInterval(() => {
      if (!this.connecting) this.send({ type: 'ping' });
      if (
        Date.now() - (this.connecting ? this.connectedAt : this.lastActivity) >
        (this.connecting ? 8500 : 17000)
      )
        s.close();
    }, 5000);
    s.onopen = () => {
      if (this.ws === s) this.send({ type: 'hello', protocol, ticket: token });
    };
    s.onclose = () => {
      if (this.ws === s) this.failed();
    };
    s.onmessage = (ev) => {
      if (this.ws !== s || typeof ev.data !== 'string') return;
      this.lastActivity = Date.now();
      const m = JSON.parse(ev.data) as EventData;
      switch (m.type) {
        case 'welcome':
          this.seat = m.seat;
          this.connecting = false;
          this.last = -1;
          this.sync = false;
          this.pending = [];
          this.room = { code: m.code, ticket: m.ticket };
          try {
            sessionStorage.setItem(store, JSON.stringify(this.room));
          } catch {}
          if (this.retries) this.cb.message('ルームに復帰しました。');
          this.retries = 0;
          break;
        case 'lobby':
          this.lobby = m.lobby;
          this.cb.lobby(m.playing);
          break;
        case 'frame': {
          if (m.state) {
            const fresh = m.roundId !== this.roundId || !this.cb.current();
            this.pending = [];
            this.sync = false;
            this.roundId = m.roundId;
            this.last = -1;
            this.cb.stage(m, fresh);
          }
          this.pending.push(m);
          this.flush();
          break;
        }
        case 'error':
          this.cb.message(m.text);
          if (m.fatal) {
            this.leave();
            this.cb.lost();
          }
          break;
      }
    };
  }
  private failed() {
    this.clear();
    if (this.room && this.retries++ < 8) {
      this.connecting = true;
      this.cb.message('通信が途切れました。再接続しています…');
      this.wait = window.setTimeout(
        () => {
          if (this.room) this.connect(this.room.code, this.room.ticket);
        },
        Math.min(4500, 500 * this.retries),
      );
    } else {
      this.cb.message('接続できませんでした。認証とルームコードを確認してください。');
      this.leave(false);
      this.cb.lost();
    }
  }
  flush() {
    const q = this.cb.current();
    if (!q?.ready || !q.online) return;
    for (const msg of this.pending) {
      if (this.sync) break;
      if (!receiveFrame(q, msg)) {
        this.sync = true;
        this.send({ type: 'sync' });
        break;
      }
      if (msg.votes.includes(this.seat)) {
        const btn = document.querySelector<HTMLButtonElement>('#ui [data-cmd="next"]');
        if (btn) {
          btn.disabled = true;
          const label = btn.querySelector('span');
          if (label) label.textContent = 'ほかの人を待っています';
        }
      }
      const timer = document.getElementById('room-wait');
      if (timer) timer.textContent = Number.isFinite(q.remaining) ? q.remaining + '秒' : '';
    }
    this.pending = [];
  }
  action(decision: Decision) {
    const q = this.cb.current();
    if (q?.online) this.send({ type: 'act', decision, seq: q.s.seq, roundId: this.roundId });
  }
  input(q: Session, r: Input | null) {
    if (this.connecting || !q.online || (!q.inTrial && !q.playing) || !r) return;
    const code = encode(r);
    const now = performance.now();
    if (code === this.last && now - this.inputTime < 1800) return;
    if (((code ^ this.last) & 12288) === 0 && now - this.inputTime < 19) return;
    this.last = code;
    this.inputTime = now;
    this.send({ type: 'input', seq: q.s.seq, roundId: this.roundId, value: code });
  }
}
