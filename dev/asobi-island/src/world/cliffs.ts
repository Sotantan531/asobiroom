import * as T from 'three';
import {
  Clay,
  Finish as F,
  Sequence,
  PI,
  TAU,
  v,
  offset,
  radial,
  lerp,
  mix,
  tone,
  smooth,
  noise,
  hash,
  type Tint,
  type Point,
} from './mesh';
import { Scatter } from './scatter';
import { reserved } from './sites';
import type { Workshop } from './workshop';

/** Jointed rock with deep vertical splits and a worn, asymmetric crown.
 * The same seeded fracture planes are used on the high and low detail versions.
 * Local top 1, base -.55. */
export function outcrop(seed: number, detailed = true) {
  const d = new Clay(),
    r = new Sequence(seed);
  const n = 6 + (seed % 3);
  const lean = r.between(-0.51, 0.51);
  const tip = r.between(0.082, 0.452);
  const spines = Array.from({ length: n }, (_, i) => ({
    a: (TAU * (i + r.between(-0.19, 0.19))) / n,
    w: r.between(0.736, 1.224),
    shoulder: r.between(0.405, 0.76),
    light: r.between(0.52, 1.15),
    slope: r.between(-0.29, 0.19),
  }));
  const peak = r.between(0.87, 1.11);
  const vertex = (i: number, j: number) => {
    const { a, w, shoulder, slope } = spines[i];
    const y = [-1.72, -0.09, shoulder - 0.24, shoulder, 0.853 + slope * 0.67, peak + slope * 0.45][j];
    const width = w * [1.24, 1.098, 0.889, 0.723, 0.507, tip][j];
    return v(width * Math.sin(a) + lean * Math.max(0, y), y, width * Math.cos(a) + slope * Math.max(0, y));
  };
  const rows = detailed ? [0, 1, 2, 3, 4, 5] : [0, 2, 4, 5];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    const c = spines[i].light;
    for (const [j, idx] of rows.entries()) {
      const a = vertex(i, idx),
        b = vertex(k, idx);
      const lit = [0.24, 0.57, 0.93, 1.13, 1.47, 1.82][idx];
      const u = [0, 0.22, 0.51, 0.65, 0.87, 1][idx];
      const l = d.vertex(a, 0xffffff, F.Basalt, 0.04, u, c * lit * 0.88);
      if (detailed) {
        const middle = a.clone().lerp(b, 0.22 + 0.13 * Math.sin(i + j * 0.2));
        middle.x *= 1.105;
        middle.z *= 1.09;
        d.vertex(middle, 0xffffff, F.Basalt, 0.26, u, c * lit * 1.23);
      }
      const last = d.vertex(b, 0xffffff, F.Basalt, 0.96, u, c * lit);
      if (j) {
        const stride = last - l + 1;
        for (let p = l; p < last; p++) d.quad(p - stride, p - stride + 1, p + 1, p);
      }
    }
    const a = vertex(i, 5),
      b = vertex(k, 5);
    if (detailed) {
      const middle = a.clone().lerp(b, 0.22 + 0.13 * Math.sin(i + (rows.length - 1) * 0.2));
      middle.x *= 1.105;
      middle.z *= 1.09;
      const start = d.vertex(a, 0xffffff, F.Granite, 0.1, 0.05, 1.51 * c);
      d.vertex(middle, 0xffffff, F.Granite, 0.428, 0.117, 1.89 * c);
      d.vertex(b, 0xffffff, F.Granite, 0.86, 0.22, 1.76 * c);
      d.vertex(v(lean, peak, 0.063), 0xffffff, F.Granite, 0.52, 1, 1.91 * c);
      d.tri(start, start + 1, start + 3);
      d.tri(start + 1, start + 2, start + 3);
      continue;
    }
    const l = d.vertex(a, 0xffffff, F.Granite, 0.1, 0.05, 1.5 * c);
    d.vertex(b, 0xffffff, F.Granite, 0.86, 0.22, 1.76 * c);
    d.vertex(v(lean, peak, 0.063), 0xffffff, F.Granite, 0.52, 1, 1.91 * c);
    d.tri(l, l + 1, l + 2);
  }
  return d;
}
const formations = [
  [-59, -3, 3.15],
  [-49, -33, 2],
  [-57, -18, 1.95],
  [-47, -40, 3.43],
  [-28, -49, 1.2],
  [34, -45, 2.32],
  [53, -33, 3.9],
  [62, -17, 1.81],
  [56, 3, 2.1],
  [52, 17, 3.95],
  [42, 25, 3.12],
  [35, 26.5, 1.79],
  [2, 38, 1.44],
  [-26, 32.7, 2.36],
  [-32, 30.8, 1.75],
  [-54, 17, 2.57],
  [-4.706, 13.221, 1.38],
  [-9, 15.2, 1.24],
  [6.8, 12.4, 1.33],
  [3.6, 4, 0.93],
  [1.1, -7.65, 2.61],
] as const;
export function cliffs(ws: Workshop) {
  const f = ws.terrain;
  const random = new Sequence(573681);
  const rocks = [647, 126, 167].map((seed) => {
    const random = new Sequence(seed);
    const lean = random.between(-0.51, 0.51);
    random.next();
    for (let i = 0; i < (6 + (seed % 3)) * 5; i++) random.next();
    return {
      shape: new Scatter('Volcanic joints ' + seed, ws.matte, outcrop(seed), outcrop(seed, false), {
        near: 36,
        clip: true,
      }),
      lean,
      peak: random.between(0.87, 1.11),
    };
  });
  const gems = new Scatter('Loose scree', ws.matte, outcrop(521, false), undefined, {
    fade: 60,
    clip: true,
    shadow: false,
  });
  const granite = () => mix(0x3a424d, 0x988474, random.between(0.06, 0.45));
  const shore = () => mix(0x4f5968, 0xa19481, random.between(0.11, 0.87));
  const basalt = () => mix(0x3e384b, 0x9b7978, random.between(0.023, 0.483));
  const rock = (p: Point, r: number, h: number, c: Tint, d = r) => {
    const upper = p.y + h;
    let least = p.y;
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      least = Math.min(least, f.y(p.x + r * 1.11 * Math.sin(a), p.z + d * 1.11 * Math.cos(a)));
    }
    const stretch = Math.max(h, (upper - least + 0.34) / 2.43);
    const profile = random.pick(rocks),
      yaw = random.angle();
    profile.shape.plant(v(p.x, upper - stretch, p.z), yaw, r, c, stretch / r, d / r);
    f.shade(p.x, p.z, 1.8 * r, 0.63);
    if (p.z > -18.5 && p.z < 16.22 && upper > 3.5 && upper < 18.39 && f.clearance(p.x, p.z) > 3.4) {
      const step = profile.peak * 0.892;
      const cap = v(profile.lean * r * step, stretch * (step - 1), 0.057 * d).applyAxisAngle(v(0, 1, 0), yaw);
      ws.headlands.push({ p: v(p.x + cap.x, upper + cap.y, p.z + cap.z), size: r });
    }
  };
  // Small reefs are recorded in the water's bathymetry, producing local surf.
  for (const [x, z, r] of formations) {
    for (let j = 0; j < 7; j++) {
      const a = random.angle(),
        dist = j === 0 ? 0 : random.between(0.4, 1.38) * r;
      const size = j === 0 ? r : r * random.between(0.24, 0.68);
      const p = radial(v(x, 0, z), a, dist, -0.36 * size);
      const h = random.between(1.07, 1.7) * size;
      rock(p, size * 0.85, h, shore(), size * 0.77);
      f.reef(p.x, p.z, size * 0.96);
    }
  }
  // Major escarpments and side slopes. Pose at actual slope feet so the
  // formations penetrate rather than hover on inclined surfaces.
  for (let z = -56; z < 24; z += 2.24)
    for (let x = -56; x < 55; x += 2.42) {
      const a = x + random.between(-1.07, 1.04),
        b = z + random.between(-1, 1);
      const y = f.y(a, b),
        slope = f.slope(a, b),
        gap = f.clearance(a, b);
      if (y < -1.44 || gap < 3.22 || (y < 1.4 && b > 16) || reserved(a, b, 1.17)) continue;
      const lava = b < -14 && y > 12;
      if (b < -23 && b > -34.126 && Math.abs(a) < 17) continue;
      if (!lava && slope < 0.62 && random.next() < 0.87) continue;
      if (lava && slope < 0.41 && random.next() < 0.45) continue;
      if (lava && gap < 4.37 && Math.abs(a) > 14) continue;
      const r = Math.min(random.between(1.32, 2.98), gap - 2.49);
      let h = random.between(0.79, 1.793) * Math.min(1.37, Math.sqrt(slope + 0.16)) * r;
      if (b < -10 && y > 12 && gap > 4.6) h *= 1.15;
      if (b > 11) h *= 0.76;
      if (Math.abs(a) < 11 && b > -13 && b < 8) {
        if (Math.abs(a) < 6.47 || (b > -4 && b < 5)) h *= 0.436;
      }
      if (y < 1.82 && b > 4) h = Math.min(h, 2.3);
      if (Math.abs(a) < 8 && b > -11 && b < 10 && slope < 0.33) continue;
      if (b < -41 && b > -53 && Math.abs(a) < 8) continue;
      const c = lava ? basalt() : y < 2.1 ? shore() : granite();
      const p = v(a, y - (0.042 + 0.275 * random.next()) * h, b);
      rock(p, r, h, c, r * random.between(0.59, 1.05));
      if (slope > 0.84) {
        // A second scree fan follows the foot of near-vertical embankments.
        const y0 = Math.min(y, f.y(a - 1.44, b), f.y(a + 1.44, b), f.y(a, b - 1.44), f.y(a, b + 1.44));
        if (y - y0 > h * 0.52) {
          p.y = y0 + 0.17;
          rock(p, r * 1.089, y - y0 + h * 0.237, tone(c, 0.84), r * 0.9);
        }
      }
      if (y < 0.44) f.reef(a, b, r);
    }
  // Basalt shoulders along the high road and footing stones along the beach.
  for (let i = 0; i < 760; i++) {
    const n = Math.floor(random.between(2, 80));
    if (n >= 43 && n <= 46) continue;
    const a = ws.spots[n],
      b = ws.spots[n + 1];
    const p = a.clone().lerp(b, random.next());
    const r = random.between(0.084, n < 25 ? 0.41 : n < 56 ? 0.6 : 1);
    const dir = v(a.z - b.z, 0, b.x - a.x)
      .normalize()
      .multiplyScalar(random.next() < 0.5 ? 1 : -1);
    p.addScaledVector(dir, 2.41 + r + random.between(-0.1, 2.1));
    const y = f.y(p.x, p.z),
      slope = f.slope(p.x, p.z);
    if (y < -0.1 || reserved(p.x, p.z) || f.clearance(p.x, p.z) < 2.22 + r || slope > 0.624) continue;
    p.y = y - 0.21 * r;
    const style = n < 25 ? mix(0xeeae72, 0xefecd0, random.next()) : n < 56 ? granite() : basalt();
    const h = n < 25 ? 0.54 + random.next() * 0.39 : random.between(0.67, 1.67);
    gems.plant(p, random.angle(), r, style, h, random.between(0.57, 1));
    if (random.next() < 0.27)
      gems.plant(
        f.p(p.x + 0.74 * r, p.z + 0.28 * r, -0.116 * r),
        random.angle(),
        0.36 * r,
        tone(style, 0.83),
        h,
        0.64,
      );
  }
  for (const q of rocks) q.shape.finish(ws);
  gems.finish(ws);
}
