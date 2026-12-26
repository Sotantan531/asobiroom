import { Volcano, DT, axis, clamp, idle, seats, error } from './base';
export const BALL = 0.47;
export const RELEASE = 4.38;
export const AIM_LIMIT = 273;
export const DRAG = 4.64;
export const SIDE = 4.71;
export const IRON_ROUNDS = 4;
export const WALL_RESTITUTION = 0.89;
export const HOUSE = 2.385;
export const BANK_BONUS = 496;

// At the side wall only the normal component is damped. Unfolding the
// second leg gives the launch angle, and work against drag fixes its speed.
export function bankLine(x: number, target: { x: number; z: number }) {
  const side = Math.sign(x) || Math.sign(target.x) || 1;
  const first = SIDE - side * x,
    second = SIDE - side * target.x;
  const tangent = (first + second / WALL_RESTITUTION) / (RELEASE - target.z);
  const angle = Math.atan(tangent);
  const after = Math.atan(WALL_RESTITUTION * tangent);
  const speedRatio = Math.cos(angle) ** 2 + (WALL_RESTITUTION * Math.sin(angle)) ** 2;
  const distance = first / Math.sin(angle) + second / Math.sin(after) / speedRatio;
  return { angle: angle * side, speed: Math.sqrt(2 * DRAG * distance) };
}
// Distance here means the roll without a wall. It is used solely to draw a
// prediction; other iron balls can change this at any time during the roll.
export function predict(x: number, direction: number, distance: number) {
  const vx = Math.sin(direction),
    vz = -Math.cos(direction);
  const wall = Math.sign(vx) * SIDE;
  const leg = vx === 0 ? Infinity : (wall - x) / vx;
  if (distance < leg) return { x: x + distance * vx, z: RELEASE + distance * vz, bank: false };
  const rx = -WALL_RESTITUTION * vx;
  const length = Math.hypot(rx, vz);
  const next = (distance - leg) * length;
  return { x: wall + next * rx, z: RELEASE + leg * vz + next * vz, bank: true };
}
const RATE = 0.91;
export function force(frames: number) {
  const t = (frames % 134) / 67;
  return clamp(t <= 1 ? t : 2 - t);
}
export const speed = (power: number) => 5.12 + power * 6.68;
export class Rolling extends Volcano {
  readonly duration = 38;
  readonly targets = Array.from({ length: IRON_ROUNDS }, () => ({
    x: (this.random() - 0.5) * 3.84,
    z: -2.36 - this.random() * 2.23,
  }));
  readonly people = seats.map(() => ({
    x: 0,
    z: RELEASE,
    vx: 0,
    vz: 0,
    rollX: 0,
    rollZ: 0,
    start: 0,
    direction: 0,
    hold: 0,
    power: 0,
    locked: false,
    launched: false,
    score: 0,
    reward: 0,
    distance: 15,
    best: 15,
    errors: 0,
    banked: false,
    bankAt: -100,
    banks: 0,
  }));
  private plans = seats.map(() => ({ n: -1, start: 0, release: 0, angle: 0 }));
  phase: 'aim' | 'roll' | 'result' = 'aim';
  since = 0;
  collisions = 0;
  round = 0;
  get target() {
    return this.targets[this.round];
  }
  get elapsed() {
    return this.frame - this.since;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.ready();
  }
  private ready() {
    this.since = this.frame;
    this.phase = 'aim';
    for (let j = 0; j < this.active.length; j++) {
      const seat = this.active[(j + this.round) % this.active.length],
        p = this.people[seat];
      p.locked = false;
      p.hold = 0;
      p.launched = false;
      p.power = 0;
      p.rollX = p.rollZ = 0;
      p.x = p.start = (j - (this.active.length - 1) * 0.5) * 2.03;
      p.z = RELEASE;
      p.vx = 0;
      p.vz = 0;
      p.direction = -p.start * 0.047;
      p.reward = 0;
      p.banked = false;
      p.bankAt = -100;
      p.distance = 15;
    }
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.plans[i];
    if (this.phase !== 'aim' || p.locked) return idle;
    if (q.n !== this.round) {
      q.n = this.round;
      q.start = 79 + Math.round(r() * 57);
      // A direct throw at the bullseye sends converging balls back out.
      // Experienced players bias the line towards the near edge of the ring.
      const berth = level === 3 ? 1 : level === 2 ? 0.54 : 0;
      const dx = this.target.x - p.x + berth * p.start * 0.218;
      const dz = p.z - this.target.z + berth * (p.start * p.start - 5.15) * 0.127;
      q.angle = Math.atan2(dx, dz) + error(r) * [0.37, 0.19, 0.099, 0.037][level];
      let needed = Math.sqrt(2 * DRAG * Math.hypot(dx, dz));
      const bank = bankLine(p.start, this.target);
      const comfortable = Math.abs(p.start) > 2 || this.active.length === 2;
      if (bank.speed <= speed(1) + 0.12 && r() < (comfortable ? 1 : 0.73) * [0.04, 0.23, 0.49, 0.86][level]) {
        q.angle = bank.angle + error(r) * [0.24, 0.109, 0.071, 0.027][level];
        needed = bank.speed;
      }
      const power = clamp(
        (needed - speed(0)) / (speed(1) - speed(0)) + error(r) * [0.32, 0.21, 0.097, 0.031][level],
        0.17,
        0.999,
      );
      q.release = q.start + Math.round(67 * power);
    }
    const dx = clamp((q.angle - p.direction) / (DT * RATE), -1, 1);
    return axis(dx, 0, this.elapsed >= q.start && this.elapsed < q.release);
  }
  private roll() {
    for (const i of this.active) {
      const p = this.people[i],
        v = Math.hypot(p.vx, p.vz);
      if (!v) continue;
      const next = Math.max(0, v - DRAG * DT),
        d = ((v + next) * DT * 0.5) / v;
      p.x += p.vx * d;
      p.z += p.vz * d;
      p.rollZ -= (p.vx * d) / BALL;
      p.rollX += (p.vz * d) / BALL;
      p.vx *= next / v;
      p.vz *= next / v;
    }
    const live = this.active.filter((i) => this.people[i].launched);
    for (let round = 0; round < 3; round++) {
      // Relative normal impulse with equal masses. Iterating through a cluster
      // transfers energy to a third ball without tunnelling through the first.
      for (let a = 0; a < live.length; a++) {
        const i = live[(a + round + this.frame) % live.length],
          p = this.people[i];
        for (let b = a + 1; b < live.length; b++) {
          const j = live[(b + round + this.frame) % live.length],
            q = this.people[j];
          const dx = p.x - q.x,
            dz = p.z - q.z,
            d = Math.hypot(dx, dz);
          if (d >= BALL * 2) continue;
          const nx = d ? dx / d : 1,
            nz = d ? dz / d : 0;
          const impulse = Math.max(0, (q.vx - p.vx) * nx + (q.vz - p.vz) * nz) * 0.91;
          const shift = BALL - d * 0.5;
          p.x += shift * nx;
          p.z += shift * nz;
          q.x -= shift * nx;
          q.z -= shift * nz;
          p.vx += impulse * nx;
          p.vz += impulse * nz;
          q.vx -= impulse * nx;
          q.vz -= impulse * nz;
          if (impulse > 0.27) {
            this.collisions++;
            this.fx('block', i, (p.x + q.x) * 0.5, (p.z + q.z) * 0.5, BALL);
          }
        }
      }
      for (const i of live) {
        const p = this.people[i];
        if (Math.abs(p.x) > SIDE) {
          p.x = Math.sign(p.x) * SIDE;
          if (p.vx * p.x > 0) {
            if (Math.abs(p.vx) > 1.24) {
              p.banked = true;
              p.bankAt = this.frame;
              this.fx('boost', i, p.x, p.z, 0.51);
            }
            p.vx *= -WALL_RESTITUTION;
          }
        }
        if (p.z < -6.23 || p.z > RELEASE + 0.48) {
          if (p.z * p.vz > 0) p.vz *= -0.58;
          p.z = clamp(p.z, -6.23, RELEASE + 0.48);
        }
        p.distance = Math.hypot(p.x - this.target.x, p.z - this.target.z);
      }
    }
    if (live.every((i) => Math.hypot(this.people[i].vx, this.people[i].vz) < 0.005) || this.elapsed >= 207) {
      this.phase = 'result';
      this.since = this.frame;
      for (const i of this.active) {
        const p = this.people[i];
        p.vx = p.vz = 0;
        if (!p.launched) {
          p.errors += 15;
          continue;
        }
        p.reward = Math.max(5, Math.round(1050 - 136 * p.distance));
        if (p.banked && p.distance <= HOUSE) {
          p.reward += BANK_BONUS;
          p.banks++;
        }
        p.best = Math.min(p.best, p.distance);
        p.errors += p.distance;
        p.score += p.reward;
        if (p.distance <= 1.5) this.fx('coin', i, p.x, p.z, 0.74);
      }
    }
  }
  protected play() {
    if (this.phase === 'aim') {
      for (const i of this.active) {
        const p = this.people[i],
          k = this.keys[i];
        if (p.locked) continue;
        p.direction = clamp(p.direction + k.x * RATE * DT, -1.08, 1.08);
        if (k.a) {
          p.hold++;
          p.power = force(p.hold);
        }
        if ((p.hold && k.release) || this.elapsed >= AIM_LIMIT) {
          p.locked = true;
          p.launched = p.hold > 0;
          this.fx('guard', i, p.x, p.z);
        }
      }
      if (this.active.every((i) => this.people[i].locked)) {
        this.phase = 'roll';
        this.since = this.frame;
        for (const i of this.active) {
          const p = this.people[i];
          if (!p.launched) continue;
          p.vx = Math.sin(p.direction) * speed(p.power);
          p.vz = -Math.cos(p.direction) * speed(p.power);
          this.fx('charge', i, p.x, p.z, 0.17);
        }
      }
    } else if (this.phase === 'roll') this.roll();
    else if (this.elapsed >= 81) {
      if (this.round === IRON_ROUNDS - 1) return true;
      this.round++;
      this.ready();
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return p[a].errors - p[b].errors || p[a].best - p[b].best;
  }
  protected status(i: number) {
    return this.round + 1 + ' / ' + IRON_ROUNDS + '投　' + this.people[i].score + '点';
  }
}
