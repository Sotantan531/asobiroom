import { Attempts, clamp, DT, norm, pad, set4, stepToward } from './base';
const walker = () => ({
  x: 0,
  z: -1.68,
  vx: 0,
  vz: 0,
  stride: 0,
  stepAt: 0,
  marks: [] as { x: number; z: number; a: number }[],
  strike: -1,
  error: Infinity,
  value: 0,
  aimX: 0,
  aimZ: 0,
  lag: 0,
  near: 0,
});

/** Every player gets a private sand court. The visible fruit disappears before anyone can move.
 * The impact centre is the ring ahead of the avatar, not its root, so feet can't cover the target. */
export class Melon extends Attempts {
  readonly crew = set4(walker);
  readonly layouts: { x: number; z: number }[][];
  readonly hide = 103;
  readonly until = 296;
  readonly contact = 10;
  get targets() {
    return this.layouts[this.round];
  }
  get covered() {
    return this.phase >= this.hide && this.phase < this.until + this.contact;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(4, seed, active, 4, 382);
    this.layouts = Array.from({ length: this.rounds }, (_, r) =>
      set4(() => ({
        x: (this.world() - 0.5) * (1.16 + r * 0.186),
        z: -0.42 + this.world() * 2.29,
      })),
    );
  }
  protected begin() {
    for (const i of this.players) Object.assign(this.crew[i], walker());
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i]) {
      const visible = this.phase < this.hide,
        mark = visible ? this.targets[i] : p;
      const error = [0.92, 0.61, 0.39, 0.217][d];
      p.aimX = clamp(mark.x + this.jitter(i) * error, -0.97, 0.97);
      p.aimZ = clamp(mark.z + this.jitter(i) * error * 1.21, -1.83, 2.48);
      p.lag = Math.round(9 + this.random(i) * 24 + (3 - d) * 7);
    }
    if (this.phase < this.hide + p.lag || p.strike >= 0) return pad();
    const dx = p.aimX - p.x - p.vx * 0.064,
      dz = p.aimZ - p.z - p.vz * 0.064;
    if (Math.hypot(dx, dz) < 0.065) p.near++;
    else p.near = 0;
    return pad(dx * 4.71, dz * 4.71, p.near > 4 || this.phase === this.until - 5);
  }
  protected play() {
    if (this.phase === this.hide) this.fx('guard', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (!this.covered) continue;
      if (p.strike < 0 && this.phase < this.until) {
        const mag = norm(input.x, input.y);
        p.vx = stepToward(p.vx, (input.x * 2.69) / mag, 0.342);
        p.vz = stepToward(p.vz, (input.y * 2.69) / mag, 0.342);
        const x = clamp(p.x + p.vx * DT, -0.97, 0.97),
          z = clamp(p.z + p.vz * DT, -1.83, 2.48);
        p.stride += Math.hypot(x - p.x, z - p.z);
        if (p.stride > p.stepAt + 0.319) {
          p.stepAt = p.stride;
          p.marks.push({
            x: x + 0.108 * (p.marks.length % 2 ? 1 : -1),
            z: z - 0.45,
            a: Math.atan2(p.vx, p.vz),
          });
        }
        p.x = x;
        p.z = z;
        if (input.tap) {
          p.strike = this.phase;
          this.fx('slide', i, p.x, p.z);
        }
      } else if (p.strike >= 0 && this.phase === p.strike + this.contact) {
        const target = this.targets[i];
        p.error = Math.hypot(target.x - p.x, target.z - p.z);
        p.value = Math.max(0, Math.round(100 - Math.max(0, p.error - 0.064) * 82));
        this.points(i, this.bank[i] + p.value, -p.error);
        this.fx(p.error < 0.359 ? 'finish' : p.value ? 'block' : 'trip', i, target.x, target.z);
      }
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    const result = Number.isFinite(p.error);
    const msg =
      !this.covered && this.phase < this.hide
        ? '覚えよう'
        : result
          ? 'ずれ ' + Math.round(p.error * 100) + ' cm'
          : this.phase >= this.until
            ? '時間切れ！'
            : 'あと ' + ((this.until - this.phase) / 60).toFixed(1) + '秒';
    return { label: this.count + '　' + msg };
  }
}
