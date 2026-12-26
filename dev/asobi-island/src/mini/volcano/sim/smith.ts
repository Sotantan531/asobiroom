import { Volcano, seats, action, idle, clamp, error } from './base';

export class Smith extends Volcano {
  readonly duration = 25;
  readonly recipe = Array.from({ length: 5 }, () => 0.46 + 0.33 * this.random());
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) / 2) * 4.13,
    heat: 0.26,
    at: -111,
    last: 0,
    cool: 0,
    chain: 0,
    score: 0,
    hit: 0,
    burn: 0,
  }));
  private readonly thoughts = seats.map(() => ({ until: 0, feed: false }));
  get goal() {
    return this.recipe[Math.min(4, Math.floor(this.time / 5))];
  }
  protected cpu(i: number, l: number, r: () => number) {
    const p = this.people[i],
      brain = this.thoughts[i];
    if (p.cool) return idle;
    if (this.frame >= brain.until) {
      const target = this.goal + error(r) * [0.34, 0.205, 0.102, 0.047][l];
      brain.feed = p.heat < target + 0.04;
      brain.until = this.frame + [15, 9, 6, 3][l] + Math.floor(r() * 5);
      if (Math.abs(p.heat - target) < 0.145 && this.frame - p.at >= 21) return action(true, brain.feed);
    }
    return action(false, brain.feed);
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.cool) {
        p.cool--;
        p.heat = Math.max(0.21, p.heat - 0.014);
        continue;
      }
      p.heat = clamp(p.heat + ((k.b ? 0.82 : 0) - 0.1 - 0.16 * p.heat) / 60);
      if (p.heat >= 1) {
        p.cool = 52;
        p.burn++;
        p.chain = 0;
        this.fx('splash', i, p.x + 0.48, 0.2, 1.12);
        continue;
      }
      if (k.tap && this.frame - p.at >= 21) p.at = this.frame;
      if (this.frame - p.at === 8) {
        const d = Math.abs(p.heat - this.goal);
        if (d < 0.151) {
          p.chain++;
          p.hit++;
          p.last = 55 + Math.round(65 * (1 - d / 0.151)) + Math.min(p.chain, 10) * 4;
          p.score += p.last;
          this.fx('block', i, p.x + 0.53, 0.47, 1.12);
        } else {
          p.last = p.chain = 0;
          this.fx('trip', i, p.x + 0.41, 0.31, 1.1);
        }
        p.heat = clamp(p.heat - 0.094);
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.hit + '打　' + p.score + '点';
  }
}
