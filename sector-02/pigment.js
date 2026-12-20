// A single tile of four independent, seamless maps. R – cloudy patina,
// G – sawn oak, B – fine crazing in porcelain, A – woven wall damask.
// Keeping the maps here also lets the software path sample the same detail.
import { TAU, clamp, mix, rng, smooth } from './forms.js?v=20261220';
export const TILE = 256;
export function makeSurface() {
  const random = rng(573),
    seed = Float32Array.from({ length: TILE * TILE }, () => random());
  function at(x, y) {
    return seed[(x & 255) + (y & 255) * 256];
  }
  function noise(x, y, n) {
    const a = x * n,
      b = y * n,
      i = a | 0,
      j = b | 0,
      k = (i + 1) % n,
      l = (j + 1) % n,
      u = smooth(a - i),
      v = smooth(b - j);
    return mix(mix(at(i, j), at(k, j), u), mix(at(i, l), at(k, l), u), v);
  }
  function cracks(x, y) {
    const n = 7;
    x *= n;
    y *= n;
    let nearest = 10,
      next = 10;
    for (let a = Math.floor(x) - 1; a <= Math.floor(x) + 1; a++)
      for (let b = Math.floor(y) - 1; b <= Math.floor(y) + 1; b++) {
        const i = (a + n) % n,
          j = (b + n) % n;
        const u = x - a - 0.18 - 0.64 * at(i + 96, j + 16),
          v = y - b - 0.18 - 0.64 * at(i + 96, j + 74);
        const d = u * u + v * v;
        if (d < nearest) {
          next = nearest;
          nearest = d;
        } else if (d < next) next = d;
      }
    return clamp((0.038 - (Math.sqrt(next) - Math.sqrt(nearest))) * 29);
  }
  function damask(x, y) {
    const a = 2 * Math.abs(x - 0.5),
      b = 2 * y - 1,
      j = Math.abs(b);
    const main = Math.abs(a - 0.44 * Math.sin(Math.PI * (b + 1) * 0.5) ** 1.58);
    const stem = Math.abs(a - 0.025 * Math.cos(b * TAU));
    const w = 0.18 + 0.09 * Math.sin(b * 8);
    const leaf = Math.abs((a - w) / 0.15) ** 1.32 + Math.abs((b + 0.04 + 0.32 * Math.sin(a * 6)) / 0.46) ** 1.46;
    const bud = Math.hypot((a - 0.54) / 0.186, (j - 0.39) / 0.3);
    const edge = Math.min(
      Math.abs(main - 0.042),
      Math.abs(main - 0.103),
      stem * 0.58,
      Math.abs(bud - 1) * 0.18,
      Math.abs(leaf - 1) * 0.14,
    );
    const motif = clamp((0.016 - edge) * 81);
    return clamp(
      0.15 +
        motif * 0.47 +
        (leaf < 1 ? 0.25 : 0) +
        0.12 * Math.sin(a * 42 + b * 19) * (bud < 1 ? 1 : 0) +
        0.12 * (main < 0.1 ? 1 : 0),
    );
  }
  const map = new Uint8Array(TILE * TILE * 4);
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      const x = i / TILE,
        y = j / TILE,
        p = 4 * (j * TILE + i);
      const low = noise(x, y, 4),
        med = noise(x, y, 17),
        high = noise(x, y, 64),
        grain = at(i, j);
      const f = 0.34 * low + 0.245 * med + 0.22 * high + 0.195 * grain;
      const w = TAU * (x * 18 + low * 1.91 + med * 0.46 + high * 0.11);
      const vein =
        0.48 +
        0.24 * Math.sin(w) +
        0.126 * Math.cos(w * 2 + 0.7) +
        0.15 * Math.sin(4 * w) * med +
        (grain - 0.5) * 0.13;
      map[p] = f * 255;
      map[p + 1] = 255 * clamp(vein);
      map[p + 2] =
        255 * clamp(cracks(x + 0.037 * med + 0.01 * high, y + 0.038 * high + 0.017 * med) * (0.34 + 0.64 * low));
      map[p + 3] = 255 * clamp(damask(x, y) + 0.14 * (grain - 0.5));
    }
  return map;
}
