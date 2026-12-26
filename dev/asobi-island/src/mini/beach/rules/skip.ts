import { Attempts, clamp, pad, set4, DT } from './base';
const thrower = () => ({
  angle: 19,
  locked: false,
  charge: -1,
  spin: 0.087,
  tap: -7,
  power: 0,
  v: 0,
  vy: 0,
  height: 0,
  dist: 0,
  bounce: 0,
  splash: -150,
  entry: 0,
  wet: false,
  goal: 0,
  when: 0,
  cadence: 0,
  roll: 0,
  lower: 0,
  upper: 0,
  target: false,
  ringAt: -100,
  impact: 0,
});
/** Ballistics in metres. A skip occurs at the interpolated downward crossing of the free
 * surface. Speed, incidence and disc spin all enter the next lift and energy loss. */
export class Skip extends Attempts {
  readonly crew = set4(thrower);
  readonly powerAt = 134;
  readonly fire = 305;
  readonly end = 575;
  readonly starts: number[];
  readonly guides: number[];
  get guide() {
    return this.guides[this.round];
  }
  get ring() {
    return this.landing(this.guide, 0.762);
  }
  get radius() {
    return this.ring * [0.046, 0.053, 0.042][this.round];
  }
  /** Reproduce only the first ballistic arc. The same crossing formula also
   * drives the location reticle, so a green release agrees with the splash. */
  landing(angle: number, power: number) {
    const speed = 9.646 + power * 10.141;
    let v = speed * Math.cos((angle * Math.PI) / 180);
    let vy = -speed * Math.sin((angle * Math.PI) / 180);
    let height = 0.629,
      dist = 0;
    for (let f = 0; f < 36; f++) {
      vy -= 9.81 * DT;
      v *= 0.9991;
      const next = height + vy * DT;
      if (next <= 0) return dist + v * DT * clamp(height / (height - next));
      height = next;
      dist += v * DT;
    }
    return dist;
  }
  powerAtDistance(angle: number, distance: number) {
    let low = 0,
      high = 1;
    if (this.landing(angle, low) >= distance) return 0;
    if (this.landing(angle, high) <= distance) return 1;
    for (let j = 0; j < 10; j++) {
      const power = (low + high) * 0.5;
      if (this.landing(angle, power) < distance) low = power;
      else high = power;
    }
    return (low + high) * 0.5;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(13, seed, active, 3, 632);
    this.starts = [0, 1, 2].map(() => 16 + this.world() * 7);
    this.guides = [13.648, 4.786, 10.95].map((n) => n + this.world() * 1.42 - 0.71);
  }
  get meter() {
    const t = (this.phase - this.powerAt) / (41 - this.round * 4);
    return clamp(1 - Math.abs((t % 2) - 1));
  }
  protected begin() {
    for (const i of this.players) Object.assign(this.crew[i], thrower(), { angle: this.starts[this.round] });
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i]) {
      p.target =
        this.random(i) <
        [0.161, 0.372, 0.654, 0.858][d] + (this.bank[i] + 120 < Math.max(...this.bank) ? 0.139 : 0);
      p.goal = p.target
        ? this.guide + this.jitter(i) * [4.432, 2.734, 1.139, 0.451][d]
        : clamp(8.91 + this.jitter(i) * [9.57, 6.12, 3.58, 1.32][d], 3.25, 24);
      p.cadence = [23, 17, 11, 8][d] + Math.round(this.random(i) * 3);
      p.when = Math.round(this.powerAt + (41 - this.round * 4) * 3 + this.jitter(i) * [23, 16, 11, 4][d]);
      p.roll = 14 + Math.round(this.random(i) * 18);
    }
    if (this.phase === this.powerAt + 1 && p.target && p.upper > p.lower) {
      const center = 0.246 * p.lower + 0.754 * p.upper;
      p.when = Math.round(
        this.powerAt + (41 - this.round * 4) * (4 - center) + this.jitter(i) * [19, 14, 8, 3][d],
      );
    }
    if (this.phase < p.roll || p.charge >= 0) return pad();
    const step = Math.abs(p.angle - p.goal) > 0.289 ? Math.sign(p.goal - p.angle) : 0;
    if (this.phase < this.powerAt) return pad(!p.locked ? step : 0, 0, !p.locked && !step);
    return pad(0, 0, this.phase >= p.when, (this.phase - this.powerAt) % p.cadence === 0);
  }
  protected play() {
    if (this.phase === this.powerAt) this.fx('charge', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        key = this.pads[i];
      if (this.phase < this.powerAt) {
        if (!p.locked) {
          p.angle = clamp(p.angle + key.x * 0.32, 3, 27);
          if (key.tap) {
            p.locked = true;
            this.fx('guard', i, 0, 0);
          }
        }
        continue;
      }
      if (this.phase === this.powerAt) {
        p.lower = this.powerAtDistance(p.angle, this.ring - this.radius);
        p.upper = this.powerAtDistance(p.angle, this.ring + this.radius);
      }
      if (this.phase < this.fire) {
        if (p.charge < 0) {
          if (key.alt && this.phase - p.tap >= 6) {
            p.tap = this.phase;
            p.spin = Math.min(1, p.spin + 0.076);
            this.fx('land', i, 0, 0);
          }
          if (key.tap) {
            p.charge = this.phase;
            p.power = this.meter;
            this.fx('block', i, 0, 0);
          }
        }
        continue;
      }
      if (p.charge < 0 || p.wet || this.phase >= this.end) continue;
      if (this.phase === this.fire) {
        const speed = 9.646 + p.power * 10.141;
        p.height = 0.629;
        p.v = speed * Math.cos((p.angle * Math.PI) / 180);
        p.vy = -speed * Math.sin((p.angle * Math.PI) / 180);
        this.fx('slide', i, 0, 0);
      }
      p.vy -= 9.81 * DT;
      p.v *= 0.9991;
      const next = p.height + p.vy * DT;
      if (next > 0) {
        p.height = next;
        p.dist += p.v * DT;
        continue;
      }
      const contact = DT * clamp(p.height / (p.height - next));
      p.dist += p.v * contact;
      p.entry = (Math.atan2(-p.vy, p.v) * 180) / Math.PI;
      p.splash = this.phase;
      if (p.v < 5.89 || p.spin < 0.031 || p.entry > 16.3 + 7.8 * p.spin || p.bounce >= 12) {
        p.wet = true;
        p.height = 0;
        this.fx('splash', i, p.dist, 0);
        continue;
      }
      if (!p.bounce) {
        p.impact = p.dist;
        if (Math.abs(this.ring - p.impact) <= this.radius) {
          // The current carries the disc forward and restores spin. Only the
          // extra physical skips, never a synthetic score bonus, count.
          p.ringAt = this.phase;
          p.spin = Math.min(1.22, p.spin + 0.417);
          p.v *= 1.23;
          this.fx('boost', i, p.dist, 0);
        }
      }
      const efficiency = clamp(1 - Math.abs(10.7 - p.entry) * 0.033, 0.556, 1);
      const lift = 0.091 + 0.086 * p.spin;
      p.v *= clamp(0.748 + 0.119 * p.spin + 0.06 * efficiency - 0.005 * Math.abs(p.angle - 8.54), 0.659, 0.927);
      p.vy = Math.min(2.41, p.v * lift * efficiency);
      p.dist += p.v * (DT - contact);
      p.height = p.vy * (DT - contact);
      p.spin = p.spin * 0.904 - 0.029;
      p.bounce++;
      this.points(i, this.bank[i] + 100 * p.bounce + Math.min(99, Math.floor(p.dist)), p.dist);
      this.fx('coin', i, p.dist, 0);
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    const text =
      this.phase < this.powerAt
        ? '角度 ' + Math.round(p.angle) + '°'
        : this.phase < this.fire
          ? '回転 ' + Math.round(p.spin * 100) + '%'
          : p.charge < 0
            ? '時間切れ'
            : p.bounce + ' 回';
    return { label: this.count + '　' + text };
  }
}
