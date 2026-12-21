// Tileable generated material channels. The CPU and GPU share these bytes.
// No canvas readback, texture fetch, or per-frame shadow-map render passes.
import {
  walls,
  gardenSize,
  gardenDepth,
  originalHedges,
  hedgeHeight,
  outerHeight,
  propWalls,
  gardenProps,
} from './layout.js?v=20261220';
import { rng, TAU } from './metalwork.js?v=20261220';

const clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
const byte = (x) => Math.round(clamp(x) * 255),
  wrap = (x, n) => ((x % n) + n) % n;
function hash(x, y, s) {
  let v = Math.imul(x + 101, 374761393) ^ Math.imul(y + 73, 668265263) ^ Math.imul(s + 29, 1274126177);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function noise(u, v, n, s) {
  const x = u * n,
    y = v * n,
    i = Math.floor(x),
    j = Math.floor(y),
    dx = x - i,
    dy = y - j,
    a = dx * dx * (3 - 2 * dx),
    b = dy * dy * (3 - 2 * dy),
    k = wrap(i, n),
    l = wrap(j, n),
    K = (k + 1) % n,
    L = (l + 1) % n;
  return mix(mix(hash(k, l, s), hash(K, l, s), a), mix(hash(k, L, s), hash(K, L, s), a), b);
}
function crack(u, v, n) {
  const x = u * n,
    y = v * n,
    i = Math.floor(x),
    j = Math.floor(y);
  let d = Infinity,
    d2 = Infinity;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const a = i + dx,
        b = j + dy,
        aa = wrap(a, n),
        bb = wrap(b, n),
        px = x - a - 0.15 - 0.7 * hash(aa, bb, 31),
        py = y - b - 0.15 - 0.7 * hash(aa, bb, 32),
        q = px * px + py * py;
      if (q < d) {
        d2 = d;
        d = q;
      } else if (q < d2) d2 = q;
    }
  return Math.sqrt(d2) - Math.sqrt(d);
}

function minerals(size) {
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4,
        u = x / size,
        v = y / size;
      const g = hash(x, y, 11),
        b = noise(u, v, 5, 4),
        f = noise(u, v, 23, 8),
        p = noise(u, v, 67, 12);
      const d = crack(u + 0.057 * f + 0.017 * p, v + 0.053 * b + 0.041 * f, 7);
      const fault = clamp((0.032 - d) * 36) * clamp((b + f * 0.43 - 0.42) * 3.2);
      const pit = clamp((0.18 - p) * 8) * clamp((g - 0.1) * 2);
      bytes[k] = byte(0.55 * b + 0.28 * f + 0.17 * p);
      bytes[k + 1] = byte(0.53 * g + 0.47 * p);
      bytes[k + 2] = byte(fault);
      bytes[k + 3] = byte(pit);
    }
  return bytes;
}

// Bake small overlapping branches, tapered blades and their veins in depth
// order. All four edges wrap. RGB describes hue and face shading, A is dew.
function leaves(size) {
  const bytes = new Uint8Array(size * size * 4),
    rnd = rng(41924);
  const at = (x, y) => ((x & (size - 1)) + (y & (size - 1)) * size) << 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = at(x, y);
      bytes[k] = 18;
      bytes[k + 1] = 33;
      bytes[k + 2] = 23;
    }
  function leaf(x, y, a, len, width, tone) {
    const cs = Math.cos(a),
      sn = Math.sin(a);
    const cx = x + 0.5 * len * cs,
      cy = y + 0.5 * len * sn;
    const rx = Math.ceil(len * 0.5 * Math.abs(cs) + width * Math.abs(sn)),
      ry = Math.ceil(len * 0.5 * Math.abs(sn) + width * Math.abs(cs));
    const skew = rnd() - 0.5,
      tilt = 0.64 + 0.4 * rnd(),
      dew = rnd() > 0.949;
    for (let j = Math.floor(cy - ry); j <= cy + ry; j++)
      for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
        const dx = i - x,
          dy = j - y,
          t = (dx * cs + dy * sn) / len;
        if (t < 0 || t > 1) continue;
        const v = (-dx * sn + dy * cs) / width - skew * t * t,
          shape = 4 * t * (1 - t) * (1.15 - t * 0.29);
        if (Math.abs(v) > shape) continue;
        const f = v / shape,
          k = at(i, j);
        const rim = clamp((Math.abs(f) - 0.78) * 5),
          vein = clamp(1 - Math.abs(v) * 12) * (1 - t);
        const g =
          tilt * (0.53 + 0.49 * t + v * 0.242 + vein * 0.55 + rim * 0.082 + 0.08 * sn + 0.052 * hash(i, j, 1));
        bytes[k] = byte((0.13 + 0.21 * tone) * g);
        bytes[k + 1] = byte((0.31 + 0.29 * tone) * g);
        bytes[k + 2] = byte((0.184 + 0.034 * tone) * g);
        bytes[k + 3] = byte(dew && Math.hypot(v - 0.16, (t - 0.7) * 4) < 0.17 ? 1 : Math.abs(f) * 0.2 + 0.11 * t);
      }
  }
  for (let i = 0; i < 920; i++) {
    const x = rnd() * size,
      y = rnd() * size,
      a = rnd() * TAU,
      l = 12 + rnd() * 17,
      tone = rnd();
    for (let j = 0; j < 5; j++) {
      const t = j / 5;
      leaf(
        x + t * l * Math.cos(a),
        y + t * l * Math.sin(a),
        a + (j % 2 ? -1 : 1) * (1 - t) * 1.38,
        l * (0.48 + 0.58 * rnd()),
        l * (0.103 + 0.109 * rnd()),
        tone,
      );
    }
  }
  return bytes;
}

// Staggered slate blocks with bevelled mortar, worn corners and mineral
// variation. Pack the height derivatives into BA for wet highlights.
function paving(size) {
  const bytes = new Uint8Array(size * size * 4),
    height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        j = y * size + x,
        k = 4 * j;
      const mark = noise(u, v, 37, 5),
        tiny = noise(u, v, 112, 9),
        macro = noise(u, v, 6, 12),
        grain = hash(x, y, 3);
      const q = v * 10 + (mark - 0.5) * 0.045,
        row = Math.floor(q),
        r = u * 6 + 0.5 * (row & 1) + (tiny - 0.5) * 0.016,
        col = Math.floor(r);
      const a = Math.abs(r - col - 0.5) * 1.6667,
        b = Math.abs(q - row - 0.5),
        gap = Math.min(0.833 - a, 0.5 - b, (1.24 - a - b) * 0.71) + 0.018 * (grain - 0.46);
      const tone = hash(wrap(col, 6), wrap(row, 10), 33),
        edge = clamp((gap - 0.015) * 14);
      height[j] = edge * 0.83 + tiny * 0.041 + mark * 0.082 + tone * 0.06;
      const slab = 0.209 + tone * 0.163 + mark * 0.084 + macro * 0.12 + tiny * 0.076 + grain * 0.057;
      bytes[k] = byte(mix(0.116 + grain * 0.05, slab, edge));
      bytes[k + 1] = byte((tone * 0.34 + 0.43 * macro + 0.23 * mark) * (0.34 + 0.66 * edge));
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const j = y * size + x,
        k = j * 4;
      const a = height[y * size + wrap(x - 1, size)] - height[y * size + ((x + 1) % size)];
      const b = height[wrap(y - 1, size) * size + x] - height[((y + 1) % size) * size + x];
      bytes[k + 2] = byte(0.5 + a * 0.46);
      bytes[k + 3] = byte(0.5 + b * 0.46);
    }
  return bytes;
}

// Bake the same four height slices as the original maze. The moon vector
// is (-.38, .62, .79). With a fixed ray both slab intervals can be inlined.
const fieldSize = 512;
function fields(lamps) {
  const n = fieldSize,
    sx = gardenSize / n,
    sz = gardenDepth / n;
  const shade = new Uint8Array(n * n * 4).fill(255),
    light = new Uint8Array(n * n * 4);
  const obstacles = walls.map((rect, i) => ({ rect, h: i < originalHedges.length ? hedgeHeight : outerHeight }));
  gardenProps.forEach((p, i) =>
    obstacles.push({ rect: propWalls[i], h: p.kind === 'bench' ? 0.435 : p.kind === 'fountain' ? 1.01 : 0.71 }),
  );
  for (const {
    rect: [a, b, c, d],
    h,
  } of obstacles) {
    for (let layer = 0; layer < 4; layer++) {
      const delta = h - [0.02, 0.58, 1.16, 1.74][layer];
      if (delta <= 0) continue;
      const dx = (-0.38 * delta) / 0.62,
        dz = (0.79 * delta) / 0.62;
      const x0 = Math.max(0, Math.floor(a / sx)),
        x1 = Math.min(n - 1, Math.ceil((c - dx) / sx));
      const z0 = Math.max(0, Math.floor((b - dz) / sz)),
        z1 = Math.min(n - 1, Math.ceil(d / sz));
      for (let j = z0; j <= z1; j++) {
        const z = (j + 0.5) * sz,
          l = Math.max(0, (b - z) / dz),
          r = Math.min(1, (d - z) / dz);
        for (let i = x0; i <= x1; i++) {
          const x = (i + 0.5) * sx;
          if (Math.max(l, (c - x) / dx) <= Math.min(r, (a - x) / dx)) shade[(j * n + i) * 4 + layer] = 0;
        }
      }
    }
    for (let j = Math.max(0, Math.floor((b - 0.68) / sz)); j <= Math.min(n - 1, Math.ceil((d + 0.68) / sz)); j++) {
      const z = (j + 0.5) * sz;
      for (
        let i = Math.max(0, Math.floor((a - 0.68) / sx));
        i <= Math.min(n - 1, Math.ceil((c + 0.68) / sx));
        i++
      ) {
        const x = (i + 0.5) * sx,
          k = (j * n + i) * 4;
        const dist = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d));
        light[k + 1] = Math.max(light[k + 1], byte((1 - clamp(dist / 0.68)) ** 2));
      }
    }
  }
  for (const lamp of lamps) {
    const u = lamp.x / sx,
      v = lamp.z / sz;
    for (let j = Math.max(0, Math.floor(v - 44)); j < Math.min(n, v + 44); j++)
      for (let i = Math.max(0, Math.floor(u - 44)); i < Math.min(n, u + 44); i++) {
        const x = (i + 0.5) * sx - lamp.x,
          z = (j + 0.5) * sz - lamp.z,
          k = (j * n + i) * 4;
        const f = byte((1 - clamp(Math.hypot(x, z) / 3.4)) ** 1.8);
        if (f <= light[k]) continue;
        light[k] = f;
        light[k + 2] = byte(0.5 - x / 7);
        light[k + 3] = byte(0.5 - z / 7);
      }
  }
  return { shade, light };
}
export function materials(lamps) {
  const { shade, light } = fields(lamps);
  return {
    mineral: { size: 256, data: minerals(256) },
    leaves: { size: 512, data: leaves(512) },
    slate: { size: 512, data: paving(512) },
    shadow: { size: fieldSize, data: shade, baked: true },
    radiance: { size: fieldSize, data: light, baked: true },
  };
}
