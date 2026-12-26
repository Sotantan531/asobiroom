import { Volcano, axis, action, idle, seats, error, clamp } from './base';
export const ATTACKS = 16;
export const PREVIEW = 84;
export const RECOVER = 39;
export const BASIN = 3.84;
export const COUNTER = 32;
export const STAR_REWARD = 91;
export class Guardian extends Volcano {
  readonly duration = 26;
  readonly pattern = Array.from({ length: ATTACKS }, (_, j) => {
    const n = j + 1;
    const lane = Math.floor(this.random() * 3) - 1;
    return {
      frame: Math.round(45 + 113 * n - n * n * 1.29),
      lane,
      star: lane !== 0 ? 0 : this.random() > 0.5 ? 1 : -1,
    };
  });
  readonly people = seats.map((i) => ({
    x: (this.enabled.slice(0, i).filter(Boolean).length - (this.active.length - 1) * 0.5) * BASIN,
    next: 0,
    direction: 0,
    raised: -100,
    score: 0,
    hits: 0,
    streak: 0,
    perfect: 0,
    stamp: -100,
    parry: 0,
    star: 0,
    sent: -100,
    counter: false,
    recalled: false,
    stars: 0,
    lastLane: 0,
  }));
  protected repeat = 0;
  private readonly plan = seats.map(() => ({ n: -1, move: 0, raise: 0, lane: 0, deflect: -1, dir: 0 }));
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      q = this.plan[i],
      shot = this.pattern[p.next];
    if (p.counter) {
      if (q.n === p.next - 1) {
        q.n = -2;
        q.dir = (p.star - p.lastLane) * (r() < [0.3, 0.17, 0.07, 0.02][level] ? -1 : 1);
        q.deflect = p.stamp + Math.round([39, 31, 24, 18][level] * (0.64 + 0.73 * r()));
      }
      return this.frame === q.deflect ? axis(q.dir) : idle;
    }
    if (!shot || shot.frame - this.frame > PREVIEW) return idle;
    if (p.next !== q.n) {
      q.n = p.next;
      q.lane = r() < [0.24, 0.16, 0.063, 0.012][level] ? (shot.lane === 1 ? 0 : shot.lane + 1) : shot.lane;
      q.move = shot.frame - [30, 40, 51, 65][level] + Math.floor(12 * r());
      q.raise = shot.frame - Math.round(13 + error(r) * [25, 18, 12, 7][level]);
    }
    if (this.frame === q.raise) return action();
    if (this.frame >= q.move && this.frame % 5 === 0 && p.direction !== q.lane)
      return axis(Math.sign(q.lane - p.direction));
    return idle;
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i],
        shot = this.pattern[p.next];
      if (p.counter) {
        if (this.frame - p.stamp > COUNTER) p.counter = false;
        else {
          if (k.choice) {
            p.counter = false;
            p.sent = this.frame;
            p.direction = clamp(p.direction + k.choice, -1, 1);
            p.recalled = p.direction === p.star;
            if (p.recalled) {
              p.stars++;
              p.score += STAR_REWARD;
              this.fx('coin', i, p.x + p.star * 1.18, 2.81, 1.04);
            } else this.fx('guard', i, p.x, 1.25, 1.19);
          }
          continue;
        }
      }
      if (!shot) continue;
      if (this.frame - p.raised > 24) p.direction = clamp(p.direction + k.choice, -1, 1);
      if (k.tap && this.frame - p.raised >= RECOVER) {
        p.raised = this.frame;
        this.fx('guard', i, p.x, 1.25, 1.13);
      }
      if (this.frame < shot.frame) continue;
      const age = this.frame - p.raised,
        mismatch = Math.abs(age - 13);
      p.next++;
      p.stamp = this.frame;
      if (p.direction === shot.lane && age >= 3 && age <= 24) {
        p.counter = true;
        p.star = shot.star;
        p.lastLane = shot.lane;
        p.streak++;
        p.parry = mismatch <= 4 ? 2 : 1;
        p.perfect += Number(p.parry === 2);
        p.score += 81 + Math.min(24, p.streak * 4) + (p.parry === 2 ? 31 : 0) + 11 - mismatch;
        this.fx(p.parry === 2 ? 'coin' : 'block', i, p.x + p.direction * 0.74, 1.14, 0.97);
      } else {
        p.streak = 0;
        p.parry = 0;
        p.hits++;
        this.fx('trip', i, p.x, -0.72, 0.84);
      }
    }
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return p[a].hits - p[b].hits || p[b].perfect - p[a].perfect;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.next - p.hits + ' / ' + ATTACKS + ' 防御　' + p.score + '点';
  }
}
