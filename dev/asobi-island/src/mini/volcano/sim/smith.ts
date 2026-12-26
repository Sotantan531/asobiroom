import { Volcano, seats, action, idle, clamp, error } from './base';

export const CHARGE = 32;
export const RANGE = 0.151,
  CORE = 0.116;
export class Smith extends Volcano {
  readonly duration = 25;
  readonly coldFirst = this.random() < 0.5;
  readonly recipe = Array.from(
    { length: 5 },
    (_, j) => (Number(this.coldFirst) === j % 2 ? 0.685 : 0.394) + 0.127 * this.random(),
  );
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
    hold: 0,
    pending: false,
    strong: false,
    heavy: 0,
  }));
  private readonly thoughts = seats.map(() => ({ until: 0, feed: false, slam: false, ticks: 0 }));
  get upcoming() {
    return this.recipe[1 + Math.floor(this.time / 5)];
  }
  get changeIn() {
    return 300 - (this.frame % 300);
  }
  get goal() {
    return this.recipe[Math.min(4, Math.floor(this.time / 5))];
  }
  protected cpu(i: number, l: number, r: () => number) {
    const p = this.people[i],
      brain = this.thoughts[i];
    if (p.cool) return idle;
    if (p.hold && brain.slam && p.hold >= brain.ticks) return action(false, brain.feed);
    if (this.frame >= brain.until) {
      const preparing = brain.slam && p.hold ? CHARGE + 4 - p.hold : 8;
      const next = this.upcoming && this.changeIn < preparing && l >= 2 ? this.upcoming : this.goal;
      const target = next + error(r) * [0.34, 0.205, 0.102, 0.047][l];
      brain.feed = p.heat < target + 0.04;
      brain.until = this.frame + [15, 9, 6, 3][l] + Math.floor(r() * 5);
      if (!p.pending && Math.abs(p.heat - target) < 0.145 && this.frame - p.at >= 21) {
        brain.slam = r() < [0.16, 0.36, 0.61, 0.8][l] && (this.changeIn > CHARGE + 11 || !this.upcoming);
        brain.ticks = CHARGE + Math.round((r() - 0.28) * [22, 16, 9, 4][l]) + 2;
        return action(true, brain.feed);
      }
    }
    return action(!!p.hold && brain.slam, brain.feed);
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
        p.pending = false;
        p.hold = 0;
        p.chain = 0;
        this.fx('splash', i, p.x + 0.48, 0.2, 1.12);
        continue;
      }
      if (k.tap && !p.pending && this.frame - p.at >= 21) {
        p.at = this.frame;
        p.hold = 1;
        p.pending = true;
        p.strong = false;
      } else if (p.hold && k.a) {
        p.hold++;
        if (p.hold === CHARGE) this.fx('charge', i, p.x + 0.16, 0.36, 1.97);
      } else if (p.hold && k.release) {
        p.strong = p.hold >= CHARGE;
        // Release a raised hammer halfway through its 8-frame swing.
        // A normal tap still lands exactly eight frames after the press.
        if (p.hold >= 5) p.at = this.frame - 4;
        p.hold = 0;
      }
      if (!p.pending || p.hold || this.frame - p.at < 8) continue;
      p.pending = false;
      const error = Math.abs(p.heat - this.goal);
      if (error < RANGE) {
        const precise = p.strong && error < CORE;
        p.chain++;
        p.hit++;
        // A glancing blow counts, but repeatedly hammering near the edge
        // cannot match centering the moving temperature within the core.
        p.last = 32 + Math.round(88 * (1 - error / RANGE)) + Math.min(p.chain, 10) * 3;
        if (precise) {
          p.heavy++;
          p.last += Math.round(283 - (102 * error) / CORE);
          this.fx('boost', i, p.x + 0.53, 0.47, 1.12);
        }
        p.score += p.last;
        this.fx('block', i, p.x + 0.53, 0.47, 1.12);
      } else {
        p.last = p.chain = 0;
        this.fx('trip', i, p.x + 0.41, 0.31, 1.1);
      }
      p.heat = clamp(p.heat - (p.strong ? 0.198 : 0.094));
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
