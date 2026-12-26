import { BeachGame, clamp, DT, pad, set4, stepToward } from './base';
export const fruitValue = [3, 5, 7, 15, -11];
export type FruitDrop = { kind: number; at: number; lane: number; drift: number; life: number };
const basket = () => ({
  x: 0,
  speed: 0,
  score: 0,
  streak: 0,
  tray: [] as number[],
  mixes: 0,
  mixed: -80,
  stun: -30,
  caught: 0,
  missed: 0,
  bonus: 0,
  last: -60,
  kind: -1,
  want: 0,
  decision: 0,
  looked: 0,
});
/** Same deterministic tosses in four separate lanes. A fruit can only be caught as its
 * falling centre passes the rim. Lateral drift and later pairs reward looking ahead. */
export class Fruit extends BeachGame {
  readonly crew = set4(basket);
  readonly drops: FruitDrop[] = [];
  readonly mix = 27;
  readonly radius = 0.389;
  canMix(i: number, kind: number) {
    const tray = this.crew[i].tray;
    return tray.length === 2 && (kind === 3 || (kind < 3 && !tray.includes(kind)));
  }
  readonly extent = 1.068;
  cursor = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(5, seed, active, 29);
    let spiky = false;
    for (let at = 129; at < 1714; at += Math.round(58 - at * 0.014 + this.world() * 16)) {
      const n = this.world();
      const kind: number = at > 243 && n < 0.237 && !spiky ? 4 : n > 0.87 ? 3 : Math.floor(this.world() * 3);
      const lane = this.world() * 1.886 - 0.943;
      this.drops.push({
        kind,
        at,
        lane,
        drift: this.world() * 1.03 - 0.515,
        life: Math.round(102 - at * 0.017),
      });
      spiky = kind === 4;
      if (!spiky && at > 712 && Math.abs(lane) > 0.34 && this.world() < 0.26) {
        this.drops.push({
          kind: 4,
          at: at + 3,
          lane: -Math.sign(lane) * (0.74 + this.world() * 0.19),
          drift: 0,
          life: 87,
        });
        spiky = true;
      }
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    const drop = this.drops[this.cursor];
    if (!drop || drop.at - this.frame > 80 || this.frame - p.stun < 15) return pad();
    if (!p.looked || p.looked !== drop.at) {
      p.looked = drop.at;
      p.decision = drop.at - Math.round([27, 34, 42, 55][d] + this.jitter(i) * (11 - d));
      const confused = this.random(i) < [0.17, 0.099, 0.036, 0.009][d];
      // Duplicates cost only when two different ingredients are already banked.
      // Near the finish a guaranteed catch may be worth more.
      const skip =
        drop.at < 1646 &&
        p.tray.length === 2 &&
        drop.kind < 3 &&
        p.tray.includes(drop.kind) &&
        this.random(i) < [0.06, 0.288, 0.586, 0.921][d];
      p.want =
        (drop.kind === 4 || skip) !== confused
          ? -Math.sign(drop.lane) * 0.748
          : drop.lane + this.jitter(i) * [0.567, 0.397, 0.229, 0.089][d];
    }
    return pad(this.frame >= p.decision ? (p.want - p.x - p.speed * 0.068) * 5.34 : 0);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      const stunned = this.frame - p.stun < 16;
      p.speed = stepToward(p.speed, stunned ? 0 : input.x * 3.65, 0.47);
      p.x = clamp(p.x + p.speed * DT, -this.extent, this.extent);
      if (Math.abs(p.x) === this.extent) p.speed = 0;
    }
    while (this.cursor < this.drops.length && this.drops[this.cursor].at <= this.frame) {
      const drop = this.drops[this.cursor++];
      for (const i of this.players) {
        const p = this.crew[i];
        if (Math.abs(p.x - drop.lane) > this.radius || this.frame - p.stun < 16) {
          if (drop.kind !== 4 && !(drop.kind < 3 && p.tray.length === 2 && p.tray.includes(drop.kind))) {
            p.streak = 0;
            p.missed++;
          }
          continue;
        }
        p.kind = drop.kind;
        p.last = this.frame;
        if (drop.kind === 4) {
          p.streak = 0;
          p.tray.length = 0;
          p.stun = this.frame;
          this.fx('caught', i, p.x, 0);
        } else {
          p.caught++;
          p.streak++;
          if (this.canMix(i, drop.kind)) {
            p.mixes++;
            p.mixed = this.frame;
            p.tray.length = 0;
            this.fx('finish', i, p.x, 0);
          } else {
            // Keep a golden fruit wild until a set is complete.
            if (drop.kind < 3) {
              if (p.tray.includes(drop.kind)) p.tray.length = 0;
              p.tray.push(drop.kind);
            } else p.tray.push(3);
            this.fx(drop.kind === 3 ? 'boost' : 'coin', i, p.x, 0);
          }
        }
        p.bonus =
          fruitValue[drop.kind] +
          Math.floor(Math.min(8, p.streak) / 4) +
          (drop.kind !== 4 && p.mixed === this.frame ? this.mix : 0);
        p.score = Math.max(0, p.score + p.bonus);
        this.points(i, p.score, p.caught * 100 - p.missed);
      }
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: p.score + '点　' + p.mixes + 'セット' };
  }
}
