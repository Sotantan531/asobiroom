import { BeachGame, pad, set4, clamp, DT } from './base';

export type Danger = { kind: 'reef' | 'tube' | 'shark'; at: number };
const swimmer = () => ({
  leap: -90,
  dive: 0,
  air: 1,
  chain: 0,
  damage: -130,
  bites: 0,
  points: 0,
  lead: 3.1,
  clears: 0,
  target: -1,
  early: 0,
  wrong: false,
});
export class Shark extends BeachGame {
  readonly crew = set4(swimmer);
  readonly hazards: Danger[] = [];
  get next() {
    return this.hazards.find((o) => o.at >= this.frame);
  }
  constructor(seed: number, active?: readonly number[]) {
    super(3, seed, active, 28);
    for (let at = 135; at < 1628; at += Math.round(105 - at * 0.016 + this.world() * 27)) {
      const pick = this.world();
      this.hazards.push({ kind: pick < 0.43 ? 'reef' : pick < 0.84 ? 'tube' : 'shark', at });
    }
  }
  height(i: number) {
    const p = this.crew[i],
      u = clamp((this.frame - p.leap) / 54);
    return 5.96 * u * (1 - u) - p.dive * 1.49;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      next = this.next;
    if (!next || next.at - this.frame > 64) return pad();
    if (p.target !== next.at) {
      p.target = next.at;
      p.early = Math.round((next.kind === 'tube' ? 18 : 26) + this.jitter(i) * [26, 20, 14, 7][d]);
      p.wrong = this.random(i) < [0.26, 0.145, 0.063, 0.018][d];
    }
    const go = next.at - this.frame <= p.early;
    const dive = (next.kind === 'tube') !== p.wrong;
    return pad(0, 0, go && !dive, go && dive);
  }
  protected play() {
    const event = this.next;
    if (event && event.at - this.frame === 58) this.fx('warn', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      const can = this.frame - p.damage > 24;
      if (can && input.tap && this.frame - p.leap >= 57 && p.dive < 0.3) {
        p.leap = this.frame;
        this.fx('jump', i, this.spots[i], 0);
      }
      if (this.frame - p.leap === 54) this.fx('splash', i, this.spots[i], 0);
      const submerge = can && input.b && p.air > 0 && this.frame - p.leap > 54;
      if (submerge) {
        p.dive = clamp(p.dive + 0.106);
        p.air = Math.max(0, p.air - DT * 1.35);
      } else {
        p.dive = clamp(p.dive - 0.123);
        if (!input.b) p.air = Math.min(1, p.air + DT * 0.96);
      }
      p.lead = clamp(p.lead + DT * (submerge ? -0.49 : 0.062), 0, 4.16);
      if (event?.at === this.frame) {
        const height = this.height(i);
        const safe = event.kind === 'tube' ? height < -0.96 : height > (event.kind === 'shark' ? 1.04 : 0.76);
        if (safe) {
          p.clears++;
          p.chain++;
          p.lead = Math.min(4.16, p.lead + 0.29);
          p.points += 10 + Math.min(6, p.chain - 1);
          this.fx('coin', i, this.spots[i], 0);
        } else {
          p.damage = this.frame;
          p.chain = 0;
          p.lead -= event.kind === 'shark' ? 2.1 : 1.32;
          this.fx('caught', i, this.spots[i], 0);
        }
      }
      if (p.lead <= 0) {
        p.bites++;
        p.points = Math.max(0, p.points - 14);
        p.lead = 2.6;
        p.damage = this.frame;
        p.chain = 0;
        this.fx('splash', i, this.spots[i], 0);
      }
      this.points(i, p.points, p.clears * 10 + p.lead);
    }
  }
  hud(i: number) {
    return { label: this.crew[i].points + '点　' + this.crew[i].chain + '連続' };
  }
}
