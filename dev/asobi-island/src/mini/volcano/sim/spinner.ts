import { Volcano, DT, action, clamp, error, idle, seats, turn } from './base';

export const SPINNER_RADIUS = 3.95;
export const LEAPS = 18;
const span = 26.2;
const warm = 1.16;
const flight = 46;
const delta = 0.29;
export const lift = (age: number) => {
  const t = clamp(age / flight);
  return 6.85 * t * (1 - t);
};
export const bladePosition = (time: number) => {
  const t = clamp((time - warm) / span);
  return LEAPS * t * (1 - delta + t * delta);
};
function contact(index: number) {
  const t = (Math.sqrt((1 - delta) ** 2 + (4 * delta * index) / LEAPS) - (1 - delta)) / (2 * delta);
  return Math.round((warm + t * span) * 60);
}
export interface Sweep {
  frame: number;
  low: boolean;
  arm: number;
}
export class Spinner extends Volcano {
  readonly duration = 28;
  readonly change = Array.from(
    { length: LEAPS },
    (_, n) => (n >= 4 && n < 7) || (n >= 10 && n < 12) || n === 14 || n >= 17,
  );
  readonly people = seats.map((i) => {
    const slot = this.active.length === 2 ? 2 * this.active.indexOf(i) : this.active.indexOf(i);
    const angle = ((slot + 0.5) * turn) / 4;
    const passes: Sweep[] = this.change.map((swap, n) => {
      const arm = (n + Number(slot >= 2)) % 2;
      return { frame: contact(n + (slot % 2 === 0 ? 0.25 : 0.75)), low: !!arm === swap, arm };
    });
    return {
      x: Math.sin(angle) * SPINNER_RADIUS,
      z: Math.cos(angle) * SPINNER_RADIUS,
      slot,
      passes,
      next: 0,
      points: 0,
      streak: 0,
      best: 0,
      perfect: 0,
      hits: 0,
      air: 0,
      duck: 0,
      stun: 0,
      height: 0,
      feedback: '',
      stamp: -100,
    };
  });
  private readonly plan = seats.map(() => ({ n: -1, frame: 0, jump: false, until: 0 }));
  get angle() {
    return bladePosition(this.time) * Math.PI;
  }
  // Switch the blade heights in an unoccupied arc between pairs of podiums.
  low(arm: number) {
    const phase = bladePosition(this.time);
    const n = clamp(Math.floor(phase + 0.13), 0, LEAPS - 1);
    const mix = clamp((phase - n + 0.13) / 0.26);
    return +(!!arm === this.change[Math.max(n - 1, 0)]) * (1 - mix) + Number(!!arm === this.change[n]) * mix;
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      e = p.passes[p.next],
      plan = this.plan[i];
    if (!e) return idle;
    if (plan.n !== p.next) {
      plan.n = p.next;
      plan.jump = r() < [0.2, 0.13, 0.063, 0.025][level] ? !e.low : e.low;
      plan.frame = e.frame - Math.round((plan.jump ? 20 : 14) + error(r) * [34, 23, 15, 8][level]);
      plan.until = e.frame + 5;
    }
    if (this.frame < plan.frame || this.frame > plan.until) return idle;
    return action(plan.jump, !plan.jump);
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.stun > 0) p.stun--;
      if (p.air > 0 && ++p.air >= flight) {
        p.air = 0;
        this.fx('land', i, p.x, p.z);
      }
      if (k.tap && !p.air && !p.stun) {
        p.air = 1;
        this.fx('jump', i, p.x, p.z);
      }
      p.duck = !p.stun && !p.air && k.b ? p.duck + 1 : 0;
      p.height = lift(p.air);
      const pass = p.passes[p.next];
      if (!pass || this.frame < pass.frame) continue;
      p.next++;
      p.stamp = this.frame;
      const clear = pass.low ? p.height > 0.84 : p.duck >= 4;
      const timing = pass.low ? Math.abs(p.air - 21) : Math.abs(p.duck - 14);
      if (clear) {
        p.streak++;
        p.best = Math.max(p.best, p.streak);
        const great = timing <= 6;
        if (great) p.perfect++;
        p.feedback = great ? 'ぴったり！' : p.streak + ' 連続';
        p.points += 80 + Math.min(30, p.streak * 5) + (great ? 30 : 0) + Math.max(0, 12 - timing);
        this.fx(great ? 'coin' : 'boost', i, p.x, p.z, 1 + p.height);
      } else {
        p.hits++;
        p.streak = 0;
        p.feedback = pass.low ? '足元！' : '頭上！';
        p.stun = 23;
        p.air = 0;
        p.height = 0;
        p.duck = 0;
        this.fx('trip', i, p.x, p.z, 0.87);
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].points;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return p[b].perfect - p[a].perfect || p[b].best - p[a].best || p[a].hits - p[b].hits;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.points + '点　' + p.streak + ' 連続';
  }
  next(i: number) {
    const p = this.people[i],
      e = p.passes[p.next];
    return e ? { left: (e.frame - this.frame) * DT, low: e.low, arm: e.arm } : undefined;
  }
}
