import { Volcano, action, idle, seats, error } from './base';
export const HEATS = 4;
export const LIMIT = 462;
export const REVEAL = 88;
export const VISIBLE = 39;
export const TOP_UP_COST = 92;
const cold = () => ({ start: 0, stop: 0, again: 0, end: 0 });
export const seconds = (frames: number) => (frames / 60).toFixed(2);
export class Furnace extends Volcano {
  readonly duration = (HEATS * (LIMIT + REVEAL)) / 60;
  privateFrom = 0;
  #timers = seats.map(cold);
  readonly targets = Array.from({ length: HEATS }, (_, n) => 6 * (19 + n * 6 + Math.floor(this.random() * 9)));
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 3.92,
    start: 0,
    stop: 0,
    measured: 0,
    twice: false,
    reward: 0,
    score: 0,
    miss: 0,
  }));
  private readonly plan = seats.map(() => ({ round: -1, start: 0, stop: 0, again: 0, end: 0 }));
  round = 0;
  begin = 0;
  reveal = 0;
  get target() {
    return this.targets[this.round];
  }
  get age() {
    return this.frame - this.begin;
  }
  ownTimer(i: number) {
    return { ...this.#timers[i] };
  }
  protected cpu(i: number, level: number, r: () => number) {
    if (this.reveal) return idle;
    const a = this.plan[i];
    if (a.round !== this.round) {
      a.round = this.round;
      a.start = 18 + Math.floor(51 * r());
      const jitter = Math.round(error(r) * ([0.41, 0.232, 0.146, 0.072][level] * this.target + 3));
      a.stop = a.start + Math.max(42, this.target + jitter);
      // The CPU estimates the shortfall with its own imperfect mental clock.
      // It cannot query the other seats or see the final measurement.
      const short = -jitter + Math.round(error(r) * this.target * [0.31, 0.224, 0.172, 0.097][level]);
      a.again = a.end = 0;
      if (short > 21 && r() < [0.19, 0.46, 0.68, 0.89][level] && a.stop + short + 33 < LIMIT) {
        a.again = a.stop + 17 + Math.round(r() * 13);
        a.end = a.again + Math.max(8, short + Math.round(error(r) * [19, 13, 9, 5][level]));
      }
    }
    return action((this.age >= a.start && this.age < a.stop) || (this.age >= a.again && this.age < a.end));
  }
  private resolve() {
    this.reveal = this.frame;
    this.privateFrom = -1;
    for (const i of this.active) {
      const p = this.people[i];
      p.start = this.#timers[i].start;
      const clock = this.#timers[i];
      p.twice = !!clock.again;
      p.stop = p.twice ? clock.end : clock.stop;
      p.measured = p.stop ? clock.stop - clock.start + clock.end - clock.again : 0;
      const d = p.start && p.stop ? Math.abs(p.measured - this.target) : 180;
      p.miss += d;
      p.reward =
        p.start && p.stop
          ? Math.max(0, 600 - (p.twice ? TOP_UP_COST : 0) - 6 * d - Math.round((d * d) / 32))
          : 0;
      p.score += p.reward;
      this.fx(d <= 5 ? 'finish' : d < 32 ? 'coin' : 'trip', i, p.x, 0.89, 1.02);
    }
  }
  protected play() {
    if (this.reveal) {
      if (this.frame - this.reveal >= REVEAL) {
        if (this.round === HEATS - 1) return true;
        this.round++;
        this.begin = this.frame;
        this.privateFrom = this.frame;
        this.#timers = seats.map(cold);
        this.reveal = 0;
        for (const p of this.people) {
          p.start = p.stop = p.measured = p.reward = 0;
          p.twice = false;
        }
      }
      return false;
    }
    for (const i of this.active) {
      const p = this.#timers[i],
        k = this.keys[i];
      if (!p.start && k.tap) p.start = this.frame;
      else if (p.start && !p.stop && k.release) p.stop = this.frame;
      else if (p.stop && !p.again && k.tap) p.again = this.frame;
      else if (p.again && !p.end && k.release) p.end = this.frame;
    }
    // Reveal on the same frame even when remote commands are still masked.
    if (this.age >= LIMIT) this.resolve();
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[a].miss - this.people[b].miss;
  }
  protected status(_i: number) {
    return '第 ' + (this.round + 1) + ' 回　目標 ' + (this.target / 60).toFixed(1) + '秒';
  }
}
