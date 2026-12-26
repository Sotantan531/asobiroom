import { Volcano, axis, action, idle, seats, clamp } from './base';

export const TRUCKS = 12;
export const ORES = [0xff3131, 0xffc215, 0x26dcff, 0xca62ff];
export const side = (goal: number) => (goal < 2 ? 0 : 2);
export const preferred = (goal: number, index: number) =>
  index === 1 ? (goal < 2 ? -1 : 1) : goal % 2 ? 1 : -1;
export class Sorting extends Volcano {
  readonly duration = 32;
  readonly jobs: { start: number; fork: number; split: number; end: number; target: number }[] = [];
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 5.12,
    selected: 1,
    switches: [1, -1, 1],
    changed: [0, 0, 0],
    first: -1,
    destination: -1,
    reward: 0,
    score: 0,
    combo: 0,
    saved: 0,
    bonus: 0,
    last: -110,
  }));
  private readonly reaction = seats.map(() => 0);
  n = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    let start = 0,
      last = -1;
    for (let j = 0; j < TRUCKS; j++) {
      let target = Math.floor(this.random() * 4);
      if (target === last) target = (target + 1 + Math.floor(this.random() * 3)) % 4;
      const fork = start + 76 - j * 2,
        split = fork + 43 - j,
        end = split + 28;
      this.jobs.push({ start, fork, split, end, target });
      last = target;
      start = end + 19;
    }
  }
  get job() {
    return this.jobs[this.n];
  }
  protected cpu(i: number, l: number, r: () => number) {
    const p = this.people[i],
      w = this.job;
    if (this.frame < this.reaction[i] || p.destination >= 0 || this.frame - w.start < [31, 24, 16, 11][l])
      return idle;
    const need = side(w.target);
    if (p.first >= 0 && p.first !== need) return idle;
    const first = p.first < 0 && p.switches[1] !== preferred(w.target, 1);
    const index = first ? 1 : need;
    if (!first && p.switches[index] === preferred(w.target, index)) return idle;
    this.reaction[i] = this.frame + [23, 17, 13, 9][l] + Math.floor(9 * r());
    const error = r() < [0.26, 0.16, 0.083, 0.024][l];
    if (error) return r() > 0.5 ? action() : axis(r() < 0.5 ? -1 : 1);
    return p.selected === index ? action() : axis(Math.sign(index - p.selected));
  }
  protected play() {
    const w = this.job;
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      p.selected = clamp(p.selected + k.choice, 0, 2);
      if (k.tap) {
        p.switches[p.selected] *= -1;
        p.changed[p.selected] = this.frame;
        this.fx('guard', i, p.x + (p.selected - 1) * 1.21, p.selected === 1 ? -2.33 : 0.36, 0.49);
      }
      if (this.frame === w.fork) {
        p.first = p.switches[1] === 1 ? 2 : 0;
        p.bonus = w.fork - Math.max(w.start, p.changed[1]);
      }
      if (this.frame === w.split) {
        p.destination = p.first + Number(p.switches[p.first] === 1);
        p.bonus += w.split - Math.max(w.start, p.changed[p.first]);
      }
      if (this.frame === w.end) {
        const ok = p.destination === w.target;
        p.combo = ok ? p.combo + 1 : 0;
        if (ok) p.saved++;
        p.reward = ok ? 144 + Math.min(64, p.combo * 8) + Math.round(p.bonus * 0.541) : 0;
        p.score += p.reward;
        p.last = this.frame;
        this.fx(ok ? 'coin' : 'caught', i, p.x + (p.destination - 1.5) * 1.13, 2.58, 0.73);
      }
    }
    if (this.frame >= w.end + 19) {
      if (this.n === TRUCKS - 1) return true;
      this.n++;
      for (const p of this.people) {
        p.first = p.destination = -1;
        p.bonus = 0;
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    return this.people[b].saved - this.people[a].saved;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.saved + '台　' + p.score + '点';
  }
}
