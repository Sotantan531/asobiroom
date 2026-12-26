import { Volcano, seats, idle, axis } from './base';

export const W = 15,
  H = 11;
export const row = (n: number) => Math.floor(n / W),
  col = (n: number) => n % W;
export const X = (n: number) => col(n) - (W - 1) / 2,
  Z = (n: number) => row(n) - (H - 1) / 2;
export const LOOSE_TIME = 238;
const dirs = [1, W, -1, -W];
const distance = (a: number, b: number) => Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b));
const adjacent = (a: number, b: number) => b >= 0 && b < W * H && distance(a, b) === 1;
const start = (n: number) => [W * 2 + 2, W * 2 + 12, W * 8 + 12, W * 8 + 2][n];
interface Heat {
  at: number;
  until: number;
}
export class Train extends Volcano {
  readonly duration = 31;
  readonly people = seats.map((i) => {
    const n = this.active.indexOf(i),
      k = Math.max(0, Math.floor((n * 4) / this.active.length));
    const head = start(k),
      dir = [1, -1, -1, 1][k];
    return {
      head,
      dir,
      turn: dir,
      tail: [] as number[],
      previous: head,
      before: [] as number[],
      best: 0,
      total: 0,
      salvaged: 0,
      hooked: -200,
      crash: 0,
      back: 0,
      ticks: 14,
      period: 14,
    };
  });
  readonly carts = new Set<number>();
  readonly loose = new Map<number, { owner: number; until: number }>();
  readonly hot = new Map<number, Heat>();
  private readonly plan = seats.map(() => ({ beat: -1, dir: 1, turbo: false }));
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    this.restock();
  }
  blocked(n: number) {
    return this.active.some((i) => {
      const p = this.people[i];
      return !p.back && (p.head === n || p.tail.includes(n));
    });
  }
  private empty() {
    const j = Math.floor(this.random() * W * H);
    for (let k = 0; k < W * H; k++) {
      const n = (k * 17 + j) % (W * H);
      if (!this.carts.has(n) && !this.loose.has(n) && !this.hot.has(n) && !this.blocked(n)) return n;
    }
    return -1;
  }
  private restock() {
    while (this.carts.size < 7) {
      const next = this.empty();
      if (next < 0) break;
      this.carts.add(next);
    }
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.plan[i];
    if (p.back) return idle;
    const beat = this.frame + p.ticks;
    if (beat !== q.beat) {
      q.beat = beat;
      q.turbo = r() < [0.08, 0.29, 0.58, 0.88][level];
      let best = -Infinity;
      for (const d of dirs) {
        if (d === -p.dir) continue;
        const n = p.head + d;
        const hazard = !adjacent(p.head, n) || this.hot.has(n) || this.blocked(n);
        let value = r() * [4.36, 2.6, 1.74, 1.16][level];
        if (hazard && r() > [0.11, 0.046, 0.012, 0.001][level]) value -= 120;
        let closest = 80;
        for (const c of this.carts) closest = Math.min(closest, distance(n, c));
        for (const [cell, car] of this.loose) {
          const d = distance(n, cell);
          if (d * 10 + p.ticks < car.until - this.frame) closest = Math.min(closest, d - level * 0.29);
        }
        value -= closest;
        if (this.loose.has(n)) value += 2.38 + level * 0.21;
        if (this.carts.has(n)) value += 2.26;
        if (level > 0) {
          let exits = 0;
          for (const e of dirs) if (adjacent(n, n + e) && !this.blocked(n + e) && !this.hot.has(n + e)) exits++;
          value += Math.min(2, exits) * 0.248;
          if (!exits) value -= 32;
          if (
            level > 1 &&
            this.active.some((j) => j !== i && !this.people[j].back && distance(n, this.people[j].head) === 1)
          )
            value -= 1.65;
        }
        if (value > best) {
          best = value;
          q.dir = d;
        }
      }
    }
    return axis(Math.abs(q.dir) === 1 ? q.dir : 0, Math.abs(q.dir) === W ? Math.sign(q.dir) : 0, q.turbo);
  }
  private fail(i: number) {
    const p = this.people[i];
    p.back = 58;
    p.crash++;
    // The lead wagon breaks on impact. Up to four following cars survive.
    // They occupy their old cells until recovered or melted by the heat.
    for (const n of p.tail.slice(1, 5)) {
      if (!this.carts.has(n) && !this.hot.has(n))
        this.loose.set(n, { owner: i, until: this.frame + LOOSE_TIME });
    }
    p.tail = [];
    p.before = [];
    p.ticks = 15;
    this.fx('derail', i, X(p.head), Z(p.head), 0.4);
  }
  protected play() {
    for (const [cell, car] of this.loose) if (car.until <= this.frame) this.loose.delete(cell);
    if (this.frame % 47 === 0) {
      const n = this.empty();
      if (n >= 0) this.hot.set(n, { at: this.frame + 48, until: this.frame + 289 });
    }
    for (const [n, h] of this.hot) if (h.until <= this.frame) this.hot.delete(n);
    const returning: number[] = [];
    const moves = new Map<number, number>(),
      failed = new Set<number>();
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.back) {
        if (p.back === 1) returning.push(i);
        else p.back--;
        continue;
      }
      const turn = Math.abs(k.x) > Math.abs(k.y) ? Math.sign(k.x) : Math.sign(k.y) * W;
      if (turn && turn !== -p.dir && Math.hypot(k.x, k.y) > 0.23) p.turn = turn;
      const heat = this.hot.get(p.head);
      if (heat && this.frame >= heat.at) failed.add(i);
      if (--p.ticks > 0) continue;
      const n = p.head + p.turn,
        h = this.hot.get(n);
      moves.set(i, n);
      if (!adjacent(p.head, n) || this.blocked(n) || (h && this.frame >= h.at)) failed.add(i);
    }
    for (const [i, n] of moves) for (const [j, o] of moves) if (i !== j && n === o) failed.add(i);
    for (const i of this.active) {
      const p = this.people[i];
      if (failed.has(i)) {
        this.fail(i);
        continue;
      }
      const n = moves.get(i);
      if (n === undefined) continue;
      p.previous = p.head;
      p.before = p.tail.slice();
      p.dir = p.turn;
      p.tail.unshift(p.head);
      p.head = n;
      p.period = p.ticks = this.keys[i].a ? 8 : 13;
      const rescued = this.loose.delete(n);
      if (rescued || this.carts.delete(n)) {
        p.best = Math.max(p.best, p.tail.length);
        // Recovery restores length, never a second collection credit.
        if (rescued) {
          p.salvaged++;
          p.hooked = this.frame;
        } else p.total++;
        this.fx(rescued ? 'boost' : 'coin', i, X(n), Z(n), 0.32);
      } else p.tail.pop();
    }
    // Respawns see the final occupancy of this tick, never a partially moved grid.
    for (const i of returning) {
      const n = this.empty();
      if (n < 0) break;
      const p = this.people[i];
      p.previous = p.head = n;
      p.dir = p.turn = col(n) < W / 2 ? 1 : -1;
      p.period = p.ticks = 17;
      p.back = 0;
    }
    this.restock();
    return false;
  }
  protected points(i: number) {
    const p = this.people[i];
    return 1000 * p.best + Math.min(999, p.total * 7 + p.tail.length);
  }
  protected tiebreak(a: number, b: number) {
    return this.people[a].crash - this.people[b].crash;
  }
  protected status(i: number) {
    return '最長 ' + this.people[i].best + '両';
  }
}
