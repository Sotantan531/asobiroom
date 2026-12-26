import { BeachGame, clamp, pad, set4, DT, norm, stepToward, tau } from './base';
type Cache = { x: number; z: number; value: number; ready: number };
const finder = () => ({
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  heading: 0,
  stride: 0,
  at: -80,
  loot: -90,
  score: 0,
  dug: 0,
  best: 0,
  signal: 0,
  retry: 0,
  last: -1,
  direction: 1,
  change: 0,
  press: false,
});
export class Hunt extends BeachGame {
  readonly crew = set4(finder);
  readonly sites: Cache[] = [];
  readonly holes: { x: number; z: number; at: number; value: number; by: number }[] = [];
  readonly strike = 15;
  readonly cool = 44;
  readonly reach = 0.427;
  constructor(seed: number, active?: readonly number[]) {
    super(16, seed, active, 32);
    for (let tries = 0; tries < 300 && this.sites.length < 14; tries++) {
      const x = this.world() * 9.1 - 4.55,
        z = this.world() * 4.766 - 2.383;
      if (this.sites.some((q) => Math.hypot(x - q.x, z - q.z) < 1.366)) continue;
      const value = tries % 4 === 0 ? 15 : tries % 3 === 1 ? 9 : 6;
      this.sites.push({ x, z, value, ready: 0 });
    }
    for (const i of this.players) {
      const p = this.crew[i];
      p.x = this.spots[i] * 2.514;
      p.z = -0.23;
      p.signal = this.signal(i);
      p.heading = this.random(i) * tau;
      p.direction = this.random(i) < 0.5 ? -1 : 1;
    }
  }
  signal(i: number) {
    const p = this.crew[i];
    let gap = 3;
    for (const site of this.sites)
      if (site.ready <= this.frame) gap = Math.min(gap, Math.hypot(site.x - p.x, site.z - p.z));
    return clamp(1 - gap / 2.957);
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i];
    if (this.frame - p.at < this.cool) return pad();
    p.press = false;
    if (this.frame >= p.change) {
      p.change = this.frame + Math.round([17, 12, 8, 5][d] + this.random(i) * 3);
      // A CPU only receives the detector reading. If a step loses signal, turn and probe again.
      if (p.signal >= 0.825 + this.jitter(i) * [0.148, 0.101, 0.061, 0.023][d] + d * 0.014) {
        p.press = true;
        p.heading += this.jitter(i) * 2.193;
        p.last = -1;
      } else {
        if (p.signal < p.last - 0.002 || p.last === p.signal) {
          p.heading += p.direction * (1.84 + 0.36 * this.random(i));
          p.retry++;
          if (p.retry > 3) {
            p.heading += this.jitter(i) * 1.37;
            p.direction *= -1;
            p.retry = 0;
          }
        } else if (p.retry) {
          p.heading -= p.direction * 0.283;
          p.retry = 0;
        }
        if (Math.abs(p.x) > 4.537 && p.x * Math.sin(p.heading) > 0) p.heading *= -1;
        if (Math.abs(p.z) > 2.226 && p.z * Math.cos(p.heading) > 0) p.heading = Math.PI - p.heading;
        p.last = p.signal;
      }
    }
    const stride = clamp((1 - p.signal) * 2.784, 0.439, 1);
    return pad(Math.sin(p.heading) * stride, Math.cos(p.heading) * stride, p.press);
  }
  private separate() {
    // Body centres sit half a step behind the coils. Plant the actor during a dig so
    // another player cannot move the coil after the input has been committed.
    const slide = (i: number, nx: number, nz: number, push: number) => {
      const p = this.crew[i];
      p.x = clamp(p.x + nx * push, -4.697, 4.697);
      p.z = clamp(p.z + nz * push, -2.504, 2.504);
      const collision = Math.min(0, p.vx * nx + p.vz * nz);
      p.vx -= nx * collision;
      p.vz -= nz * collision;
    };
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (const i of this.players)
        for (const j of this.players) {
          if (i >= j) continue;
          const a = this.crew[i],
            b = this.crew[j];
          const dx = a.x - b.x,
            dz = a.z - b.z;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d >= 0.709) continue;
          const fixedA = this.frame - a.at < this.cool,
            fixedB = this.frame - b.at < this.cool;
          if (fixedA && fixedB) continue;
          const nx = d ? dx / d : this.initiative[i] < this.initiative[j] ? 1 : -1,
            nz = d ? dz / d : 0;
          const push = (0.709 - d) * (fixedA || fixedB ? 1 : 0.5);
          if (!fixedA) slide(i, nx, nz, push);
          if (!fixedB) slide(j, -nx, -nz, push);
          changed = true;
        }
      if (!changed) break;
    }
  }
  protected play() {
    // Refill an emptied site in fresh sand. The layout is independent of the CPU input stream.
    for (const site of this.sites)
      if (site.ready === this.frame) {
        for (let k = 0; k < 18; k++) {
          const x = this.world() * 9.1 - 4.55,
            z = this.world() * 4.766 - 2.383;
          if (this.sites.some((other) => Math.hypot(x - other.x, z - other.z) < 1.141)) continue;
          site.x = x;
          site.z = z;
          break;
        }
      }
    const bids: { id: number; k: number; d: number }[] = [];
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      if (this.frame - p.at >= this.cool) {
        const len = norm(input.x, input.y);
        p.vx = stepToward(p.vx, (input.x * 3.101) / len, 0.473);
        p.vz = stepToward(p.vz, (input.y * 3.101) / len, 0.473);
        p.x = clamp(p.x + p.vx * DT, -4.697, 4.697);
        p.z = clamp(p.z + p.vz * DT, -2.504, 2.504);
        p.stride += Math.hypot(p.vx, p.vz) * DT;
        if (input.tap) {
          p.at = this.frame;
          p.vx = p.vz = 0;
          this.fx('land', i, p.x, p.z);
        }
      }
      if (this.frame - p.at === this.strike) {
        p.dug++;
        let k = -1,
          d = this.reach;
        for (let j = 0; j < this.sites.length; j++) {
          const site = this.sites[j],
            gap = Math.hypot(site.x - p.x, site.z - p.z);
          if (site.ready <= this.frame && gap < d) {
            d = gap;
            k = j;
          }
        }
        bids.push({ id: i, k, d });
      }
    }
    this.separate();
    bids.sort((a, b) => a.d - b.d || this.initiative[a.id] - this.initiative[b.id]);
    for (const { id: i, k } of bids) {
      const p = this.crew[i],
        site = this.sites[k];
      const value = site && site.ready <= this.frame ? site.value : 0;
      this.holes.push({ x: p.x, z: p.z, at: this.frame, by: i, value });
      if (value) {
        p.score += value;
        p.loot = this.frame;
        p.best = value;
        site.ready = this.frame + 263;
        this.fx('coin', i, p.x, p.z);
      } else this.fx('block', i, p.x, p.z);
      this.points(i, p.score, -p.dug);
    }
    for (const i of this.players) {
      const p = this.crew[i],
        previous = p.signal;
      p.signal = this.signal(i);
      if (previous < 0.85 && p.signal >= 0.85) this.fx('charge', i, p.x, p.z);
    }
    while (this.holes.length && this.frame - this.holes[0].at > 224) this.holes.shift();
  }
  hud(i: number) {
    const p = this.crew[i];
    return { label: p.score + '点　反応 ' + Math.round(p.signal * 100) + '%' };
  }
}
