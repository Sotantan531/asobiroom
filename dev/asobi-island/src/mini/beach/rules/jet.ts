import { Attempts, DT, pad, set4, clamp, meters } from './base';
const craft = () => ({
  distance: 0,
  speed: 0,
  braking: false,
  stopped: -1,
  drop: -1,
  launch: 0,
  brakePoint: 0,
  started: false,
  late: false,
  gate: -1,
  earned: 0,
});

export class Jet extends Attempts {
  readonly craft = set4(craft);
  readonly legs: { limit: number; motor: number; brake: number }[];
  readonly deadline = 415;
  get limit() {
    return this.legs[this.round].limit;
  }
  // Riders learn braking on the first run. On later runs, a timed speed trap
  // sits one to two metres *before* the last safe braking distance at its target speed.
  get required() {
    return this.round === 1 ? 35 : 41;
  }
  get gateAt() {
    return this.limit - this.stopping(this.required / 3.6) - (this.round === 1 ? 2.14 : 1.47);
  }
  get reward() {
    return this.round === 1 ? 600 : 1100;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(1, seed, active, 3, 478);
    this.legs = [0, 1, 2].map((n) => ({
      limit: 32 + n * 4 + Math.floor(this.world() * 5),
      motor: 8.9 + this.world() * 1.2,
      brake: 11.95 - this.world() * 2.9,
    }));
  }
  protected begin() {
    for (const i of this.players) Object.assign(this.craft[i], craft());
  }
  /** Drag is quadratic. Analytic stopping distance for dv/dt = -b - kv². */
  stopping(speed: number) {
    return Math.log1p((0.034 * speed * speed) / (this.legs[this.round].brake + 0.68)) / 0.068;
  }
  gap(i: number) {
    const p = this.craft[i];
    return this.limit - p.distance - this.stopping(p.speed);
  }
  protected computer(i: number, d: number) {
    const p = this.craft[i];
    if (!this.phase || this.joining[i]) {
      p.launch = Math.round(8 + this.random(i) * (38 - d * 10));
      const chase = this.bank[i] < Math.max(...this.bank);
      const race = this.round > 0 && (chase || this.random(i) < [0.16, 0.33, 0.54, 0.83][d]);
      p.brakePoint =
        (race ? [1.84, 1.22, 0.81, 0.54] : [3.06, 2.09, 1.61, 0.88])[d] +
        this.jitter(i) * [5.76, 3.17, 1.59, 0.71][d];
    }
    if (this.phase < p.launch || p.stopped >= 0) return pad();
    const stop = this.gap(i) < p.brakePoint || p.braking;
    return pad(0, 0, !stop, stop);
  }
  protected play() {
    const leg = this.legs[this.round];
    for (const i of this.players) {
      const p = this.craft[i],
        input = this.pads[i];
      if (p.stopped >= 0) continue;
      if (input.a && !input.b && !p.started) {
        p.started = true;
        this.fx('boost', i, this.spots[i], p.distance);
      }
      if (input.b && !p.braking && p.speed > 2) this.fx('brake', i, this.spots[i], p.distance);
      p.braking = input.b;
      const acceleration = (input.b ? -leg.brake : input.a ? leg.motor : 0) - 0.034 * p.speed * p.speed - 0.68;
      const previous = p.speed;
      p.speed = clamp(p.speed + acceleration * DT, 0, 24);
      const before = p.distance;
      p.distance += (previous + p.speed) * 0.5 * DT;
      if (this.round && p.gate < 0 && before < this.gateAt && p.distance >= this.gateAt) {
        p.gate = this.phase;
        // Constant acceleration for this substep. Sample velocity on the line itself.
        const speed2 = previous * previous + 2 * acceleration * (this.gateAt - before);
        if (speed2 >= (this.required / 3.6) ** 2) {
          p.earned = this.reward;
          this.fx('coin', i, this.spots[i], p.distance);
        }
      }
      if (p.distance > leg.limit) {
        p.drop = this.phase;
        p.stopped = this.phase;
        this.fx('splash', i, this.spots[i], p.distance);
      } else if (this.phase >= this.deadline && (p.speed > 0.064 || !p.started)) {
        p.late = true;
        p.stopped = this.phase;
        p.speed = 0;
        this.fx('warn', i, this.spots[i], p.distance);
      } else if (
        (p.distance > 0.01 && p.speed <= 0.001 && (!input.a || input.b)) ||
        this.phase >= this.deadline
      ) {
        p.stopped = this.phase;
        this.fx('finish', i, this.spots[i], p.distance);
      }
      this.points(
        i,
        this.bank[i] + (p.stopped < 0 || p.drop >= 0 || p.late ? 0 : Math.round(p.distance * 100) + p.earned),
        p.drop < 0 && !p.late ? p.distance : -p.distance,
      );
    }
  }
  hud(i: number) {
    const p = this.craft[i];
    const result = p.late
      ? '時間切れ！'
      : p.drop >= 0
        ? '失敗！'
        : p.stopped >= 0
          ? 'あと ' + Math.max(0, Math.round((this.limit - p.distance) * 100)) + ' cm'
          : 'あと ' + meters(this.limit - p.distance);
    return { label: this.count + '　' + result, speed: p.speed * 3.6, rank: this.order.indexOf(i) + 1 };
  }
}
