import type { Input, MiniHUD, MiniSim } from '../../../contracts';
import { cap, integer, sample, seats, shuffle, type Stream } from '../../../game/random';

export { cap, integer, sample, seats, shuffle };
export const dt = 1 / 60;
export const tau = 2 * Math.PI;
export const idle: Input = { x: 0, y: 0, a: false, b: false };
export const key = (x = 0, y = 0, a = false, b = false): Input => ({ x, y, a, b });
export const tap = (a = true, b = false) => key(0, 0, a, b);
export const soft = (x: number) => {
  x = cap(x, 0, 1);
  return x * x * (3 - 2 * x);
};
export const slots = <T>(n: number, f: (j: number) => T) => Array.from({ length: n }, (_, j) => f(j));
/** Keep collection discs separate without moving a character out of bounds. */
export function spread(
  active: number[],
  people: { x: number; z: number }[],
  width: number,
  depth: number,
  radius = 0.9,
) {
  for (let k = 0; k < active.length; k++)
    for (let j = k + 1; j < active.length; j++) {
      const p = people[active[k]],
        q = people[active[j]],
        d = delta(p, q);
      if (d > radius) continue;
      const push = (radius - d) / 2;
      const x = d < 0.0001 ? push : (push * (p.x - q.x)) / d;
      const z = d < 0.0001 ? 0 : (push * (p.z - q.z)) / d;
      p.x = cap(p.x + x, -width, width);
      p.z = cap(p.z + z, -depth, depth);
      q.x = cap(q.x - x, -width, width);
      q.z = cap(q.z - z, -depth, depth);
    }
}

export const maxStep = (start: number, end: number, step: number) => start + cap(end - start, -step, step);
export const gap = (x: number, y: number) => Math.hypot(x, y);
export const aim = (x: number, y: number, a = false, b = false): Input => {
  const d = Math.max(1e-5, gap(x, y));
  return key(x / d, y / d, a, b);
};
export const walk = (p: { x: number; z: number }, to: { x: number; z: number }, a = false, b = false) =>
  aim(to.x - p.x, to.z - p.z, a, b);
export const delta = (p: { x: number; z: number }, q: { x: number; z: number }) => gap(q.x - p.x, q.z - p.z);
export type CueName =
  | 'land'
  | 'smash'
  | 'grab'
  | 'jump'
  | 'shoot'
  | 'bull'
  | 'step'
  | 'spin'
  | 'warn'
  | 'splash'
  | 'go'
  | 'finish'
  | 'gong'
  | 'bee'
  | 'crack'
  | 'miss'
  | 'coin'
  | 'win'
  | 'select'
  | 'shift'
  | 'lift'
  | 'swing'
  | 'stroke'
  | 'drop'
  | 'glint'
  | 'alert'
  | 'chime';
export type Cue = { serial: number; frame: number; kind: CueName; player: number; amount: number };
export interface Control extends Input {
  pressA: boolean;
  pressB: boolean;
  releaseA: boolean;
  releaseB: boolean;
  card: number;
  direction: number;
  horizontal: number;
  repeat: number;
}
// One cardinal stroke even when a digital pad reports a diagonal for a frame.
// 0=up, 1=right, 2=down, 3=left.
export function compass(raw: Input) {
  if (Math.max(Math.abs(raw.x), Math.abs(raw.y)) < 0.43) return -1;
  if (Math.abs(raw.y) > Math.abs(raw.x)) return raw.y > 0 ? 2 : 0;
  return raw.x > 0 ? 1 : 3;
}
export const dx = [0, 1, 0, -1],
  dz = [-1, 0, 1, 0];
export const arrows = ['↑', '→', '↓', '←'];
export const cardinal = (d: number) => (d < 0 ? idle : key(dx[d], dz[d]));
export class Hands {
  previous = idle;
  axis = 0;
  held = 0;
  command(raw: Input): Control {
    const old = this.previous;
    const x = Number.isFinite(raw.x) ? Math.round(20 * cap(raw.x, -1, 1)) / 20 || 0 : 0;
    const y = Number.isFinite(raw.y) ? Math.round(20 * cap(raw.y, -1, 1)) / 20 || 0 : 0;
    const length = Math.max(1, gap(x, y));
    this.previous = key(x / length, y / length, !!raw.a, !!raw.b);
    const card = compass(this.previous);
    const axis = Math.abs(x) >= 0.43 ? Math.sign(x) : 0;
    const horizontal = axis !== this.axis ? axis : 0;
    this.held = horizontal || !axis ? 0 : this.held + 1;
    this.axis = axis;
    return {
      ...this.previous,
      pressA: !!raw.a && !old.a,
      pressB: !!raw.b && !old.b,
      releaseA: old.a && !raw.a,
      releaseB: old.b && !raw.b,
      card,
      direction: card === compass(old) ? -1 : card,
      horizontal,
      repeat: horizontal || (this.held >= 16 && this.held % 5 === 1 ? axis : 0),
    };
  }
}

type Brain = { rng: Stream; next: number; pad: Input };
export abstract class Jungle implements MiniSim {
  abstract readonly duration: number;
  frame = 0;
  done = false;
  readonly order: number[];
  readonly active: number[];
  readonly mask: boolean[];
  readonly scores = [0, 0, 0, 0];
  readonly scenes: Stream;
  readonly cues: Cue[] = [];
  protected readonly tie = [0, 0, 0, 0];
  protected readonly initiative: number[];
  private readonly hands = seats.map(() => new Hands());
  private readonly brains: Brain[];
  private serial = 0;
  constructor(
    readonly seed: number,
    active: readonly number[] = seats,
  ) {
    this.scenes = { seed: seed >>> 0 };
    this.mask = seats.map((i) => active.includes(i));
    this.active = shuffle(
      { seed: seed ^ 0x268521f3 },
      seats.filter((i) => this.mask[i]),
    );
    this.initiative = shuffle({ seed: seed ^ 0x7f2c83e5 }, seats);
    this.order = this.active.concat(seats.filter((i) => !this.mask[i]));
    // CPU error streams do not influence the course or other controllers.
    this.brains = seats.map((i) => ({
      rng: { seed: seed ^ Math.imul(i + 1, 0x9e3779b1) },
      next: 0,
      pad: idle,
    }));
  }
  get time() {
    return this.frame * dt;
  }
  get stamp() {
    return Math.max(0, this.frame - 1);
  }
  protected random(i: number) {
    return sample(this.brains[i].rng);
  }
  protected wobble(i: number, spread: number) {
    return (this.random(i) * 2 - 1) * spread;
  }
  protected onBeat(i: number, period: number) {
    const b = this.brains[i];
    if (b.next > this.frame) return false;
    b.next = this.frame + Math.max(1, Math.round(period * (0.8 + this.random(i) * 0.4)));
    return true;
  }
  protected steer(i: number, period: number, f: () => Input) {
    const b = this.brains[i];
    if (this.onBeat(i, period)) b.pad = f();
    return b.pad;
  }
  protected cue(kind: CueName, player = -1, amount = 0) {
    this.cues.push({ serial: this.serial++, frame: this.frame, kind, player, amount });
  }
  protected abstract think(i: number, level: number): Input;
  protected abstract update(controllers: Control[]): void;
  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.frame++;
    while (this.cues.length && this.cues[0].frame < this.frame - 120) this.cues.shift();
    const level = cap(Math.round(difficulty), 0, 3);
    // Capture all four controls before changing shared game state.
    const commands = seats.map((i) =>
      this.hands[i].command(this.mask[i] ? (inputs[i] ?? this.think(i, level)) : idle),
    );
    this.update(commands);
    this.order.sort(
      (a, b) =>
        +this.mask[b] - +this.mask[a] ||
        this.scores[b] - this.scores[a] ||
        this.tie[b] - this.tie[a] ||
        this.initiative[a] - this.initiative[b],
    );
    if (this.frame >= Math.round(this.duration * 60)) this.done = true;
  }
  hud(i: number): MiniHUD {
    return { label: i + 1 + 'P　' + this.scores[i] + '点' };
  }
}

export const survival = (frame: number) => Math.ceil(frame / 6);
export function raceScore(travel: number, length: number, finish: number, duration: number) {
  return (
    Math.floor(Math.min(travel, length) * 10) + (finish ? 1 + Math.floor((duration * 60 - finish) / 3) : 0)
  );
}
export function timeLeft(frames: number) {
  return (Math.max(0, Math.ceil(frames / 6)) * 0.1).toFixed(1);
}
