import { Volcano, Body, DT, axis, clamp, circle, idle, seats, separate, turn } from './base';

export const POT_RADIUS = 4.46;
export const BOIL = 102;
export const BAT_WINDOW = 15,
  BAT_COST = 0.21;
export function incoming(p: Balancer, b: Body, limit = 0.34) {
  const vx = b.vx - p.vx,
    vz = b.vz - p.vz,
    dx = p.x - b.x,
    dz = p.z - b.z;
  const speed = vx * vx + vz * vz;
  if (speed < 1.44) return false;
  const at = clamp((dx * vx + dz * vz) / speed, 0, limit);
  return at > 0 && Math.hypot(dx - vx * at, dz - vz * at) < 1.16;
}
export class Balancer extends Body {
  brace = false;
  charge = 1;
  recover = 0;
  balance = 0;
  poised = -100;
  deflected = -100;
  counter = 0;
}
export interface Vent {
  x: number;
  z: number;
  fire: number;
  radius: number;
}
export class Cauldron extends Volcano {
  readonly duration = 32;
  readonly people = circle(this.active, 2.46, (x, z, yaw) => new Balancer(x, z, yaw), 0.69);
  readonly slag = new Body();
  readonly vents: Vent[] = [];
  readonly wind = this.random() * turn;
  private readonly aim = seats.map(() => ({ next: 0, x: 0, z: 0, brace: false }));
  lastParry = -100;
  sx = 0;
  sz = 0;
  wx = 0;
  wz = 0;
  get alive() {
    return this.active.filter((i) => !this.people[i].lost);
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    const q = this.slag;
    q.vx = Math.cos(this.wind) * 5.42;
    q.vz = Math.sin(this.wind) * 5.42;
    for (let f = 154; f < 60 * this.duration - 19; f += Math.round(168 - (67 * f) / (60 * this.duration))) {
      const t = f / (60 * this.duration),
        angle = this.random() * turn,
        r = this.random() * 1.37;
      this.vents.push({ x: Math.sin(angle) * r, z: Math.cos(angle) * r, fire: f, radius: 1.84 + t * 0.96 });
    }
  }
  height(x: number, z: number) {
    return this.sx * x + this.sz * z;
  }
  get next() {
    return this.vents.find((c) => c.fire >= this.frame);
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.aim[i];
    if (p.lost || p.stun) return idle;
    if (this.frame >= q.next) {
      q.next = this.frame + Math.round([23, 17, 12, 7][level] * (0.73 + r() * 0.71));
      const lead = [0.07, 0.17, 0.26, 0.32][level];
      const sx = this.sx + this.wx * lead,
        sz = this.sz + this.wz * lead;
      const targetX = sx * 4.12,
        targetZ = sz * 4.12;
      const b = this.slag,
        vent = this.next;
      const hot = vent && vent.fire - this.frame < [36, 53, 62, 77][level];
      let best = -1e6;
      const basis = Math.atan2(p.x, p.z);
      for (let j = 0; j < 16; j++) {
        const angle = basis + (turn * (j % 8)) / 8;
        const d = j < 8 ? 1.39 : 2.71;
        const x = Math.sin(angle) * d,
          z = Math.cos(angle) * d;
        const x2 = b.x + b.vx * lead,
          z2 = b.z + b.vz * lead;
        const margin = Math.hypot(x - x2, z - z2) - 1.55;
        let merit = -Math.hypot(x - targetX, z - targetZ) - Math.hypot(x - p.x, z - p.z) * 0.3;
        merit += Math.min(0.4, margin) * 1.75;
        merit -= Math.max(0, -this.height(x, z));
        if (hot) merit += Math.min(0.24, Math.hypot(x - vent.x, z - vent.z) - vent.radius - 0.26) * 4;
        for (const j of this.active) {
          const other = this.people[j];
          if (other === p || other.lost) continue;
          merit -= Math.max(0, 1.68 - Math.hypot(x - other.x, z - other.z)) * 2.23;
        }
        merit += r() * [3.1, 1.49, 0.86, 0.31][level];
        if (merit > best) {
          best = merit;
          q.x = x;
          q.z = z;
        }
      }
      const goingDown = p.radius > 2.66 && (p.vx * p.x + p.vz * p.z > 2.36 || this.height(p.x, p.z) < -1.04);
      const risk = Math.hypot(p.x - b.x - lead * b.vx, p.z - b.z - lead * b.vz) < 1.38;
      const pressure = !!hot && vent.fire - this.frame < q.next - this.frame + 6;
      const bat = incoming(p, b, 0.23) && !p.recover && p.charge > 0.33 && this.frame - p.poised >= 41;
      if (bat && r() < [0.2, 0.46, 0.74, 0.97][level]) {
        q.brace = true;
        q.next = this.frame + BAT_WINDOW;
        if (p.brace) return axis(0, 0, false);
      } else
        q.brace = (goingDown || risk || pressure) && p.charge > 0.18 && r() < [0.34, 0.57, 0.78, 0.99][level];
    }
    return axis((q.x - p.x) * 1.46, (q.z - p.z) * 1.46, q.brace);
  }
  // A suspended pot has a gravity restoring torque about its central hook.
  // Off-centre occupants and the rolling slag shift the centre of mass.
  private swing() {
    let x = 0,
      z = 0;
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lost) continue;
      x += p.x;
      z += p.z;
    }
    const t = this.time,
      ratio = t / this.duration;
    const b = this.slag;
    const w = 1.22 + ratio * 0.55;
    const kick = (1.08 + ratio * 1.15) * Math.sin(2.72 * t + this.wind);
    const swing = Math.cos(t * 1.54) * (0.83 + ratio * 1.49);
    this.wx += (-this.sx * 9.48 - this.wx * 2.13 - 0.52 * (x + w * b.x) + kick) * DT;
    this.wz += (-this.sz * 9.48 - this.wz * 2.13 - 0.52 * (z + w * b.z) + swing) * DT;
    this.sx += this.wx * DT;
    this.sz += this.wz * DT;
    const r = Math.hypot(this.sx, this.sz);
    if (r > 0.77) {
      this.sx *= 0.77 / r;
      this.sz *= 0.77 / r;
      const v = (this.sx * this.wx + this.sz * this.wz) / (0.77 * 0.77);
      this.wx -= 1.39 * v * this.sx;
      this.wz -= 1.39 * v * this.sz;
    }
    const angle = t * 1.71 + this.wind;
    b.walk(idle, 0, 0.49, -13.56 * this.sx + Math.cos(angle) * 4.4, -13.56 * this.sz + Math.sin(angle) * 4.4);
    b.wall(POT_RADIUS - 0.79, 0.87);
  }
  protected play() {
    this.swing();
    const b = this.slag,
      vent = this.next;
    const fire = vent && this.frame === vent.fire;
    if (fire) {
      const a = Math.atan2(b.x - vent.x, b.z - vent.z);
      b.vx = 8.36 * Math.sin(a);
      b.vz = 8.36 * Math.cos(a);
      this.fx('boost', -1, vent.x, vent.z, this.height(vent.x, vent.z));
    }
    if (vent && this.frame === vent.fire - 55) this.fx('warn', -1, vent.x, vent.z);
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.lost) continue;
      if (p.stun) p.stun--;
      if (p.recover) p.recover--;
      const brace = k.a && !p.stun && !p.recover;
      if (brace && !p.brace) {
        if (k.tap && this.frame - p.poised >= 41 && p.charge >= 0.32) p.poised = this.frame;
        this.fx('guard', i, p.x, p.z, this.height(p.x, p.z));
      }
      p.brace = brace;
      p.charge = clamp(p.charge + (brace ? -0.51 : 0.34) * DT);
      if (!p.charge) p.recover = 76;
      const grip = p.stun ? 0.51 : brace ? 16 : 3.68 - this.time * 0.036;
      const g = 16.42 + (5.07 * this.time) / this.duration;
      p.walk(k, p.stun ? 0 : brace ? 0.51 : 3.57, grip, -this.sx * g, -this.sz * g);
      if (fire) {
        const dx = p.x - vent.x,
          dz = p.z - vent.z;
        if (Math.hypot(dx, dz) < vent.radius + 0.27) {
          const angle = Math.atan2(dx, dz);
          const strength = brace ? 1.85 : 6.2 + this.time * 0.068;
          p.vx += Math.sin(angle) * strength;
          p.vz += Math.cos(angle) * strength;
          if (!brace) p.stun = 16;
          this.fx(brace ? 'block' : 'push', i, p.x, p.z, this.height(p.x, p.z) + 0.64);
        }
      }
      const dx = p.x - b.x,
        dz = p.z - b.z;
      const gap = Math.hypot(dx, dz);
      if (gap < 1.14) {
        const nx = gap > 0.0001 ? dx / gap : 1,
          nz = gap > 0.0001 ? dz / gap : 0;
        const closing = Math.max(0, (b.vx - p.vx) * nx + (b.vz - p.vz) * nz);
        const parry =
          brace &&
          closing > 1.14 &&
          this.frame - p.poised < BAT_WINDOW &&
          p.deflected < p.poised &&
          p.charge >= BAT_COST;
        const share = parry ? 0.04 : brace ? 0.14 : 0.69;
        p.x += nx * (1.14 - gap) * share;
        p.z += nz * (1.14 - gap) * share;
        b.x -= nx * (1.14 - gap) * (1 - share);
        b.z -= nz * (1.14 - gap) * (1 - share);
        p.vx += nx * closing * 1.63 * share;
        p.vz += nz * closing * 1.63 * share;
        b.vx -= nx * closing * 1.63 * (1 - share);
        b.vz -= nz * closing * 1.63 * (1 - share);
        if (parry) {
          // Convert the collision impulse into a strong outgoing roll while
          // preserving some tangential momentum. A fixed cap prevents a pinball loop.
          const speed = clamp(9.13 + closing * 0.28, 9.2, 12.41);
          const tangent = clamp(-b.vx * nz + b.vz * nx, -3.9, 3.9);
          b.vx = -speed * nx - tangent * nz;
          b.vz = -speed * nz + tangent * nx;
          p.charge = clamp(p.charge - BAT_COST);
          p.vx *= 0.33;
          p.vz *= 0.33;
          p.deflected = this.lastParry = this.frame;
          p.counter++;
          p.balance += 89;
          this.fx('boost', i, p.x, p.z, this.height(p.x, p.z) + 0.51);
        } else if (closing > 1.58) {
          this.fx(brace ? 'block' : 'push', i, p.x, p.z, this.height(p.x, p.z) + 0.37);
          if (!brace) p.stun = Math.max(p.stun, 9);
        }
      }
    }
    separate(this.people, this.active, 1.18, this.frame);
    b.wall(POT_RADIUS - 0.73, 0.83);
    for (const i of this.active) {
      const p = this.people[i];
      if (p.lost) continue;
      if (p.radius > POT_RADIUS + 0.02) {
        p.lost = this.frame;
        this.fx('caught', i, p.x, p.z, this.height(p.x, p.z));
      } else p.balance += clamp(0.72 - p.radius * 0.13 + this.height(p.x, p.z) * 0.31);
    }
    return this.alive.length <= 1;
  }
  protected points(i: number) {
    const p = this.people[i];
    return p.lost || this.frame + 1 + Math.floor(p.balance * 0.5);
  }
  protected tiebreak(a: number, b: number) {
    return this.people[b].balance - this.people[a].balance;
  }
  protected status(i: number) {
    const p = this.people[i];
    return (p.lost ? '観戦中　' : p.recover ? '回復中　' : '') + '残り ' + this.alive.length + '人';
  }
}
