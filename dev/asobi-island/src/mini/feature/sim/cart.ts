import type { Input, MiniHUD } from '../../../contracts';
import { Race, DT, racer, type Racer, controls, lanes, idle, seats, rng, smooth, clamp } from './base';

export const CART_LENGTH = 640;
export const TRACK_WIDTH = 2.8;
export const CART_AIR = 1.04;
export const DERAIL = 1.3;
export const TOP = 25;
export const LIMIT = 76;
export const BOOST = 1.4;
export const SPLITS = [
  { start: 104, end: 185, offset: 8.2 },
  { start: 330, end: 408, offset: 6.5 },
  { start: 505, end: 579, offset: 7.6 },
];
export const HORNS = [200, 420] as const;
export type TrackKind = 'gap' | 'rubble' | 'speed' | 'curve';
export interface Gate {
  d: number;
  kind: TrackKind;
  rails: number;
}
export interface Driver extends Racer {
  boost: number;
  brake: boolean;
  gate: number;
  side: number;
  turnFrom: number;
  scrape: number;
  drift: number;
}
export const gapSize = 5.0;
export function splitAt(d: number) {
  for (const s of SPLITS)
    if (s.start < d && s.end > d) {
      return s.offset * smooth((d - s.start) / 26) * smooth((s.end - d) / 26);
    }
  return 0;
}
export function trackX(d: number, lane: number) {
  const base =
    4.0 * Math.sin(d * 0.036 + 1.4) +
    3.7 * Math.cos(d * 0.07) -
    7.1 * Math.cos((d - 200) * 0.061) * Math.exp(-(((d - 200) / 32) ** 2)) +
    6.7 * Math.cos((d - 420) * 0.06) * Math.exp(-(((d - 420) / 32) ** 2));
  return base + lane * TRACK_WIDTH + Math.sign(lane) * splitAt(d);
}
export const trackY = (d: number) => 1.12 * Math.sin(0.057 * d) - 0.83 * Math.cos(0.089 * d) + 1.1;
export const occupied = (gate: Gate, lane: number) => ((gate.rails >> (lane + 1.5)) & 1) !== 0;

function layout(seed: number): Gate[] {
  const r = rng(seed);
  const side = () => (r() < 0.5 ? 3 : 12);
  const either = () => (r() < 0.5 ? 5 : 10);
  const a = side(),
    b = side(),
    c = side();
  return [
    { d: 27, kind: 'speed', rails: either() },
    { d: 64, kind: 'rubble', rails: 15 },
    { d: 110, kind: 'speed', rails: a },
    { d: 145, kind: 'gap', rails: a },
    { d: HORNS[0], kind: 'curve', rails: 15 },
    { d: 242, kind: 'gap', rails: 15 },
    { d: 276, kind: 'speed', rails: either() },
    { d: 307, kind: 'rubble', rails: either() },
    { d: 340, kind: 'speed', rails: b },
    { d: 370, kind: 'rubble', rails: b },
    { d: HORNS[1], kind: 'curve', rails: 15 },
    { d: 461, kind: 'rubble', rails: 15 },
    { d: 493, kind: 'gap', rails: either() },
    { d: 529, kind: 'speed', rails: c },
    { d: 561, kind: 'gap', rails: c },
    { d: 602, kind: 'gap', rails: 15 },
  ];
}

export class Cart extends Race<Driver> {
  readonly length = CART_LENGTH;
  readonly duration = 43;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.bench();
  }
  readonly people: Driver[] = lanes(this.seed, [-0.5, 0.5, -1.5, 1.5]).map((n) => ({
    ...racer(n, TRACK_WIDTH),
    x: trackX(0, n),
    boost: 0,
    brake: false,
    gate: 0,
    turnFrom: n,
    side: 0,
    scrape: 0,
    drift: 0,
  }));
  readonly gates = layout(this.seed);
  readonly cpu = seats.map(() => ({ seen: -1, target: 0, lead: 0, react: 0, miss: false, acted: false }));
  private canChange(i: number, to: number) {
    const p = this.people[i];
    if (to < -1.5 || to > 1.5 || p.stun || p.air || this.frame - p.lastTurn < 18) return false;
    if (to * p.lane < 0 && SPLITS.some((s) => p.distance > s.start - 9 && p.distance < s.end)) return false;
    return !this.people.some(
      (q, j) =>
        j !== i &&
        !q.out &&
        !q.finished &&
        Math.abs(p.distance - q.distance) < 2.7 &&
        (q.lane === to || (q.turnFrom === to && this.frame - q.lastTurn < 13)),
    );
  }
  private think(i: number, level: number): Input {
    const brain = this.cpu[i],
      p = this.people[i],
      gate = this.gates[p.gate];
    if (!gate || p.out || p.finished) return idle;
    const rnd = this.decision[i];
    if (brain.seen !== p.gate) {
      brain.seen = p.gate;
      brain.target = p.lane;
      brain.acted = false;
      brain.miss = rnd() < [0.26, 0.143, 0.068, 0.018][level];
      brain.react = 1.26 + level * 0.15 + rnd() * 0.15;
      brain.lead = 0.47 + (rnd() - 0.5) * (0.6 - level * 0.14);
      const lane =
        gate.kind === 'speed' && !occupied(gate, p.lane)
          ? [-1.5, -0.5, 0.5, 1.5]
              .filter((n) => occupied(gate, n))
              .sort((a, b) => Math.abs(p.lane - a) - Math.abs(p.lane - b))[0]
          : undefined;
      if (lane !== undefined && !brain.miss && rnd() < 0.52 + level * 0.15) brain.target = lane;
    }
    const left = gate.d - p.distance;
    const t = left / Math.max(12, p.speed);
    let x = 0;
    if (t < brain.react && !this.last[i].x) {
      const step = Math.sign(brain.target - p.lane);
      if (step && this.canChange(i, p.lane + step)) x = step;
    }
    // Attempt to overtake a slower cart when the track is free.
    if (
      !x &&
      t > 1 &&
      this.frame % 16 === 0 &&
      this.people.some(
        (q) =>
          q !== p &&
          !q.out &&
          !q.finished &&
          q.lane === p.lane &&
          q.distance > p.distance &&
          q.distance - p.distance < 4.5 &&
          q.speed <= p.speed,
      )
    ) {
      x = [1, -1].find((v) => this.canChange(i, p.lane + v)) || 0;
    }
    if (gate.kind === 'curve') {
      const brakingDistance = (p.speed * p.speed - (LIMIT / 3.6) ** 2) / (2 * 13);
      const b =
        !brain.miss &&
        left < Math.max(brakingDistance + 4 + (3 - level) * 2, 9) &&
        p.speed > (LIMIT - 3 - level) / 3.6;
      return { x, y: 0, b, a: false };
    }
    if (!brain.miss && !brain.acted && gate.kind !== 'speed' && occupied(gate, p.lane) && t < brain.lead) {
      brain.acted = true;
      return { x, y: 0, a: true, b: false };
    }
    return { x, y: 0, a: false, b: false };
  }

  private drive(i: number, u: Input) {
    const p = this.people[i];
    if (p.out || p.finished) return;
    const { direction, jump } = controls(u, this.last[i]);
    const turn = direction || (Math.abs(u.x) > 0.42 && this.frame - p.lastTurn >= 22 ? Math.sign(u.x) : 0);
    p.land = Math.max(0, p.land - DT);
    p.boost = Math.max(0, p.boost - DT);
    p.scrape = Math.max(0, p.scrape - DT);
    if (p.stun) {
      p.stun = Math.max(0, p.stun - DT);
      if (!p.stun) this.fx('recover', i, p.x, p.distance);
    }
    if (turn && this.canChange(i, p.lane + turn)) {
      p.turnFrom = p.lane;
      p.lane += turn;
      p.lastTurn = this.frame;
      p.side = turn;
    }
    if (!p.stun && !p.air && jump) {
      p.air = CART_AIR;
      this.fx('jump', i, p.x, p.distance);
    }
    if (p.air) {
      p.air = Math.max(0, p.air - DT);
      const phase = p.air / CART_AIR;
      p.height = 4 * 1.78 * phase * (1 - phase);
      if (!p.air) {
        p.land = 0.17;
        this.fx('land', i, p.x, p.distance);
      }
    }
    const brake = !p.stun && !p.air && u.b;
    if (brake && !p.brake) this.fx('brake', i, p.x, p.distance);
    p.brake = brake;
    const target = p.stun ? 7 : brake ? 9.2 : p.boost ? 32.5 : TOP;
    if (!p.air) p.speed += clamp(target - p.speed, DT * (brake ? -13 : -6.8), DT * (p.boost ? 21 : 9.2));
    // Front-to-back integration makes the preceding cart's *new* position
    // available here. Reserve its entire wheelbase when jumping, braking,
    // changing tracks or recovering. An overtake needs a free parallel rail.
    for (const q of this.people) {
      if (q === p || q.out || q.finished) continue;
      const useOld = this.frame - p.lastTurn < 13;
      const blockOld = this.frame - q.lastTurn < 13;
      if (p.lane !== q.lane && !(useOld && p.turnFrom === q.lane) && !(blockOld && q.turnFrom === p.lane))
        continue;
      const gap = q.distance - p.distance;
      if (gap > 0 && gap < 3.0) p.speed = Math.min(p.speed, Math.max(0, (gap - 2.37) / DT));
    }
    this.advance(p, i);
    const progress = smooth((this.frame - p.lastTurn) / 18);
    const from = trackX(p.distance, p.turnFrom),
      to = trackX(p.distance, p.lane);
    p.x = from + (to - from) * progress;
    p.drift = (to - from) * Math.sin(Math.PI * progress);
    const gate = this.gates[p.gate];
    if (gate && p.distance >= gate.d) {
      const lane = progress >= 0.5 ? p.lane : p.turnFrom;
      if (occupied(gate, lane) && !p.stun) {
        if (gate.kind === 'speed') {
          if (!p.air) {
            p.boost = BOOST;
            p.tokens++;
            this.fx('boost', i, p.x, gate.d);
          }
        } else {
          const crash =
            gate.kind === 'curve'
              ? p.speed > LIMIT / 3.6 || !!p.air
              : gate.kind === 'gap'
                ? p.air < (gapSize * 0.5) / Math.max(1, p.speed) ||
                  CART_AIR - p.air < (gapSize * 0.5) / Math.max(1, p.speed)
                : p.height < 0.82;
          if (crash) {
            p.stun = DERAIL;
            p.faults++;
            p.speed = 6;
            p.boost = p.air = p.height = 0;
            p.brake = false;
            this.fx('derail', i, p.x, gate.d, 0.4);
          } else if (gate.kind === 'curve') {
            p.scrape = 0.64;
            if (p.speed >= 68 / 3.6 && brake) {
              p.boost = BOOST;
              this.fx('boost', i, p.x, gate.d);
            }
          }
        }
      }
      p.gate++;
    }
  }

  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.step();
    const commands = seats.map((i) => inputs[i] ?? this.think(i, difficulty));
    // Process leading carts first, rotating equal-distance precedence to avoid
    // permanently winning parity tie-breaks from a particular starting lane.
    const head = [...this.order].sort(
      (a, b) =>
        this.people[b].distance - this.people[a].distance ||
        ((this.initiative[a] + this.frame) % 4) - ((this.initiative[b] + this.frame) % 4),
    );
    for (const i of head) {
      this.drive(i, commands[i]);
      Object.assign(this.last[i], commands[i]);
    }
    this.rank();
  }
  override hud(player: number): MiniHUD {
    const p = this.people[player];
    return { ...super.hud(player), speed: Math.round(p.speed * 3.6) };
  }
}
