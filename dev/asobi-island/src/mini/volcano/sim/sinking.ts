import { Volcano, axis, action, idle, seats, clamp } from './base';

export const WAVES = 6;
export const CHOICE = 116;
export const CLEAR = 87;
export interface Clue {
  start: number;
  end: number;
  angle: number;
  strength: number;
}
export class Sinking extends Volcano {
  readonly duration = 33.45;
  readonly trials = Array.from({ length: WAVES }, (_, r) => {
    const count = 3 + Math.floor(r / 2),
      safe = Math.floor(this.random() * count);
    const show = 112 - r * 11;
    const clues: Clue[] = Array.from({ length: count }, (_, i) => ({
      start: i === safe ? 999 : Math.round(4 + this.random() * show * 0.35),
      end: i === safe ? 999 : show - Math.round(this.random() * show * 0.18),
      angle: this.random() * 6.28,
      strength: i === safe ? 0 : 0.75 + this.random() * 0.43,
    }));
    return { count, safe, show, clues, select: show + 47 };
  });
  readonly people = seats.map((i) => ({
    home: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 2.91,
    choice: 1,
    locked: 0,
    reward: 0,
    score: 0,
    streak: 0,
    hits: 0,
  }));
  private readonly plans = seats.map(() => ({ round: -1, lock: 0, target: 0, reaction: 0 }));
  round = 0;
  since = 0;
  get wave() {
    return this.trials[this.round];
  }
  get age() {
    return this.frame - this.since;
  }
  get phase() {
    const t = this.age,
      w = this.wave;
    return t < 18
      ? 'rise'
      : t < 18 + w.show
        ? 'clue'
        : t < w.select
          ? 'steam'
          : t < w.select + CHOICE
            ? 'choose'
            : 'jump';
  }
  get air() {
    return this.age - this.wave.select - CHOICE;
  }
  moving(j: number) {
    const q = this.wave.clues[j],
      age = this.age - 18;
    return age >= q.start && age < q.end;
  }
  position(j: number) {
    return (j - (this.wave.count - 1) * 0.5) * Math.min(3.71, 11.38 / (this.wave.count - 1));
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      a = this.plans[i],
      w = this.wave;
    if (this.phase !== 'choose' || p.locked) return idle;
    if (a.round !== this.round) {
      a.round = this.round;
      // Short-lived tremors are more often forgotten on later waves.
      const seen = w.clues.map((c, j) => ({ j, time: this.randomDuration(c, w.show, r, level) }));
      const maybe = seen.filter((s) => s.time < 0);
      a.target = maybe[Math.floor(r() * maybe.length)]?.j ?? w.safe;
      a.reaction = Math.round([26, 21, 17, 12][level] * (0.68 + r() * 0.81));
      a.lock = Math.min(110, a.reaction + Math.round([46, 36, 26, 21][level] * (0.42 + r() * 0.87)));
    }
    const t = this.age - w.select;
    if (t >= a.lock) return action();
    if (t >= a.reaction && t % 4 === 0 && a.target !== p.choice) return axis(Math.sign(a.target - p.choice));
    return idle;
  }
  private randomDuration(c: Clue, show: number, r: () => number, level: number) {
    const delay = (0.26 + r()) * [0.92, 0.73, 0.52, 0.31][level];
    return c.strength === 0 ? -1 : ((c.end - c.start) / show) * (1 - this.round * 0.044) - delay;
  }
  protected play() {
    const w = this.wave;
    if (this.age === w.select) this.fx('warn', -1, 0, 0);
    if (this.phase === 'choose') {
      for (const i of this.active) {
        const p = this.people[i],
          k = this.keys[i];
        if (p.locked) continue;
        p.choice = clamp(p.choice + k.choice, 0, w.count - 1);
        if (k.tap) {
          p.locked = this.frame;
          this.fx('guard', i, p.home, 2.72);
        }
      }
    }
    if (this.air === 0) {
      for (const i of this.active) {
        const p = this.people[i];
        if (p.locked) this.fx('jump', i, p.home, 2.72);
      }
    }
    if (this.air === 36) {
      for (const i of this.active) {
        const p = this.people[i],
          correct = p.locked && p.choice === w.safe;
        if (correct) {
          const time = p.locked - this.since - w.select;
          p.hits++;
          p.streak++;
          p.reward = 128 + p.streak * 14 + Math.max(0, CHOICE - time);
          p.score += p.reward;
        } else {
          p.streak = 0;
          p.reward = 0;
        }
        this.fx(
          correct ? 'coin' : 'caught',
          i,
          p.locked ? this.position(p.choice) : p.home,
          p.locked ? -1.58 : 2.72,
          0.57,
        );
      }
    }
    if (this.air >= CLEAR) {
      if (this.round === WAVES - 1) return true;
      this.round++;
      this.since = this.frame;
      for (const p of this.people) {
        p.choice = Math.floor(this.wave.count / 2);
        p.locked = 0;
        p.reward = 0;
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[b].hits - this.people[a].hits;
  }
  protected status(i: number) {
    return '第 ' + (this.round + 1) + ' 波　' + this.people[i].score + '点';
  }
}
