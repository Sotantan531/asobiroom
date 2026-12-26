import type { Input } from '../../../contracts';
import {
  type Control,
  Jungle,
  aim,
  cap,
  delta,
  dt,
  gap,
  idle,
  integer,
  key,
  maxStep,
  sample,
  seats,
  slots,
  spread,
  tap,
  raceScore,
} from './base';
export type Plane = { x: number; z: number };
const pilot = () => ({
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  face: 0,
  next: 0,
  done: 0,
  hit: 0,
  touched: 0,
  landed: 0,
  gems: 0,
  braking: false,
  boost: false,
  bank: 0,
  streak: 0,
});
export const flightX = 7.14,
  flightZ = 4.08;
const shapes = [
  [
    [-5.1, 1.72],
    [-3.36, -1.3],
    [-1.52, 1.86],
    [0.11, -1.77],
    [2.08, 1.21],
    [3.73, -2.38],
    [5.72, 0.99],
  ],
  [
    [-4.31, 2.12],
    [-5.48, -1.11],
    [-2.35, -2.65],
    [0.4, -1.68],
    [2.96, -2.83],
    [5.55, -1.28],
    [4.2, 2.02],
    [0, 2.65],
  ],
  [
    [-5.49, -1.72],
    [-2.93, -2.75],
    [-0.36, -0.5],
    [2.46, -2.94],
    [5.27, -1.44],
    [3.75, 1.97],
    [0.29, 2.98],
    [-2.9, 1.91],
    [-5.16, 0.74],
  ],
];
export class Fireflies extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(pilot);
  readonly stars = shapes.map((shape) => {
    const sign = sample(this.scenes) < 0.5 ? -1 : 1;
    return shape.map(([x, z]) => ({ x: sign * x, z: z + (sample(this.scenes) - 0.5) * 0.42 }));
  });
  get turn() {
    return Math.floor(this.stamp / 600);
  }
  get beat() {
    return this.stamp % 600;
  }
  get trail() {
    return this.stars[this.turn];
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.place();
  }
  bright(j: number) {
    return j % 3 === 2 || j === this.trail.length - 1;
  }
  private place() {
    for (const i of this.active) {
      const p = this.people[i],
        { touched, gems } = p;
      Object.assign(p, pilot(), {
        touched,
        gems,
        x: 2.06 * (this.active.indexOf(i) - 0.5 * (this.active.length - 1)),
        z: 3.21,
      });
    }
  }
  protected think(i: number, l: number) {
    const p = this.people[i],
      star = this.trail[p.next];
    if (!star || this.beat < 13) return idle;
    return this.steer(i, [19, 14, 9, 7][l], () => {
      const d = delta(p, star),
        lead = 0.045 + 0.063 * l;
      const aimError = [0.83, 0.61, 0.39, 0.282][l];
      const vx = star.x - p.x - p.vx * lead + this.wobble(i, aimError);
      const vz = star.z - p.z - p.vz * lead + this.wobble(i, aimError);
      const speed = gap(p.vx, p.vz),
        closing = (p.vx * (star.x - p.x) + p.vz * (star.z - p.z)) / Math.max(d, 0.001);
      const starBreak = this.bright(p.next) && this.beat < 557;
      const brake = starBreak
        ? d < 0.91 + speed * 0.089 &&
          closing > 0 &&
          (speed > 2.84 || d < 1.02) &&
          this.random(i) < [0.23, 0.48, 0.73, 0.859][l]
        : d < 1.44 && speed > 4 && closing > 0 && this.random(i) < 0.23 + 0.19 * l;
      return aim(vx, vz, d > 2.32 - 0.28 * l && !brake, brake);
    });
  }
  protected update(c: Control[]) {
    if (!this.beat) {
      this.place();
      this.cue('go');
    }
    if (this.beat < 12) return;
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      p.boost = k.a && !k.b && !p.done;
      p.braking = k.b || !!p.done;
      const accel = p.braking ? 5 : p.boost ? 14.1 : 10.24,
        drag = p.braking ? 7.31 : p.boost ? 1.49 : 1.92;
      p.vx += dt * (accel * k.x - drag * p.vx);
      p.vz += dt * (accel * k.y - drag * p.vz);
      p.x += dt * p.vx;
      p.z += dt * p.vz;
      p.bank = maxStep(p.bank, cap(p.vx * 0.105, -0.69, 0.69), dt * 4.21);
      if (gap(p.vx, p.vz) > 0.27) p.face = Math.atan2(p.vx, p.vz);
      if (Math.abs(p.x) > flightX || Math.abs(p.z) > flightZ) {
        if (Math.abs(p.x) > flightX) {
          p.x = cap(p.x, -flightX, flightX);
          p.vx *= -0.48;
        }
        if (Math.abs(p.z) > flightZ) {
          p.z = cap(p.z, -flightZ, flightZ);
          p.vz *= -0.48;
        }
        p.hit = this.frame;
        p.streak = 0;
        this.cue('miss', i);
      }
      const target = this.trail[p.next];
      if (!target || delta(p, target) > 0.755) continue;
      const spark = this.bright(p.next) && p.braking && gap(p.vx, p.vz) <= 3.51;
      if (spark) {
        p.landed = this.frame;
        p.gems++;
        this.cue('chime', i, 15);
      }
      p.next++;
      p.touched++;
      p.streak++;
      p.hit = 0;
      const gain = 10 + Math.min(5, p.streak - 1) + (spark ? 15 : 0);
      this.scores[i] += gain;
      this.tie[i] += 600 - this.beat;
      if (p.next === this.trail.length) {
        p.done = this.frame;
        const bonus = 22 + Math.floor((600 - this.beat) / 5);
        this.scores[i] += bonus;
        this.cue('finish', i, bonus);
      } else this.cue('glint', i, gain);
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return { label: '星 ' + p.next + ' / ' + this.trail.length + '　' + this.scores[i] + '点' };
  }
}

export const campX = 6.74,
  campZ = 3.78;
export const camps = [
  { x: -5.76, z: 2.89 },
  { x: 5.76, z: -2.89 },
  { x: -5.76, z: -2.89 },
  { x: 5.76, z: 2.89 },
];
const hunter = () => ({
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  face: 0,
  stun: 0,
  cool: 0,
  dash: 0,
  ready: 0,
  reach: 0,
  shield: 0,
  guard: 1,
  carry: 0,
  goals: 0,
  progress: 0,
  move: 0,
  pass: 0,
  intercept: 0,
  catches: 0,
  points: 0,
  thrown: 0,
  last: 0,
});
export class Capture extends Jungle {
  readonly duration = 31;
  readonly people = seats.map(hunter);
  readonly homes = seats.map(() => ({ x: 0, z: 0 }));
  owner = -1;
  toss: (Plane & { start: Plane; thrower: number; at: number; duration: number; y: number }) | null = null;
  returnAt = 0;
  readonly center = { x: 0, z: 0 };
  get flag() {
    return this.toss ?? (this.owner < 0 ? this.center : this.people[this.owner]);
  }
  blocked(i: number) {
    const p = this.people[i],
      q = this.homes[i],
      dx = q.x - p.x,
      dz = q.z - p.z,
      d2 = Math.max(0.01, dx * dx + dz * dz);
    return this.active.some((j) => {
      const a = this.people[j],
        t = cap(((a.x - p.x) * dx + (a.z - p.z) * dz) / d2, 0, 1);
      return (
        j !== i && !a.stun && t > 0 && gap(a.x - p.x - t * dx, a.z - p.z - t * dz) < (a.reach ? 1.39 : 0.87)
      );
    });
  }
  private bank(i: number, shot = false) {
    const p = this.people[i];
    p.goals++;
    p.last = this.frame;
    p.shield = 0;
    p.points = 30;
    for (const seat of this.active) this.people[seat].progress = 0;
    if (shot) p.thrown++;
    this.scores[i] += p.points;
    this.cue('win', i, p.points);
    this.owner = -1;
    this.toss = null;
    this.returnAt = this.frame + 47;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) => {
      const home = camps[k];
      this.homes[i] = { ...home };
      Object.assign(this.people[i], home, { face: Math.atan2(-home.x, -home.z) });
    });
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i];
    if (p.stun) return idle;
    return this.steer(i, 16 - 4 * l, () => {
      if (i === this.owner) {
        let x = this.homes[i].x - p.x,
          z = this.homes[i].z - p.z;
        if (l > 0 && gap(x, z) > 2.85 && !p.shield) {
          for (const j of this.active) {
            if (i === j) continue;
            const q = this.people[j],
              d = delta(p, q);
            if (q.stun || q.ready || d > 2.7) continue;
            x += ((p.x - q.x) * 0.34 * l) / (d + 0.1);
            z += ((p.z - q.z) * 0.34 * l) / (d + 0.1);
          }
        }
        const pass =
          !p.ready &&
          gap(x, z) > 1.77 &&
          ((p.shield < 18 && !this.blocked(i)) || this.frame > this.duration * 60 - 76) &&
          this.random(i) < [0.12, 0.26, 0.45, 0.56][l];
        return aim(x, z, pass);
      }
      if (this.toss) {
        const t = this.toss;
        if (i === t.thrower) return aim(-p.x, -p.z);
        const home = this.homes[t.thrower],
          d = delta(t, p);
        const ahead = Math.min(1, ((1 + l) * 5) / Math.max(1, t.at + t.duration - this.frame));
        const dx = t.x + (home.x - t.x) * ahead - p.x + this.wobble(i, 0.85 - l * 0.21);
        const dz = t.z + (home.z - t.z) * ahead - p.z + this.wobble(i, 0.85 - l * 0.21);
        return aim(dx, dz, !p.ready && d < 1.92, !p.cool && d > 1.95);
      }
      const flag = this.flag,
        d = delta(p, flag),
        other = this.people[this.owner];
      if (this.returnAt > this.frame && d < 0.61) return idle;
      const lead = other ? 0.082 * l : 0;
      const dx = flag.x - p.x + (other?.vx ?? 0) * lead + this.wobble(i, 1.07 - 0.31 * l);
      const dz = flag.z - p.z + (other?.vz ?? 0) * lead + this.wobble(i, 1.07 - 0.31 * l);
      const grab =
        this.returnAt <= this.frame &&
        d < 1.01 + 0.137 * l &&
        !p.ready &&
        (!other?.shield || other.shield <= 4);
      const dash = !p.cool && d > 2.6 && this.random(i) < 0.12 + 0.17 * l;
      return aim(dx, dz, grab, dash);
    });
  }
  protected update(c: Control[]) {
    if (this.returnAt === this.frame) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.shield) p.shield--;
      if (p.dash) p.dash--;
      if (p.cool) p.cool--;
      if (p.reach) p.reach--;
      if (p.ready) p.ready--;
      if (p.stun) p.stun--;
      if (!p.stun && this.owner !== i && k.pressB && !p.cool) {
        p.dash = 14;
        p.cool = 92;
        this.cue('spin', i);
      }
      const sp = p.stun ? 0 : this.owner === i ? 3.81 : p.dash ? 8.21 : 4.45;
      p.vx = maxStep(p.vx, sp * k.x, dt * 31);
      p.vz = maxStep(p.vz, sp * k.y, dt * 31);
      p.x = cap(p.x + p.vx * dt, -campX, campX);
      p.z = cap(p.z + p.vz * dt, -campZ, campZ);
      if (gap(p.vx, p.vz) > 0.081) p.face = Math.atan2(p.vx, p.vz);
      if (k.pressA && !p.ready && !p.stun && this.owner !== i) {
        p.ready = 24;
        p.reach = 7;
        this.cue('swing', i);
      }
    }
    spread(this.active, this.people, campX, campZ, 1.056);
    if (this.returnAt > this.frame) return;
    const carrier = this.people[this.owner];
    if (carrier && c[this.owner].pressA && !carrier.ready && delta(carrier, this.homes[this.owner]) >= 1.21) {
      const { x, z } = carrier;
      this.toss = {
        start: { x, z },
        x,
        z,
        y: 1.4,
        thrower: this.owner,
        at: this.frame,
        duration: Math.ceil(delta(carrier, this.homes[this.owner]) * 7.1) + 6,
      };
      this.cue('shoot', this.owner);
      carrier.pass = this.frame;
      carrier.shield = 0;
      carrier.ready = 24;
      this.owner = -1;
      return;
    }
    if (this.toss) {
      const t = this.toss,
        home = this.homes[t.thrower],
        f = cap((this.frame - t.at) / t.duration, 0, 1);
      t.x = t.start.x + (home.x - t.start.x) * f;
      t.z = t.start.z + (home.z - t.start.z) * f;
      t.y = 1.04 + 0.36 * (1 - f) + 0.76 * Math.sin(f * Math.PI);
      let best = Infinity,
        winner = -1;
      for (const i of this.active) {
        const p = this.people[i],
          d = delta(t, p);
        if (i !== t.thrower && !p.stun && d < best && d < (p.reach ? 1.39 : 0.87)) {
          best = d;
          winner = i;
        }
      }
      if (winner >= 0) {
        const p = this.people[winner];
        p.shield = p.guard = 44;
        p.dash = p.reach = p.move = 0;
        p.ready = 17;
        p.intercept = this.frame;
        p.catches++;
        this.scores[winner] += 4;
        this.owner = winner;
        this.toss = null;
        this.cue('grab', winner);
      } else if (f === 1) this.bank(t.thrower, true);
      return;
    }
    if (!carrier?.shield) {
      let winner = -1,
        best = 1.49;
      for (const i of this.active) {
        const p = this.people[i],
          d = delta(p, this.flag);
        if (p.stun || !p.reach || i === this.owner || d >= best) continue;
        winner = i;
        best = d;
      }
      if (winner >= 0) {
        if (carrier) {
          carrier.stun = 25;
          this.cue('smash', this.owner);
        }
        this.owner = winner;
        const q = this.people[winner];
        q.reach = q.dash = q.move = 0;
        q.ready = 17;
        q.shield = q.guard = carrier ? 53 : 39;
        this.cue('grab', winner);
      }
    }
    if (this.owner === -1) return;
    const holder = this.people[this.owner];
    holder.carry++;
    if (c[this.owner].x || c[this.owner].y) {
      holder.move++;
      const reached = cap(Math.floor(6.4 - delta(holder, this.homes[this.owner])), 0, 5);
      // Credit the deepest advance once per player per flag. Retreating and
      // immediately re-taking possession cannot farm the same strip of turf.
      if (reached > holder.progress) {
        this.scores[this.owner] += reached - holder.progress;
        holder.progress = reached;
      }
    }
    this.tie[this.owner] = holder.catches + holder.move * 0.001;
    if (delta(holder, this.homes[this.owner]) < 1.21) this.bank(this.owner);
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: '旗 ' + p.goals + ' 本　' + this.scores[i] + '点',
      primary: this.owner === i ? '投げる' : '奪う',
    };
  }
}

export const canopyTop = 48;
export const vineGap = 1.13;
const climber = () => ({
  lane: 1,
  x: 0,
  y: 0,
  pace: 0,
  top: 0,
  stamina: 1,
  winded: 0,
  changing: 0,
  slip: 0,
  stun: 0,
  next: 0,
  finished: 0,
  previous: 1,
  steps: 0,
  pulse: 0,
  choice: 1,
  at: 0,
  rest: false,
  charge: 0,
  bloom: 0,
  rested: 0,
  surge: 0,
  stopAt: -1,
});
export interface Branch {
  height: number;
  thorns: number;
  nectar: number;
}
export class Canopy extends Jungle {
  readonly duration = 32;
  readonly people = seats.map(climber);
  readonly branches: Branch[] = slots(12, (j) => {
    const thorns = integer(this.scenes, 3);
    return {
      height: 3.62 + 3.61 * j,
      thorns,
      nectar: j % 3 === 2 ? (thorns + 1 + integer(this.scenes, 2)) % 3 : -1,
    };
  });
  readonly flowers = [8.74, 19.56, 30.38, 41.26];
  near(i: number) {
    const p = this.people[i];
    return this.flowers.findIndex((h, k) => Math.abs(p.y - h) <= 0.75 && !(p.bloom & (1 << k)));
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.finished || p.stun || p.winded) return idle;
    const perch = this.near(i);
    if (perch >= 0 && !p.changing) {
      if (p.stopAt < perch * 2) p.stopAt = perch * 2 + (this.random(i) < 0.31 + l * 0.21 ? 1 : 0);
      if (p.stopAt === perch * 2 + 1) return idle;
    }
    if (p.changing) return tap(!p.rest);
    if (p.stamina < 0.103 + 0.024 * (3 - l)) p.rest = true;
    if (p.stamina > 0.58 + 0.094 * l) p.rest = false;
    const k = this.branches[p.next];
    if (k && k.height - p.y < [1.34, 1.77, 2.31, 2.76][l] && this.onBeat(i, 18 - 4 * l)) {
      const fail = this.random(i) < [0.42, 0.27, 0.107, 0.03][l];
      if (!fail) {
        if (k.nectar >= 0 && this.random(i) < 0.25 + 0.222 * l) p.choice = k.nectar;
        else if (p.lane === k.thorns) p.choice = p.lane === 1 ? (this.random(i) < 0.5 ? 0 : 2) : 1;
        else p.choice = p.lane;
      } else p.choice = Math.floor(3 * this.random(i));
      if (p.choice !== p.lane) return key(Math.sign(p.choice - p.lane), 0, !p.rest);
    }
    return tap(!p.rest && this.random(i) > 0.137 - 0.04 * l);
  }
  protected update(c: Control[]) {
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.finished) continue;
      if (p.stun) p.stun--;
      if (p.winded) p.winded--;
      if (!p.stun && !p.changing && k.repeat && p.lane + k.repeat >= 0 && p.lane + k.repeat <= 2) {
        p.previous = p.lane;
        p.lane += k.repeat;
        p.changing = this.frame;
        this.cue('jump', i);
      }
      if (p.changing) {
        const t = cap((this.frame - p.changing) / 13, 0, 1);
        p.x = (p.previous - 1 + (p.lane - p.previous) * t) * vineGap;
        if (t >= 1) p.changing = 0;
      }
      if (p.surge) p.surge--;
      const perch = this.near(i);
      const up = k.a && !p.stun && !p.winded;
      if (perch >= 0 && !k.a && !p.stun && !p.changing && !p.winded) {
        if (++p.charge === 15) {
          p.bloom |= 1 << perch;
          p.charge = 0;
          p.stamina = 1;
          p.rested = this.frame;
          p.surge = 126;
          this.cue('chime', i);
        }
      } else p.charge = 0;
      p.stamina = cap(p.stamina + dt * (up ? -0.192 : 0.49), 0, 1);
      if (!p.stamina) {
        p.winded = 64;
        this.cue('warn', i);
      }
      const speed = p.stun ? -2.21 : up ? (p.changing ? 1.82 : 3.21) * (p.surge ? 1.425 : 1) : 0;
      p.pace = maxStep(p.pace, speed, dt * (up ? 13.23 : 21.1));
      p.y = Math.max(0, p.y + dt * p.pace);
      p.steps += dt * Math.abs(p.pace);
      const b = this.branches[p.next];
      if (b && p.y >= b.height) {
        p.next++;
        const lane = Math.round(1 + p.x / vineGap);
        if (lane === b.thorns) {
          p.pace = 0;
          p.stun = 34;
          p.slip = this.frame;
          p.surge = 0;
          this.cue('smash', i);
        } else if (lane === b.nectar) {
          p.stamina = 1;
          p.pulse = this.frame;
          this.cue('glint', i);
        } else this.cue('step', i);
      }
      p.top = Math.max(p.top, p.y);
      if (p.y >= canopyTop) {
        p.y = canopyTop;
        p.finished = this.frame;
        this.cue('finish', i);
      }
      this.scores[i] = raceScore(p.top, canopyTop, p.finished, this.duration);
      this.tie[i] = p.finished ? -p.finished : p.y;
    }
    if (this.active.every((i) => this.people[i].finished)) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i];
    return { label: this.order.indexOf(i) + 1 + '位　残り ' + Math.ceil(canopyTop - p.y) + ' m' };
  }
}
