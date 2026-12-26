import { Volcano, axis, action, idle, seats, clamp } from './base';

export const TRUCKS = 12,
  PAIR_REWARD = 189;
export const ORES = [0xff3131, 0xffc215, 0x26dcff, 0xca62ff];
export const side = (goal: number) => (goal < 2 ? 0 : 2);
export const preferred = (goal: number, index: number) =>
  index === 1 ? (goal < 2 ? -1 : 1) : goal % 2 ? 1 : -1;

export interface Job {
  start: number;
  fork: number;
  split: number;
  end: number;
  target: number;
  pair: 'lead' | 'follow' | 'solo';
}
const truck = () => ({ first: -1, destination: -1, bonus: 0 });
export class Sorting extends Volcano {
  readonly duration = 32;
  readonly jobs: Job[] = [];
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * 5.12,
    selected: 1,
    switches: [1, -1, 1],
    changed: [0, 0, 0],
    ...truck(),
    trailing: truck(),
    reward: 0,
    score: 0,
    combo: 0,
    saved: 0,
    last: -110,
    firstArrived: false,
    pairs: 0,
    linked: false,
  }));
  private readonly reaction = seats.map(() => 0);
  n = 0;
  constructor(seed: number, active?: readonly number[]) {
    super(seed, active);
    let start = 0,
      last = -1;
    for (let j = 0; j < TRUCKS; j++) {
      const leading = [2, 6, 9].includes(j);
      const pair = leading ? 'lead' : this.jobs[j - 1]?.pair === 'lead' ? 'follow' : 'solo';
      let target = Math.floor(this.random() * 4);
      if (target === last) target = (target + 1 + Math.floor(this.random() * 3)) % 4;
      // The second linked train requires changing the *same outer*
      // junction. The other two pairs need a central change meanwhile.
      if (pair === 'follow') target = j === 7 ? last ^ 1 : last ^ 2 ^ Math.floor(2 * this.random());
      const fork = start + 82 - j * 2,
        split = fork + 49 - j,
        end = split + 29;
      this.jobs.push({ start, fork, split, end, target, pair });
      last = target;
      start = leading ? start + 64 - Math.floor(j * 0.76) : end + 21;
    }
  }
  get job() {
    return this.jobs[this.n];
  }
  get following() {
    const w = this.jobs[this.n + 1];
    return this.job.pair === 'lead' && w && this.frame >= w.start ? w : undefined;
  }
  protected cpu(i: number, l: number, r: () => number) {
    const p = this.people[i];
    if (this.frame < this.reaction[i]) return idle;
    const adjust = (w: Job, car: ReturnType<typeof truck>, trailing: boolean) => {
      if (car.destination >= 0 || this.frame - w.start < [31, 24, 16, 11][l]) return -1;
      const need = side(w.target);
      if (car.first >= 0 && car.first !== need) return -1;
      if (car.first < 0 && p.switches[1] !== preferred(w.target, 1)) {
        if (trailing && p.first < 0) return -1;
        return 1;
      }
      if (trailing && p.destination < 0 && side(this.job.target) === need) return -1;
      return p.switches[need] !== preferred(w.target, need) ? need : -1;
    };
    let index = adjust(this.job, p, false);
    if (index < 0 && this.following) index = adjust(this.following, p.trailing, true);
    if (index < 0) return idle;
    this.reaction[i] = this.frame + [23, 17, 13, 9][l] + Math.floor(9 * r());
    const error = r() < [0.26, 0.16, 0.083, 0.024][l];
    if (error) return r() > 0.5 ? action() : axis(r() < 0.5 ? -1 : 1);
    return p.selected === index ? action() : axis(Math.sign(index - p.selected));
  }
  private route(i: number, car: ReturnType<typeof truck>, w: Job) {
    // Crossing a junction commits this wagon only. A second wagon can
    // already be on the same track with a different decision still open.
    const p = this.people[i];
    if (this.frame === w.fork) {
      car.first = p.switches[1] === 1 ? 2 : 0;
      car.bonus = w.fork - Math.max(w.start, p.changed[1]);
    }
    if (this.frame === w.split) {
      car.destination = car.first + Number(p.switches[car.first] === 1);
      car.bonus += w.split - Math.max(w.start, p.changed[car.first]);
    }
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
      this.route(i, p, w);
      if (this.following) this.route(i, p.trailing, this.following);
      if (this.frame === w.end) {
        const ok = p.destination === w.target;
        p.combo = ok ? p.combo + 1 : 0;
        if (ok) p.saved++;
        p.linked = w.pair === 'follow' && p.firstArrived && ok;
        if (p.linked) p.pairs++;
        p.firstArrived = w.pair === 'lead' && ok;
        p.reward = ok
          ? 144 + Math.min(64, p.combo * 8) + Math.round(p.bonus * 0.541) + (p.linked ? PAIR_REWARD : 0)
          : 0;
        p.score += p.reward;
        p.last = this.frame;
        this.fx(
          ok ? (p.linked ? 'boost' : 'coin') : 'caught',
          i,
          p.x + (p.destination - 1.5) * 1.13,
          2.58,
          0.73,
        );
      }
    }
    if (this.frame >= w.end + (w.pair === 'lead' ? 0 : 21)) {
      if (this.n === TRUCKS - 1) return true;
      this.n++;
      for (const p of this.people) {
        p.first = p.trailing.first;
        p.destination = p.trailing.destination;
        p.bonus = p.trailing.bonus;
        p.trailing = truck();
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
