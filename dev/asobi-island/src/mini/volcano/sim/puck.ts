import { Volcano, seats, idle, axis, clamp, DT, error } from './base';

export const BORDER = 4.88,
  GOAL = 2.57,
  RADIUS = 0.291,
  PAD = 0.51,
  RAIL_Y = 3.89;
export const RALLY = 3,
  GOAL_SCORE = 260;
const r = Math.SQRT1_2;
// Diamond geometry lets every defender move to the right of the screen with
// the right control, including north- and south-facing goalkeepers.
export const boards = [
  [-r, r],
  [r, -r],
  [r, r],
  [-r, -r],
].map(([x, z]) => ({
  x,
  z,
  u: Math.abs(z),
  v: -x * Math.sign(z),
}));
type Rail = (typeof boards)[number];
export const atX = (q: Rail, h: number, u = 0) => q.x * h + q.u * u;
export const atZ = (q: Rail, h: number, u = 0) => q.z * h + q.v * u;
const outward = (q: Rail, x: number, z: number) => q.x * x + q.z * z;
const side = (q: Rail, x: number, z: number) => q.u * x + q.v * z;
export const extension = (age: number) => (age >= 14 || age < 0 ? 0 : 0.602 * Math.sin((age * Math.PI) / 14));

export class Puck extends Volcano {
  readonly duration = 35;
  readonly people = seats.map((i) => {
    const n = this.active.indexOf(i),
      corner = this.active.length === 2 ? n : this.active.length === 3 ? (n + (this.seed % 4) + 4) % 4 : n;
    return {
      corner: Math.max(0, corner),
      u: 0,
      speed: 0,
      last: -96,
      cool: 0,
      smashes: 0,
      saved: 0,
      goals: 0,
      doubles: 0,
      conceded: 0,
      score: 0,
      contact: -88,
    };
  });
  readonly guards = boards.map((_b, k) => this.active.find((i) => this.people[i].corner === k) ?? -1);
  readonly puck = { x: 0, z: 0, vx: 0, vz: 0, last: -1, previous: -1 };
  private readonly plans = seats.map(() => ({ next: 0, to: 0, strike: 0 }));
  start = 56;
  serve = 0;
  winner = -1;
  loser = -1;
  lastGoal = -199;
  rally = 0;
  goldAt = -200;
  goldGoal = false;
  get golden() {
    return this.rally >= RALLY;
  }
  get waiting() {
    return this.frame < this.start;
  }
  shoots(i: number) {
    return extension(this.frame - this.people[i].last);
  }
  protected cpu(i: number, l: number, random: () => number) {
    const a = this.plans[i],
      p = this.people[i],
      q = boards[p.corner],
      b = this.puck;
    if (this.waiting) return idle;
    if (a.next <= this.frame) {
      const h = outward(q, b.x, b.z),
        u = side(q, b.x, b.z),
        speed = outward(q, b.vx, b.vz);
      const before = (RAIL_Y - h - PAD * 0.89) / Math.max(0.001, speed);
      if (speed > 0.01 && before > -0.04 && before < [0.47, 0.765, 0.943, 1.33][l]) {
        const drift = before * side(q, b.vx, b.vz);
        a.to = clamp(u + drift + error(random) * [1.61, 1.02, 0.61, 0.33][l], -2.45, 2.45);
        // Trail a softer return while chasing a lead. A golden finish
        // merits a harder, angled hit toward the far side of the goal.
        const hot = this.rally >= RALLY - 1;
        const chase = !hot && this.order[0] !== i;
        if (hot && l > 1) {
          const toward = side(q, b.vx, b.vz);
          a.to = clamp(a.to - (toward > 0 ? 0.169 : -0.169), -2.45, 2.45);
        }
        const odds = [0.24, 0.51, 0.74, 0.93][l] * (hot ? 1.27 : chase ? 0.49 : 0.86);
        a.strike = before < 0.246 && random() < odds ? this.frame : 0;
      } else {
        a.to = u * 0.22;
        a.strike = 0;
      }
      a.next = this.frame + [16, 10, 7, 4][l] + Math.floor(5 * random());
    }
    return axis(clamp(3.21 * (a.to - p.u - p.speed * 0.054), -1, 1), 0, a.strike === this.frame);
  }
  private fire() {
    const b = this.puck,
      i = this.active[this.serve++ % this.active.length];
    const q = boards[this.people[i].corner];
    const aim = (this.random() - 0.5) * 0.81;
    const speed = 6.21 + this.random() * 1.43;
    b.vx = atX(q, 1, aim) * speed;
    b.vz = atZ(q, 1, aim) * speed;
    this.fx('boost', i, 0, 0, 0.29);
  }
  private goal(i: number) {
    const b = this.puck;
    const winner = b.last === i ? b.previous : b.last;
    this.loser = i;
    this.winner = winner;
    this.people[i].conceded++;
    this.goldGoal = this.golden;
    this.rally = 0;
    this.lastGoal = this.frame;
    this.start = this.frame + 51;
    if (winner >= 0 && winner !== i) {
      const p = this.people[winner];
      p.goals++;
      if (this.goldGoal) p.doubles++;
      p.score += GOAL_SCORE * (this.goldGoal ? 2 : 1);
    }
    this.fx('finish', winner, b.x, b.z, 0.69);
    this.fx('caught', i, b.x, b.z, 0.19);
    b.x = b.z = b.vx = b.vz = 0;
    b.last = b.previous = -1;
  }
  private advance(dt: number) {
    const b = this.puck;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    for (const i of this.active) {
      const p = this.people[i],
        q = boards[p.corner];
      const h = RAIL_Y - this.shoots(i);
      const x = atX(q, h, p.u),
        z = atZ(q, h, p.u);
      const dx = b.x - x,
        dz = b.z - z,
        d = Math.hypot(dx, dz);
      if (d > RADIUS + PAD || this.frame - p.contact <= 6) continue;
      const boosted = this.frame - p.last <= 13;
      const fraction = side(q, dx, dz) / (RADIUS + PAD);
      const lateral = clamp(
        0.81 * fraction + 0.032 * p.speed + (0.11 * side(q, b.vx, b.vz)) / 8,
        -0.924,
        0.924,
      );
      const speed = clamp(Math.hypot(b.vx, b.vz) * (boosted ? 1.42 : 1.035), 6.81, 15.7);
      const normal = -Math.sqrt(1 - lateral * lateral);
      b.vx = atX(q, normal, lateral) * speed;
      b.vz = atZ(q, normal, lateral) * speed;
      b.x = atX(q, h - 0.813, p.u + 0.345 * fraction);
      b.z = atZ(q, h - 0.813, p.u + 0.345 * fraction);
      p.contact = this.frame;
      p.saved++;
      p.score += boosted ? 31 : 21;
      if (boosted) p.smashes++;
      if (b.last !== i) {
        b.previous = b.last;
        b.last = i;
        this.rally++;
        if (this.rally === RALLY) {
          this.goldAt = this.frame;
          this.fx('boost', i, x, z, 0.43);
        }
      }
      this.fx(boosted ? 'push' : 'block', i, x, z, 0.27);
    }
    for (const [k, q] of boards.entries()) {
      const h = outward(q, b.x, b.z),
        edge = BORDER - RADIUS;
      const speed = outward(q, b.vx, b.vz);
      if (h <= edge || speed <= 0) continue;
      const offset = side(q, b.x, b.z),
        i = this.guards[k];
      if (i >= 0 && Math.abs(offset) < GOAL - RADIUS * 0.43) {
        this.goal(i);
        return;
      }
      b.x -= q.x * (h - edge);
      b.z -= q.z * (h - edge);
      b.vx -= 2 * q.x * speed;
      b.vz -= 2 * q.z * speed;
      this.fx('guard', -1, b.x, b.z, 0.17);
    }
  }
  protected play() {
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.cool) p.cool--;
      const speed = k.x * 8.25;
      p.speed += clamp(speed - p.speed, -1.52, 1.52);
      p.u = clamp(p.u + p.speed * DT, -GOAL + 0.09, GOAL - 0.09);
      if (k.tap && !p.cool) {
        p.last = this.frame;
        p.cool = 39;
        const q = boards[p.corner];
        this.fx('charge', i, atX(q, RAIL_Y, p.u), atZ(q, RAIL_Y, p.u), 0.16);
      }
    }
    if (this.frame === this.start) this.fire();
    if (!this.waiting) this.advance(DT * 0.5);
    if (!this.waiting) this.advance(DT * 0.5);
    return false;
  }
  protected points(i: number) {
    return this.people[i].score;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people[a],
      q = this.people[b];
    return q.goals - p.goals || p.conceded - q.conceded;
  }
  protected status(i: number) {
    const p = this.people[i];
    return p.score + '点　' + p.goals + 'ゴール';
  }
}
