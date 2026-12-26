import { BeachGame, set4, pad, clamp, stepToward } from './base';
export interface Gull {
  at: number;
  life: number;
  from: number;
  base: number;
  wave: number;
  phase: number;
  gold: boolean;
}
export const flying = (g: Gull, f: number) => f >= g.at && f <= g.at + g.life;
/** Flight is evaluated analytically so the photo sample and on-screen beak always coincide. */
export function birdAt(g: Gull, f: number) {
  const u = (f - g.at) / g.life;
  return {
    x: g.from * (5.96 - 11.92 * u),
    y: g.base + g.wave * Math.sin(g.phase + u * 7.63) + 0.131 * Math.sin(u * 16.3),
  };
}
const photographer = () => ({
  x: 0,
  y: 2.9,
  dx: 0,
  dy: 0,
  scope: false,
  shot: -180,
  bonus: 0,
  shots: 0,
  good: 0,
  prints: [] as number[],
  think: 0,
  target: -1,
  toX: 0,
  toY: 0,
  aim: false,
  shoot: false,
  near: false,
});
export class Camera extends BeachGame {
  readonly crew = set4(photographer);
  readonly birds: Gull[] = [];
  constructor(seed: number, active?: readonly number[]) {
    super(53, seed, active, 30);
    for (let at = -182, k = 0; at < 1745; at += Math.round(51 + this.world() * 51), k++) {
      const gold = k % 5 === 4;
      this.birds.push({
        at,
        life: Math.round((gold ? 170 : 228) + this.world() * 56),
        from: this.world() < 0.5 ? -1 : 1,
        base: 1.94 + (k % 3) * 1.05 + this.world() * 0.31,
        wave: 0.26 + this.world() * 0.414,
        phase: this.world() * 6.28,
        gold,
      });
    }
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (this.frame >= p.think || this.joining[i]) {
      p.think = this.frame + Math.round([13, 9, 7, 4][d] + this.random(i) * 3);
      let best = Infinity;
      const previous = p.target;
      p.target = -1;
      for (let j = 0; j < this.birds.length; j++) {
        const g = this.birds[j];
        if (!flying(g, this.frame) || p.prints.includes(j)) continue;
        const b = birdAt(g, this.frame);
        const cost = Math.hypot(b.x - p.x, b.y - p.y) - (g.gold ? 0.8 * d : 0) + (j === previous ? -0.6 : 0);
        if (cost < best) {
          p.target = j;
          best = cost;
        }
      }
      p.shoot = false;
      p.aim = false;
      if (p.target < 0) {
        p.toX = 0;
        p.toY = 2.9;
      } else {
        const target = this.birds[p.target],
          b = birdAt(target, this.frame + Math.round([0, 2, 4, 2][d]));
        const spread = [0.52, 0.38, 0.234, 0.059][d];
        p.toX = b.x + this.jitter(i) * spread;
        p.toY = b.y + this.jitter(i) * spread;
        const dist = Math.hypot(p.x - p.toX, p.y - p.toY);
        p.aim = dist < 0.55 && this.random(i) < [0.04, 0.24, 0.56, 0.996][d];
        p.shoot = this.frame - p.shot >= [64, 53, 42, 37][d] && dist < (p.aim ? 0.402 : 0.743);
      }
    }
    const tap = p.shoot;
    p.shoot = false;
    return pad((p.toX - p.x) * 2.4, (p.y - p.toY) * 2.4, tap, p.aim);
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      p.scope = input.b;
      const rate = p.scope ? 0.076 : 0.145;
      p.dx = stepToward(p.dx, input.x * rate, 0.052);
      p.dy = stepToward(p.dy, -input.y * rate, 0.052);
      p.x = clamp(p.x + p.dx, -5.34, 5.34);
      p.y = clamp(p.y + p.dy, 1.12, 5.072);
      if (!input.tap || this.frame - p.shot < 36) continue;
      p.shot = this.frame;
      p.shots++;
      p.bonus = 0;
      p.near = false;
      const r = p.scope ? 0.434 : 0.803;
      for (let j = 0; j < this.birds.length; j++) {
        const g = this.birds[j];
        if (!flying(g, this.frame) || p.prints.includes(j)) continue;
        const b = birdAt(g, this.frame),
          offset = Math.hypot(b.x - p.x, b.y - p.y);
        if (offset > r) continue;
        p.near ||= offset < 0.169;
        p.prints.push(j);
        p.good++;
        p.bonus += Math.round((10 + 16 * (1 - offset / r)) * (p.scope ? 2 : 1) * (g.gold ? 2 : 1));
      }
      this.points(i, this.scores[i] + p.bonus, p.good * 100 - p.shots);
      this.fx(p.bonus ? (p.near ? 'boost' : 'coin') : 'guard', i, p.x, 0, p.y);
    }
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: this.scores[i] + '点　' + p.good + '羽' };
  }
}
