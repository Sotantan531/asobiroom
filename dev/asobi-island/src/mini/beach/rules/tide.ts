import { BeachGame, DT, pad, set4 } from './base';
export type Breaker = { at: number; h: number; speed: number; pair?: 1 | 2 };
const rider = () => ({
  height: 0,
  vy: 0,
  start: -95,
  land: -70,
  miss: -71,
  chain: 0,
  clears: 0,
  perfect: 0,
  points: 0,
  deciding: 0,
  timing: 0,
  hold: 0,
  last: -81,
  bonus: 0,
  push: 0,
  rebound: false,
  doubles: 0,
  doubleAt: -99,
});
/** A short tap gives a shallow hop. Keep A down through the launch for the highest swells.
 * The collision uses the same moving crest and height displayed by the water vertex shader. */
export class Tide extends BeachGame {
  readonly crew = set4(rider);
  readonly waves: Breaker[] = [];
  cursor = 0;
  get next() {
    return this.waves[this.cursor];
  }
  constructor(seed: number, active?: readonly number[]) {
    super(8, seed, active, 28);
    for (let at = 141; at < 1642; at += Math.round(116 - at * 0.023 + this.world() * 33)) {
      const grade = at < 409 ? 0 : this.world();
      const h = grade < 0.33 ? 0.647 : grade < 0.71 ? 0.968 : 1.326;
      const speed = 0.107 + this.world() * 0.032 + at * 0.000013;
      // Long swells fit a sustained press. Paired crests call for one quick
      // launch, then a full one. The gap leaves room to recover from a splash.
      if (at > 400 && at < 1583 && this.waves.length % 4 === 3) {
        this.waves.push({ at, h: 0.647, speed, pair: 1 });
        at += 54 + Math.floor(this.world() * 4);
        this.waves.push({ at, h: 1.326, speed, pair: 2 });
      } else this.waves.push({ at, h, speed });
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      wave = this.next;
    if (!wave || wave.at - this.frame > 66) return pad();
    if (p.deciding !== wave.at) {
      p.deciding = wave.at;
      p.timing = wave.at - Math.round(23 + this.jitter(i) * [26.5, 19, 13.1, 6.7][d] + (wave.h > 0.98 ? 4 : 0));
      p.hold =
        wave.h > 0.98
          ? this.random(i) < [0.36, 0.21, 0.096, 0.013][d]
            ? 4
            : 26
          : Math.round(3 + this.random(i) * 14);
      if (wave.pair === 1 && this.random(i) < [0.21, 0.49, 0.72, 0.96][d]) {
        p.hold = 2 + Math.floor(this.random(i) * 4);
        p.timing = wave.at - Math.round(21 + this.jitter(i) * [17, 13, 9, 5][d]);
      }
    }
    return pad(0, 0, this.frame >= p.timing && this.frame - p.timing <= p.hold);
  }
  protected play() {
    const wave = this.next;
    if (wave && wave.at - this.frame === 63) this.fx('warn', this.players[0], 0, 0);
    for (const i of this.players) {
      const p = this.crew[i],
        button = this.pads[i];
      if (!p.height && button.tap && this.frame - p.land > 5 && this.frame - p.miss > 26) {
        p.start = this.frame;
        p.vy = 6.471;
        p.push = 0;
        this.fx('jump', i, this.spots[i], 0);
      }
      if (p.height || p.vy > 0) {
        const lifting = button.a && this.frame - p.start < 14 && p.vy > 0;
        if (lifting) p.push++;
        p.vy -= DT * (lifting ? 11.786 : 19.614);
        p.height = Math.max(0, p.height + DT * p.vy);
        if (!p.height) {
          p.land = this.frame;
          p.vy = 0;
          this.fx('land', i, this.spots[i], 0);
        }
      }
      if (wave?.at === this.frame) {
        p.last = this.frame;
        if (p.height >= wave.h) {
          const perfect = Math.abs(p.vy) <= 1.377;
          p.perfect += Number(perfect);
          p.clears++;
          p.chain++;
          p.bonus = 10 + Math.min(4, p.chain - 1) + (perfect ? 5 : 0);
          const double = wave.pair === 2 && p.rebound && p.push >= 11;
          p.rebound = wave.pair === 1 && p.push <= 8;
          if (double) {
            p.doubles++;
            p.bonus += 16;
            p.doubleAt = this.frame;
          }
          p.points += p.bonus;
          this.fx(double || perfect ? 'boost' : 'coin', i, this.spots[i], 0);
        } else {
          p.chain = 0;
          p.rebound = false;
          p.bonus = 0;
          p.miss = this.frame;
          p.height = 0;
          p.vy = 0;
          this.fx('splash', i, this.spots[i], 0);
        }
        this.points(i, p.points, p.perfect);
      }
    }
    if (wave?.at === this.frame) this.cursor++;
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: p.points + '点　' + p.chain + '連続' };
  }
}
