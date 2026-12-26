import { createMatch } from '../src/game/engine';
import { seats } from '../src/game/random';
import { Session, canSkip } from '../src/game/session';
import type { Config, Decision } from '../src/game/state';
import { decode, encode, validCode } from '../src/game/tape';
import { simulate } from '../src/mini/factory';
import { available } from '../src/mini/catalog';
import { protocol, roomModes, type EventData, type Command, type Frame, type Lobby } from '../src/net/protocol';

export interface Peer {
  send: (message: EventData) => void;
  close: () => void;
}
interface Member {
  ticket: string;
  peer?: Peer;
  ready: boolean;
  last: number;
  seat: number;
  value: number;
  queue: number[];
  sent: number;
  secret?: number;
  vote: boolean;
  synced: number;
}
const idle = encode({ x: 0, y: 0, a: false, b: false });
const integer = (n: number, max: number, min = 0) => Number.isInteger(n) && n >= min && n <= max;
const error = (peer: Peer, text: string, fatal = false) => {
  peer.send({ type: 'error', text, fatal });
  if (fatal) peer.close();
};
function allowed(d: Decision) {
  switch (d?.kind) {
    case 'next':
    case 'pass':
    case 'roll':
      return true;
    case 'buy':
      return integer(d.item, 99);
    case 'use':
      return integer(d.slot, 2) && (d.target === undefined || integer(d.target, 6, -1));
    case 'choose':
      return integer(d.index, 9);
    default:
      return false;
  }
}
const newConfig = (): Config => ({ heroes: [...seats], level: 1, humans: 1, mode: 'adventure', game: 9 });

// Each room has a single owner of time, RNG, outcomes, turn ownership and
// membership. Peers send only their own commands. No client-provided scores.
export class Table {
  config = newConfig();
  members: Member[] = [];
  roundId = 0;
  host = -1;
  session?: Session;
  lastTick = 0;
  lastBeat = 0;
  constructor(public code: string) {}
  get live() {
    return this.members.filter((m) => m.peer);
  }
  get finished() {
    return this.session?.s.stage.type === 'finish';
  }
  lobby() {
    const lobby: Lobby = {
      code: this.code,
      host: this.host,
      config: this.config,
      members: this.members.map(({ seat, peer, ready }) => ({ seat, live: !!peer, ready })),
    };
    for (const m of this.live) m.peer!.send({ type: 'lobby', lobby, playing: !!this.session });
  }
  join(peer: Peer, hello: Command, now: number) {
    if (hello?.type !== 'hello' || hello.protocol !== protocol)
      return error(peer, '再読み込みしてから参加してください。', true);
    let m = this.members.find((u) => u.ticket === hello.ticket);
    if (hello.ticket && !m) return error(peer, 'この席の再接続期限が切れました。', true);
    if (!m) {
      if (this.session) return error(peer, 'このルームは対戦中です。', true);
      const seat = seats.find((i) => !this.members.some((m) => m.seat === i));
      if (seat === undefined) return error(peer, 'ルームは満員です。', true);
      m = {
        seat,
        ready: false,
        ticket: crypto.randomUUID(),
        last: now,
        queue: [],
        value: idle,
        sent: 0,
        vote: false,
        synced: 0,
      };
      this.members.push(m);
    }
    const previous = m.peer;
    m.peer = peer;
    m.last = now;
    m.ticket = crypto.randomUUID();
    m.queue = [];
    m.value = idle;
    previous?.close();
    if (this.host < 0) this.host = m.seat;
    peer.send({ type: 'welcome', code: this.code, ticket: m.ticket, seat: m.seat });
    this.lobby();
    if (this.session) this.frame(m, true);
  }
  disconnect(peer: Peer, leave = false) {
    const m = this.members.find((p) => p.peer === peer);
    if (!m) return;
    m.peer = undefined;
    m.ready = false;
    m.vote = false;
    if (leave) {
      m.ticket = '';
      if (!this.session) this.members.splice(this.members.indexOf(m), 1);
    }
    if (this.host === m.seat) this.host = this.live[0]?.seat ?? -1;
    this.lobby();
  }
  configure(c: Config) {
    if (!c || !roomModes.some((mode) => mode === c.mode) || !available.includes(c.game) || !integer(c.level, 3))
      return;
    Object.assign(this.config, { level: c.level, mode: c.mode, game: c.game });
    for (const m of this.members) m.ready = false;
    this.lobby();
  }
  receive(peer: Peer, cmd: Command, now: number) {
    const m = this.members.find((a) => a.peer === peer);
    if (!m) {
      this.join(peer, cmd, now);
      return;
    }
    m.last = now;
    if (cmd?.type === 'ping') {
      peer.send({ type: 'pong' });
      return;
    }
    if (cmd?.type === 'leave') {
      this.disconnect(peer, true);
      peer.close();
      return;
    }
    const q = this.session,
      host = m.seat === this.host;
    if (!q) {
      if (cmd?.type === 'hero' && integer(cmd.hero, 3)) {
        const h = this.config.heroes,
          index = h.indexOf(cmd.hero);
        if (index !== m.seat && this.members.some((p) => p.seat === index))
          return error(peer, 'ほかの人が選んでいます。');
        [h[index], h[m.seat]] = [h[m.seat], h[index]];
        m.ready = false;
        this.lobby();
      }
      if (cmd?.type === 'ready') {
        m.ready = !m.ready;
        this.lobby();
      }
      if (!host) return;
      if (cmd?.type === 'config') {
        this.configure(cmd.config);
        return;
      }
      if (cmd?.type === 'start') {
        if (!this.live.every((p) => p.ready)) return error(peer, '全員が準備完了になるまで待とう！');
        this.start(now);
      }
      return;
    }
    if (cmd?.type === 'rematch' && host && this.finished) {
      this.session = undefined;
      this.members = this.live;
      for (const p of this.members) p.ready = false;
      this.lobby();
      return;
    }
    if (cmd?.type === 'sync' && now - m.synced > 1500) {
      this.frame(m, true);
      m.synced = now;
      return;
    }
    if ((cmd?.type !== 'act' && cmd?.type !== 'input') || cmd.seq !== q.s.seq || cmd.roundId !== this.roundId)
      return;
    if (cmd.type === 'act') {
      const d = cmd.decision;
      if (!allowed(d)) return;
      if (d.kind === 'next') {
        if (!canSkip(q.s, q.elapsed)) return;
        m.vote = true;
        if (!this.live.every((p) => p.vote)) {
          this.broadcast(false);
          return;
        }
      }
      if (!q.act(d, m.seat)) error(peer, '今はその操作ができません。');
    } else if ((q.playing || q.inTrial) && validCode(cmd.value)) {
      // Preserve short taps across two network updates without buffering long
      // bursts. Stale frames never cross the next stage boundary.
      if (m.queue.length < 5) m.queue.push(cmd.value);
      else m.queue[4] = cmd.value;
    }
  }
  start(now: number) {
    this.roundId++;
    this.lastTick = now;
    this.lastBeat = now;
    this.members = this.live;
    this.config.humans = this.members.length;
    const state = createMatch(this.config, crypto.getRandomValues(new Uint32Array(1))[0]);
    for (const p of state.players) p.human = this.members.some((m) => m.seat === p.id);
    const q = (this.session = new Session(state, true));
    q.auto = (i) => !this.members.some((p) => p.seat === i && p.peer);
    q.poll = () =>
      seats.map((i) => {
        const m = this.members.find((p) => p.seat === i && p.peer);
        if (!m) return null;
        if (m.queue.length) m.value = m.queue.shift()!;
        return decode(m.value);
      });
    q.changed = () => {
      q.s.seed = crypto.getRandomValues(new Uint32Array(1))[0];
      if (!q.ready) q.setupSim(simulate);
      for (const p of this.members) {
        p.vote = false;
        p.value = idle;
        p.queue = [];
        p.secret = undefined;
        p.sent = 0;
      }
      this.broadcast(true);
    };
    this.lobby();
    q.changed();
  }
  frame(m: Member, full: boolean) {
    const q = this.session;
    if (!m.peer || !q) return;
    // The board's future RNG stream is private. The current challenge's seed
    // and all resolved actions are public for deterministic replay.
    const msg: Frame = {
      type: 'frame',
      roundId: this.roundId,
      seq: q.s.seq,
      ticks: q.ticks,
      until: Number.isFinite(q.endAt) ? q.endAt : null,
      votes: this.live.filter((p) => p.vote).map((p) => p.seat),
      from: 0,
    };
    if (full) msg.state = { ...q.s, seed: 0, log: q.s.log.slice(-60) };
    if (q.playing || q.inTrial) {
      const src = q.recorder.data;
      const secret = (q.sim?.privateFrom ?? -1) >= 0 ? q.sim!.privateFrom : undefined;
      const reveal = m.secret !== undefined && secret !== m.secret;
      msg.from = full || reveal ? 0 : m.sent;
      // A sealed choice is never forwarded to another client while it can
      // influence their bid. At reveal send the authoritative transcript.
      const edits = src.changes;
      let i = edits.length;
      while (i && edits[i - 1][0] >= msg.from) i--;
      msg.tape = {
        frames: src.frames,
        changes: edits.slice(i).filter(([f, id]) => secret === undefined || f < secret || id === m.seat),
      };
      m.sent = src.frames;
      m.secret = secret;
    }
    m.peer.send(msg);
  }
  broadcast(full: boolean) {
    for (const p of this.live) this.frame(p, full);
  }
  tick(now: number) {
    for (const m of this.live)
      if (now - m.last > 30000) {
        const c = m.peer!;
        this.disconnect(c);
        c.close();
      }
    if (!this.session) {
      const old = this.members.length;
      this.members = this.members.filter((m) => m.peer || now - m.last < 30000);
      if (old !== this.members.length) this.lobby();
    }
    const elapsed = Math.min(0.25, Math.max(0, now - this.lastTick) / 1000);
    this.lastTick = now;
    const q = this.session;
    if (!q || !this.live.length || this.finished) return;
    const seq = q.s.seq;
    q.update(elapsed);
    if (q.s.seq === seq && (q.inTrial || q.playing || now - this.lastBeat >= 1000)) {
      this.lastBeat = now;
      this.broadcast(false);
    }
  }
}
