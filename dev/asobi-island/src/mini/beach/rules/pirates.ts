import { BeachGame, clamp, DT, lanes, norm, pad, set4, stepToward } from './base';
type XZ = { x: number; z: number };
export type Shell = { player: number; src: XZ; dst: XZ; fired: number; land: number; victim: number };
const skiff = () => ({
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  yaw: 0,
  shot: -230,
  boost: -230,
  crash: -230,
  respawn: -240,
  under: -230,
  hp: 3,
  hits: 0,
  sinks: 0,
  points: 0,
  change: 0,
  ax: 0,
  az: 0,
  orbital: 1,
  shootAt: 0,
  dodge: 0,
});
const dist = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
const berths = [
  { x: -4.26, z: -1.918 },
  { x: 4.26, z: 1.918 },
  { x: 4.26, z: -1.918 },
  { x: -4.26, z: 1.918 },
];
const box = (v: XZ) => {
  v.x = clamp(v.x, -5.014, 5.014);
  v.z = clamp(v.z, -2.62, 2.62);
};

export class Pirates extends BeachGame {
  readonly crew = set4(skiff);
  readonly rocks = [
    { x: 0, z: 0, r: 0.646 },
    { x: -2.83, z: 1.128, r: 0.365 },
    { x: 2.83, z: -1.128, r: 0.365 },
  ];
  readonly shots: Shell[] = [];
  readonly reload = 79;
  readonly dash = 127;
  readonly sink = 94;
  readonly invulnerable = 65;
  readonly blast = 0.974;
  constructor(seed: number, active?: readonly number[]) {
    super(6, seed, active, 32);
    const order = lanes(seed ^ 38471, [...this.players]);
    order.forEach((i, k) => {
      const p = this.crew[i];
      Object.assign(p, berths[k]);
      p.yaw = Math.atan2(-p.x, -p.z);
      p.orbital = this.random(i) > 0.5 ? 1 : -1;
    });
  }
  afloat(i: number) {
    return this.enabled[i] && this.frame - this.crew[i].under >= this.sink;
  }
  vulnerable(i: number) {
    return this.afloat(i) && this.frame - this.crew[i].respawn >= this.invulnerable;
  }
  aim(i: number) {
    const p = this.crew[i];
    let d = Infinity,
      enemy = -1;
    for (const j of this.players) {
      if (i === j || !this.vulnerable(j)) continue;
      const gap = dist(p, this.crew[j]);
      if (gap < d || (gap === d && this.initiative[j] < this.initiative[enemy])) {
        d = gap;
        enemy = j;
      }
    }
    if (enemy < 0) return null;
    const e = this.crew[enemy];
    const ticks = 29 + Math.round(d * 3.47);
    const lead = (0.61 * ticks) / 60;
    const drift = Math.hypot(p.vx, p.vz) * 0.055;
    const dst = { x: e.x + e.vx * lead + p.vx * drift, z: e.z + e.vz * lead + p.vz * drift };
    return { dst, enemy, d, ticks };
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (!this.afloat(i)) return pad();
    const aim = this.aim(i);
    let boost = false;
    if (this.frame >= p.change) {
      p.change = this.frame + Math.round([31, 23, 16, 10][d] + this.random(i) * 9);
      if (this.random(i) < 0.241) p.orbital *= -1;
      if (aim) {
        const e = this.crew[aim.enemy];
        const dx = (e.x - p.x) / aim.d,
          dz = (e.z - p.z) / aim.d;
        const push = clamp((aim.d - 2.16) * 0.461, -1, 0.838);
        const bend = p.orbital * (0.41 + 0.077 * d);
        p.ax = dx * push - dz * bend;
        p.az = dz * push + dx * bend;
      } else {
        p.ax = -0.2 * p.x;
        p.az = -0.2 * p.z;
      }
      if (Math.abs(p.x) > 4.237) p.ax -= Math.sign(p.x) * 0.85;
      if (Math.abs(p.z) > 2.225) p.az -= Math.sign(p.z) * 0.89;
      p.ax += this.jitter(i) * 0.31;
      p.az += this.jitter(i) * 0.31;
      for (const s of this.shots) {
        if (s.player === i || s.land <= this.frame || s.land - this.frame > 35) continue;
        const predicted = { x: p.x + p.vx * 0.31, z: p.z + p.vz * 0.31 };
        if (dist(predicted, s.dst) > 1.47 || this.random(i) > [0.11, 0.29, 0.55, 0.81][d]) continue;
        const dx = predicted.x - s.dst.x,
          dz = predicted.z - s.dst.z;
        p.ax = Math.abs(dx) > 0.13 ? Math.sign(dx) : p.orbital;
        p.az = Math.abs(dz) > 0.12 ? Math.sign(dz) : -p.orbital;
        if (Math.abs(p.x) > 4.31 && p.ax * p.x > 0) p.ax *= -1;
        if (Math.abs(p.z) > 2.19 && p.az * p.z > 0) p.az *= -1;
        boost = true;
        p.dodge = this.frame + 18;
        p.change = Math.max(p.change, p.dodge);
        break;
      }
    }
    const fire =
      !!aim && this.frame >= p.shootAt && this.frame - p.shot >= this.reload && this.frame >= p.dodge;
    if (fire)
      p.shootAt =
        this.frame + this.reload + Math.round([63, 32, 16, 6][d] * this.random(i) + [32, 16, 6, 0][d]);
    return pad(p.ax, p.az, fire, boost);
  }
  private respawnAt(i: number) {
    let best = -1,
      position = berths[0];
    for (const candidate of berths) {
      let score = 100;
      for (const j of this.players)
        if (j !== i && this.afloat(j)) score = Math.min(score, dist(candidate, this.crew[j]));
      if (score > best) {
        best = score;
        position = candidate;
      }
    }
    const p = this.crew[i];
    Object.assign(p, position);
    p.vx = p.vz = 0;
    p.hp = 3;
    p.respawn = this.frame;
    p.yaw = Math.atan2(-p.x, -p.z);
    this.fx('recover', i, p.x, p.z);
  }
  private physics() {
    // Separate boats symmetrically. Two solver iterations keep a squeezed boat out of a shoal.
    for (let iter = 0; iter < 2; iter++) {
      for (const i of this.players) {
        if (!this.afloat(i)) continue;
        const p = this.crew[i];
        for (const j of this.players) {
          if (j <= i || !this.afloat(j)) continue;
          const q = this.crew[j],
            d = dist(p, q);
          if (d >= 1.268) continue;
          const nx = d ? (p.x - q.x) / d : 1,
            nz = d ? (p.z - q.z) / d : 0;
          const offset = 0.5 * (1.268 - d);
          p.x += nx * offset;
          p.z += nz * offset;
          q.x -= nx * offset;
          q.z -= nz * offset;
          const closing = Math.max(0, (q.vx - p.vx) * nx + (q.vz - p.vz) * nz) * 0.702;
          p.vx += nx * closing;
          p.vz += nz * closing;
          q.vx -= nx * closing;
          q.vz -= nz * closing;
        }
        for (const stone of this.rocks) {
          const d = dist(stone, p),
            r = 0.641 + stone.r;
          if (d >= r) continue;
          const nx = d ? (p.x - stone.x) / d : 1,
            nz = d ? (p.z - stone.z) / d : 0;
          p.x = stone.x + nx * r;
          p.z = stone.z + nz * r;
          const closing = Math.max(0, -nx * p.vx - nz * p.vz) * 1.26;
          p.vx += nx * closing;
          p.vz += nz * closing;
        }
        box(p);
      }
    }
  }
  protected play() {
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (this.frame - p.under === this.sink) this.respawnAt(i);
      if (!this.afloat(i)) continue;
      const stun = this.frame - p.crash < 12;
      if (!stun && input.alt && this.frame - p.boost >= this.dash) {
        p.boost = this.frame;
        this.fx('boost', i, p.x, p.z);
      }
      const boost = this.frame - p.boost < 26;
      const speed = stun ? 0 : boost ? 4.81 : 2.17;
      const length = norm(input.x, input.y),
        a = boost ? 0.662 : 0.257;
      p.vx = stepToward(p.vx, (input.x * speed) / length, a);
      p.vz = stepToward(p.vz, (input.y * speed) / length, a);
      p.x += p.vx * DT;
      p.z += p.vz * DT;
      if (Math.hypot(p.vx, p.vz) > 0.25) {
        const dy = Math.atan2(p.vx, p.vz) - p.yaw;
        p.yaw += clamp(Math.atan2(Math.sin(dy), Math.cos(dy)), -0.159, 0.159);
      }
    }
    this.physics();
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (!this.afloat(i) || this.frame - p.crash < 12 || !input.a || this.frame - p.shot < this.reload)
        continue;
      const aim = this.aim(i);
      if (!aim) continue;
      p.shot = this.frame;
      this.shots.push({
        player: i,
        src: { x: p.x, z: p.z },
        dst: aim.dst,
        fired: this.frame,
        land: this.frame + aim.ticks,
        victim: -1,
      });
      this.fx('push', i, p.x, p.z);
    }
    // Resolve all impacts on the same tick before adjudicating a sink.
    const damage = set4(() => 0),
      source = set4(() => -1);
    for (const s of this.shots)
      if (s.land === this.frame) {
        let reach = this.blast;
        for (const i of this.players)
          if (i !== s.player && this.vulnerable(i)) {
            const d = dist(this.crew[i], s.dst);
            if (d < reach) {
              reach = d;
              s.victim = i;
            }
          }
        if (s.victim < 0) {
          this.fx('splash', s.player, s.dst.x, s.dst.z);
          continue;
        }
        const p = this.crew[s.player],
          v = this.crew[s.victim];
        p.hits++;
        p.points += 10;
        damage[s.victim]++;
        if (source[s.victim] < 0 || this.initiative[s.player] < this.initiative[source[s.victim]])
          source[s.victim] = s.player;
        const impulse = Math.atan2(v.x - s.src.x, v.z - s.src.z);
        v.vx += Math.sin(impulse) * 2.76;
        v.vz += Math.cos(impulse) * 2.76;
        v.crash = this.frame;
        this.fx('caught', s.victim, v.x, v.z);
      }
    for (const i of this.players)
      if (damage[i]) {
        const p = this.crew[i];
        p.hp = Math.max(0, p.hp - damage[i]);
        if (!p.hp) {
          const scorer = this.crew[source[i]];
          scorer.sinks++;
          scorer.points += 20;
          p.under = this.frame;
          this.fx('splash', i, p.x, p.z);
        }
      }
    for (const i of this.players) {
      const p = this.crew[i];
      this.points(i, p.points, p.sinks * 100 + p.hp);
    }
    while (this.shots.length && this.frame - this.shots[0].land > 43) this.shots.shift();
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: p.points + '点　撃沈 ' + p.sinks + '隻' };
  }
}
