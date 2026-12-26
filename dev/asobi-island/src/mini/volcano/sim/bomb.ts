import { Body, Volcano, axis, circle, clamp, idle, seats, separate, steer, turn } from './base';
export const PIT = 5.17;
export const REACH = 1.98;
export const SPRINT = 113;
export const FLINT = 0.86,
  FUSE_TIME = 144;
export const posts = [
  { x: -2.44, z: 0.09 },
  { x: 2.44, z: -0.09 },
];
export class Courier extends Body {
  passes = 0;
  safe = 0;
  carried = 0;
  attempt = -70;
}
export class Fuse extends Volcano {
  readonly duration = 30;
  readonly people = circle(this.active, 3.26, (x, z, yaw) => new Courier(x, z, yaw), 0.68);
  readonly times = this.active.length === 2 ? [946] : [489, 458, 438];
  private readonly ai = seats.map(() => ({ next: 0, pass: 0, dx: 0, dz: 0, owner: -1 }));
  owner = this.active[0];
  previous = -1;
  since = 0;
  locked = 31;
  end = this.times[0];
  round = 0;
  start = 0;
  lit = -100;
  detonator = -1;
  get armed() {
    const delay = this.active.length === 2 ? 243 : 67;
    return (
      this.owner >= 0 &&
      this.frame - this.start >= delay &&
      this.lit < this.start &&
      this.remaining > FUSE_TIME + 41
    );
  }
  get remaining() {
    return Math.max(0, this.end - this.frame);
  }
  get alive() {
    return this.active.filter((i) => !this.people[i].lost);
  }
  private clear(x: number, z: number, a: number, b: number) {
    const dx = a - x,
      dz = b - z;
    return posts.every((o) => {
      const u = clamp(((o.x - x) * dx + (o.z - z) * dz) / Math.max(1e-5, dx * dx + dz * dz));
      return Math.hypot(o.x - x - dx * u, o.z - z - dz * u) > 0.68;
    });
  }
  target(i: number, reach = REACH) {
    const p = this.people[i];
    let found = -1,
      best = reach;
    for (const j of this.active) {
      const q = this.people[j];
      if (i === j || q.lost || q.safe) continue;
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < best && this.clear(p.x, p.z, q.x, q.z)) {
        best = d;
        found = j;
      }
    }
    return found;
  }
  protected prepare() {
    if (this.owner < 0 && this.start === this.frame) {
      const live = this.alive;
      this.owner = live.reduce((i, j) => {
        const p = this.people[i],
          q = this.people[j];
        return q.carried < p.carried || (q.carried === p.carried && q.radius < p.radius) ? j : i;
      });
      this.previous = -1;
      this.since = this.frame;
      this.locked = 24;
      this.end = this.frame + this.times[this.round];
      this.fx('warn', this.owner, 0, 0);
    }
  }
  protected cpu(i: number, level: number, r: () => number) {
    const p = this.people[i],
      a = this.ai[i];
    if (p.lost || this.owner < 0) return idle;
    const own = this.owner === i;
    const carrier = this.people[this.owner];
    if (a.owner !== this.owner) {
      a.owner = this.owner;
      a.next = this.frame + Math.round([13, 9, 6, 3][level] * (0.61 + r()));
      a.pass = a.next;
    }
    let sprint = false,
      toss = false;
    if (own && !this.locked && this.frame >= a.pass && this.target(i) >= 0) {
      toss = r() < [0.62, 0.86, 0.93, 1][level];
      a.pass = this.frame + [16, 12, 8, 5][level];
    }
    if (!p.dash && this.frame >= a.next) {
      a.next = this.frame + Math.round([20, 13, 9, 6][level] * (0.68 + r() * 0.57));
      const next = own ? this.target(i, 13) : this.owner;
      const dest = this.people[next] ?? carrier;
      const plan = 0.08 + 0.064 * level;
      const x = dest.x + dest.vx * plan,
        z = dest.z + dest.vz * plan;
      // Only detour through the fuse if the chase can still be completed.
      const detour =
        own &&
        this.armed &&
        Math.hypot(x, z) < 4.39 &&
        p.x * x + p.z * z < 0 &&
        this.clear(p.x, p.z, 0, 0) &&
        r() < [0.1, 0.49, 0.77, 0.97][level];
      const aim = detour ? Math.atan2(-p.x, -p.z) : Math.atan2(x - p.x, z - p.z);
      const d = Math.hypot(x - p.x, z - p.z);
      let merit = -1e9;
      const count = level < 2 ? 10 : 16;
      for (let j = 0; j < count; j++) {
        const ang = aim + (j * turn) / count;
        const dx = Math.sin(ang),
          dz = Math.cos(ang);
        const xx = p.x + dx * 1.43,
          zz = p.z + dz * 1.43;
        const dist = Math.hypot(xx - x, zz - z);
        let val = own ? -dist * 1.61 : dist;
        if (detour) val -= Math.hypot(xx, zz) * 2.6;
        if (!own && this.armed) val -= Math.max(0, 2.64 - Math.hypot(xx, zz)) * (0.63 + 0.38 * level);
        val -= Math.max(0, Math.hypot(xx, zz) - PIT) * (own ? 1.8 : 4.7);
        if (!own) val -= Math.hypot(xx, zz) * 0.18;
        for (const o of posts) {
          val -= Math.max(0, 1.41 - Math.hypot(xx - o.x, zz - o.z)) * 3.8;
        }
        if (!this.clear(p.x, p.z, xx, zz)) val -= 3;
        val += (r() - 0.5) * [2.54, 1.53, 0.81, 0.32][level];
        if (val > merit) {
          merit = val;
          a.dx = dx;
          a.dz = dz;
        }
      }
      if (own && d < 2.72 && d > 0) {
        const u = steer(x - p.x, z - p.z);
        a.dx = u.x;
        a.dz = u.y;
      }
      const keen = own ? d > 2.66 && d < 5.36 : d < 2.64 || (this.remaining < 69 && d < 4.51);
      sprint = !p.cool && keen && r() < [0.28, 0.53, 0.82, 0.97][level];
    }
    return axis(a.dx, a.dz, toss, sprint);
  }
  protected play() {
    if (this.owner < 0) return false;
    if (this.locked) this.locked--;
    for (const i of this.active) {
      const p = this.people[i],
        k = this.keys[i];
      if (p.lost) continue;
      if (p.cool) p.cool--;
      if (p.safe) p.safe--;
      if (k.alt && !p.cool) {
        p.rush(k, 11.86, 13, SPRINT);
        this.fx('charge', i, p.x, p.z);
      }
      if (p.dash) {
        p.dash--;
        p.advance();
      } else p.walk(k, this.owner === i ? 5.61 : 3.73, 10.14);
    }
    for (let k = 0; k < 2; k++) {
      separate(this.people, this.active, 0.91, this.frame + k);
      for (const i of this.active) {
        const p = this.people[i];
        if (p.lost) continue;
        for (const o of posts) p.repel(o.x, o.z, 1.04);
        p.wall(PIT);
      }
    }
    const i = this.owner,
      p = this.people[i];
    p.carried++;
    if (this.armed && p.radius <= FLINT) {
      this.end = this.frame + FUSE_TIME;
      this.lit = this.frame;
      this.detonator = i;
      this.fx('boost', i, 0, 0, 0.61);
    }
    if (this.keys[i].tap && !this.locked) {
      const target = this.target(i);
      p.attempt = this.frame;
      if (target >= 0) {
        this.previous = i;
        this.owner = target;
        this.since = this.frame;
        this.locked = 16;
        p.safe = 37;
        p.passes++;
        this.fx('push', i, p.x, p.z, 1.18);
        const q = this.people[target];
        q.cool = Math.max(0, q.cool - 24);
      } else this.fx('guard', i, p.x, p.z);
    }
    if (this.remaining === 120 || this.remaining === 60 || this.remaining === 30)
      this.fx('warn', this.owner, 0, 0);
    if (this.remaining === 0) {
      const q = this.people[this.owner];
      q.lost = this.frame;
      this.fx('caught', this.owner, q.x, q.z, 0.98);
      this.owner = -1;
      this.previous = -1;
      this.round++;
      this.start = this.frame + 51;
      return this.alive.length <= 1;
    }
    return false;
  }
  protected points(i: number) {
    const p = this.people[i];
    return p.lost || this.frame + 1 + p.passes * 10;
  }
  protected tiebreak(a: number, b: number) {
    const p = this.people;
    return p[b].passes - p[a].passes || p[a].carried - p[b].carried;
  }
  protected status(_i: number) {
    return this.owner >= 0
      ? '爆発まで ' + (this.remaining / 60).toFixed(1) + '秒'
      : '残り ' + this.alive.length + '人';
  }
}
