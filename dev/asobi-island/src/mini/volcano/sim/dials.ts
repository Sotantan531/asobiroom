import { Volcano, seats, action, axis, idle } from './base';

export const DIALS = 3;
export const OPEN = 68;
export const KEY_POINTS = [126, 234, 438];
export const DETENT = 8;
export const rings = ['外', '中', '内'];
export interface Lock {
  size: number;
  count: number;
  signs: number[];
  minimum: number;
  start: number[];
}

// Signed shortest turn from the current detent to the engraved top mark.
export function correct(index: number, size: number) {
  const a = ((index % size) + size) % size;
  return a > size / 2 ? size - a : -a;
}
// Turning the outside wheels also meshes with the wheel one level inward,
// never the other way around. Forward substitution gives an exact minimum
// number of turns on this modular, lower-triangular set of linked dials.
export function solve(key: Lock, index: number[]) {
  const plan: number[] = [];
  for (let j = 0; j < key.count; j++) {
    const induced = j ? plan[j - 1] * key.signs[j - 1] : 0;
    plan.push(correct(index[j] + induced, key.size));
  }
  return plan;
}
const count = (n: number[]) => n.reduce((sum, x) => sum + Math.abs(x), 0);

export class Dials extends Volcano {
  readonly duration = 42;
  readonly trials = Array.from({ length: DIALS }, (_, j) => {
    const size = j === 2 ? 8 : 6;
    const moves = j === 0 ? [2, 1] : j === 1 ? [2, 3, 1] : [3, 2, 4];
    const n = moves.length;
    const signs = Array.from({ length: n - 1 }, (_, k) => (j === 0 || (j === 1 && k === 1) ? -1 : 1));
    // Reflected starts give every seat the exact same number of turns.
    const direction = this.random() > 0.5 ? 1 : -1;
    const a = Math.floor(this.random() * n);
    return seats.map((i) => {
      const inverse = moves.map(
        (_, k) => moves[(k + a) % n] * direction * ((this.initiative[i] + k) % 2 ? 1 : -1),
      );
      const start = inverse.map((v, k) => v + (k ? inverse[k - 1] * signs[k - 1] : 0));
      return { size, count: n, signs, minimum: count(moves), start };
    });
  });
  readonly people = seats.map((i) => ({
    trial: 0,
    solved: 0,
    clear: 0,
    finished: 0,
    turns: 0,
    spins: 0,
    keys: 0,
    gold: 0,
    prize: 0,
    chance: true,
    choice: 0,
    last: 0,
    ready: 0,
    queue: 0,
    queuedRing: 0,
    down: 0,
    best: 0,
    previous: [0, 0, 0],
    index: [...this.trials[0][i].start],
  }));
  private readonly next = seats.map(() => 53);
  lock(i: number) {
    return this.trials[this.people[i].trial][i];
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i];
    if (p.clear || this.frame < this.next[i] || this.frame < p.ready) return idle;
    const w = this.lock(i);
    const goal = p.index.findIndex((n) => correct(n, w.size) !== 0);
    // A short pause to check the direction can be worth more than speed,
    // especially when a difficult golden key can erase a rival's lead.
    const deliberate = p.chance && r() < [0.12, 0.27, 0.49, 0.73][level] + p.trial * 0.073;
    const mistake = r() < [0.28, 0.157, 0.078, 0.028][level] * (deliberate ? 0.42 : 1);
    const d = p.choice - goal;
    const reaction = [38, 32, 25, 21][level] + (deliberate ? 6 : 0);
    this.next[i] = this.frame + Math.round((d ? 0.76 : 1) * reaction * (0.67 + r() * 0.72));
    if (d && !mistake) return axis(-Math.sign(d));
    const step = correct(p.index[p.choice], w.size);
    const spin = mistake ? -Math.sign(step) : Math.sign(step);
    return action(spin >= 0, spin < 0);
  }
  private rotate(i: number, by: number) {
    const p = this.people[i],
      w = this.lock(i);
    p.previous = p.index.slice();
    const joint = p.queuedRing;
    p.index[joint] += by;
    if (joint + 1 < w.count) p.index[joint + 1] += w.signs[joint] * by;
    p.turns++;
    p.spins++;
    p.last = this.frame;
    p.ready = this.frame + DETENT;
    const left = count(solve(w, p.index));
    p.chance = p.spins + left === w.minimum;
    p.best = Math.max(p.best, Math.max(0, w.minimum - left));
    this.fx('guard', i, 0, 0);
    if (!left) {
      p.solved++;
      if (p.chance) {
        p.keys++;
        p.prize = KEY_POINTS[p.trial];
        p.gold += p.prize;
      }
      p.clear = this.frame;
      if (p.solved === DIALS) p.finished = this.frame;
    }
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i],
        w = this.lock(i);
      if (p.clear) {
        if (this.frame - p.clear === DETENT) this.fx(p.finished ? 'finish' : 'coin', i, 0, 0);
        if (this.frame - p.clear >= OPEN && !p.finished) {
          p.trial++;
          p.clear = 0;
          p.chance = true;
          p.spins = p.prize = 0;
          p.choice = p.queue = p.best = p.down = p.last = 0;
          p.index = this.lock(i).start.slice();
          this.next[i] = this.frame + 46;
        }
        continue;
      }
      p.choice = Math.max(0, Math.min(w.count - 1, p.choice + k.choice));
      const spin = Number(k.a) - Number(k.b);
      if (!spin) p.down = 0;
      else if (k.tap || k.alt) p.down = 1;
      else if (p.down > 0) p.down++;
      if (spin && (p.down === 1 || (p.down >= 20 && (p.down - 20) % 13 === 0))) {
        p.queue = spin;
        p.queuedRing = p.choice;
      }
      if (p.queue && this.frame >= p.ready) {
        this.rotate(i, p.queue);
        p.queue = 0;
      }
    }
    return this.active.every((i) => this.people[i].finished && this.frame - this.people[i].finished >= OPEN);
  }
  protected points(i: number) {
    const p = this.people[i];
    const extra = p.finished
      ? Math.max(0, this.duration * 60 - p.finished)
      : p.clear
        ? 0
        : Math.floor((780 * p.best) / this.lock(i).minimum);
    return 1200 * p.solved + extra + p.gold;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people[a],
      q = this.people[b];
    return q.solved - p.solved || p.turns - q.turns;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.finished ? '開門！ 金の鍵 ' + p.keys + '個' : '第 ' + (1 + p.trial) + ' の扉　' + p.spins + '手';
  }
}
