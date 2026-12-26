import { Attempts, clamp, DT, pad, set4, stepToward } from './base';
const maker = () => ({
  height: 0,
  rate: 0,
  run: 0,
  previous: 0,
  delta: 0,
  exact: 0,
  slide: -100,
  settle: 0,
  want: 0,
  again: 0,
  intent: 0,
  wait: 0,
  hard: false,
  lost: 0,
  high: false,
  bonus: 0,
});
/** Centimetres and cm/s internally. The carried grains continue to land after a release. Cutting
 * responds more quickly than building. Too much loose sand causes a small avalanche. */
export class Sand extends Attempts {
  readonly crew = set4(maker);
  readonly targets: number[];
  readonly stop = 281;
  readonly judge = 305;
  readonly wave = 211;
  readonly cure = 26;
  readonly surge = 28;
  get erosion() {
    return [12, 21, 29, 10][this.round];
  }
  get crest() {
    return this.goal + this.erosion;
  }
  get goal() {
    return this.targets[this.round];
  }
  constructor(seed: number, active?: readonly number[]) {
    super(7, seed, active, 4, 384);
    this.targets = [68, 119, 91, 139].map((n, j) => n + Math.floor(this.world() * (j === 3 ? 18 : 20)));
  }
  protected begin() {
    for (const i of this.players) Object.assign(this.crew[i], maker());
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.phase || this.joining[i]) {
      p.want = this.goal + this.jitter(i) * [14.4, 8.9, 4.82, 1.14][d];
      p.again = 8 + Math.round(this.random(i) * (33 - d * 9));
      p.wait = Math.round([11, 9, 5, 3][d] + this.random(i) * 2);
      p.high =
        this.random(i) <
        [0.154, 0.282, 0.516, 0.676][d] + (this.bank[i] + 18 < Math.max(...this.bank) ? 0.231 : 0);
    }
    if (this.phase >= p.again) {
      const projected = p.height + (p.rate * Math.abs(p.rate) * DT) / 17;
      const chase = p.high && this.phase <= this.wave;
      const diff = p.want + (chase ? this.erosion : 0) - projected;
      // Leave the crest loose with a final sprinkle or let the pile harden.
      if (chase && this.phase > this.wave - 20 && this.phase < this.wave - 6 && p.settle > 18) {
        p.intent = 1;
        p.again = this.phase + Math.max(1, p.wait - 4);
        return pad(0, 0, true);
      }
      if (Math.abs(diff) > 0.611) p.intent = Math.sign(diff);
      else p.intent = 0;
      p.again = this.phase + p.wait;
    }
    return pad(0, 0, p.intent > 0, p.intent < 0);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (this.phase > this.judge) continue;
      const dir = this.phase < this.stop ? Number(input.a) - Number(input.b) : 0;
      p.run = dir !== 0 && p.previous === dir ? p.run + 1 : 0;
      if (dir !== 0 && dir !== p.previous) this.fx(dir > 0 ? 'land' : 'slide', i, this.spots[i], 0);
      p.previous = dir;
      const drive = dir * (dir > 0 ? 27 : 19) * (1 + 1.67 * clamp(p.run / 42));
      p.rate = stepToward(p.rate, drive, dir ? 7.95 : 8.5);
      p.height = clamp(p.height + p.rate * DT, 0, 182);
      if (p.height > 168 && this.phase - p.slide >= 31) {
        p.slide = this.phase;
        this.fx('caught', i, this.spots[i], 0);
      }
      if (this.phase - p.slide < 30) p.height -= 0.756;
      if (p.height <= 0) {
        p.height = 0;
        p.rate = Math.max(0, p.rate);
      }
      if (this.phase <= this.wave) {
        p.settle = !dir && !p.rate && p.height > 0 && this.phase - p.slide >= 30 ? p.settle + 1 : 0;
        p.hard = p.settle >= this.cure;
        if (this.phase === this.wave) {
          p.lost = p.hard ? 0 : Math.min(p.height, this.erosion);
          p.height -= p.lost;
          if (!p.hard && Math.abs(p.height - this.goal) <= 4.5) p.bonus = this.surge;
          this.fx(p.bonus ? 'boost' : p.hard ? 'guard' : 'splash', i, this.spots[i], 0);
        }
      }
      p.delta = Math.abs(p.height - this.goal);
      if (this.phase === this.judge) {
        p.exact = Math.max(0, 100 - Math.floor(5.773 * Math.max(0, p.delta - 0.421) ** 0.821));
        p.exact += p.bonus;
        this.points(i, this.bank[i] + p.exact, -p.delta);
        this.fx(p.delta < 2 ? 'finish' : 'block', i, this.spots[i], 0);
      }
    }
  }
  hud(_i: number) {
    return { label: this.count + '　目標 ' + this.goal + ' cm' };
  }
}
