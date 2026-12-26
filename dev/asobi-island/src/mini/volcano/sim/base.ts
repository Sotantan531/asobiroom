import type { Input, MiniHUD } from '../../../contracts';
import { Contest, DT, clamp, idle, lanes, rng, seats } from '../../feature/sim/base';

export { DT, clamp, idle, seats };
export const turn = Math.PI * 2;
export function pressed(x: number) {
  return x > 0.42 ? 1 : x < -0.42 ? -1 : 0;
}
export const axis = (x: number, z = 0, a = false, b = false): Input => ({ x, y: z, a, b });
export const action = (a = true, b = false) => axis(0, 0, a, b);
export function steer(x: number, z: number, strength = 1) {
  const d = Math.max(0.001, Math.hypot(x, z));
  return axis((x * strength) / d, (z * strength) / d);
}
export function choose<T>(r: () => number, list: readonly T[]) {
  return list[Math.min(list.length - 1, Math.floor(r() * list.length))];
}
export const error = (r: () => number) => r() + r() + r() - 1.5;
export const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export interface Keys extends Input {
  // A choice is a discrete move with key repeat. Tap is a fresh press.
  choice: number;
  tap: boolean;
  alt: boolean;
  release: boolean;
}

const input = (): Keys => ({ ...idle, choice: 0, tap: false, alt: false, release: false });

// No view, animation callback or elapsed wall time may affect a match.
// CPUs submit the same four controls as a human before any action resolves.
export abstract class Volcano extends Contest {
  readonly active: number[];
  readonly random: () => number;
  readonly keys = seats.map(input);
  private readonly held = [0, 0, 0, 0];
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active = lanes(
      seed ^ 0x7b13394a,
      this.order.filter((i) => this.enabled[i]),
    );
    this.random = rng(seed ^ 0x6ba4b441);
  }
  protected abstract cpu(i: number, level: number, r: () => number): Input;
  protected abstract play(): boolean;
  protected abstract points(i: number): number;
  protected tiebreak(_a: number, _b: number) {
    return 0;
  }
  protected abstract status(i: number): string;
  protected prepare() {}
  protected repeat = 8;
  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.step();
    this.prepare();
    const level = clamp(difficulty | 0, 0, 3);
    for (const i of this.active) {
      const k = this.keys[i],
        prev = this.last[i];
      const u = inputs[i] ?? this.cpu(i, level, this.decision[i]);
      k.x = Number.isFinite(u.x) ? clamp(u.x, -1, 1) : 0;
      k.y = Number.isFinite(u.y) ? clamp(u.y, -1, 1) : 0;
      k.a = !!u.a;
      k.b = !!u.b;
      k.tap = k.a && !prev.a;
      k.alt = k.b && !prev.b;
      k.release = !k.a && prev.a;
      const dx = pressed(k.x);
      const n = (this.held[i] = dx ? (dx === pressed(prev.x) ? this.held[i] + 1 : 1) : 0);
      k.choice = n === 1 || (this.repeat > 0 && n >= 19 && (n - 19) % this.repeat === 0) ? dx : 0;
      prev.x = k.x;
      prev.y = k.y;
      prev.a = k.a;
      prev.b = k.b;
    }
    this.done = this.play() || this.time >= this.duration;
    for (const i of this.active) this.scores[i] = Math.max(0, Math.floor(this.points(i)));
    this.order.sort(
      (a, b) =>
        Number(this.enabled[b]) - Number(this.enabled[a]) ||
        this.scores[b] - this.scores[a] ||
        this.tiebreak(a, b) ||
        this.initiative[a] - this.initiative[b],
    );
  }
  hud(player: number): MiniHUD {
    return { rank: this.order.indexOf(player) + 1, label: this.status(player) };
  }
}

export class Body {
  vx = 0;
  vz = 0;
  stride = 0;
  cool = 0;
  dash = 0;
  stun = 0;
  lost = 0;
  constructor(
    public x = 0,
    public z = 0,
    public yaw = 0,
  ) {}
  get radius() {
    return Math.hypot(this.x, this.z);
  }
  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  walk(k: Input, speed: number, grip: number, ax = 0, az = 0) {
    const d = Math.hypot(k.x, k.y);
    const force = d < 0.1 ? 0 : speed / Math.max(1, d);
    if (d > 0.1 && speed > 0) this.yaw = Math.atan2(k.x, k.y);
    this.vx += ((k.x * force - this.vx) * grip + ax) * DT;
    this.vz += ((k.y * force - this.vz) * grip + az) * DT;
    this.advance();
  }
  advance() {
    this.x += this.vx * DT;
    this.z += this.vz * DT;
    this.stride += this.speed * DT;
  }
  rush(k: Input, speed: number, steps: number, delay: number) {
    if (Math.hypot(k.x, k.y) > 0.1) this.yaw = Math.atan2(k.x, k.y);
    this.dash = steps;
    this.cool = delay;
    this.vx = Math.sin(this.yaw) * speed;
    this.vz = Math.cos(this.yaw) * speed;
  }
  wall(radius: number, bounce = 0.18) {
    const d = this.radius;
    if (d < radius) return;
    const x = this.x / d,
      z = this.z / d;
    this.x = x * radius;
    this.z = z * radius;
    const speed = Math.max(0, this.vx * x + this.vz * z) * (1 + bounce);
    this.vx -= speed * x;
    this.vz -= speed * z;
  }
  repel(x: number, z: number, radius: number, bounce = 0.18) {
    const dx = this.x - x,
      dz = this.z - z;
    const d = Math.hypot(dx, dz);
    if (d >= radius) return;
    const nx = d > 0.0001 ? dx / d : 1,
      nz = d > 0.0001 ? dz / d : 0;
    this.x = x + nx * radius;
    this.z = z + nz * radius;
    const speed = Math.min(0, this.vx * nx + this.vz * nz) * (1 + bounce);
    this.vx -= speed * nx;
    this.vz -= speed * nz;
  }
}
export function circle<T extends Body>(
  seats: readonly number[],
  radius: number,
  make: (x: number, z: number, yaw: number) => T,
  offset = 0,
) {
  return [0, 1, 2, 3].map((i) => {
    const angle = offset + (turn * Math.max(0, seats.indexOf(i))) / Math.max(1, seats.length);
    return make(radius * Math.sin(angle), radius * Math.cos(angle), angle + Math.PI);
  });
}

export function separate(people: readonly Body[], order: readonly number[], size: number, frame: number) {
  for (let a = 0; a < order.length; a++) {
    const p = people[order[(a + frame) % order.length]];
    if (p.lost) continue;
    for (let b = a + 1; b < order.length; b++) {
      const q = people[order[(b + frame) % order.length]];
      if (q.lost) continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      if (d >= size) continue;
      const nx = d > 0.00001 ? dx / d : 1,
        nz = d > 0.00001 ? dz / d : 0;
      const depth = (size - d) * 0.5;
      p.x -= nx * depth;
      p.z -= nz * depth;
      q.x += nx * depth;
      q.z += nz * depth;
      const hit = 0.57 * Math.max(0, (p.vx - q.vx) * nx + (p.vz - q.vz) * nz);
      p.vx -= nx * hit;
      p.vz -= nz * hit;
      q.vx += nx * hit;
      q.vz += nz * hit;
    }
  }
}
