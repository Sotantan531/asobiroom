import { Body, Volcano, DT, axis, circle, clamp, idle, seats, separate, turn } from './base';

export const FIELD = 5;
export const DASH = 105;
export const MARGIN = 0.24;
export const COOL_START = 19,
  COOL_SPAN = 65,
  CORE = 0.9;
export function healing(rock: Meteor, frame: number) {
  const age = frame - rock.impact - COOL_START;
  return rock.spring && !rock.taken && age >= 0 && age < COOL_SPAN ? 1 - age / COOL_SPAN : 0;
}
export interface Meteor {
  id: number;
  spring?: boolean;
  taken?: boolean;
  x: number;
  z: number;
  radius: number;
  drop: number;
  impact: number;
  vx: number;
  vz: number;
}
export class Dodger extends Body {
  hp = 3;
  shield = 0;
  near = 0;
  style = 0;
  last = -100;
  healed = -100;
  recoveries = 0;
  rushFrame = -100;
}
export class Shower extends Volcano {
  readonly duration = 30;
  readonly people = circle(this.active, 2.87, (x, z, yaw) => new Dodger(x, z, yaw), 0.76);
  readonly rocks: Meteor[] = [];
  private ordinal = 0;
  private wave = 0;
  private next = 16;
  private readonly intent = seats.map(() => ({ next: 0, x: 0, z: 0 }));
  get alive() {
    return this.active.filter((i) => !this.people[i].lost);
  }
  private add(x: number, z: number, radius: number, time: number) {
    const d = Math.max(1, Math.hypot(x, z) / (FIELD - 0.18)),
      angle = this.random() * turn;
    const rock: Meteor = {
      id: this.ordinal++,
      x: x / d,
      z: z / d,
      radius,
      vx: Math.cos(angle) * 2.1,
      vz: Math.sin(angle) * 2.1,
      drop: this.frame,
      impact: this.frame + time,
    };
    this.rocks.push(rock);
  }
  protected prepare() {
    while (this.rocks.length && this.rocks[0].impact < this.frame - COOL_START - COOL_SPAN) this.rocks.shift();
    if (this.frame < this.next || this.frame > (this.duration - 1.44) * 60) return;
    const live = this.alive,
      t = this.time / this.duration;
    const lead = Math.floor(90 - 34 * t);
    const wave = this.wave++;
    const spread = wave % 4 === 2 || (t > 0.8 && wave % 2 === 1);
    for (let j = 0; j < (spread ? live.length : 1); j++) {
      const i = live[(wave + j) % live.length],
        p = this.people[i];
      const predict = p.dash || p.stun ? 0 : 0.25 + t * 0.22;
      this.add(
        p.x + p.vx * predict,
        p.z + p.vz * predict,
        1.22 + this.random() * 0.43 + t * 0.29,
        lead + j * 3,
      );
    }
    const pairs = 1 + Number(t > 0.28) + Number(t > 0.7);
    for (let n = 0; n < pairs; n++) {
      const angle = (n / Math.max(2, pairs) + wave * 0.32) * turn;
      const d = this.random() ** 0.72 * (FIELD - 0.33);
      this.add(Math.cos(angle) * d, Math.sin(angle) * d, 1.15 + t * 0.51, lead + 12 + n * 3);
    }
    if (wave % 3 === 1) this.rocks[this.rocks.length - 1].spring = true;
    this.fx('warn', -1, 0, 0);
    this.next += Math.floor(70 - 36 * t);
  }
  // At the highest level, test the same walking, braking and dash arcs that
  // a player can choose. Reject a landing point if a later blast covers it.
  private forecast(i: number) {
    const p = this.people[i],
      q = this.intent[i];
    const marks = this.rocks.filter(
      (b) => b.impact > this.frame && this.frame - b.drop >= 6 && b.impact - this.frame <= 66,
    );
    q.next = this.frame + 7;
    const dash =
      !p.cool &&
      marks.some((b) => b.impact - this.frame < 30 && Math.hypot(p.x - b.x, p.z - b.z) < b.radius + 0.63);
    let result = -Infinity,
      burst = false;
    const direction = Math.atan2(p.vx, p.vz);
    for (let n = 0; n < (dash ? 33 : 17); n++) {
      const rush = n >= 17,
        angle = direction + ((n % 16) * turn) / 16;
      const x = n === 16 ? 0 : Math.sin(angle),
        z = n === 16 ? 0 : Math.cos(angle);
      let score = rush ? -2.4 : 0.022 * (x * p.vx + z * p.vz);
      for (const b of marks) {
        const frames = b.impact - this.frame;
        // Closed form of the velocity servo and its integrated path.
        const k = Math.max(0, frames - (rush ? 11 : 0)),
          d = 0.806666666667;
        const carry = (d * (1 - d ** k)) / (1 - d);
        const span = (4.7 * (k - carry) + (rush ? 12.9 * (Math.min(11, frames) + carry) : 0)) * DT;
        const x1 = p.x + x * span + (rush ? 0 : p.vx * carry * DT);
        const z1 = p.z + z * span + (rush ? 0 : p.vz * carry * DT);
        const w = Math.max(1, Math.hypot(x1, z1) / FIELD);
        const gap = Math.hypot(x1 / w - b.x, z1 / w - b.z) - b.radius - MARGIN;
        const urgency = 1 / (0.13 + frames * DT) ** 1.68;
        score += Math.min(0.65, gap) * urgency * (gap < 0.08 ? 9 : 1);
      }
      score -= Math.hypot(p.x + x * 1.26, p.z + z * 1.26) * 0.34;
      for (const j of this.active) {
        const o = this.people[j];
        if (j !== i && !o.lost)
          score -= Math.max(0, 1.29 - Math.hypot(p.x + x * 1.08 - o.x, p.z + z * 1.08 - o.z)) * 1.61;
      }
      if (score > result) {
        q.x = p.x + x * 1.4;
        q.z = p.z + z * 1.4;
        result = score;
        burst = rush;
      }
    }
    return axis(q.x - p.x, q.z - p.z, burst);
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.intent[i];
    if (p.lost || p.stun || p.dash) return idle;
    if (this.frame >= q.next) {
      if (p.hp < 3 && !p.cool) {
        // A dash to a cooling crater is useful only if the next wave
        // won't hit the far end of the same dash.
        for (const b of this.rocks) {
          if (!healing(b, this.frame)) continue;
          const dx = b.x - p.x,
            dz = b.z - p.z,
            d = Math.hypot(dx, dz);
          if (d > 3.08 || d < 0.12 || r() > [0.11, 0.41, 0.73, 0.91][level]) continue;
          const endX = p.x + (dx * 2.35) / d,
            endZ = p.z + (dz * 2.35) / d;
          if (
            this.rocks.some(
              (q) =>
                q.impact > this.frame &&
                q.impact < this.frame + 11 + level * 6 &&
                Math.hypot(q.x - endX, q.z - endZ) < q.radius + MARGIN &&
                !p.shield,
            )
          )
            continue;
          q.next = this.frame + 12;
          return axis(dx / d, dz / d, true);
        }
      }
      if (level === 3) return this.forecast(i);
      q.next = this.frame + Math.round([22, 17, 14, 7][level] * (0.74 + r() * 0.55));
      let best = -1e6,
        hit = 99;
      const remaining = this.rocks.filter(
        (b) => b.impact > this.frame && this.frame - b.drop >= [35, 26, 18, 6][level],
      );
      const off = r() * turn;
      for (let j = 0; j < 17; j++) {
        const samples = 8;
        const angle = off + (turn * (j % samples)) / samples,
          d = j === samples * 2 ? 0 : j < samples ? 1.87 : 3.33;
        const dx = Math.cos(angle) * d,
          dz = Math.sin(angle) * d;
        const x = p.x + dx,
          z = p.z + dz;
        const radius = Math.hypot(x, z);
        if (radius > FIELD - 0.05 && d > 0) continue;
        let merit = -0.24 * radius - 0.39 * d + (0.4 - r()) * [3.5, 2.27, 1.31, 0.19][level];
        for (const b of remaining) {
          const dx0 = b.x - p.x,
            dz0 = b.z - p.z;
          const eta = (b.impact - this.frame) * DT;
          if (Math.hypot(dx0, dz0) < b.radius + 0.32) hit = Math.min(hit, eta);
          const u = d === 0 ? 0 : clamp((eta * 5.1) / d);
          const gap = Math.hypot(dx0 - u * dx, dz0 - u * dz) - b.radius - MARGIN;
          merit += Math.min(0.4, gap) * (gap < 0.18 ? 8 : 1);
        }
        for (const j of this.active) {
          const other = this.people[j];
          if (other === p || other.lost) continue;
          merit -= 1.8 * Math.max(0, 1.5 - Math.hypot(x - other.x, z - other.z));
        }
        if (merit > best) {
          best = merit;
          q.x = x;
          q.z = z;
        }
      }
      if (hit < 0.49 && !p.cool && r() < [0.35, 0.63, 0.81, 0.99][level])
        return axis(q.x - p.x, q.z - p.z, true);
    }
    return axis((q.x - p.x) * 2, (q.z - p.z) * 2);
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.lost) continue;
      if (p.shield) p.shield--;
      if (p.cool) p.cool--;
      if (p.stun) {
        p.stun--;
        p.walk(idle, 0, 4);
        continue;
      }
      if (k.tap && !p.cool) {
        p.rush(k, 12.9, 11, DASH);
        p.rushFrame = this.frame;
        this.fx('charge', i, p.x, p.z, 0.34);
      }
      if (p.dash) {
        p.dash--;
        p.advance();
      } else p.walk(k, 4.7, 11.6);
    }
    separate(this.people, this.active, 0.89, this.frame);
    for (const i of this.active) if (!this.people[i].lost) this.people[i].wall(FIELD);
    for (const b of this.rocks) {
      if (this.frame !== b.impact) continue;
      this.fx('trip', -1, b.x, b.z, 0.37);
      for (const i of this.active) {
        const p = this.people[i],
          dx = p.x - b.x,
          dz = p.z - b.z,
          d = Math.hypot(dx, dz);
        if (p.lost || p.shield) continue;
        if (d >= b.radius + MARGIN) {
          if (d < b.radius + 0.91) {
            p.near++;
            p.style += 1 + Math.floor((b.radius + 0.91 - d) * 8);
            p.last = this.frame;
          }
          continue;
        }
        p.hp--;
        p.shield = 70;
        p.stun = 19;
        p.dash = 0;
        p.vx = (dx / Math.max(0.05, d)) * 6.8;
        p.vz = (dz / Math.max(0.05, d)) * 6.8;
        if (!p.hp) {
          p.lost = this.frame;
          this.fx('caught', i, p.x, p.z, 1);
        } else this.fx('push', i, p.x, p.z, 0.79);
      }
    }
    for (const b of this.rocks) {
      if (!healing(b, this.frame)) continue;
      // Resolve simultaneous entries by distance to the core, then by the
      // preassigned drawing order. Only one heart can be taken per dash.
      let winner = -1,
        best = CORE;
      for (const i of this.active) {
        const p = this.people[i];
        if (p.lost || p.stun || p.hp >= 3 || p.healed >= p.rushFrame || this.frame - p.rushFrame >= 11)
          continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < best || (d === best && winner >= 0 && this.initiative[i] < this.initiative[winner])) {
          winner = i;
          best = d;
        }
      }
      if (winner >= 0) {
        const p = this.people[winner];
        b.taken = true;
        p.hp++;
        p.healed = this.frame;
        p.recoveries++;
        this.fx('coin', winner, p.x, p.z, 0.74);
      }
    }
    return this.alive.length <= 1;
  }
  protected points(i: number) {
    const p = this.people[i];
    return p.lost || this.frame + p.hp * 110 + p.style;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[b].near - this.people[a].near;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.lost
      ? '観戦中　残り ' + this.alive.length + '人'
      : '体力 ' + p.hp + '　残り ' + this.alive.length + '人';
  }
}
