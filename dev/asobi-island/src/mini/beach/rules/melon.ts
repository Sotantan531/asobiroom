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
  wait: false,
  guided: false,
  early: false,
});

/** Every player gets a private sand court. The visible fruit disappears before anyone can move.
 * The impact centre is the ring ahead of the avatar, not its root, so feet can't cover the target. */
export class Melon extends Attempts {
  readonly crew = set4(walker);
  readonly layouts: { x: number; z: number }[][];
  readonly hide = 103;
  readonly until = 296;
  readonly contact = 10;
  readonly trail = this.hide + 108;
  readonly flash = 33;
  /** The last two prints lead to a rough 28 cm square. A fresh decision
   * must be made from the visible prints rather than the hidden target. */
  footprint(i: number) {
    const t = this.targets[i];
    return { x: Math.round(t.x / 0.28) * 0.28, z: Math.round(t.z / 0.28) * 0.28 };
  }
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
      const behind = this.bank[i] + 23 < Math.max(...this.bank);
      p.wait = !visible || this.random(i) < [0.27, 0.381, 0.29, 0.145][d] * (behind ? 0.61 : 1);
    }
    if (this.phase < this.hide + p.lag || p.strike >= 0) return pad();
    if (!p.guided && this.phase >= this.trail + 12 + (3 - d) * 4) {
      const clue = this.footprint(i);
      const error = [0.58, 0.347, 0.209, 0.103][d];
      p.aimX = clamp(clue.x + this.jitter(i) * error, -0.97, 0.97);
      p.aimZ = clamp(clue.z + this.jitter(i) * error, -1.83, 2.48);
      p.near = 0;
      p.guided = true;
    }
    const dx = p.aimX - p.x - p.vx * 0.064,
      dz = p.aimZ - p.z - p.vz * 0.064;
    if (Math.hypot(dx, dz) < 0.065) p.near++;
    else p.near = 0;
    return pad(dx * 4.71, dz * 4.71, (p.near > 3 && (!p.wait || p.guided)) || this.phase === this.until - 5);
  }
  protected play() {
    if (this.phase === this.hide) this.fx('guard', this.players[0], 0, 0);
    if (this.phase === this.trail) this.fx('recover', this.players[0], 0, 0);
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
        p.early = p.strike < this.trail && p.error < 0.359;
        if (p.early) p.value += this.flash;
        this.points(i, this.bank[i] + p.value, 1 / (1 + p.error));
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
