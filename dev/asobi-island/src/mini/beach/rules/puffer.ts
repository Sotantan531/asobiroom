import { BeachGame, clamp, set4, pad } from './base';
const operator = () => ({
  launches: 0,
  popped: 0,
  fish: 0,
  volume: 0,
  heat: 0,
  reservoir: 0,
  pumped: -60,
  release: -99,
  loss: false,
  value: 0,
  launchSize: 0,
  cut: 0,
  think: 0,
  seen: -1,
  record: 0,
  riding: false,
  catches: 0,
  wind: false,
  fraction: 0,
});
/** Each stroke fills a finite hose, which transfers its charge over the following
 * frames. Rapid strokes warm the gas and increase expansion. Venting and launching
 * are exclusive. At the exact red line the balloon bursts before takeoff. */
export class Puffer extends BeachGame {
  readonly crew = set4(operator);
  readonly limits: number[];
  readonly gusts: number[] = [];
  readonly window = 44;
  readonly bonus = 79;
  readonly low = 0.6;
  readonly high = 0.8;
  get nextWind() {
    return this.gusts.find((at) => at + this.window > this.frame) ?? Infinity;
  }
  get wind() {
    return this.frame >= this.nextWind;
  }
  // Match the whole percentages the balloon and HUD display, including
  // every visible 80% until the dial has actually reached 81%.
  within(fraction: number) {
    const shown = Math.floor(fraction * 100);
    return shown >= this.low * 100 && shown <= this.high * 100;
  }
  constructor(seed: number, active?: readonly number[]) {
    super(54, seed, active, 27);
    this.limits = Array.from({ length: 48 }, () => 0.77 + 0.32 * this.world());
    for (let f = 107; f < 1620; f += Math.round(137 + this.world() * 78)) this.gusts.push(f);
  }
  limit(i: number) {
    return this.limits[this.crew[i].fish % this.limits.length];
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (this.frame - p.release < 37) return pad();
    if (p.seen !== p.fish || this.joining[i]) {
      p.seen = p.fish;
      p.cut =
        this.limit(i) * ([0.739, 0.809, 0.847, 0.943][d] + this.jitter(i) * [0.184, 0.115, 0.079, 0.033][d]);
      p.think = this.frame + Math.floor(this.random(i) * 11);
      p.riding = this.random(i) < [0.14, 0.328, 0.654, 0.935][d];
      p.fraction = 0.69 + this.jitter(i) * [0.149, 0.089, 0.044, 0.023][d];
    }
    if (this.frame < p.think) return pad();
    // Skilled operators estimate the extra volume after one more pump from
    // the current meter and the length of the preceding stroke.
    const next =
      (0.046 + 0.052 * clamp((this.frame - p.pumped) / 15)) * (1 + clamp(p.heat + 0.19) * 0.31) - 0.004;
    const predict = p.volume + p.reservoir * (1 + p.heat * 0.33) + next;
    const unsafe = d === 3 && predict > this.limit(i) * (0.995 + 0.015 * this.jitter(i));
    const size = p.volume / this.limit(i);
    const launch = size + (p.reservoir * (1 + p.heat * 0.33)) / this.limit(i);
    const target = p.riding && this.nextWind - this.frame < 55 && size < 0.796 && launch <= 0.83;
    if (target && launch >= p.fraction) {
      p.think = this.frame + [12, 10, 6, 3][d];
      const wait = this.nextWind > this.frame;
      return pad(0, 0, false, !wait);
    }
    const release = unsafe || p.volume + p.reservoir * [0, 0.36, 0.44, 0.68][d] >= p.cut;
    p.think = this.frame + Math.round([17, 13, 10, 8][d] + this.random(i) * 4);
    return pad(0, 0, !release, release);
  }
  protected play() {
    if (this.nextWind === this.frame) this.fx('charge', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (this.frame - p.release < 37) continue;
      const limit = this.limit(i);
      p.heat = Math.max(0, p.heat - 0.009);
      const compressed = Math.min(p.reservoir, 0.0158);
      p.reservoir -= compressed;
      p.volume = Math.max(0, p.volume + compressed * (1 + p.heat * 0.33) - 0.00053);
      if (p.volume >= limit || (input.alt && p.volume > 0.051)) {
        p.launchSize = p.volume / limit;
        p.release = this.frame;
        p.fish++;
        p.loss = p.volume >= limit;
        p.wind = this.wind && this.within(p.launchSize);
        if (p.loss) {
          p.popped++;
          p.value = 0;
          this.fx('caught', i, 0, 0);
        } else {
          p.launches++;
          p.value = Math.round(100 * p.launchSize ** 2.4) + (p.launchSize >= 0.951 ? 21 : 0);
          if (p.wind) {
            p.catches++;
            p.value += this.bonus;
          }
          p.record = Math.max(p.record, p.value);
          this.points(i, this.scores[i] + p.value, p.record * 100 - p.popped);
          this.fx(p.value >= 80 ? 'boost' : 'coin', i, 0, 0);
        }
        p.volume = p.heat = p.reservoir = 0;
      } else if (input.tap && this.frame - p.pumped >= 6) {
        const rest = clamp((this.frame - p.pumped) / 15);
        p.heat = clamp(p.heat + 0.19);
        p.pumped = this.frame;
        p.reservoir += 0.046 + rest * 0.052;
        this.fx('recover', i, 0, 0);
      }
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].launches + '匹' };
  }
}
