import { BeachGame, set4, pad, clamp, stepToward } from './base';
const painter = () => ({
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  trail: [] as { x: number; z: number }[],
  dash: -180,
  hx: 0,
  hz: 0,
  tiles: 0,
  stolen: 0,
  credit: 0,
  target: -1,
  look: 0,
  tint: -60,
  captured: -100,
  crossed: 0,
  swings: 0,
});
export const turfWidth = 11,
  turfHeight = 7,
  spacing = 0.873;
export const turfX = (j: number) => ((j % turfWidth) - 5) * spacing;
export const turfZ = (j: number) => (Math.floor(j / turfWidth) - 3) * spacing;
const field = () => ({
  owner: -1,
  claim: -1,
  fresh: -1,
  conflict: false,
  priority: Infinity,
  flip: -1,
  repainted: -100,
});
const size = turfWidth * turfHeight;
const scans = Array.from({ length: size }, (_, j) => {
  const x = j % turfWidth,
    z = Math.floor(j / turfWidth);
  const run = (step: number, n: number) => Array.from({ length: n }, (_, k) => j + step * (k + 1));
  return [run(1, turfWidth - 1 - x), run(-1, x), run(turfWidth, turfHeight - 1 - z), run(-turfWidth, z)].filter(
    (line) => line.length > 1,
  );
});
/** Players paint or refresh their own tile while walking. A dash can displace another
 * color immediately. Resolve simultaneous claims together, before the income pulse. */
export class Turf extends BeachGame {
  readonly crew = set4(painter);
  readonly tiles = Array.from({ length: turfWidth * turfHeight }, field);
  readonly interval = 120;
  readonly life = 391;
  readonly cooldown = 121;
  readonly boost = 18;
  constructor(seed: number, active?: readonly number[]) {
    super(55, seed, active, 30);
    const starts =
      this.players.length === 4 ? [12, 20, 56, 64] : this.players.length === 3 ? [12, 20, 60] : [34, 42];
    this.players.forEach((i, j) => {
      const p = this.crew[i];
      p.x = turfX(starts[j]);
      p.z = turfZ(starts[j]);
      p.hx = -Math.sign(p.x) || 1;
    });
  }
  private index(x: number, z: number) {
    return Math.round(z / spacing + 3) * turfWidth + Math.round(x / spacing + 5);
  }
  /** Resolve proposals in a separate pass. Neither a chain reaction nor seat
   * order can make a just-flipped tile support another line this tick. */
  line(i: number, j: number, mark = false) {
    let n = 0;
    for (const line of scans[j]) {
      for (let k = 0; k < line.length; k++) {
        const tile = this.tiles[line[k]];
        if (tile.owner < 0 || tile.conflict) break;
        if (tile.owner === i) {
          n += k;
          if (mark)
            for (let m = 0; m < k; m++) {
              const t = this.tiles[line[m]];
              if (t.flip === -1) t.flip = i;
              else if (t.flip !== i) t.flip = -2;
            }
          break;
        }
      }
    }
    return n;
  }
  opportunity(i: number) {
    const p = this.crew[i];
    let best = 0.13,
      index = -1;
    for (let j = 0; j < this.tiles.length; j++) {
      const t = this.tiles[j];
      if (t.owner === i || (t.owner >= 0 && this.frame - p.dash < this.cooldown)) continue;
      const dist = Math.hypot(turfX(j) - p.x, turfZ(j) - p.z);
      if (dist > 3.457) continue;
      const score = this.line(i, j) / (1 + dist);
      if (score > best) {
        index = j;
        best = score;
      }
    }
    return index;
  }
  protected computer(i: number, d: number) {
    const p = this.crew[i],
      ready = this.frame - p.dash >= this.cooldown;
    if (p.look <= this.frame || this.joining[i] || p.target === this.index(p.x, p.z)) {
      p.look = this.frame + Math.round([31, 23, 17, 11][d] + this.random(i) * 8);
      let best = Infinity;
      const speed = Math.hypot(p.dx, p.dz);
      for (let j = 0; j < this.tiles.length; j++) {
        const tile = this.tiles[j];
        const dx = turfX(j) - p.x,
          dz = turfZ(j) - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.39) continue;
        const line = (dx * p.dx + dz * p.dz) / (Math.max(0.011, speed) * dist);
        const owner = tile.owner;
        const risk = owner < 0 ? 0 : owner === i ? 1.2 + 2.5 * d : ready ? -0.45 - d * 0.425 : 2 + d;
        const crowded = this.players.some(
          (k) =>
            k !== i &&
            Math.abs(this.crew[k].x - turfX(j)) < 0.684 &&
            Math.abs(this.crew[k].z - turfZ(j)) < 0.684,
        );
        const flank = owner === i || (!ready && owner >= 0) ? 0 : this.line(i, j);
        const near =
          -Math.min(4, flank) * [0.193, 0.72, 0.991, 1.413][d] +
          this.random(i) * [6.21, 3.28, 1.69, 0.733][d] +
          risk +
          dist -
          line * 0.348 +
          (crowded ? 0.74 * d : 0);
        if (near < best) {
          p.target = j;
          best = near;
        }
      }
    }
    const dx = turfX(p.target) - p.x,
      dz = turfZ(p.target) - p.z;
    const mag = Math.max(0.3, Math.hypot(dx, dz));
    const pressure = this.tiles[p.target].owner >= 0 && this.tiles[p.target].owner !== i;
    const rush = ready && (pressure || this.random(i) < 0.024) && this.random(i) < [0.062, 0.13, 0.35, 0.96][d];
    const rate = [0.496, 0.682, 0.877, 1][d];
    return pad((dx / mag) * rate, (dz / mag) * rate, rush);
  }
  protected play() {
    for (const t of this.tiles) {
      if (this.frame - t.fresh > this.life) t.owner = -1;
      t.claim = -1;
      t.flip = -1;
      t.conflict = false;
      t.priority = Infinity;
    }
    for (const i of this.players) {
      const p = this.crew[i],
        input = this.pads[i];
      const mag = Math.hypot(input.x, input.y);
      if (mag > 0.16 && this.frame - p.dash >= this.boost) {
        p.hx = input.x / mag;
        p.hz = input.y / mag;
      }
      if (input.tap && this.frame - p.dash >= this.cooldown) {
        p.dash = this.frame;
        this.fx('boost', i, p.x, p.z);
      }
      const dash = this.frame - p.dash < this.boost;
      p.dx = dash ? p.hx * 0.182 : stepToward(p.dx, input.x * 0.077, 0.036);
      p.dz = dash ? p.hz * 0.182 : stepToward(p.dz, input.y * 0.077, 0.036);
      p.x = clamp(p.x + p.dx, -5.28 * spacing, 5.28 * spacing);
      p.z = clamp(p.z + p.dz, -3.24 * spacing, 3.24 * spacing);
      p.trail.push({ x: p.x, z: p.z });
      if (p.trail.length > 14) p.trail.shift();
      const j = this.index(p.x, p.z),
        t = this.tiles[j];
      // Parking cannot keep a tile fresh forever or earn an opening tile on its own.
      if (!dash && Math.hypot(p.dx, p.dz) < 0.002) continue;
      const priority = Math.hypot(p.x - turfX(j), p.z - turfZ(j)) - (dash ? 2 : 0);
      if (t.owner >= 0 && t.owner !== i && !dash) continue;
      if (priority < t.priority - 1e-7) {
        t.claim = i;
        t.priority = priority;
        t.conflict = false;
      } else if (Math.abs(priority - t.priority) <= 1e-7) t.conflict = true;
    }
    const painted: number[] = [];
    for (const i of this.players) this.crew[i].tiles = 0;
    for (let index = 0; index < this.tiles.length; index++) {
      const t = this.tiles[index];
      if (t.claim !== -1 && !t.conflict) {
        const p = this.crew[t.claim];
        if (t.owner !== t.claim) {
          painted.push(index);
          if (t.owner >= 0) p.stolen++;
          if (this.frame - p.tint > 10) this.fx('recover', t.claim, p.x, p.z);
          p.tint = this.frame;
        }
        t.owner = t.claim;
        t.fresh = this.frame;
      }
    }
    for (const j of painted) this.line(this.tiles[j].owner, j, true);
    for (const t of this.tiles) {
      if (t.flip >= 0 && t.flip !== t.owner && t.fresh !== this.frame) {
        const p = this.crew[t.flip];
        if (p.captured !== this.frame) {
          p.captured = this.frame;
          p.crossed = 0;
          p.swings++;
          this.fx('charge', t.flip, p.x, p.z);
        }
        p.crossed++;
        p.stolen++;
        t.owner = t.flip;
        t.fresh = t.repainted = this.frame;
      }
      if (t.owner >= 0) this.crew[t.owner].tiles++;
    }
    for (const i of this.players) {
      const p = this.crew[i];
      if (this.frame % this.interval === 0) {
        p.credit = p.tiles;
        if (p.credit) this.fx('coin', i, p.x, p.z);
        this.points(i, this.scores[i] + p.tiles, p.tiles * 1000 + p.stolen);
      }
    }
  }
  hud(i: number) {
    return { label: this.scores[i] + '点　' + this.crew[i].tiles + 'マス' };
  }
}
