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
} from './layout.js?v=20261223garden';
import { rng, TAU } from './metalwork.js?v=20261223garden';

const clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
const byte = (x) => Math.round(clamp(x) * 255),
  wrap = (x, n) => ((x % n) + n) % n;
function hash(x, y, s) {
  let v = Math.imul(x + 101, 374761393) ^ Math.imul(y + 73, 668265263) ^ Math.imul(s + 29, 1274126177);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
// Material generators scan a single [0,1) tile. Cache the corners of each
// lattice, including its wrapped edge, instead of hashing four per texel.
function noise(n, seed) {
  const stride = n + 1;
  const grid = new Float64Array(stride * stride);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) grid[j * stride + i] = hash(i % n, j % n, seed);
  return (u, v) => {
    const x = u * n,
      y = v * n,
      i = Math.floor(x),
      j = Math.floor(y),
      dx = x - i,
      dy = y - j,
      a = dx * dx * (3 - 2 * dx),
      b = dy * dy * (3 - 2 * dy),
      p = j * stride + i,
      q = p + stride;
    return mix(mix(grid[p], grid[p + 1], a), mix(grid[q], grid[q + 1], a), b);
  };
}
function fractures(n) {
  // The displacement below may move a point one cell beyond the tile.
  // Include a one-cell halo around that range for the 3 by 3 search.
  const stride = n + 3;
  const jitter = new Float64Array(stride * stride * 2);
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      const x = wrap(i - 1, n),
        y = wrap(j - 1, n),
        k = (j * stride + i) * 2;
      jitter[k] = 0.7 * hash(x, y, 31);
      jitter[k + 1] = 0.7 * hash(x, y, 32);
    }
  return (u, v) => {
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
          k = ((b + 1) * stride + a + 1) * 2,
          px = x - a - 0.15 - jitter[k],
          py = y - b - 0.15 - jitter[k + 1],
          q = px * px + py * py;
        if (q < d) {
          d2 = d;
          d = q;
        } else if (q < d2) d2 = q;
      }
    return Math.sqrt(d2) - Math.sqrt(d);
  };
}

function minerals(size) {
  const bytes = new Uint8Array(size * size * 4);
  const base = noise(5, 4),
    fleck = noise(23, 8),
    pore = noise(67, 12),
    crack = fractures(7);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4,
        u = x / size,
        v = y / size;
      const g = hash(x, y, 11),
        b = base(u, v),
        f = fleck(u, v),
        p = pore(u, v);
      const d = crack(u + 0.057 * f + 0.017 * p, v + 0.053 * b + 0.041 * f);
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
        const rim = clamp((Math.abs(f) - 0.80) * 5),
          vein = clamp(1 - Math.abs(v) * 15) * (1 - t);
        const g =
          tilt *
          (0.43 + 0.64 * t + v * 0.34 + vein * 0.55 + rim * 0.19 + 0.12 * sn + 0.076 * hash(i, j, 1));
        bytes[k] = byte((0.146 + 0.285 * tone) * g);
        bytes[k + 1] = byte((0.34 + 0.255 * tone) * g);
        bytes[k + 2] = byte((0.251 - 0.073 * tone) * g);
        bytes[k + 3] = byte(
          dew && Math.hypot(v - 0.16, (t - 0.7) * 4) < 0.17 ? 1 : rim * 0.13 + t * 0.065 + g * 0.083,
        );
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
  const wear = noise(37, 5),
    fine = noise(112, 9),
    stain = noise(6, 12);
  const bytes = new Uint8Array(size * size * 4),
    height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        j = y * size + x,
        k = 4 * j;
      const mark = wear(u, v),
        tiny = fine(u, v),
        macro = stain(u, v),
        grain = hash(x, y, 3);
      const q = v * 10 + (mark - 0.5) * 0.027 + (tiny - 0.5) * 0.019,
        row = Math.floor(q),
        r = u * 6 + 0.5 * (row & 1) + (tiny - 0.5) * 0.019,
        col = Math.floor(r);
      const a = Math.abs(r - col - 0.5) * 1.6667,
        b = Math.abs(q - row - 0.5),
        gap = Math.min(0.833 - a, 0.5 - b, (1.272 - a - b) * 0.71);
      const tone = hash(wrap(col, 6), wrap(row, 10), 33);
      // Chipping follows the grain along the joint. At glancing angles
      // the bevel remains pale in albedo, even in the smaller mip levels.
      const chip = clamp((0.41 - tiny * 0.44 - mark * 0.56) * 3);
      const lip = gap + 0.022 * (grain - 0.43) - 0.061 * chip;
      const edge = clamp((lip - 0.009) * 27);
      const patina = clamp(1 - Math.abs(lip - 0.049) * 25);
      height[j] = edge * 0.53 + 0.17 * tiny + mark * 0.29 + (grain - 0.5) * 0.087 + tone * 0.17;
      const slab = 0.094 + tone * 0.202 + mark * 0.129 + macro * 0.144 + tiny * 0.087 + grain * 0.114;
      bytes[k] = byte(mix(0.071 + grain * 0.093, slab + 0.115 * patina, edge));
      bytes[k + 1] = byte((tone * 0.28 + 0.58 * macro + 0.14 * mark) * (0.26 + 0.74 * edge));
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

// Orthographically project each architectural face once toward the floor.
// The other height slices are translated projections, clipped by the
// interpolated height of the triangle. This keeps archways and windows
// open to the moon, with no per-frame shadow pass or extra sampler.
function castStonework(shade, chunks, sx, sz) {
  const n = fieldSize;
  const dx = 0.38 / 0.62,
    dz = -0.79 / 0.62;
  const planes = [0.02, 0.58, 1.16, 1.74];
  const shiftX = planes.map((y) => (-dx * y) / sx),
    shiftZ = planes.map((y) => (-dz * y) / sz);
  let uv = new Float32Array(0);
  for (const {
    mesh: { vertices: v, index },
  } of chunks) {
    const size = v.length / 7;
    if (uv.length < size * 3) uv = new Float32Array(size * 3);
    for (let j = 0; j < size; j++) {
      const h = v[j * 7 + 1];
      uv[j * 3] = (v[j * 7] + h * dx) / sx - 0.5;
      uv[j * 3 + 1] = (v[j * 7 + 2] + h * dz) / sz - 0.5;
      uv[j * 3 + 2] = h;
    }
    for (let j = 0; j < index.length; j += 3) {
      const a = index[j] * 3,
        b = index[j + 1] * 3,
        c = index[j + 2] * 3;
      const x = uv[a],
        z = uv[a + 1],
        h = uv[a + 2];
      const bx = uv[b] - x,
        bz = uv[b + 1] - z,
        bh = uv[b + 2] - h;
      const cx = uv[c] - x,
        cz = uv[c + 1] - z,
        ch = uv[c + 2] - h;
      const det = bx * cz - cx * bz;
      if (Math.abs(det) < 1e-5) continue;
      const left = Math.min(0, bx, cx),
        right = Math.max(0, bx, cx);
      const bottom = Math.min(0, bz, cz),
        top = Math.max(0, bz, cz);
      const maxH = h + Math.max(0, bh, ch);
      const du = cz / det,
        dv = -bz / det;
      for (let k = 0; k < planes.length && planes[k] < maxH; k++) {
        const X = x + shiftX[k],
          Z = z + shiftZ[k];
        const i0 = Math.max(0, Math.ceil(X + left)),
          i1 = Math.min(n - 1, Math.floor(X + right));
        const j0 = Math.max(0, Math.ceil(Z + bottom)),
          j1 = Math.min(n - 1, Math.floor(Z + top));
        for (let t = j0; t <= j1; t++) {
          let u = (i0 - X) * du - ((t - Z) * cx) / det,
            w = (i0 - X) * dv + ((t - Z) * bx) / det;
          for (let i = i0; i <= i1; i++, u += du, w += dv) {
            if (u >= 0 && w >= 0 && u + w <= 1 && h + u * bh + w * ch > planes[k])
              shade[(t * n + i) * 4 + k] = 0;
          }
        }
      }
    }
  }
}

function fields(lamps, stonework) {
  const n = fieldSize,
    sx = gardenSize / n,
    sz = gardenDepth / n;
  const shade = new Uint8Array(n * n * 4).fill(255),
    light = new Uint8Array(n * n * 4);
  const obstacles = walls.map((rect, i) => ({
    rect,
    h: i < originalHedges.length ? hedgeHeight : outerHeight,
  }));
  // The mesh pass already casts the tall posts and monuments. Keep
  // their exact ground footprints for the contact / moss channel below.
  const heights = { bench: 0.435, fountain: 1.01, plinth: 0.71, pier: 2.36, obelisk: 2.65, tomb: 0.87 };
  gardenProps.forEach((p, i) => {
    const castMesh = stonework && ['pier', 'obelisk', 'tomb'].includes(p.kind);
    obstacles.push({ rect: propWalls[i], h: castMesh ? 0 : heights[p.kind] });
  });
  if (stonework) castStonework(shade, stonework, sx, sz);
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
    for (
      let j = Math.max(0, Math.floor((b - 0.68) / sz));
      j <= Math.min(n - 1, Math.ceil((d + 0.68) / sz));
      j++
    ) {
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
        const f = byte((1 - clamp(Math.hypot(x, z) / 3.4)) ** 1.56);
        if (!f) continue;
        // Where two sconces face one another, a sudden change of dominant
        // light would draw a bright line down the centre of metal surfaces.
        const t = f ** 3 / (f ** 3 + light[k] ** 3);
        light[k] = Math.max(f, light[k]);
        light[k + 2] = Math.round(mix(light[k + 2], byte(0.5 - x / 7), t));
        light[k + 3] = Math.round(mix(light[k + 3], byte(0.5 - z / 7), t));
      }
  }
  return { shade, light };
}
export function materials(lamps, stonework) {
  const { shade, light } = fields(lamps, stonework);
  return {
    mineral: { size: 256, data: minerals(256) },
    leaves: { size: 512, data: leaves(512) },
    slate: { size: 512, data: paving(512) },
    shadow: { size: fieldSize, data: shade, baked: true },
    radiance: { size: fieldSize, data: light, baked: true },
  };
}
