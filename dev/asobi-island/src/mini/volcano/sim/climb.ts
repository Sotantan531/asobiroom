import { Volcano, DT, axis, clamp, idle, seats } from './base';

export const PITCH = 1.34;
export const FLOORS = 22;
export const SHAFT = 3.25;
const SPEED = 4.3;
const gravity = 20;
const jumpVelocity = 8.72;
const pressure = 13.2;
const summitPressure = 15.14;
export const BOOST_FLOORS = 3;
export const VENT_RADIUS = 0.236;
export const SUMMIT = FLOORS - 4;
export const ventRadius = (n: number) => (n === SUMMIT ? 0.19 : VENT_RADIUS);
const launch = (n: number) => (n === SUMMIT ? summitPressure : pressure);
const riseTime = (speed: number, floors: number) =>
  (speed + Math.sqrt(speed * speed - 2 * gravity * floors * PITCH)) / gravity;
interface Ledge {
  x: number;
  width: number;
  wave: number;
  rate: number;
  delay: number;
}
export class Climb extends Volcano {
  readonly duration = 31;
  readonly ledges: Ledge[] = Array.from({ length: FLOORS + 1 }, (_, n) => {
    const full = n === 0 || n === FLOORS;
    const wave = n >= 5 && n % 3 !== 1 && !full ? 0.15 + this.random() * 0.21 : 0;
    return {
      x: full ? 0 : (n % 2 === 0 ? -1 : 1) * (0.37 + this.random() * 0.45 - wave * 0.49),
      width: full ? 2.86 : 1.46 - (0.36 * n) / FLOORS + this.random() * 0.14,
      wave,
      rate: 1.47 + 1.96 * this.random(),
      delay: this.random() * 6.28,
    };
  });
  // One small target in each five-level band. The last is a narrower gold
  // nozzle with a longer throw. All four shafts use the same vent positions.
  readonly vents = Array.from({ length: FLOORS + 1 }, () => 0);
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    // A shaft without any steering must never be a viable climbing lane.
    for (let n = 2; n < FLOORS; n += 4) {
      const L = this.ledges[n];
      L.x = -Math.max(Math.abs(L.x), L.width * 0.5 + 0.154);
      L.wave = Math.min(L.wave, 0.053);
    }
    for (let n = 3; n + BOOST_FLOORS <= FLOORS; n += 5) {
      const row = Math.min(SUMMIT, n + Number(this.random() > 0.5));
      this.vents[row] = this.random() > 0.5 ? 1 : -1;
    }
  }
  vent(n: number, t = this.time) {
    return clamp(this.position(n, t) + this.vents[n] * this.ledges[n].width * 0.317, -1.17, 1.17);
  }
  available(i: number, n: number) {
    return !!this.vents[n] && !(this.people[i].used & (1 << n));
  }
  next(i: number) {
    const p = this.people[i];
    if (p.jet && p.floor === SUMMIT) return FLOORS;
    return Math.min(FLOORS, p.floor + (p.jet ? BOOST_FLOORS : 1));
  }
  readonly people = seats.map((i) => ({
    base: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * SHAFT,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    air: 0,
    stride: 0,
    buffer: 0,
    land: -150,
    finished: 0,
    lost: 0,
    floor: 0,
    best: 0,
    precision: 0,
    jet: false,
    lastJet: -500,
    boosts: 0,
    used: 0,
  }));
  private readonly aim = seats.map(() => ({ next: 0, x: 0, velocity: 0, wait: 0, n: -1, useJet: false }));
  get lava() {
    const t = this.time;
    return -3.49 + 0.81 * t + 0.019 * t * t;
  }
  position(n: number, t = this.time) {
    const l = this.ledges[clamp(n, 0, FLOORS)];
    return l.x + l.wave * Math.sin(l.rate * t + l.delay);
  }
  supports(x: number, n: number, t = this.time) {
    return Math.abs(x - this.position(n, t)) < this.ledges[n].width * 0.5 + 0.074;
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      aim = this.aim[i];
    if (p.lost || p.finished) return idle;
    const n = this.next(i);
    if (aim.n !== n) {
      aim.useJet = this.available(i, n) && r() < [0.16, 0.46, 0.7, 0.92][level];
      aim.n = n;
    }
    if (aim.next <= this.frame || p.land === this.frame - 1) {
      aim.next = this.frame + Math.round([13, 10, 7, 4][level] * (0.6 + r()));
      const remaining = clamp(riseTime(p.jet ? launch(p.floor) : jumpVelocity, n - p.floor) - p.air * DT);
      const when = this.time + remaining * (0.24 + level * 0.25);
      const target = aim.useJet ? this.vent(n, when) : this.position(n, when);
      aim.x = target + (r() - 0.5) * [1.29, 0.9, 0.61, 0.29][level];
      const dx = aim.x - p.x - p.vx * 0.034;
      aim.velocity = clamp(dx / Math.max(0.22, SPEED * Math.max(0.16, remaining - 0.24)), -1, 1);
      if (!p.air) aim.wait = p.land + Math.round([15, 10, 6, 3][level] * (0.2 + 1.45 * r()));
    }
    if (!p.air) return axis(0, 0, this.frame >= aim.wait);
    return axis(aim.velocity);
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.finished || p.lost) continue;
      if (k.a) p.buffer = 8;
      else if (p.buffer) p.buffer--;
      if (!p.air) {
        const shift = this.position(p.floor) - this.position(p.floor, this.time - DT);
        p.x += shift;
        if (p.jet || (p.buffer && this.frame - p.land >= 3)) {
          p.air = 1;
          p.vy = p.jet ? launch(p.floor) : jumpVelocity;
          p.buffer = 0;
          this.fx(p.jet ? 'boost' : 'jump', i, p.base + p.x, 0, p.y);
        }
      }
      p.vx += (k.x * SPEED - p.vx) * (p.air ? 0.31 : 0.46);
      p.x = clamp(p.x + p.vx * DT, -1.28, 1.28);
      p.stride += Math.abs(p.vx) * DT;
      if (!p.air && !this.supports(p.x, p.floor)) {
        p.vy = 0;
        p.air = 1;
      }
      if (p.air) {
        p.air++;
        const y = p.y;
        p.y += p.vy * DT - 0.5 * gravity * DT * DT;
        p.vy -= gravity * DT;
        if (p.vy < 0) {
          const n = Math.floor((y + 0.00001) / PITCH);
          if (
            n >= 0 &&
            n <= FLOORS &&
            p.y <= n * PITCH &&
            this.supports(p.x, n) &&
            n * PITCH > this.lava - 0.06
          ) {
            p.y = n * PITCH;
            p.vy = 0;
            p.air = 0;
            p.floor = n;
            p.land = this.frame;
            p.jet = this.available(i, n) && Math.abs(p.x - this.vent(n)) <= ventRadius(n);
            if (p.jet) {
              p.used |= 1 << n;
              p.lastJet = this.frame;
              p.boosts++;
            }
            if (n > p.best) {
              p.precision += Math.max(0, 1 - Math.abs(p.x - this.position(n)) * 1.48);
              p.best = n;
              this.fx('coin', i, p.base + p.x, 0, p.y + 0.3);
            } else this.fx('land', i, p.base + p.x, 0, p.y);
            if (n === FLOORS) {
              p.finished = this.frame;
              this.fx('finish', i, p.base + p.x, 0, p.y + 1);
            }
          }
        }
      }
      if (!p.finished && p.y < this.lava - 0.05) {
        p.lost = this.frame;
        this.fx('splash', i, p.base + p.x, 0, this.lava);
      }
    }
    return this.active.every((i) => this.people[i].lost || this.people[i].finished);
  }
  protected points(i: number) {
    const p = this.people[i];
    return p.best * 100 + (p.finished ? 1 + this.duration * 60 - p.finished : 0);
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return (
      (p[b].lost || this.frame) - (p[a].lost || this.frame) ||
      p[b].precision - p[a].precision ||
      p[b].y - p[a].y
    );
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.finished ? '登頂成功！' : p.best + ' / ' + FLOORS + ' 段' + (p.lost ? '　記録' : '');
  }
}
