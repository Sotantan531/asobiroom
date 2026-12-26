import type { Input } from '../../../contracts';
import { Volcano, Body, axis, steer, idle, clamp, seats, DT } from './base';

export const N = 4,
  SIZE = 0.83,
  PITCH = SIZE * Math.sqrt(3);
export const DROP = 3.38,
  LAYERS = 3;
export const deckY = (deck: number) => (deck === 0 ? 0 : -DROP * deck);
export const death = deckY(LAYERS) + 0.54;
export const ROW_DELAY = 47;
const span = 2 * N + 1;
const grid = new Int16Array(span * span).fill(-1);
export const lattice: Array<{ q: number; r: number; x: number; z: number; ring: number }> = [];
for (let r = -N; r <= N; r++)
  for (let q = -N; q <= N; q++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    if (ring > N) continue;
    grid[q + N + (r + N) * span] = lattice.length;
    lattice.push({ q, r, x: PITCH * (q + r * 0.5), z: SIZE * 1.5 * r, ring });
  }
const rows = Array.from({ length: span }, (_, r) => lattice.flatMap((c, i) => (c.r === r - N ? [i] : [])));
const neighbors = lattice.map((a, j) =>
  lattice.flatMap((b, k) => (j !== k && Math.hypot(a.x - b.x, a.z - b.z) < PITCH * 1.02 ? [k] : [])),
);

// Cube-coordinate rounding chooses the hex below a player's feet. In particular,
// diagonal boundaries and gaps at the edge use the same radius as the meshes.
export function cell(x: number, z: number) {
  const v = z / (1.5 * SIZE),
    u = x / PITCH - v * 0.5,
    w = -u - v;
  let q = Math.round(u),
    r = Math.round(v);
  const h = Math.round(w),
    du = Math.abs(q - u),
    dv = Math.abs(r - v),
    dw = Math.abs(h - w);
  if (du > dv && du > dw) q = -r - h;
  else if (dv > dw) r = -q - h;
  return Math.abs(q) > N || Math.abs(r) > N ? -1 : grid[q + N + (r + N) * span];
}

class Runner extends Body {
  deck = 0;
  y = 0;
  vy = 0;
  grounded = true;
  grace = 5;
  queued = 0;
  takeoff = 0;
  land = 0;
  steps = 0;
  last = -1;
  switches = 0;
  triggered = -100;
  constructor(x: number, z: number) {
    super(x, z, Math.atan2(-x, -z));
  }
  // Transfer the camera when passing the midpoint, regardless of frame rate.
  get level() {
    return clamp(Math.round(-this.y / DROP), 0, LAYERS - 1);
  }
}

export class Honeycomb extends Volcano {
  readonly duration = 36;
  readonly cracks = Array.from({ length: LAYERS }, (_, d) =>
    lattice.map((o) => ({
      // A visible final tide eats the outer rings from top deck to bottom.
      until: 60 * (11 + d * 9) + (N - o.ring) * 78,
      pressed: 0,
      switch: false,
      blast: 0,
    })),
  );
  readonly people = seats.map((i) => {
    const angle = Math.PI * 2 * (this.active.indexOf(i) / this.active.length) + this.heading();
    const start = lattice[cell(Math.sin(angle) * 3.71, Math.cos(angle) * 3.71)];
    return new Runner(start.x, start.z);
  });
  private readonly brains = seats.map(() => ({ to: -1, deck: -1, updateAt: 0, jump: false }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    // Four independent rows with a pressure plate, never under a spawn.
    const spawn = this.active.map((i) => cell(this.people[i].x, this.people[i].z));
    for (const floor of this.cracks) {
      for (const range of [[-3, -2], [-1, 0], [1], [2, 3]]) {
        const r = range[Math.floor(this.random() * range.length)];
        const options = rows[r + N].filter((j) => !spawn.includes(j) && lattice[j].ring < N);
        const chosen = options[Math.floor(this.random() * options.length)];
        if (chosen !== undefined) floor[chosen].switch = true;
      }
    }
  }
  private trigger(i: number, id: number) {
    const p = this.people[i];
    p.switches++;
    p.triggered = this.frame;
    // The blast travels upwards through the matching row, never down.
    // A fallen player can still split a rival's apparently safe upper deck.
    for (let d = p.deck; d >= 0; d--) {
      for (const j of rows[lattice[id].r + N]) {
        const mark = this.cracks[d][j];
        if (mark.until <= this.frame) continue;
        mark.until = Math.min(mark.until, this.frame + ROW_DELAY);
        if (!mark.blast) mark.blast = this.frame;
      }
    }
    this.fx('warn', i, p.x, p.z, p.y);
  }
  private heading() {
    return ((this.seed % 12) * Math.PI) / 6;
  }
  get alive() {
    return this.active.filter((i) => !this.people[i].lost);
  }
  remaining(deck: number, id: number) {
    return id < 0 ? 0 : Math.max(0, this.cracks[deck][id].until - this.frame);
  }
  protected cpu(i: number, level: number, r: () => number): Input {
    const p = this.people[i];
    if (p.lost) return idle;
    const plan = this.brains[i],
      deck = p.level;
    const here = cell(p.x, p.z);
    const grounded = p.grounded || p.grace > 0;
    const air = p.y - deckY(deck);
    let to = lattice[plan.to];
    if (
      plan.deck !== deck ||
      (p.grounded && (here === plan.to || this.remaining(deck, plan.to) < 13)) ||
      plan.updateAt <= this.frame
    ) {
      const skill = [0.25, 0.54, 0.81, 1][level],
        jump = grounded && r() < [0.25, 0.42, 0.61, 0.84][level];
      let best = -Infinity,
        goal = -1,
        hop = false;
      const desperate = !p.grounded && p.grace > 0;
      const reach =
        jump || desperate ? 3.05 : grounded ? 1.96 : Math.max(0.852, 2.81 * Math.sqrt(clamp(air / DROP)));
      // Prefer long chains of fresh stone. A plate beyond a hole requires
      // jumping; the hint of danger is always visible on that same stone.
      for (let n = 0; n < lattice.length; n++) {
        const c = lattice[n];
        const dx = c.x - p.x,
          dz = c.z - p.z,
          d = Math.hypot(dx, dz);
        if ((n === here && grounded) || d > reach) continue;
        const stale = this.remaining(deck, n);
        const skip =
          here < 0 || d > PITCH * 1.23 || this.remaining(deck, cell(p.x + dx * 0.55, p.z + dz * 0.55)) < 15;
        const leap = (skip || jump || desperate) && grounded;
        if (stale < (leap ? 39 : 8 + d * 14)) continue;
        const plate = this.cracks[deck][n];
        const switchOn = plate.switch && !plate.blast && !plate.pressed;
        let exits = 0;
        for (const k of neighbors[n]) {
          if (switchOn && lattice[k].r === c.r) continue;
          if (this.remaining(deck, k) > 54) exits++;
        }
        let value = skill * (exits * 0.91 - c.ring * 0.42 + Math.min(1, stale / 165) * 1.79);
        if (leap) value += d * 0.6;
        else value -= d * 0.18;
        for (const j of this.active) {
          if (j === i) continue;
          const q = this.people[j];
          if (q.lost) continue;
          if (switchOn && q.level <= deck && Math.abs(c.z - q.z - q.vz * 0.53) < 1.13) value += 5.51 * skill;
          if (q.level !== deck) continue;
          const gap = Math.hypot(c.x - q.x - q.vx * 0.28, c.z - q.z - q.vz * 0.28);
          if (gap < 1.83) value -= (1.83 - gap) * skill * 2.38;
        }
        value += (dx * p.vx + dz * p.vz) * 0.095;
        value += r() * [8.45, 5.51, 2.97, 1.67][level];
        if (value > best) {
          best = value;
          goal = n;
          hop = leap;
        }
      }
      plan.deck = deck;
      plan.to = goal;
      plan.jump = hop && r() > [0.25, 0.184, 0.068, 0.016][level];
      plan.updateAt = this.frame + (plan.jump ? 31 : Math.floor(12 + 8 * r()));
      to = lattice[goal];
    }
    if (!to) return axis(-p.x * 0.32, -p.z * 0.32, p.grace > 0 && this.remaining(deck, here) < 5);
    const dx = to.x - p.x,
      dz = to.z - p.z,
      d = Math.hypot(dx, dz);
    const speed = [0.72, 0.81, 0.924, 1][level] * clamp(d * (p.grounded ? 3.41 : 1.67), 0.18, 1);
    const command = steer(dx, dz, speed);
    if (plan.jump && grounded) {
      command.a = true;
      plan.jump = false;
    }
    return command;
  }
  private separate() {
    const ids = this.active;
    for (let m = 0; m < ids.length; m++)
      for (let n = m + 1; n < ids.length; n++) {
        const p = this.people[ids[(m + this.frame) % ids.length]],
          q = this.people[ids[(n + this.frame) % ids.length]];
        if (p.lost || q.lost) continue;
        const dx = q.x - p.x,
          dz = q.z - p.z,
          dy = q.y - p.y;
        const d = Math.hypot(dx, dz),
          min = 0.84 * Math.sqrt(Math.max(0, 1 - dy * dy));
        if (d >= min) continue;
        const x = d > 0.0001 ? dx / d : 1,
          z = d > 0.0001 ? dz / d : 0;
        const correction = (min - d) * 0.5;
        const speed = Math.max(0, (p.vx - q.vx) * x + (p.vz - q.vz) * z);
        p.x -= x * correction;
        p.z -= z * correction;
        q.x += x * correction;
        q.z += z * correction;
        const impulse = speed * 0.74;
        p.vx -= x * impulse;
        p.vz -= z * impulse;
        q.vx += x * impulse;
        q.vz += z * impulse;
        if (speed > 4.78) this.fx('push', -1, (p.x + q.x) * 0.5, (p.z + q.z) * 0.5, p.y + 0.39);
      }
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lost) continue;
      const k = this.keys[i];
      if (k.tap) p.queued = 6;
      if (p.queued > 0 && (p.grounded || p.grace > 0)) {
        p.vy = 6.42;
        p.grounded = false;
        p.queued = 0;
        p.grace = 0;
        p.takeoff = this.frame;
        this.fx('jump', i, p.x, p.z, p.y);
      }
      if (p.queued > 0) p.queued--;
      p.walk(k, 4.51, p.grounded ? 17.6 : 11.47);
    }
    this.separate();
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lost) continue;
      const id = cell(p.x, p.z),
        deck = p.deck;
      if (p.grounded && !this.remaining(deck, id)) {
        p.grounded = false;
        p.grace = 6;
      }
      if (!p.grounded) {
        const start = p.y;
        p.vy -= 21.43 * DT;
        p.y += p.vy * DT;
        if (p.grace > 0) p.grace--;
        if (p.vy <= 0) {
          for (let d = p.deck; d < LAYERS; d++) {
            const ground = deckY(d);
            if (start < ground || p.y > ground || this.remaining(d, id) <= 0) continue;
            p.deck = d;
            p.grounded = true;
            p.y = ground;
            p.vy = 0;
            p.land = this.frame;
            p.grace = 5;
            this.fx(d === deck ? 'land' : 'trip', i, p.x, p.z, p.y);
            break;
          }
        }
        if (p.y < death) {
          p.lost = this.frame;
          this.fx('splash', i, p.x, p.z, p.y);
        }
      }
      if (!p.grounded) continue;
      const mark = this.cracks[p.deck][id];
      if (!mark.pressed) {
        if (mark.switch && !mark.blast) this.trigger(i, id);
        mark.pressed = this.frame;
        mark.until = Math.min(mark.until, this.frame + Math.round(39 - 15 * clamp(this.time / 31)));
      }
      if (p.last !== id + p.deck * lattice.length) {
        p.steps++;
        p.last = id + p.deck * lattice.length;
      }
    }
    return this.alive.length <= 1;
  }
  protected points(i: number) {
    const p = this.people[i];
    return p.lost || this.frame + (3 - p.deck) * 100;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people[a],
      q = this.people[b];
    return p.deck - q.deck || q.steps - p.steps;
  }
  protected status(i: number) {
    const p = this.people[i],
      alive = this.alive.length;
    return (p.lost ? '観戦中' : 3 - p.level + '階') + '　残り ' + alive + '人';
  }
}
