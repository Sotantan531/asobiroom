// Metres. +Y up, +Z towards the viewer. A rigid frame is three basis vectors
// followed by its origin, stored column-first. The software and WebGL paths
// share one indexed position, normal, colour, surface and UV stream.
export const TAU = Math.PI * 2,
  STRIDE = 12;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function unit(a) {
  const length = Math.hypot(...a);
  return length > 1e-12 ? mul(a, 1 / length) : [0, 1, 0];
}
export const rotate = (m, [x, y, z]) => [
  x * m[0] + y * m[3] + z * m[6],
  x * m[1] + y * m[4] + z * m[7],
  x * m[2] + y * m[5] + z * m[8],
];
export const point = (m, p) => {
  const a = rotate(m, p);
  a[0] += m[9];
  a[1] += m[10];
  a[2] += m[11];
  return a;
};
export const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export function frame([x, y, z], yaw = 0, pitch = 0, roll = 0) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    c = Math.cos(pitch),
    d = Math.sin(pitch),
    e = Math.cos(roll),
    f = Math.sin(roll);
  return [
    a * e + b * d * f,
    c * f,
    -b * e + a * d * f,
    b * d * e - a * f,
    c * e,
    a * d * e + b * f,
    b * c,
    -d,
    a * c,
    x,
    y,
    z,
  ];
}
export function combine(a, b) {
  return [...rotate(a, b), ...rotate(a, b.slice(3)), ...rotate(a, b.slice(6)), ...point(a, b.slice(9))];
}
export function hinge(origin, yaw, pitch, roll) {
  const m = frame(origin, yaw, pitch, roll),
    p = rotate(m, origin);
  for (let j = 0; j < 3; j++) m[j + 9] -= p[j];
  return m;
}
export const rng = (seed) => () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export const tint = (c) =>
  typeof c === 'number' ? [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255] : c;
export function blend(a, b, t) {
  a = tint(a);
  b = tint(b);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
// Cubic interpolation through authored control rows. Duplicate the end
// rows for a natural end tangent without requiring extra phantom controls.
export function spline(rows, t) {
  const n = rows.length - 1,
    k = clamp(t) * n,
    i = Math.min(n - 1, Math.floor(k)),
    u = k - i;
  const a = rows[Math.max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(n, i + 2)];
  return b.map(
    (p, j) =>
      p + 0.5 * u * (c[j] - a[j] + u * (2 * a[j] - 5 * p + 4 * c[j] - d[j] + u * (3 * (p - c[j]) + d[j] - a[j]))),
  );
}
export const MAT = {
  stone: 0,
  wood: 1,
  brass: 2,
  damask: 3,
  cloth: 4,
  skin: 5,
  bone: 6,
  hair: 7,
  iron: 8,
  glass: 9,
  glow: 10,
  foliage: 11,
  leather: 12,
  floor: 13,
  velvet: 14,
  ink: 15,
  sky: 16,
  moon: 17,
  slate: 18,
};

function coords([x, y, z], kind) {
  // Local coordinates are generated once and travel with moving bones.
  const strip = x + z * 0.97;
  switch (kind) {
    case MAT.damask:
      return [strip * 2.82, y * 2.35];
    case MAT.velvet:
      if (Math.abs(y) < 0.01) return [z * 1.27, x * 1.32];
      return [strip * 2.3, y * 2.4];
    case MAT.floor:
      return [x * 1.76 + 0.068 * z, z * 0.48];
    case MAT.hair:
      return [strip * 10, y * 0.68];
    case MAT.skin:
      return [(x + 0.45 * z) * 1.85, y * 1.76];
    case MAT.wood:
      return [strip * 2.01 + y * 0.021, y * 0.48 + z * 0.33];
    default:
      return [strip * 2.47, (y + z * 0.49) * 2.45];
  }
}
export class Forms {
  constructor() {
    this.matrix = identity;
    this.data = [];
    this.indices = [];
  }
  space(m, build) {
    const old = this.matrix;
    this.matrix = combine(old, m);
    build();
    this.matrix = old;
  }
  vertex(p, color, material, uv) {
    const i = this.data.length / STRIDE;
    const v = this.matrix === identity ? p : point(this.matrix, p);
    uv = uv || coords(v, material);
    this.data.push(...v, 0, 0, 0, ...tint(color), material, uv[0], uv[1]);
    return i;
  }
  smooth(a, b) {
    // Match the lighting across separate parametric patches at a seam.
    for (let k = 3; k <= 5; k++) {
      const left = a * STRIDE + k,
        right = b * STRIDE + k;
      this.data[left] = this.data[right] = this.data[left] + this.data[right];
    }
  }
  triangle(a, b, c) {
    const d = this.data,
      i = a * STRIDE,
      j = b * STRIDE,
      k = c * STRIDE;
    const x = d[j] - d[i],
      y = d[j + 1] - d[i + 1],
      z = d[j + 2] - d[i + 2];
    const X = d[k] - d[i],
      Y = d[k + 1] - d[i + 1],
      Z = d[k + 2] - d[i + 2];
    const nx = y * Z - z * Y,
      ny = z * X - x * Z,
      nz = x * Y - y * X;
    // Unit normals stop a broad adjacent patch from erasing a narrow crease.
    const square = nx * nx + ny * ny + nz * nz;
    if (square < 1e-20) return;
    const w = 1 / Math.sqrt(square);
    this.indices.push(a, b, c);
    for (let h of [i, j, k]) {
      d[h + 3] += nx * w;
      d[h + 4] += ny * w;
      d[h + 5] += nz * w;
    }
  }
  quad(a, b, c, d) {
    this.triangle(a, b, d);
    this.triangle(d, b, c);
  }
  // Winding follows du x dv. The wrapping dimension has exactly one seam
  // vertex. Surface samples can also supply a varying tint and explicit UV.
  grid(nx, ny, surface, material, color, { wrap = false, reverse = false, loop = false } = {}) {
    const width = wrap ? nx : nx + 1,
      height = loop ? ny : ny + 1,
      start = this.data.length / STRIDE;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const q = surface(x / nx, y / ny, x, y);
        this.vertex(q.p || q, q.color ?? color, material, q.uv);
      }
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const a = start + y * width,
          b = start + ((y + 1) % height) * width,
          r = (x + 1) % width;
        if (reverse) this.quad(a + x, b + x, b + r, a + r);
        else this.quad(a + x, a + r, b + r, b + x);
      }
  }
  // A ruled surface about Y, with optional local centre displacement,
  // rotation and ribbing per profile row.
  loft(rows, material, color, n = 16, shape) {
    this.grid(
      n,
      rows.length - 1,
      (u, v, i, j) => {
        const [y, rx, rz = rx, x = 0, z = 0, twist = 0] = rows[j];
        const a = u * TAU + twist;
        const p = [x + rx * Math.sin(a), y, z + rz * Math.cos(a)];
        return shape ? shape(p, a, v, i, j) : p;
      },
      material,
      color,
      { wrap: true },
    );
  }
  turn(p, profile, material, color, n = 16) {
    this.loft(
      profile.map(([r, h]) => [p[1] + h, r, r, p[0], p[2]]),
      material,
      color,
      n,
    );
  }
  ellipsoid([x, y, z], [w, h, d], material, color, n = 14, m = 9) {
    this.grid(
      n,
      m,
      (u, v) => {
        const a = TAU * u,
          t = (v - 0.5) * Math.PI,
          r = Math.cos(t);
        return [x + w * r * Math.sin(a), y + h * Math.sin(t), z + d * r * Math.cos(a)];
      },
      material,
      color,
      { wrap: true },
    );
  }
  // A rotation-minimising tube frame, so ridges follow the cable or curls
  // cleanly through vertical sections and inflection points.
  tube(controls, radius, material, color, n = 7, steps = 0, flatten = 1) {
    const path = steps ? Array.from({ length: steps + 1 }, (_, i) => spline(controls, i / steps)) : controls;
    let y;
    const frames = path.map((p, i) => {
      const dir = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]));
      if (!y) y = Math.abs(dir[2]) < 0.92 ? [0, 0, 1] : [1, 0, 0];
      const x = unit(cross(dir, y));
      y = unit(cross(x, dir));
      return [x, y];
    });
    this.grid(
      n,
      path.length - 1,
      (u, v, i, j) => {
        const [x, y] = frames[j],
          rad = typeof radius === 'function' ? radius(v) : radius;
        const a = TAU * u;
        const p = add(path[j], add(mul(x, rad * Math.cos(a)), mul(y, rad * flatten * Math.sin(a))));
        return p;
      },
      material,
      color,
      { wrap: true, reverse: true },
    );
  }
  box([x, y, z], [w, h, d], material, color) {
    const half = [w / 2, h / 2, d / 2];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3,
        k = (i + 2) % 3;
      for (let side = -1; side <= 1; side += 2) {
        const start = this.data.length / STRIDE;
        for (let index = 0; index < 4; index++) {
          const a = index === 1 || index === 2 ? 1 : -1,
            b = index > 1 ? 1 : -1;
          const p = [x, y, z];
          p[i] += half[i] * side;
          p[j] += half[j] * side * a;
          p[k] += half[k] * b;
          this.vertex(p, color, material);
        }
        this.quad(start, start + 1, start + 2, start + 3);
      }
    }
  }
  build() {
    const v = this.data,
      n = v.length / STRIDE;
    if (n > 65535) throw Error('Split this group for 16-bit indices');
    for (let k = 3; k < v.length; k += STRIDE) {
      const l = Math.hypot(v[k], v[k + 1], v[k + 2]);
      if (l > 1e-15) {
        v[k] /= l;
        v[k + 1] /= l;
        v[k + 2] /= l;
      } else v[k + 1] = 1;
    }
    return { v: new Float32Array(v), i: new Uint16Array(this.indices) };
  }
}
