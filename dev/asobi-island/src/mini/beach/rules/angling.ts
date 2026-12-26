import { BeachGame, clamp, pad, set4, DT } from './base';
type Catch = { grams: number; power: number; phase: number; line: number; delay: number };
const angler = () => ({
  index: 0,
  hook: 0,
  pull: 0,
  length: 0,
  tension: 0,
  strain: 0,
  slack: 0,
  catch: -120,
  loss: -120,
  grams: 0,
  last: 0,
  count: 0,
  losses: 0,
  change: 0,
  reel: false,
  give: false,
  switchAt: 0,
  ambush: -1,
  giant: 0,
  bigFish: 0,
  goForGold: -1,
  snapped: false,
});
export class Angling extends BeachGame {
  readonly crew = set4(angler);
  readonly fish: Catch[] = [];
  constructor(seed: number, active?: readonly number[]) {
    super(14, seed, active, 33);
    for (let k = 0; k < 19; k++) {
      const power = k === 0 ? 0.32 : k % 3 === 2 ? 0.731 + this.world() * 0.263 : 0.156 + this.world() * 0.713;
      this.fish.push({
        power,
        grams: Math.round(284 + power * 1341),
        phase: 6.28 * this.world(),
        line: 3.814 + 1.21 * power,
        delay: 38 + Math.floor(this.world() * 23),
      });
    }
    for (const i of this.players) this.cast(i, 0);
  }
  private cast(i: number, delay: number) {
    const p = this.crew[i],
      fish = this.fish[p.index % this.fish.length];
    p.length = fish.line;
    p.strain = 0;
    p.slack = 0;
    p.tension = 0.16;
    p.hook = this.frame + delay + fish.delay;
    p.pull = 0;
    p.ambush = -1;
    p.giant = 0;
    p.snapped = false;
    p.switchAt = p.hook + 72 + Math.round(fish.phase * 4);
  }
  caught(i: number) {
    return this.frame >= this.crew[i].hook;
  }
  current(i: number) {
    return this.fish[this.crew[i].index % this.fish.length];
  }
  // A larger predator circles the bait once. Feed a little line as it
  // breaks the surface to swap the hooked fish for the heavier catch.
  readonly window = 14;
  chance(i: number) {
    const p = this.crew[i];
    return !p.snapped && Math.abs(this.frame - p.switchAt) <= this.window && p.ambush < 0;
  }
  bait(i: number) {
    const p = this.crew[i];
    return this.current(i).line - p.length > 0.42 && p.tension >= 0.24 && p.tension < 0.844;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.caught(i)) return pad();
    if (this.frame === p.hook) {
      p.reel = p.give = false;
      const trail = p.grams < Math.max(...this.scores);
      const risk = this.random(i) < [0.28, 0.48, 0.689, 0.876][d] + (trail ? 0.108 : 0);
      p.goForGold = risk ? p.switchAt + Math.round(this.jitter(i) * [27, 19, 15, 12][d]) : -1;
      p.change = this.frame + Math.round([61, 41, 23, 9][d] + this.random(i) * (20 - d * 4));
    }
    if (this.frame >= p.change) {
      const look = p.tension + p.pull * 0.021 * d;
      const error = this.jitter(i) * [0.227, 0.164, 0.094, 0.051][d];
      p.change = this.frame + Math.round([34, 24, 14, 6][d] + this.random(i) * 5);
      p.reel = look < 0.71 + 0.039 * d + error;
      p.give = !p.reel && look > 0.778 + 0.033 * d + error;
    }
    if (p.goForGold > 0 && !p.snapped && p.ambush < 0) {
      const until = p.goForGold - this.frame;
      if (until >= 1 && until < 12) return pad(0, 0, p.tension < 0.586);
      if (until === 0 && this.bait(i)) return pad(0, 0, false, true);
    }
    return pad(0, 0, p.reel, p.give);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        fish = this.current(i),
        input = this.pads[i];
      if (!this.caught(i)) continue;
      if (this.frame === p.hook) this.fx('charge', i, 0, 0);
      const t = (this.frame - p.hook) / 60;
      const struggle =
        Math.sin(t * (2.976 + fish.power) + fish.phase) + 0.47 * Math.sin(t * 6.746 + 0.42 * fish.phase);
      p.pull = clamp(0.39 + 0.311 * fish.power + struggle * 0.337 - 0.033 * t, 0.147, 1);
      if (this.chance(i) && input.alt) {
        p.snapped = true;
        if (this.bait(i)) {
          p.ambush = this.frame;
          const precision = 1 - Math.abs(this.frame - p.switchAt) / this.window;
          p.giant = Math.round(597 + precision * 661 + fish.power * 190);
          p.length += 0.654;
          p.tension = Math.min(0.994, p.tension + 0.131);
          this.fx('boost', i, 0, 0);
        }
      }
      // A run from the large fish stretches the line before it tires.
      if (p.giant) {
        const surge = clamp(1 - (this.frame - p.ambush) / 82);
        p.pull = clamp(p.pull * 0.76 + 0.71 * surge, 0.119, 1.133);
      }
      const reel = input.a && !input.b,
        release = input.b;
      const rate = release ? -1.438 : reel ? 0.711 : 0;
      p.tension = clamp(p.tension + DT * (rate + 0.789 * p.pull - 0.944 * p.tension - 0.187), 0.008, 1.23);
      p.strain = clamp(p.strain + (p.tension > 1 ? 0.112 : -0.042));
      p.slack = clamp(p.slack + (p.tension < 0.035 ? 0.028 : -0.022));
      const pullback = 0.339 * p.pull * (1 + 0.23 * fish.power);
      const gain = reel ? 1.774 - 0.556 * p.pull : release ? -0.584 : 0;
      p.length = clamp(p.length - DT * (gain - pullback), 0, fish.line + 1.624);
      if (p.strain >= 1 || p.slack >= 1) {
        p.loss = this.frame;
        p.losses++;
        this.fx('caught', i, 0, 0);
      } else if (p.length <= 0) {
        p.catch = this.frame;
        p.last = fish.grams + p.giant;
        if (p.giant) p.bigFish++;
        p.grams += p.last;
        p.count++;
        this.fx('finish', i, 0, 0);
      } else continue;
      p.index++;
      this.points(i, p.grams, -p.losses);
      this.cast(i, 29);
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: (p.grams / 1000).toFixed(2) + ' kg　' + p.count + '匹' };
  }
}
