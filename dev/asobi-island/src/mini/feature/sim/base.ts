import type { Input, MiniHUD, MiniSim } from '../../../contracts';

// The same simulation runs on a local device, in replay and in the room.
// No animation time, viewport sizes or rendering randomness enter the rules.
export const DT = 1 / 60;
export const seats = [0, 1, 2, 3] as const;
export const idle: Input = { x: 0, y: 0, a: false, b: false };
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function smooth(x: number) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
export function rng(seed: number) {
  // Mix neighboring match seeds before generating a newly arranged stage.
  let state = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  state = Math.imul(state ^ (state >>> 15), 0x846ca68b);
  state ^= state >>> 16;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) * (1 / 4294967296);
  };
}
export function lanes(seed: number, positions: number[]) {
  const random = rng(seed ^ 0x176971ab);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  return positions;
}
export function controls(input: Input, previous: Input) {
  const dx = Number.isFinite(input.x) ? Math.sign(input.x) * +(Math.abs(input.x) > 0.35) : 0;
  return {
    direction: dx !== Math.sign(previous.x) || Math.abs(previous.x) <= 0.35 ? dx : 0,
    jump: input.a && !previous.a,
    slide: input.b && !previous.b,
  };
}

export type EffectName =
  | 'splash'
  | 'charge'
  | 'block'
  | 'push'
  | 'guard'
  | 'jump'
  | 'land'
  | 'slide'
  | 'caught'
  | 'trip'
  | 'coin'
  | 'boost'
  | 'derail'
  | 'recover'
  | 'finish'
  | 'warn'
  | 'brake';
export interface Effect {
  index: number;
  time: number;
  kind: EffectName;
  player: number;
  x: number;
  z: number;
  y: number;
}

export abstract class Contest implements MiniSim {
  abstract readonly duration: number;
  readonly order = [0, 1, 2, 3];
  readonly enabled: boolean[];
  protected readonly initiative: number[];
  readonly scores = [0, 0, 0, 0];
  readonly effects: Effect[] = [];
  protected readonly last = seats.map(() => ({ ...idle }));
  protected readonly decision: (() => number)[];
  private serial = 0;
  frame = 0;
  done = false;
  get time() {
    return this.frame * DT;
  }
  constructor(
    readonly seed: number,
    active: readonly number[] = seats,
  ) {
    this.enabled = seats.map((i) => active.includes(i));
    // Seeded precedence breaks perfect ties without a fixed seat advantage.
    this.initiative = lanes(seed ^ 0x6fa374d5, [...seats]);
    this.order.sort(
      (a, b) => Number(this.enabled[b]) - Number(this.enabled[a]) || this.initiative[a] - this.initiative[b],
    );
    // A dropped controller must not change the decisions of unrelated CPUs.
    this.decision = seats.map((i) => rng(seed ^ Math.imul(i + 1, 0x27d4eb2d)));
  }
  abstract tick(inputs: (Input | null)[], difficulty: number): void;
  abstract hud(player: number): MiniHUD;

  protected fx(kind: EffectName, player: number, x: number, z: number, y = 0) {
    this.effects.push({ index: this.serial++, time: this.time, player, x, z, y, kind });
  }
  protected step() {
    this.frame++;
    if (this.effects.length && this.effects[0].time < this.time - 2.8) {
      let discard = 1;
      while (discard < this.effects.length && this.effects[discard].time < this.time - 2.8) discard++;
      this.effects.splice(0, discard);
    }
  }
}

// Distances on a race course are in metres along the course. Players cannot
// gain distance from repeatedly colliding with a player ahead.
export interface Racer {
  x: number;
  lane: number;
  stride: number;
  distance: number;
  speed: number;
  height: number;
  air: number;
  stun: number;
  land: number;
  lastTurn: number;
  finished: number;
  out: boolean;
  tokens: number;
  faults: number;
}
export const racer = (lane: number, spacing: number): Racer => ({
  x: lane * spacing,
  lane,
  distance: 0,
  speed: 0,
  stride: 0,
  height: 0,
  air: 0,
  stun: 0,
  land: 0,
  lastTurn: -60,
  finished: 0,
  out: false,
  tokens: 0,
  faults: 0,
});
export abstract class Race<T extends Racer> extends Contest {
  abstract readonly length: number;
  abstract readonly people: T[];
  protected bench() {
    for (const i of seats) if (!this.enabled[i]) this.people[i].out = true;
  }
  protected rank() {
    const ps = this.people;
    this.order.sort((a, b) => {
      const A = ps[a],
        B = ps[b];
      return (
        Number(this.enabled[b]) - Number(this.enabled[a]) ||
        (A.finished || Infinity) - (B.finished || Infinity) ||
        B.distance - A.distance ||
        B.tokens - A.tokens ||
        A.faults - B.faults ||
        this.initiative[a] - this.initiative[b]
      );
    });
    // Time credit only starts past the finish line. A DNF cannot win on tokens.
    for (const i of seats) {
      const p = ps[i];
      this.scores[i] =
        Math.floor(p.distance * 10) + (p.finished ? 1 + Math.floor((this.duration - p.finished) * 100) : 0);
    }
    this.done = this.time >= this.duration || ps.every((p) => p.finished || p.out);
  }
  protected advance(p: T, i: number) {
    const delta = p.speed * DT;
    p.distance += delta;
    p.stride += delta;
    if (p.distance >= this.length) {
      p.finished = this.time - (p.distance - this.length) / p.speed;
      p.distance = this.length;
      this.fx('finish', i, p.x, p.distance);
    }
  }
  hud(player: number): MiniHUD {
    const p = this.people[player];
    return {
      progress: p.distance / this.length,
      markers: this.people.map((c) => c.distance / this.length),
      distance: Math.ceil(this.length - p.distance),
      rank: this.order.indexOf(player) + 1,
    };
  }
}
