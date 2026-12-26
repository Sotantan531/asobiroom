import { Volcano, axis, action, idle, seats, clamp } from './base';

export const WAVES = 6;
export const CHOICE = 116;
export const CLEAR = 87;
export const CLUE_REWARD = 135;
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
    // Leave one unsafe stone apparently stable during the first tremors.
    // Its delayed crack rewards watching the full sequence, not guessing early.
    const late = (safe + 1 + Math.floor(this.random() * (count - 1))) % count;
    const clues: Clue[] = Array.from({ length: count }, (_, i) => ({
      start:
        i === safe
          ? 999
          : i === late
            ? Math.round(show * (0.41 + this.random() * 0.23))
            : Math.round(4 + this.random() * show * 0.27),
      end: i === safe ? 999 : show - Math.round(this.random() * show * 0.18),
      angle: this.random() * 6.28,
      strength: i === safe ? 0 : 0.75 + this.random() * 0.43,
    }));
    return { count, safe, show, clues, select: show + 47 };
  });
  readonly people = seats.map((i) => ({
    home: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 2.91,
    choice: -1,
    early: false,
    bold: 0,
    warn: -100,
    locked: 0,
    reward: 0,
    score: 0,
    streak: 0,
    hits: 0,
  }));
  private readonly plans = seats.map(() => ({
    round: -1,
    lock: 0,
    target: -1,
    reaction: 0,
    forget: [] as boolean[],
    seen: [] as boolean[],
    bold: false,
  }));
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
  get earlyWindow() {
    return this.phase === 'clue' && this.age >= 18 + Math.floor(this.wave.show * 0.44);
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

    if (p.locked || this.phase === 'jump') return idle;
    if (a.round !== this.round) {
      a.round = this.round;
      a.target = -1;
      a.lock = 0;
      a.seen = w.clues.map(() => false);
      a.forget = w.clues.map(() => r() < [0.398, 0.203, 0.121, 0.057][level]);
      a.bold = r() < [0.21, 0.44, 0.65, 0.87][level];
      a.reaction = Math.round([24, 19, 14, 9][level] * (0.69 + r() * 0.57));
    }
    if (this.phase === 'clue') {
      for (let j = 0; j < w.count; j++) {
        if (this.moving(j) && !a.forget[j] && this.age >= 18 + w.clues[j].start + Math.floor(a.reaction * 0.61))
          a.seen[j] = true;
      }
      if (!a.bold) return idle;
      if (a.target < 0) {
        const candidates = a.seen.flatMap((seen, k) => (seen ? [] : [k]));
        if (candidates.length !== 1) return idle;
        a.target = candidates[0];
        a.lock = this.age + a.reaction + 5;
      }
    } else if (this.phase === 'choose') {
      if (a.target < 0) {
        const candidates = a.seen.flatMap((seen, k) => (seen ? [] : [k]));
        a.target = candidates[Math.floor(r() * candidates.length)];
        a.lock = this.age + a.reaction + 17 + Math.floor(r() * 23);
      }
    } else return idle;
    if (a.target === p.choice) return this.age >= a.lock ? action() : idle;
    if (this.age % 4 === 0)
      return axis(p.choice < 0 ? (a.target > w.count / 2 ? -1 : 1) : Math.sign(a.target - p.choice));
    return idle;
  }
  protected play() {
    const w = this.wave;
    if (this.age === w.select) this.fx('warn', -1, 0, 0);
    if (this.phase === 'choose' || this.phase === 'clue') {
      for (const i of this.active) {
        const p = this.people[i],
          k = this.keys[i];
        if (p.locked) continue;
        if (k.choice)
          p.choice =
            p.choice < 0 ? (k.choice > 0 ? 0 : w.count - 1) : clamp(p.choice + k.choice, 0, w.count - 1);
        if (k.tap && p.choice < 0) p.warn = this.frame;
        if (k.tap && p.choice >= 0 && (this.phase === 'choose' || this.earlyWindow)) {
          p.early = this.phase === 'clue';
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
          if (p.early) p.bold++;
          p.reward =
            150 +
            Math.min(20, p.streak * 4) +
            (p.early ? CLUE_REWARD : Math.floor(Math.max(0, CHOICE - time) * 0.33));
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
        p.choice = -1;
        p.early = false;
        p.warn = -100;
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
