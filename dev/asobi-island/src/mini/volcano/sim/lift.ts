import { Volcano, axis, action, idle, seats, clamp } from './base';

export const SHAFTS = 5;
export const REWIND = 92;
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
    const count = n < 2 ? 3 : n < 4 ? 4 : 5;
    const top = Math.floor(this.random() * count);
    const swaps: number[] = [];
    let end = top;
    for (let row = 0; row < 3 + n; row++) {
      const guide = end === 0 ? 0 : end === count - 1 ? count - 2 : end - Number(this.random() < 0.5);
      let next = row === 0 || this.random() < 0.61 ? guide : Math.floor(this.random() * (count - 1));
      if (swaps[row - 1] === next) next = (next + 1) % (count - 1);
      end = trace(end, [next]);
      swaps.push(next);
    }
    return { count, top, swaps, answer: end, timeout: 256 + n * 19 };
  });
  readonly people = seats.map((i) => ({
    ...stand(this.enabled.slice(0, i).filter(Boolean).length, this.active.length),
    choice: 1,
    locked: 0,
    level: 0,
    falls: 0,
    reward: 0,
    score: 0,
  }));
  private readonly plans = seats.map(() => ({ n: -1, ready: 0, target: 0, lock: 0 }));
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
    if (q.n !== this.round) {
      q.n = this.round;
      q.target = w.top;
      let checks = 0;
      for (const crossing of w.swaps) {
        const next = trace(q.target, [crossing]);
        if (next !== q.target) {
          if (r() > [0.37, 0.234, 0.124, 0.043][level]) q.target = next;
          checks++;
        } else if (r() < [0.15, 0.095, 0.049, 0.012][level]) {
          q.target = crossing + Number(r() < 0.5);
        }
      }
      q.ready = Math.round(19 + checks * (10 - level) + w.swaps.length * [19, 15, 12, 9][level] + r() * 37);
      q.lock = Math.min(w.timeout - 5, q.ready + 22 + Math.floor(26 * r()));
    }
    if (this.age >= q.lock) return action();
    if (this.age >= q.ready && this.age % 5 === 0 && p.choice !== q.target)
      return axis(Math.sign(q.target - p.choice));
    return idle;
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
          p.choice = Math.floor(this.puzzle.count / 2);
          p.locked = p.reward = 0;
        }
      }
      return false;
    }
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.locked) continue;
      p.choice = clamp(p.choice + k.choice, 0, w.count - 1);
      if (k.tap) {
        p.locked = this.frame;
        this.fx('guard', i, p.x, 1.91, p.y + 0.68);
      }
    }
    if (this.age >= w.timeout || this.active.every((i) => this.people[i].locked)) {
      this.reveal = this.frame;
      for (const i of this.active) {
        const p = this.people[i],
          correct = p.locked && p.choice === w.answer;
        if (correct) {
          p.level++;
          p.reward = 360 + Math.floor((w.timeout - p.locked + this.start) * 0.61);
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
