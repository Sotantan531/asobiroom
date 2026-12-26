import type { Input } from '../../../contracts';
import {
  type Control,
  Jungle,
  cap,
  dt,
  gap,
  idle,
  key,
  maxStep,
  raceScore,
  sample,
  seats,
  slots,
  soft,
  survival,
  tap,
  timeLeft,
} from './base';

const vineLength = 6.6;
export const vineTop = 8.55;
function athlete() {
  return {
    angle: -1.03,
    w: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    push: 0,
    released: 0,
    landed: 0,
    result: 0,
    best: 0,
    goal: 0,
    second: false,
  };
}
/** A player's centre of mass swings below a fixed pivot. Momentum, including
 * vertical speed, is conserved on release. The ground is level at y=0. */
export class VineJump extends Jungle {
  readonly duration = 30;
  readonly people = seats.map(athlete);
  get attempt() {
    return Math.floor(this.stamp / 600);
  }
  get beat() {
    return this.stamp % 600;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    for (const p of this.people) this.place(p);
  }
  private place(p: ReturnType<typeof athlete>) {
    p.x = Math.sin(p.angle) * vineLength;
    p.y = vineTop - vineLength * Math.cos(p.angle) - 1.43;
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i];
    if (this.beat === 0) {
      p.goal = cap(0.59 + this.wobble(i, [0.73, 0.46, 0.27, 0.08][l]), -0.12, 0.95);
      p.second = this.random(i) < 0.12 + 0.25 * l;
      return idle;
    }
    if (p.released || p.w <= 0 || !this.onBeat(i, 13 - 3 * l)) return idle;
    const pump =
      p.angle > [-0.61, -0.41, -0.25, -0.08][l] && p.angle < 0.34 && this.random(i) > 0.62 - 0.18 * l;
    const go = p.angle >= p.goal && (!p.second || this.beat > 235);
    return tap(pump, go);
  }
  canPump(i: number) {
    const p = this.people[i];
    return !p.released && p.w > 0.05 && Math.abs(p.angle) < 0.62 && !p.push;
  }
  protected update(pads: Control[]) {
    for (const i of this.active) {
      const c = pads[i],
        p = this.people[i];
      if (this.beat === 0) {
        const { best, goal, second } = p;
        Object.assign(p, athlete(), { best, goal, second });
      }
      if (p.landed) continue;
      if (p.push) p.push--;
      if (!p.released) {
        if (c.pressA && this.canPump(i)) {
          // Kick is strongest just beneath the branch. Cap angular speed so
          // that tension stays positive all the way to the turning point.
          const energy = Math.min(
            1.645 ** 2,
            p.w * p.w + 2.85 * (1 - Math.cos(p.angle)) + 0.91 * (1 - 0.82 * Math.abs(p.angle)),
          );
          p.w = Math.sqrt(Math.max(0.02, energy - 2.85 * (1 - Math.cos(p.angle))));
          p.push = 60;
          this.cue('swing', i);
        }
        p.w += dt * ((-9.81 / vineLength) * Math.sin(p.angle) - 0.039 * p.w);
        p.angle += dt * p.w;
        this.place(p);
        if (c.pressB || this.beat >= 467) {
          p.vx = vineLength * p.w * Math.cos(p.angle);
          p.vy = vineLength * p.w * Math.sin(p.angle);
          p.released = this.frame;
          this.cue('jump', i);
        }
      } else {
        const flight = dt * (this.frame - p.released);
        const y0 = vineTop - vineLength * Math.cos(p.angle) - 1.43;
        const impact = (p.vy + Math.sqrt(p.vy * p.vy + 2 * 9.81 * y0)) / 9.81;
        const t = Math.min(impact, flight);
        p.x = Math.sin(p.angle) * vineLength + p.vx * t;
        p.y = Math.max(0, y0 + p.vy * t - 4.905 * t * t);
        if (flight >= impact) {
          p.landed = this.frame;
          p.result = Math.max(0, Math.round(100 * p.x));
          p.best = Math.max(p.best, p.result);
          this.scores[i] = p.best;
          this.tie[i] += p.result;
          this.cue('land', i, p.result);
        }
      }
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.attempt + 1 + '回目　' + (p.best / 100).toFixed(2) + ' m',
      hint: p.landed
        ? '着地　' + (p.result / 100).toFixed(2) + ' m'
        : p.released
          ? '飛行中！'
          : this.canPump(i)
            ? 'こぐ！'
            : p.w > 0 && p.angle > 0.2 && p.angle < 0.8
              ? '手を離す！'
              : '前に振れるのを待とう',
    };
  }
}

function rider() {
  return { angle: 0, velocity: 0, lean: 0, kick: 0, side: 1, out: 0, landing: 0, streak: 0 };
}
/** The drum spins under all players. Each rider also has a distinct relative
 * acceleration from their steps and the slope of the surface underfoot. */
export class LogRoll extends Jungle {
  readonly duration = 25;
  readonly people = seats.map(rider);
  spin = 0;
  omega = 0;
  swell = 0;
  countdown = 0;
  private phase = sample(this.scenes) * 6.28;
  get survivors() {
    return this.active.filter((i) => !this.people[i].out);
  }
  protected think(i: number, l: number) {
    const p = this.people[i];
    if (p.out) return idle;
    return this.steer(i, [24, 18, 13, 9][l], () => {
      const rival = this.active.find((k) => k !== i && !this.people[k].out);
      const danger = p.angle + p.velocity * (0.15 + 0.06 * l) + this.omega * 0.17;
      const steady = cap(-danger * (1.3 + l * 0.7) + this.wobble(i, 0.45 - 0.115 * l), -1, 1);
      if (rival !== undefined && !p.kick && Math.abs(danger) < 0.39 && this.random(i) < 0.36 + 0.13 * l) {
        const q = this.people[rival];
        return key(-Math.sign(q.angle + q.velocity * 0.3) || -1, 0, true);
      }
      return key(steady);
    });
  }
  protected update(c: Control[]) {
    // Ramp up the river swell. Warnings and the same rotating material give
    // players feedback well before an edge is reached.
    const intensity = 0.26 + Math.pow(this.time / this.duration, 1.38) * 1.8;
    this.swell = intensity * (Math.sin(this.time * 2.48 + this.phase) + 0.62 * Math.sin(this.time * 4.1));
    this.omega += (this.swell * 2.1 - this.omega * 1.92) * dt;
    for (const i of this.active) {
      const p = this.people[i];
      if (p.out) continue;
      if (p.kick) p.kick--;
      if (c[i].pressA && !p.kick) {
        p.side = Math.abs(c[i].x) > 0.24 ? Math.sign(c[i].x) : Math.sign(-p.angle) || 1;
        p.kick = 72;
        this.omega -= p.side * (1.12 + intensity * 0.42);
        p.velocity += p.side * 1.15;
        this.cue('spin', i);
      }
    }
    this.omega = cap(this.omega, -3.3, 3.3);
    this.spin += this.omega * dt;
    for (const i of this.active) {
      const p = this.people[i];
      if (p.out) continue;
      p.lean = c[i].x;
      p.velocity += dt * (Math.sin(p.angle) * 3.5 + p.lean * 6.7 + this.omega * 3.7 - p.velocity * 3.26);
      p.angle += p.velocity * dt;
      p.streak += Math.max(0, 1 - Math.abs(p.angle));
      this.scores[i] = survival(this.frame);
      this.tie[i] = this.frame + p.streak * 0.0001;
      if (Math.abs(p.angle) > 1.08) {
        p.out = this.frame;
        p.landing = p.velocity;
        this.cue('splash', i);
      }
    }
    if (this.survivors.length <= 1 && !this.countdown) this.countdown = this.frame;
    if (this.countdown && this.frame - this.countdown >= 48) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: '残り ' + this.survivors.length + ' 人',
      hint: p.out
        ? '川に落ちた！'
        : Math.abs(p.angle) > 0.49
          ? p.angle > 0
            ? '← 左へ戻ろう'
            : '右へ戻ろう →'
          : p.kick
            ? '回復中 ' + timeLeft(p.kick)
            : '回せる！',
    };
  }
}

export const shotFrames = 300;
export const drawFrames = 72;
export const targetZ = 16;
export const bowY = 1.16;
export const bullY = 2.36;
export const radius = 2;
const archer = () => ({
  x: 0,
  y: 1.45,
  draw: 0,
  fired: 0,
  impact: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  ax: 0,
  ay: bowY,
  az: 0,
  points: 0,
  aimX: 0,
  aimY: 0,
  release: 0,
  centre: 0,
});
export function velocity(x: number, y: number, pressure: number) {
  const factor = (9 + 17 * cap(pressure, 0, 1)) / Math.sqrt(x * x + y * y + targetZ * targetZ);
  return { vx: x * factor, vy: y * factor, vz: targetZ * factor };
}
export function bullScore(deviation: number) {
  return Math.max(0, 10 - Math.floor((10 * deviation) / radius));
}
export class Archery extends Jungle {
  readonly duration = 25;
  readonly people = seats.map(archer);
  readonly winds = slots(
    5,
    (k) => (sample(this.scenes) < 0.5 ? -1 : 1) * (1 + sample(this.scenes) * (3.8 + k * 0.32)),
  );
  get shot() {
    return Math.floor(this.stamp / shotFrames);
  }
  get beat() {
    return this.stamp % shotFrames;
  }
  get wind() {
    return this.winds[this.shot];
  }
  protected think(i: number, l: number): Input {
    const p = this.people[i];
    if (this.beat === 0) {
      const error = [1.52, 1.03, 0.56, 0.25][l];
      p.release = Math.round(82 + this.wobble(i, 26 - 5 * l));
      const flight = (targetZ / (9 + 17 * Math.min(1, p.release / drawFrames))) * 1.025;
      p.aimX = -0.5 * this.wind * flight ** 2 * (0.45 + 0.16 * l) + this.wobble(i, error);
      p.aimY = bullY - bowY + 4.905 * flight ** 2 + this.wobble(i, error);
    }
    if (this.beat < 36 - 8 * l || p.fired) return idle;
    const dist = gap(p.aimX - p.x, p.aimY - p.y);
    const x = (p.aimX - p.x) / Math.max(0.7, dist),
      y = (p.y - p.aimY) / Math.max(0.7, dist);
    return key(x, y, p.draw < p.release);
  }
  protected update(c: Control[]) {
    if (this.beat === 0) this.cue('go');
    for (const i of this.active) {
      const p = this.people[i],
        control = c[i];
      if (this.beat === 0) {
        const { aimX, aimY, release, centre } = p;
        Object.assign(p, archer(), { aimX, aimY, release, centre });
      }
      if (p.impact) continue;
      if (!p.fired) {
        p.x = cap(p.x + control.x * dt * 4.35, -3.25, 3.25);
        p.y = cap(p.y - control.y * dt * 4.35, -1.2, 5.7);
        if (control.a) p.draw++;
        if ((control.releaseA || this.beat >= 220) && p.draw > 0) {
          Object.assign(p, velocity(p.x, p.y, p.draw / drawFrames));
          p.fired = this.frame;
          this.cue('shoot', i);
        } else if (this.beat >= 220) {
          p.impact = this.frame;
          this.cue('miss', i);
        }
      } else {
        const t = Math.min((this.frame - p.fired) * dt, targetZ / p.vz);
        p.ax = p.vx * t + 0.5 * this.wind * t * t;
        p.ay = bowY + p.vy * t - 4.905 * t * t;
        p.az = p.vz * t;
        if (p.ay <= 0 || p.az >= targetZ - 1e-6) {
          p.impact = this.frame;
          const distance = gap(p.ax, p.ay - bullY);
          p.points = bullScore(distance);
          this.scores[i] += p.points;
          this.tie[i] += Math.max(0, 5 - distance);
          this.cue(p.points >= 9 ? 'bull' : p.points ? 'grab' : 'miss', i, p.points);
        }
      }
    }
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.shot + 1 + '射　' + this.scores[i] + '点',
      hint: p.impact ? (p.points ? '＋' + p.points + ' 点！' : 'はずれ') : p.fired ? '発射！' : '',
    };
  }
  get forecast() {
    return (
      '横風 ' +
      (this.wind < 0 ? '← ' : '→ ') +
      Math.abs(this.wind).toFixed(1) +
      '　残り ' +
      timeLeft(220 - this.beat) +
      ' 秒'
    );
  }
}

const runner = () => ({ distance: 0, speed: 0, stun: 0, finished: 0, caught: 0, stride: 0, go: false });
export class Sentinel extends Jungle {
  readonly duration = 26;
  readonly people = seats.map(runner);
  readonly length = 34;
  readonly windows = slots(15, (k) => ({
    safe: Math.round((k < 2 ? 171 : 91) + sample(this.scenes) * 114),
    watch: Math.round(56 + sample(this.scenes) * 68),
    turn: Math.round(39 + sample(this.scenes) * 13),
  }));
  cycle = 0;
  phase = 0;
  get warning() {
    const w = this.windows[this.cycle];
    return this.phase >= w.safe && this.phase < w.safe + w.turn;
  }
  get watching() {
    const w = this.windows[this.cycle];
    return this.phase >= w.safe + w.turn && this.phase < w.safe + w.turn + w.watch;
  }
  get gaze() {
    const w = this.windows[this.cycle];
    return soft((this.phase - w.safe) / w.turn) - soft((this.phase - w.safe - w.turn - w.watch) / 29);
  }
  protected think(i: number, l: number) {
    return this.steer(i, [25, 19, 13, 7][l], () => {
      if (this.watching) return tap(this.random(i) < [0.085, 0.043, 0.014, 0.002][l]);
      const reaction = this.windows[this.cycle].safe;
      if (this.warning && this.phase - reaction >= Math.max(0, 18 - 6 * l)) return idle;
      return tap(this.random(i) > 0.26 - 0.08 * l);
    });
  }
  protected update(c: Control[]) {
    this.phase++;
    const w = this.windows[this.cycle];
    if (this.phase === w.safe) this.cue('warn');
    if (this.phase === w.safe + w.turn) this.cue('gong');
    if (this.phase === w.safe + w.turn + w.watch) this.cue('go');
    if (this.phase >= w.safe + w.turn + w.watch + 30) {
      this.cycle++;
      this.phase = 0;
    }
    for (const i of this.active) {
      const p = this.people[i];
      if (p.finished) continue;
      if (p.stun) {
        p.stun--;
        p.go = false;
        continue;
      }
      p.go = c[i].a;
      p.speed = maxStep(p.speed, p.go ? 3.45 : 0, dt * (p.go ? 9.1 : 10.5));
      if (this.watching && (p.speed > 0.32 || p.go)) {
        p.distance = Math.max(0, p.distance - 3.1);
        p.speed = 0;
        p.stun = 53;
        p.caught++;
        this.cue('smash', i);
      }
      p.distance += dt * p.speed;
      p.stride += dt * p.speed;
      if (p.distance >= this.length) {
        p.distance = this.length;
        p.finished = this.frame;
        this.cue('finish', i);
      }
      this.scores[i] = raceScore(p.distance, this.length, p.finished, this.duration);
      this.tie[i] = p.finished ? -p.finished : p.distance - p.caught * 0.0001;
    }
    if (this.active.every((i) => this.people[i].finished)) this.done = true;
  }
  hud(i: number) {
    const p = this.people[i];
    return {
      label: this.order.indexOf(i) + 1 + '位　残り ' + Math.ceil(this.length - p.distance) + ' m',
      hint: p.finished ? 'ゴール！' : p.stun ? '見つかった！' : '',
    };
  }
}
