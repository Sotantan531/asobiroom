import { BeachGame, pad, set4, clamp, stepToward } from './base';
export const floorY = 0.26,
  limitX = 1.125;
const athlete = () => ({
  x: 0,
  vx: 0,
  jump: -100,
  height: 0,
  ball: 0,
  h: 4.52,
  dx: 0,
  dy: 0,
  swing: -100,
  last: -100,
  drop: -100,
  spawn: 0,
  series: 0,
  combo: 0,
  spikes: 0,
  bonus: 0,
  impactX: 0,
  impactY: 0,
  aim: 0,
  plan: -1,
  spike: false,
  accuracy: 0,
  again: 0,
  delay: 0,
  againSwing: 0,
});
/** A ball rebounding off a hand inherits a portion of the player's speed, plus
 * lateral spin for off-centre hits. Folded side walls keep the ball inside its court. */
export class Volley extends BeachGame {
  readonly crew = set4(athlete);
  readonly feeds: number[] = [];
  readonly gravity = 0.00374;
  constructor(seed: number, active?: readonly number[]) {
    super(56, seed, active, 32);
    this.feeds = Array.from({ length: 96 }, () => this.world() * 2 - 1);
    for (const i of this.players) this.feed(i, true);
  }
  private feed(i: number, initial = false) {
    const p = this.crew[i],
      seed = this.feeds[p.series % this.feeds.length];
    p.ball = seed * 0.844;
    p.h = 4.64;
    p.dx = -seed * 0.0129;
    p.dy = 0;
    p.spawn = initial ? 26 : this.frame + 8;
  }
  estimate(i: number, plane: number) {
    const p = this.crew[i];
    const ticks = Math.max(
      0,
      (p.dy + Math.sqrt(Math.max(0, p.dy * p.dy + 2 * this.gravity * (p.h - plane)))) / this.gravity,
    );
    const wrap = limitX * 4;
    let x = p.ball + p.dx * ticks + limitX;
    x = ((x % wrap) + wrap) % wrap;
    return { x: (x > limitX * 2 ? wrap - x : x) - limitX, ticks };
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (this.frame < p.spawn || this.frame - p.drop < 37) return pad();
    if (this.joining[i] || p.plan !== p.series) {
      p.plan = p.series;
      p.spike = this.random(i) < [0.061, 0.25, 0.54, 0.896][d];
      p.accuracy = this.jitter(i) * [0.589, 0.422, 0.234, 0.112][d];
      p.delay = this.jitter(i) * [7, 5, 3, 2][d];
      p.again = this.frame + Math.round(9 + this.random(i) * (25 - 6 * d));
      p.againSwing = this.frame;
    }
    const projection = this.estimate(i, p.spike ? 2.721 : 1.739);
    const x = this.frame >= p.again ? (projection.x + p.accuracy - p.x - p.vx * 1.35) * 5 : 0;
    const jump = p.spike && Math.abs(projection.ticks - 19 - p.delay) < 1.5 && this.frame - p.jump > 44;
    const hit = p.dy < 0 && projection.ticks <= 6 + p.delay && this.frame >= p.againSwing;
    if (hit) p.againSwing = this.frame + 21;
    return pad(x, 0, hit, jump);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      p.vx = stepToward(p.vx, input.x * 0.079, 0.025);
      p.x = clamp(p.x + p.vx, -1.056, 1.056);
      if (input.alt && this.frame - p.jump >= 48) {
        p.jump = this.frame;
        this.fx('jump', i, p.x, 0);
      }
      const flight = clamp((this.frame - p.jump) / 43);
      p.height = 4.3 * flight * (1 - flight);
      if (input.tap && this.frame - p.swing >= 19) {
        p.swing = this.frame;
        this.fx('guard', i, p.x, 0);
      }
      if (this.frame - p.drop === 37) this.feed(i);
      if (this.frame < p.spawn || this.frame - p.drop < 37) continue;
      p.dy -= this.gravity;
      p.h += p.dy;
      p.ball += p.dx;
      if (Math.abs(p.ball) > limitX) {
        p.ball = Math.sign(p.ball) * (2 * limitX - Math.abs(p.ball));
        p.dx = -p.dx;
      }
      const err = p.ball - p.x;
      if (
        p.dy < 0 &&
        this.frame - p.swing <= 10 &&
        Math.abs(p.h - p.height - 1.717) < 0.465 &&
        Math.abs(err) < 0.601
      ) {
        const high = p.height > 0.65;
        p.combo++;
        p.series++;
        p.last = this.frame;
        p.impactX = p.ball;
        p.impactY = p.h;
        p.bonus = (high ? 20 : 10) + Math.min(8, p.combo - 1) + (Math.abs(err) < 0.159 ? 3 : 0);
        p.spikes += Number(high);
        const spin = this.feeds[p.series % this.feeds.length];
        p.dx = clamp(err * 0.061 + p.vx * 0.37 + spin * 0.028, -0.062, 0.062);
        p.dy = Math.sqrt(2 * this.gravity * Math.max(0.7, (high ? 4.873 : 4.18) - p.h));
        this.points(i, this.scores[i] + p.bonus, p.spikes * 100 + p.combo);
        this.fx(high ? 'boost' : 'push', i, p.ball, 0, p.h);
      } else if (p.h <= floorY) {
        p.h = floorY;
        p.combo = 0;
        p.series++;
        p.drop = this.frame;
        this.fx('trip', i, p.ball, 0);
      }
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].combo + '連続' };
  }
}
