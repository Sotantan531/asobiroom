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
  raceScore,
  sample,
  seats,
  slots,
  soft,
  spread,
  survival,
  tap,
  timeLeft,
} from './base';

export const rowStep = 1.57,
  width = 6.65,
  leapFrames = 31;
type Raft = {
  row: number;
  slot: number;
  vx: number;
  crest: number;
  phase: number;
  cycle: number;
  reptile: boolean;
  radius: number;
};
export type Surface = {
  id: number;
  row: number;
  x: number;
  z: number;
  radius: number;
  warning: boolean;
  dive: number;
  vx: number;
  reptile: boolean;
};
const hopper = () => ({
  x: 0,
  row: 0,
  z: 0,
  y: 0,
  top: 0,
  raft: -1,
  leap: 0,
  homeX: 0,
  toX: 0,
  toRow: 0,
  fall: 0,
  splash: 0,
  finished: 0,
  wait: 0,
  dx: 0,
  face: Math.PI,
});
export class Crossing extends Jungle {
  readonly duration = 32;
  readonly people = seats.map(hopper);
  readonly fleet: Raft[] = [];
  readonly surfaces: Surface[] = [];
  readonly end = 14;
  readonly launchX: number[];
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.launchX = seats.map((i) => (this.active.indexOf(i) - (this.active.length - 1) / 2) * 2.35);
    for (const i of this.active) this.people[i].x = this.launchX[i];
    for (let row = 1; row < this.end; row++) {
      if (this.bank(row)) continue;
      const vx = (row % 2 ? 1 : -1) * (0.83 + sample(this.scenes) * 0.65 + 0.038 * row);
      const start = sample(this.scenes) * 4.9;
      for (let slot = 0; slot < 4; slot++) {
        const reptile = slot % 2 === 1;
        this.fleet.push({
          row,
          slot,
          vx,
          crest: start + slot * 4.9,
          phase: integer(this.scenes, 300),
          cycle: 340 + integer(this.scenes, 132),
          reptile,
          radius: reptile ? 1.25 : 1.62,
        });
      }
    }
    this.surfaces = this.fleet.map((_, id) => this.at(id, 0));
  }
  bank(row: number) {
    return row % 7 === 0;
  }
  at(id: number, frame: number): Surface {
    const r = this.fleet[id],
      t = (frame + r.phase) % r.cycle;
    const x = ((r.crest + r.vx * dt * frame + 98) % 19.6) - 9.8;
    const warning = r.reptile && t >= r.cycle - 145 && t < r.cycle - 81;
    const dive = r.reptile ? Math.min(soft((t - r.cycle + 81) / 18), soft((r.cycle - t) / 19)) : 0;
    return {
      id,
      row: r.row,
      x,
      z: -rowStep * r.row,
      radius: r.radius,
      warning,
      dive,
      vx: r.vx,
      reptile: r.reptile,
    };
  }
  target(i: number, c: Input) {
    const p = this.people[i];
    const side = Math.abs(c.x) > 0.43 && Math.abs(c.y) < 0.33;
    const row = cap(p.row + (side ? 0 : c.y > 0.43 ? -1 : 1), 0, this.end);
    return { row, x: p.x + c.x * (side ? 2.2 : 1.61) };
  }
  private spill(i: number) {
    const p = this.people[i];
    p.fall = 55;
    p.raft = -1;
    p.splash++;
    p.wait = 0;
    this.cue('splash', i);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.leap || p.fall || p.finished || p.wait) return idle;
    if (!this.onBeat(i, 18 - 4 * l)) return key(p.dx);
    if (this.bank(p.row + 1)) return key(-p.x * 0.08, -1, true);
    let desired = 0,
      score = -Infinity;
    for (const o of this.surfaces) {
      if (o.row !== p.row + 1 || o.dive > 0.6) continue;
      const lead = o.x + o.vx * dt * leapFrames * (0.32 + 0.22 * l);
      const value = -Math.abs(lead - p.x) - 0.09 * Math.abs(lead) + (o.warning ? -0.78 * l : 0);
      if (value > score) {
        score = value;
        desired = lead - p.x;
      }
    }
    let fix = desired + this.wobble(i, 0.92 - 0.24 * l);
    const current = this.surfaces[p.raft];
    const urgent = Math.abs(p.x) > width - 0.74 || (current && current.warning);
    const close = Math.abs(fix) < 2.13 - 0.16 * (3 - l);
    if (urgent || close || this.random(i) < 0.1 - 0.027 * l) {
      if (Math.abs(fix + p.x) > width) fix = -Math.sign(p.x);
      return key(cap(fix / 1.61, -0.91, 0.91), -0.39, true);
    }
    p.dx = cap(fix, -1, 1);
    return key(p.dx);
  }
  protected update(c: Control[]) {
    for (let j = 0; j < this.surfaces.length; j++) this.surfaces[j] = this.at(j, this.frame);
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.finished) continue;
      if (p.wait) p.wait--;
      if (p.fall) {
        p.fall--;
        p.y = -Math.min(1.24, (55 - p.fall) * 0.087);
        if (!p.fall) {
          p.x = this.launchX[i];
          p.row = p.top >= 7 ? 7 : 0;
          p.z = -p.row * rowStep;
          p.y = 0;
          p.wait = 12;
        }
        continue;
      }
      if (!p.leap) {
        const s = this.surfaces[p.raft];
        const base = s ? s.vx : 0;
        p.x += dt * (base + k.x * (s ? 1.95 : 3.9));
        if (!s) p.x = cap(p.x, -width, width);
        if (k.pressA && !p.wait) {
          const target = this.target(i, k);
          p.toX = target.x;
          p.toRow = target.row;
          p.leap = this.frame;
          p.homeX = p.x;
          p.face = Math.atan2(p.toX - p.x, -rowStep * (p.toRow - p.row));
          this.cue('jump', i);
        } else if (s && (Math.abs(p.x) > width || Math.abs(s.x - p.x) > s.radius || s.dive > 0.45))
          this.spill(i);
      } else {
        const t = (this.frame - p.leap) / leapFrames;
        p.x = p.homeX + (p.toX - p.homeX) * t;
        p.z = -rowStep * (p.row + (p.toRow - p.row) * t);
        p.y = 3.34 * t * (1 - t);
        if (t >= 1) {
          p.leap = 0;
          p.row = p.toRow;
          p.wait = 10;
          p.dx = 0;
          const support = this.surfaces.find(
            (o) => o.row === p.row && o.dive < 0.43 && Math.abs(o.x - p.x) <= o.radius,
          );
          p.raft = support?.id ?? -1;
          if ((!support && !this.bank(p.row)) || Math.abs(p.x) > width) this.spill(i);
          else {
            p.top = Math.max(p.top, p.row);
            if (p.row === this.end) {
              p.finished = this.frame;
              this.cue('finish', i);
            } else this.cue('land', i);
            this.scores[i] = raceScore(p.top, this.end, p.finished, this.duration);
          }
        }
      }
      this.tie[i] = p.finished ? -p.finished : -p.z - 0.01 * p.splash;
    }
    if (this.active.every((i) => this.people[i].finished)) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i],
      s = this.surfaces[p.raft];
    return {
      label: this.order.indexOf(i) + 1 + '位　' + p.top + ' / ' + this.end,
      hint: p.finished
        ? '対岸へ到着！'
        : p.fall
          ? '川に落ちた！'
          : s?.warning
            ? 'ワニが潜る！'
            : p.row === 7
              ? '中間地点！'
              : '',
    };
  }
}

export const cell = 1.54,
  cols = 9,
  rows = 5;
export const plankPosition = (id: number) => ({
  x: ((id % cols) - 4) * cell,
  z: (Math.floor(id / cols) - 2) * cell,
});
export function footing(x: number, z: number) {
  const r = Math.floor(z / cell + 2.5),
    c = Math.floor(x / cell + 4.5);
  return r < 0 || r >= rows || c < 0 || c >= cols ? -1 : r * cols + c;
}
type Slat = { x: number; z: number; id: number; drop: number; alarm: number };
const stepper = () => ({
  x: 0,
  z: 0,
  y: 0,
  vx: 0,
  vz: 0,
  leap: 0,
  face: 0,
  safe: 0,
  out: 0,
  slat: -1,
  goal: -1,
  delay: 0,
});
export class Bridge extends Jungle {
  readonly duration = 25;
  readonly people = seats.map(stepper);
  readonly planks: Slat[] = slots(cols * rows, (id) => ({ id, ...plankPosition(id), drop: 0, alarm: 0 }));
  ending = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) => {
      const slat = [10, 34, 16, 28][k];
      Object.assign(this.people[i], { ...plankPosition(slat), slat });
    });
  }
  get survivors() {
    return this.active.filter((i) => !this.people[i].out);
  }
  private crack(s: Slat, frames: number) {
    if (s.drop) return;
    s.alarm = this.frame;
    s.drop = this.frame + frames;
    this.cue('crack', -1, s.id);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.out) return idle;
    if (p.delay > this.frame) return idle;
    if (p.leap && p.goal >= 0) {
      const q = this.planks[p.goal];
      return key(cap(2 * (q.x - p.x), -1, 1), cap(2 * (q.z - p.z), -1, 1));
    }
    const near = this.planks[p.slat];
    if (near && near.drop > this.frame + 61 - 6 * l && this.frame < near.alarm + 46 + 5 * l) return idle;
    if (!this.onBeat(i, 16 - 3 * l)) return idle;
    let goal = -1,
      score = -Infinity;
    for (const q of this.planks) {
      if (p.slat === q.id || (q.drop && q.drop < this.frame + 32)) continue;
      const d = delta(p, q);
      if (d > 2.7) continue;
      const neighbours = this.planks.filter((s) => !s.drop && delta(s, q) < 2.5).length;
      const value =
        Math.min(5, neighbours) * 0.22 * l + (q.drop ? -2 : 0) - 0.22 * d + this.random(i) * (3.2 - 0.65 * l);
      if (value > score) {
        score = value;
        goal = q.id;
      }
    }
    if (goal < 0) return idle;
    p.goal = goal;
    const q = this.planks[goal];
    const error = 1.02 - 0.28 * l;
    return aim(q.x - p.x + this.wobble(i, error), q.z - p.z + this.wobble(i, error), true);
  }
  protected update(c: Control[]) {
    if (this.frame > 600 && this.frame % 89 === 0) {
      const choices = this.planks.filter((p) => !p.drop);
      if (choices.length) this.crack(choices[integer(this.scenes, choices.length)], 64);
    }
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.out) {
        const t = (this.frame - p.out) * dt;
        p.y = -5 * t * t;
        continue;
      }
      if (k.pressA && !p.leap && !p.delay) {
        p.leap = this.frame;
        this.cue('jump', i);
      }
      if (p.delay && p.delay <= this.frame) p.delay = 0;
      const sp = p.leap ? 4.55 : 3.6,
        acc = p.leap ? 29 : 36;
      p.vx = maxStep(p.vx, k.x * sp, dt * acc);
      p.vz = maxStep(p.vz, k.y * sp, dt * acc);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (gap(p.vx, p.vz) > 0.21) p.face = Math.atan2(p.vx, p.vz);
      if (p.leap) {
        const t = (this.frame - p.leap) / 37;
        p.y = t * (1 - t) * 3.4;
        if (t >= 1) {
          p.leap = 0;
          p.goal = -1;
          p.delay = this.frame + 10;
          this.cue('land', i);
        }
      }
      p.slat = footing(p.x, p.z);
      const s = this.planks[p.slat];
      if (!p.leap) {
        if (!s || (s.drop && s.drop <= this.frame)) {
          if (++p.safe > 3) {
            p.out = this.frame;
            this.cue('drop', i);
          }
        } else {
          p.safe = 0;
          if (!s.drop) this.crack(s, Math.round(137 - (64 * this.time) / this.duration));
        }
      }
      this.scores[i] = survival(this.frame);
      this.tie[i] = this.frame;
    }
    if (!this.ending && this.survivors.length <= 1) this.ending = this.frame;
    if (this.ending && this.frame - this.ending >= 55) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i],
      s = this.planks[p.slat];
    return {
      label: '残り ' + this.survivors.length + ' 人',
      hint: p.out ? '落下！' : p.leap ? '' : s?.drop ? 'あと ' + timeLeft(s.drop - this.frame) + ' 秒' : '',
    };
  }
}

const fisher = () => ({
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  face: 0,
  cast: 0,
  stun: 0,
  netX: 0,
  netZ: 0,
  bonus: 0,
  catch: 0,
});
export const pondX = 6.85,
  pondZ = 3.6;
export class Fishing extends Jungle {
  readonly duration = 26;
  readonly people = seats.map(fisher);
  readonly fish = slots(21, (k) => {
    const a = sample(this.scenes) * 6.28;
    return {
      x: (sample(this.scenes) - 0.5) * 12,
      z: (sample(this.scenes) - 0.5) * 6,
      vx: Math.sin(a) * 2,
      vz: Math.cos(a) * 2,
      value: k < 4 ? -3 : k < 8 ? 5 : 2,
      off: 0,
      phase: a,
    };
  });
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) =>
      Object.assign(this.people[i], { x: [-4.7, 4.7, -4.7, 4.7][k], z: [-2.1, 2.1, 2.1, -2.1][k] }),
    );
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.stun) return idle;
    return this.steer(i, 16 - 4 * l, () => {
      let x = 0,
        z = 0,
        score = -Infinity,
        evadeX = 0,
        evadeZ = 0,
        cast = false;
      for (const f of this.fish) {
        if (f.off) continue;
        const d = delta(p, f);
        if (f.value < 0) {
          if (d < 1.3 + 0.29 * l) {
            evadeX += (p.x - f.x) / (d * d + 0.1);
            evadeZ += (p.z - f.z) / (d * d + 0.1);
          }
          continue;
        }
        const value = -d + 0.056 * l * f.value + this.wobble(i, 1.2 - 0.32 * l);
        if (value > score) {
          score = value;
          x = f.x - p.x + f.vx * l * 0.047;
          z = f.z - p.z + f.vz * l * 0.047;
          cast = d < 1.3 + 0.13 * l && p.cast < 1 && this.random(i) > 0.31 - 0.09 * l;
        }
      }
      const weight = 0.33 + l * 0.52;
      return aim(x + evadeX * weight, z + evadeZ * weight, cast);
    });
  }
  protected update(c: Control[]) {
    for (const f of this.fish) {
      if (f.off) {
        if (!--f.off) {
          f.x = (sample(this.scenes) < 0.5 ? 1 : -1) * 6.5;
          f.z = sample(this.scenes) * 6 - 3;
        }
        continue;
      }
      let da = Math.sin(f.phase + this.time * 2.92) * 0.042;
      if (f.value < 0) {
        let prey = 4;
        for (const i of this.active) {
          const p = this.people[i],
            d = delta(f, p);
          if (p.stun || d >= prey) continue;
          prey = d;
          const cross = f.vz * (p.x - f.x) - f.vx * (p.z - f.z);
          da = cap(cross, -1, 1) * 0.043;
        }
      }
      const a = Math.atan2(f.vx, f.vz) + da;
      const sp = (f.value === 5 ? 2.34 : f.value < 0 ? 1.8 : 1.34) + 0.28 * Math.sin(this.time + f.phase);
      f.vx = sp * Math.sin(a);
      f.vz = sp * Math.cos(a);
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      if (Math.abs(f.x) > pondX) {
        f.vx = -f.vx;
        f.x = cap(f.x, -pondX, pondX);
      }
      if (Math.abs(f.z) > pondZ) {
        f.vz = -f.vz;
        f.z = cap(f.z, -pondZ, pondZ);
      }
    }
    // A tightly grouped school remains readable even where piranhas converge.
    const awake = this.fish.flatMap((f, k) => (f.off ? [] : [k]));
    spread(awake, this.fish, pondX, pondZ, 0.747);
    const catches: number[] = [];
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.stun) {
        p.stun--;
        continue;
      }
      if (p.cast) p.cast--;
      p.vx = maxStep(p.vx, k.x * 4.2, dt * 21);
      p.vz = maxStep(p.vz, k.y * 4.2, dt * 21);
      if (gap(p.vx, p.vz) > 0.1) p.face = Math.atan2(p.vx, p.vz);
      p.x = cap(p.x + p.vx * dt, -pondX, pondX);
      p.z = cap(p.z + p.vz * dt, -pondZ, pondZ);
      if (k.pressA && !p.cast) {
        p.cast = 35;
        p.bonus = 0;
        p.netX = Math.sin(p.face) * 0.69;
        p.netZ = Math.cos(p.face) * 0.69;
        this.cue('swing', i);
      }
      if (p.cast === 29) catches.push(i);
    }
    spread(this.active, this.people, pondX, pondZ, 1.06);
    for (const f of this.fish) {
      if (f.off) continue;
      const danger = f.value < 0;
      let closest = danger ? 0.65 : 1.01,
        player = -1;
      for (const i of danger ? this.active : catches) {
        const p = this.people[i];
        if (p.stun) continue;
        const d = danger ? delta(p, f) : gap(p.x + p.netX - f.x, p.z + p.netZ - f.z);
        if (d < closest) {
          player = i;
          closest = d;
        }
      }
      if (player < 0) continue;
      const p = this.people[player];
      if (danger) {
        p.stun = 49;
        p.cast = 0;
        f.off = 98;
        this.cue('smash', player, -3);
      } else {
        p.bonus += f.value;
        p.catch++;
        f.off = 88;
        this.cue('grab', player, f.value);
      }
      this.scores[player] = Math.max(0, this.scores[player] + f.value);
      this.tie[player] = p.catch;
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: '魚 ' + p.catch + ' 匹　' + this.scores[i] + '点',
      hint: p.stun ? 'ピラニア！ −3点' : p.cast && p.bonus ? '＋' + p.bonus + '点' : '',
    };
  }
}

export const riverFall = (d: number) => -2.25 * (soft((d - 21) / 4.8) + soft((d - 52) / 4.8));
const rower = () => ({
  x: 0,
  distance: 0,
  vx: 0,
  speed: 0,
  cool: 0,
  stroke: 0,
  side: 0,
  stun: 0,
  combo: 0,
  hits: 0,
  finished: 0,
  passed: 0,
  bob: 0,
  goal: 0,
});
export class Canoe extends Jungle {
  readonly people = seats.map(rower);
  readonly duration = 32;
  readonly length = 79;
  readonly currentPhase = sample(this.scenes) * 6.28;
  readonly rocks = slots(12, (k) => ({
    x: (sample(this.scenes) - 0.5) * 10,
    radius: 0.68 + sample(this.scenes) * 0.42,
    d: [8, 13, 18, 29, 34, 39, 44, 49, 61, 65, 70, 75][k],
  }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.active.forEach((i, k) => (this.people[i].x = (k - (this.active.length - 1) / 2) * 2.75));
  }
  flow(d: number) {
    return 0.72 * Math.sin(this.currentPhase + d * 0.31) + 0.48 * Math.cos(0.4 * d + this.time * 0.65);
  }
  rapid(d: number) {
    return Math.max(0, 1 - Math.min(Math.abs(23 - d), Math.abs(54 - d)) * 0.32);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.finished || p.stun) return idle;
    if (!this.onBeat(i, [24, 19, 16, 13][l]) || p.cool) return idle;
    let avoid = 0;
    const drift = p.x + p.vx * (0.33 + 0.09 * l);
    const o = this.rocks[p.passed];
    if (o && o.d - p.distance < 3.8 + l * 0.79 && Math.abs(o.x - drift) < o.radius + 1.14) {
      avoid = Math.sign(drift - o.x) || 1;
      if (Math.abs(o.x + avoid * 2.31) > 5.1) avoid = -avoid;
    } else if (Math.abs(drift) > 4.24) avoid = -Math.sign(drift);
    if (this.random(i) < 0.3 - 0.084 * l) avoid = this.random(i) < 0.5 ? 1 : -1;
    const side = avoid || -p.side || 1;
    return tap(side > 0, side < 0);
  }
  protected update(c: Control[]) {
    for (const i of this.active) {
      const p = this.people[i],
        k = c[i];
      if (p.finished) continue;
      if (p.cool) p.cool--;
      if (p.stun) p.stun--;
      const side = +k.pressA - +k.pressB;
      if (side && !p.cool && !p.stun) {
        const alternating = side === -p.side && this.frame - p.stroke <= 33;
        p.combo = alternating ? Math.min(6, p.combo + 1) : 0;
        p.speed += 0.27 + p.combo * 0.056;
        p.vx += side * (alternating ? 0.64 : 1.18);
        p.side = side;
        p.stroke = this.frame;
        p.cool = 10;
        this.cue('stroke', i);
      }
      const flow = this.flow(p.distance),
        rapid = this.rapid(p.distance);
      p.vx += dt * (flow * 2 - p.vx * 1.73);
      p.x += p.vx * dt;
      if (Math.abs(p.x) > 5.97) {
        p.x = cap(p.x, -5.97, 5.97);
        p.vx *= -0.36;
        p.speed *= 0.93;
      }
      p.speed = cap(p.speed + (1.43 + 0.6 * rapid - p.speed * 0.985) * dt, 0.34, 5.32 + rapid);
      const advance = dt * (p.speed + rapid * 2.35);
      p.distance += advance;
      p.bob += advance;
      const rock = this.rocks[p.passed];
      if (rock) {
        if (rock.d < p.distance - 1.62) p.passed++;
        else if (gap(p.x - rock.x, p.distance - rock.d) < rock.radius + 0.49) {
          p.speed *= 0.34;
          p.stun = 31;
          p.combo = 0;
          p.passed++;
          p.hits++;
          p.vx = (Math.sign(p.x - rock.x) || 1) * 2.8;
          this.cue('smash', i);
        }
      }
      for (const line of [24, 55]) if (p.distance >= line && p.distance - advance < line) this.cue('splash', i);
      if (p.distance >= this.length) {
        p.distance = this.length;
        p.finished = this.frame;
        this.cue('finish', i);
      }
      this.scores[i] = raceScore(p.distance, this.length, p.finished, this.duration);
      this.tie[i] = p.finished ? -p.finished : p.distance - p.hits * 0.001;
    }
    this.separateHulls();
    if (this.active.every((i) => this.people[i].finished)) this.done = true;
  }
  /** The two pointed ends can slip past one another. Resolve contact sideways
   * only so a following player can never propel someone over the finish line. */
  private separateHulls() {
    const racers = this.active.map((i) => this.people[i]).sort((p, q) => p.x - q.x);
    for (let step = 0; step < 4; step++)
      for (let a = 0; a < racers.length; a++) {
        const left = racers[a];
        for (let b = a + 1; b < racers.length; b++) {
          const right = racers[b],
            along = Math.abs(left.distance - right.distance);
          if (along >= 3.44) continue;
          const gap = 1.473 * Math.sqrt(1 - (along / 3.44) ** 2);
          const overlap = gap - right.x + left.x;
          if (overlap <= 0.001) continue;
          const push = Math.min(5.97 - right.x, Math.max(overlap / 2, overlap - left.x - 5.97));
          left.x = Math.max(-5.97, left.x + push - overlap);
          right.x += push;
          const closing = left.vx - right.vx;
          if (closing > 0) {
            const impulse = 0.54 * closing;
            left.vx -= impulse;
            right.vx += impulse;
          }
        }
      }
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.order.indexOf(i) + 1 + '位　残り ' + Math.ceil(this.length - p.distance) + ' m',
      hint: p.finished
        ? 'ゴール！'
        : p.stun
          ? '岩に注意！'
          : this.rapid(p.distance) > 0.15
            ? '急流！'
            : p.combo > 1
              ? '交互こぎ × ' + p.combo
              : '',
    };
  }
}
