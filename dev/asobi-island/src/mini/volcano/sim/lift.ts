import { Volcano, axis, idle, seats, clamp } from './base';

export const SHAFTS = 5;
export const REWIND = 92;
export const TRACE_DELAY = 12;
export const TRACE_COST = 190;
export function trace(from: number, steps: readonly number[]) {
  let x = from;
  for (const rung of steps) {
    if (x === rung) x++;
    else if (x === rung + 1) x--;
  }
  return x;
}
function stand(order: number, total: number) {
  const first = Math.ceil(total / 2),
    left = order < first;
  const upper = left ? order === 0 : order === total - 1;
  return { x: left ? -6.92 : 6.92, y: (left ? first : total - first) === 1 ? 2.28 : upper ? 4.48 : 1.54 };
}
export class Lift extends Volcano {
  readonly duration = 36;
  readonly shafts = Array.from({ length: SHAFTS }, (_, n) => {
    const count = Math.max(this.active.length, n < 2 ? 3 : n < 4 ? 4 : 5);
    const offset = Math.floor(this.random() * count);
    // Colour belongs to the player, not the answer. The crossing sequence
    // is shared. Favour less travelled ropes so the work stays comparable.
    const tops = seats.map((i) => (this.enabled[i] ? (offset + this.active.indexOf(i)) % count : -1));
    const swaps: number[] = [];
    const lines = Array.from({ length: count }, (_, i) => ({ i, steps: 0 }));
    for (let row = 0; row < n + 4; row++) {
      let best = 1e6,
        idx = 0;
      for (let j = 0; j < count - 1; j++) {
        const weight = lines[j].steps + lines[j + 1].steps + this.random() * 2.1 + (swaps.at(-1) === j ? 8 : 0);
        if (weight < best) {
          best = weight;
          idx = j;
        }
      }
      lines[idx].steps++;
      lines[idx + 1].steps++;
      [lines[idx], lines[idx + 1]] = [lines[idx + 1], lines[idx]];
      swaps.push(idx);
    }
    const answers = tops.map((j) => (j < 0 ? -1 : trace(j, swaps)));
    const focus = this.enabled[0] ? 0 : this.active[0];
    return {
      count,
      swaps,
      tops,
      answers,
      top: tops[focus],
      answer: answers[focus],
      timeout: 256 + n * 19,
      guide: 92 + 13 * n,
    };
  });
  readonly people = seats.map((i) => ({
    ...stand(this.enabled.slice(0, i).filter(Boolean).length, this.active.length),
    choice: -1,
    locked: 0,
    level: 0,
    falls: 0,
    reward: 0,
    score: 0,
    hold: 0,
    hint: 0,
    warn: -100,
    unassisted: 0,
  }));
  private readonly plans = seats.map(() => ({
    round: -1,
    start: 0,
    choose: 0,
    cut: 0,
    target: -1,
    intended: 0,
  }));
  round = 0;
  start = 0;
  reveal = 0;
  get age() {
    return this.frame - this.start;
  }
  get puzzle() {
    return this.shafts[this.round];
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.plans[i];
    if (p.locked || this.reveal) return idle;
    const w = this.puzzle;
    if (q.round !== this.round) {
      q.round = this.round;
      q.target = -1;
      const clever = r() < [0.5, 0.35, 0.28, 0.16][level] + this.round * 0.025;
      q.intended = clever ? [0.99, 0.79, 0.54, 0.29][level] * (0.77 + r() * 0.24) : 0;
      q.start = 32 + Math.floor(24 * r());
      const think = [17, 14, 11, 8][level] * w.swaps.length;
      q.choose = q.start + Math.floor(clever ? TRACE_DELAY + q.intended * w.guide : think + 21 * r());
      q.cut = Math.min(q.choose + 21 + Math.ceil(r() * 14), w.timeout - 7);
    }
    if (this.age >= q.choose && q.target < 0) {
      // Only the part already illuminated by a held button is certain.
      const known = Math.floor(w.swaps.length * p.hint);
      let at = w.tops[i];
      for (const [j, rung] of w.swaps.entries()) {
        const next = trace(at, [rung]);
        if (j < known || r() > [0.21, 0.085, 0.057, 0.021][level]) at = next;
        else if (at === next && r() < 0.37) at = rung;
      }
      q.target = at;
    }
    let move = 0;
    if (q.target >= 0 && q.target !== p.choice && this.age % 5 === 0) {
      move = p.choice < 0 ? (q.target > w.count / 2 ? -1 : 1) : Math.sign(q.target - p.choice);
    }
    const begin = q.intended ? q.start : q.cut - 4;
    return axis(move, 0, this.age >= begin && this.age < q.cut);
  }
  protected play() {
    const w = this.puzzle;
    if (this.reveal) {
      if (this.frame - this.reveal >= REWIND) {
        if (this.round === SHAFTS - 1) return true;
        this.round++;
        this.start = this.frame;
        this.reveal = 0;
        for (const p of this.people) {
          p.choice = -1;
          p.locked = p.reward = p.hold = p.hint = 0;
          p.warn = -100;
        }
      }
      return false;
    }
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.locked) continue;
      if (k.choice) {
        p.choice = p.choice < 0 ? (k.choice > 0 ? 0 : w.count - 1) : clamp(p.choice + k.choice, 0, w.count - 1);
      }
      if (k.tap) p.hold = 1;
      else if (p.hold && k.a) p.hold++;
      p.hint = Math.max(p.hint, clamp((p.hold - TRACE_DELAY) / w.guide));
      if (k.release && p.hold) {
        p.hold = 0;
        if (p.choice < 0) {
          p.warn = this.frame;
          continue;
        }
        p.locked = this.frame;
        this.fx('guard', i, p.x, 1.91, p.y + 0.68);
      }
    }
    if (this.age >= w.timeout || this.active.every((i) => this.people[i].locked)) {
      this.reveal = this.frame;
      for (const i of this.active) {
        const p = this.people[i],
          correct = p.locked && p.choice === w.answers[i];
        if (correct) {
          p.level++;
          if (!p.hint) p.unassisted++;
          p.reward =
            360 + Math.floor((w.timeout - p.locked + this.start) * 0.17) - Math.round(TRACE_COST * p.hint);
        } else {
          p.falls++;
          p.reward = 0;
        }
        p.score += p.reward;
        this.fx(correct ? 'boost' : 'caught', i, p.x, 1.36, p.y + 1.2);
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[a].falls - this.people[b].falls;
  }
  protected status(i: number) {
    return this.round + 1 + ' / ' + SHAFTS + ' 階　' + this.people[i].score + '点';
  }
}
