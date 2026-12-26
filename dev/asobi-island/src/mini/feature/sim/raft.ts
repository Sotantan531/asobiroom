import type { Input, MiniHUD } from '../../../contracts';
import { Contest, DT, clamp, idle, lanes, seats, smooth } from './base';

export const RAFT_RADIUS = 4.95;
export const DASH_RELOAD = 1.55;
export const BODY_RADIUS = 0.58;
const G = 9.81;
const mass = 1050;
const riderMass = 72;
const inertia = mass * RAFT_RADIUS ** 2 * 0.25;
const floats = Array.from({ length: 16 }, (_, k) => {
  const r = k < 12 ? RAFT_RADIUS * 0.81 : RAFT_RADIUS * 0.34;
  const a = k < 12 ? (k * Math.PI) / 6 : ((k - 12 + 0.5) * Math.PI) / 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

export interface Fighter {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  stride: number;
  dash: number;
  cool: number;
  guard: boolean;
  braceAt: number;
  counterUntil: number;
  stamina: number;
  broken: number;
  recoil: number;
  lost: number;
  lastPush: number;
  by: number;
  strikes: number;
  knockouts: number;
  stability: number;
}
function fighter(i: number): Fighter {
  const x = i < 2 ? -1.81 : 1.81,
    z = i % 2 ? -1.78 : 1.78;
  return {
    x,
    z,
    vx: 0,
    vz: 0,
    yaw: Math.atan2(-x, -z),
    stride: 0,
    dash: 0,
    cool: 0,
    guard: false,
    braceAt: -1,
    counterUntil: -1,
    stamina: 1,
    broken: 0,
    recoil: 0,
    lost: 0,
    lastPush: -10,
    by: -1,
    strikes: 0,
    knockouts: 0,
    stability: 0,
  };
}

// Long ocean swell plus a steep cross-wave set. The vertex shader is driven by
// these same wave phases and amplitudes, so visible water and the float probes agree.
export function sea(d: number, lateral: number, t: number, intensity: number) {
  const k = 0.48 * d - 2.4 * t;
  return (
    (0.32 * Math.sin(k) +
      0.11 * Math.sin(k * 2 - 0.58) +
      0.19 * Math.sin(0.72 * lateral + 2.85 * t) +
      0.09 * Math.sin(d * 0.85 - 0.29 * lateral - 3.45 * t)) *
    intensity
  );
}

export class Raft extends Contest {
  readonly duration = 32;
  readonly people = lanes(this.seed, [0, 1, 2, 3]).map(fighter);
  readonly angle = (Math.abs(Math.imul(this.seed, 2654435761)) / 2147483648) * Math.PI * 2;
  readonly axisX = Math.cos(this.angle);
  readonly axisZ = Math.sin(this.angle);
  readonly cpu = seats.map(() => ({ next: 0, input: { ...idle } }));
  h = 0.47;
  sx = 0;
  sz = 0;
  vy = 0;
  wx = 0;
  wz = 0;
  living: number;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.living = this.enabled.filter(Boolean).length;
    for (const i of seats) if (!this.enabled[i]) this.people[i].lost = -1;
    // Duels start across the center, equidistant from the gunwale.
    if (this.living === 2) {
      const [a, b] = this.people.filter((p) => !p.lost);
      b.x = -a.x;
      b.z = -a.z;
      b.yaw = Math.atan2(-b.x, -b.z);
    }
  }
  intensity = 0.58;
  water(x: number, z: number) {
    return sea(x * this.axisX + z * this.axisZ, z * this.axisX - x * this.axisZ, this.time, this.intensity);
  }
  deck(x: number, z: number) {
    return this.h + x * this.sx + z * this.sz;
  }
  override hud(player: number): MiniHUD {
    const p = this.people[player];
    return {
      remaining: this.living,
      rank: this.order.indexOf(player) + 1,
      hint: p.lost ? '海に落ちた！　ほかの冒険者を観戦中' : p.broken > 0 ? 'ふんばりを回復中' : undefined,
    };
  }

  private think(i: number, level: number) {
    const cpu = this.cpu[i],
      p = this.people[i],
      rnd = this.decision[i];
    if (p.lost) return idle;
    if (this.frame < cpu.next) return cpu.input;
    cpu.next = this.frame + Math.round((18 - 4 * level) * (0.85 + rnd() * 0.5));
    let nearest = Infinity,
      target = p;
    for (let j = 0; j < 4; j++) {
      const other = this.people[j];
      if (j === i || other.lost) continue;
      const d = Math.hypot(other.x - p.x, other.z - p.z);
      if (d < nearest) {
        nearest = d;
        target = other;
      }
    }
    const radial = Math.hypot(p.x, p.z);
    const lead = 0.022 + level * 0.028;
    const dodge = radial + ((p.vx * p.x + p.vz * p.z) * 0.15) / Math.max(0.1, radial) > 3.8 - level * 0.16;
    const x = dodge ? -p.x : target.x - p.x + target.vx * lead - p.x * 0.24;
    const z = dodge ? -p.z : target.z - p.z + target.vz * lead - p.z * 0.24;
    let angle = Math.atan2(x, z) + (rnd() - 0.5) * (1.4 - 0.37 * level);
    const closeIn = nearest < 2.4 + level * 0.18;
    const threat = (target.dash > 0 || (target.cool <= 0 && nearest < 2.1)) && p.stamina > 0.25;
    const b = threat && !dodge && rnd() < 0.11 + level * 0.17;
    const a =
      closeIn &&
      !dodge &&
      !b &&
      p.cool <= 0 &&
      !cpu.input.a &&
      rnd() < 0.36 + level * 0.18 &&
      (!target.guard || rnd() > 0.3 + level * 0.18);
    // When recharging, take a sidestep to line up a fresh tackle.
    // Avoid circling near an exposed edge.
    if (!a && !b && !dodge && nearest < 2.25 && radial < 3.12 && p.cool > 0.22) {
      angle += (rnd() < 0.5 ? -1 : 1) * (nearest < 1.63 ? 2.38 : 1.48);
    }
    const move = rnd() > 0.16 - level * 0.04 || dodge;
    cpu.input = { x: move ? Math.sin(angle) : 0, y: move ? Math.cos(angle) : 0, a, b };
    return cpu.input;
  }

  private balance() {
    // A restoring pressure from immersed pontoons, gravity of the deck and
    // each adventurer, then angular drag. Dimensions are kg, m and seconds.
    this.intensity = 0.58 + 0.62 * smooth(this.time / 20) + 1.2 * smooth((this.time - 20) / 10);
    let fy = -mass * G,
      mx = 0,
      mz = 0;
    for (const [x, z] of floats) {
      const immersion = 0.79 + this.water(x, z) - this.deck(x, z);
      const force = G * 1000 * (4.15 / floats.length) * clamp(immersion, 0, 1.25);
      fy += force;
      mx += force * x;
      mz += force * z;
    }
    for (const p of this.people)
      if (!p.lost) {
        fy -= riderMass * G;
        mx -= riderMass * G * p.x;
        mz -= riderMass * G * p.z;
      }
    this.vy += DT * (fy / (mass + this.living * riderMass) - 4.2 * this.vy);
    this.wx += DT * (mx / inertia - 4.0 * this.wx);
    this.wz += DT * (mz / inertia - 4.0 * this.wz);
    this.h += DT * this.vy;
    this.sx += DT * this.wx;
    this.sz += DT * this.wz;
  }

  private integrate(i: number, u: Input) {
    const p = this.people[i];
    if (p.lost) {
      p.x += p.vx * DT;
      p.z += p.vz * DT;
      p.vx *= 0.93;
      p.vz *= 0.93;
      return;
    }
    p.dash = Math.max(0, p.dash - DT);
    p.cool = Math.max(0, p.cool - DT);
    p.recoil = Math.max(0, p.recoil - DT);
    p.broken = Math.max(0, p.broken - DT);
    const mx = Number.isFinite(u.x) ? clamp(u.x, -1, 1) : 0,
      mz = Number.isFinite(u.y) ? clamp(u.y, -1, 1) : 0;
    const length = Math.hypot(mx, mz),
      norm = 1 / Math.max(1, length);
    const canControl = !p.recoil && !p.dash;
    if (canControl && length > 0.12) p.yaw = Math.atan2(mx, mz);
    const guard = u.b && canControl && !p.broken;
    if (guard && !p.guard) {
      // The short parry window only re-arms after a deliberate release.
      if (this.time - p.braceAt > 0.56) p.braceAt = this.time;
      this.fx('guard', i, p.x, p.z, this.deck(p.x, p.z));
    }
    p.guard = guard;
    p.stamina = clamp(p.stamina + DT * (guard ? -0.46 : 0.3));
    if (!p.stamina) {
      p.guard = false;
      p.broken = 1.55;
    }
    if (canControl && !guard && u.a && !this.last[i].a && !p.cool) {
      if (length <= 0.12) {
        const near = this.people
          .filter((q) => q !== p && !q.lost)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (near) p.yaw = Math.atan2(near.x - p.x, near.z - p.z);
      }
      p.dash = 0.21;
      p.cool = DASH_RELOAD;
      p.vx = Math.sin(p.yaw) * 9.5;
      p.vz = Math.cos(p.yaw) * 9.5;
      this.fx('charge', i, p.x, p.z, this.deck(p.x, p.z));
    }
    if (!p.dash) {
      // Coulomb-limited traction. A struck player slides on wet planks before
      // regaining control, guarding plants the feet but drains stamina.
      const fromWater = this.water(p.x, p.z) - this.deck(p.x, p.z);
      const wet = clamp((fromWater + 0.28) * 2);
      const grip = guard ? 3.4 : p.recoil ? 0.26 : 1.48 - 0.55 * wet;
      const speed = p.recoil ? 0 : guard ? 0.65 : 3.7;
      const dx = mx * norm * speed - p.vx,
        dz = mz * norm * speed - p.vz;
      const limit = Math.min(1, (G * grip * DT) / Math.max(1e-8, Math.hypot(dx, dz)));
      p.vx += dx * limit;
      p.vz += dz * limit;
    }
    const downhill = DT * G * clamp(1 + this.vy * 0.13, 0.35, 1.8);
    p.vx -= downhill * this.sx;
    p.vz -= downhill * this.sz;
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    if (!p.recoil && !p.dash) p.stride += Math.hypot(p.vx, p.vz) * DT;
  }

  private collide(i: number, j: number, checkHit: boolean) {
    const a = this.people[i],
      b = this.people[j];
    if (a.lost || b.lost) return;
    const x = b.x - a.x,
      z = b.z - a.z;
    const d = Math.hypot(x, z);
    if (d > BODY_RADIUS * 2) return;
    const nx = d > 0 ? x / d : 1,
      nz = d > 0 ? z / d : 0;
    const ia = a.guard ? 0.14 : a.dash ? 0.34 : 1,
      ib = b.guard ? 0.14 : b.dash ? 0.34 : 1;
    const gap = (BODY_RADIUS * 2 - d) / (ia + ib);
    a.x -= nx * gap * ia;
    a.z -= nz * gap * ia;
    b.x += nx * gap * ib;
    b.z += nz * gap * ib;
    const relative = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (relative <= 0) return;
    const attack = checkHit && (a.dash || b.dash);
    const impulse = (relative * (attack ? 1.38 : 1.15)) / (ia + ib);
    a.vx -= impulse * nx * ia;
    a.vz -= impulse * nz * ia;
    b.vx += impulse * nx * ib;
    b.vz += impulse * nz * ib;
    if (!attack) return;
    const defended = a.guard || b.guard;
    const shield = a.guard ? a : b;
    const perfect = defended && this.time - shield.braceAt <= 0.16;
    const both = a.dash && b.dash;
    const x0 = (a.x + b.x) * 0.5,
      z0 = (a.z + b.z) * 0.5;
    this.fx(defended ? 'block' : 'push', a.dash ? i : j, x0, z0, this.deck(x0, z0) + 0.95);
    for (const id of [i, j]) {
      const p = this.people[id];
      if (p.guard) {
        if (perfect) {
          p.counterUntil = this.time + 0.66;
          p.cool = 0;
          p.braceAt = this.time - 0.17;
          this.fx('coin', id, p.x, p.z, this.deck(p.x, p.z) + 1.32);
        } else p.stamina = Math.max(0, p.stamina - 0.25);
        continue;
      }
      if (!p.dash || both || defended) {
        const other = id === i ? j : i;
        p.recoil = both ? 0.17 : defended ? 0.23 : 0.27;
        // Initial kicks displace a fighter enough to matter, not a whole
        // diameter. Stronger waves and wet footing raise the late-match risks.
        const cap = 4.1 + 4.5 * smooth((this.time - 4) / 18);
        const normalSpeed = Math.hypot(p.vx, p.vz);
        if (normalSpeed > cap) {
          p.vx *= cap / normalSpeed;
          p.vz *= cap / normalSpeed;
        }
        p.lastPush = this.time;
        p.by = other;
        this.people[other].strikes++;
        if (defended) {
          const dir = id === i ? -1 : 1;
          p.vx += nx * dir * (perfect ? 4.4 : 2.2);
          p.vz += nz * dir * (perfect ? 4.4 : 2.2);
        }
      } else {
        p.vx *= 0.27;
        p.vz *= 0.27;
      }
      p.dash = 0;
    }
  }

  tick(inputs: (Input | null)[], difficulty: number) {
    if (this.done) return;
    this.step();
    this.balance();
    const commands = seats.map((i) => inputs[i] ?? this.think(i, difficulty));
    for (const i of seats) this.integrate(i, commands[i]);
    for (let step = 0; step < 3; step++) {
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 4; j++)
          this.collide(this.initiative[(i + this.frame) & 3], this.initiative[(j + this.frame) & 3], !step);
    }
    for (const i of seats) {
      const p = this.people[i];
      Object.assign(this.last[i], commands[i]);
      if (p.lost) continue;
      const dist = Math.hypot(p.x, p.z);
      p.stability += DT * (1 - clamp(dist / RAFT_RADIUS));
      if (dist > RAFT_RADIUS + 0.03) {
        const outward = Math.max(0.1, (p.x * p.vx + p.z * p.vz) / dist);
        p.lost = this.time - clamp((dist - RAFT_RADIUS - 0.03) / outward, 0, DT);
        this.living--;
        p.guard = false;
        if (this.time - p.lastPush < 2 && p.by >= 0) this.people[p.by].knockouts++;
        this.fx('splash', i, p.x, p.z, this.water(p.x, p.z));
      }
    }
    for (const i of seats) {
      const p = this.people[i];
      // Hundredths survived. Among the remaining players only, reward
      // knockouts, successful hits and holding the center, in that order.
      this.scores[i] = !this.enabled[i]
        ? 0
        : p.lost
          ? Math.floor(p.lost * 100)
          : 1 +
            Math.floor(this.time * 100) +
            p.knockouts * 1000 +
            p.strikes * 10 +
            Math.min(9, Math.floor(p.stability * 0.45));
    }
    this.order.sort((i, j) => {
      const a = this.people[i],
        b = this.people[j];
      return (
        (b.lost || Infinity) - (a.lost || Infinity) ||
        b.knockouts - a.knockouts ||
        b.strikes - a.strikes ||
        b.stability - a.stability ||
        this.initiative[i] - this.initiative[j]
      );
    });
    this.done = this.living <= 1 || this.time >= this.duration;
  }
}
