// Low-poly architectural kit shared between the locked gate, lanterns,
// reliefs and devices. Units are metres. The surface ID lives in component 7.
export const material = {
  limestone: 0,
  boxwood: 1,
  pavement: 2,
  cedar: 3,
  bark: 4,
  iron: 5,
  ember: 6,
  marble: 7,
  dark: 8,
  cyan: 9,
  agedBrass: 10,
  alarm: 11,
  ivy: 12,
  red: 13,
  hair: 14,
  weep: 15,
  void: 16,
  sun: 17,
  brick: 18,
  gold: 19,
  water: 20,
  patina: 21,
  steel: 22,
  fallen: 23,
  mist: 24,
  glass: 25,
};
export const TAU = Math.PI * 2;
const diff = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
export function rng(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export class Casting {
  constructor() {
    this.p = [];
    this.i = [];
  }
  vertex(m, v, n) {
    const k = this.p.length / 7;
    this.p.push(v[0], v[1], v[2], n[0], n[1], n[2], m);
    return k;
  }
  face(m, a, b, c, d) {
    const n = unit(cross(diff(b, a), diff(c, a)));
    const k = this.vertex(m, a, n);
    this.vertex(m, b, n);
    this.vertex(m, c, n);
    this.i.push(k, k + 1, k + 2);
    if (d) {
      this.vertex(m, d, n);
      this.i.push(k, k + 2, k + 3);
    }
  }
  // Ordered clockwise as seen from above in the X-right, +Z-forward view.
  box(m, x, y, z, w, h, d) {
    const X = x + w,
      Y = y + h,
      Z = z + d;
    this.face(m, [x, y, z], [x, Y, z], [X, Y, z], [X, y, z]);
    this.face(m, [X, y, Z], [X, Y, Z], [x, Y, Z], [x, y, Z]);
    this.face(m, [x, y, Z], [x, Y, Z], [x, Y, z], [x, y, z]);
    this.face(m, [X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]);
    this.face(m, [x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]);
    this.face(m, [x, y, Z], [x, y, z], [X, y, z], [X, y, Z]);
  }
  // Sweep a finite-radius wire along a piecewise curve. Parallel transport
  // keeps the cross section continuous around corners and over verticals.
  wire(m, path, radius, sides = 6, closed = false) {
    const size = path.length,
      start = this.p.length / 7;
    let side, previous;
    for (let j = 0; j < size; j++) {
      const p = path[j],
        q = path[closed ? (j + size - 1) % size : Math.max(j - 1, 0)],
        r = path[closed ? (j + 1) % size : Math.min(j + 1, size - 1)];
      const tangent = unit(diff(r, q));
      if (!side) {
        side = Math.abs(tangent[1]) > 0.93 ? [1, 0, 0] : [0, 1, 0];
      } else {
        // Rotate the previous frame through the shortest arc, including
        // right-angle bends where a simple tangent projection can collapse.
        const axis = cross(previous, tangent);
        const c = previous[0] * tangent[0] + previous[1] * tangent[1] + previous[2] * tangent[2];
        if (c > -0.999999) {
          const u = cross(axis, side),
            v = cross(axis, u);
          side = side.map((value, k) => value + u[k] + v[k] / (1 + c));
        }
      }
      previous = tangent;
      const b = unit(cross(tangent, side));
      side = cross(b, tangent);
      for (let i = 0; i < sides; i++) {
        const a = (TAU * i) / sides,
          c = Math.cos(a),
          s = Math.sin(a),
          n = side.map((v, k) => v * c + b[k] * s);
        this.vertex(
          m,
          p.map((v, k) => v + n[k] * radius),
          n,
        );
      }
    }
    for (let j = 0; j < (closed ? size : size - 1); j++)
      for (let i = 0; i < sides; i++) {
        const a = start + j * sides,
          b = start + ((j + 1) % size) * sides,
          t = (i + 1) % sides;
        this.i.push(a + i, a + t, b + i, a + t, b + t, b + i);
      }
  }
  ring(m, x, y, z, w, h, r, n = 16, tilt = 0) {
    this.wire(
      m,
      Array.from({ length: n }, (_, i) => {
        const a = (TAU * i) / n,
          s = Math.sin(a) * h;
        return [x + w * Math.cos(a), y + s * Math.cos(tilt), z + s * Math.sin(tilt)];
      }),
      r,
      5,
      true,
    );
  }
  // Profile goes from bottom to top, as [radius, height]. A radius of 0
  // closes the cap without the usual degenerate companion triangles.
  turn(m, x, y, z, profile, sides = 12, flat = false, offset = 0) {
    const cs = [],
      sn = [];
    for (let i = 0; i <= sides; i++) {
      const a = (TAU * (i % sides)) / sides + offset;
      cs.push(Math.cos(a));
      sn.push(Math.sin(a));
    }
    for (let j = 1; j < profile.length; j++) {
      const [r, h] = profile[j - 1],
        [R, H] = profile[j],
        dh = H - h,
        dr = r - R,
        n = Math.hypot(dh, dr);
      const p = (i, u, v) => [x + cs[i] * u, y + v, z + sn[i] * u];
      if (flat) {
        for (let k = 0; k < sides; k++) {
          const a = p(k, r, h),
            b = p(k, R, H),
            c = p(k + 1, R, H),
            d = p(k + 1, r, h);
          if (r === 0) this.face(m, a, b, c);
          else if (R === 0) this.face(m, a, b, d);
          else this.face(m, a, b, c, d);
        }
        continue;
      }
      const base = this.p.length / 7;
      for (let k = 0; k < sides; k++) {
        const norm = [(cs[k] * dh) / n, dr / n, (sn[k] * dh) / n];
        this.vertex(m, p(k, r, h), norm);
        this.vertex(m, p(k, R, H), norm);
      }
      for (let k = 0; k < sides; k++) {
        const a = base + 2 * k,
          b = base + 2 * ((k + 1) % sides);
        if (R) this.i.push(a, a + 1, b + 1);
        if (r) this.i.push(a, b + 1, b);
      }
    }
  }
  build() {
    if (this.p.length / 7 > 65535) throw Error('Garden tile exceeds the WebGL1 index budget');
    const geo = { vertices: new Float32Array(this.p), index: new Uint16Array(this.i) };
    this.p = [];
    this.i = [];
    return geo;
  }
}

export function boundsOf(geometry) {
  const v = geometry.vertices;
  let x = Infinity,
    z = Infinity,
    X = -Infinity,
    Z = -Infinity,
    y = Infinity,
    Y = -Infinity;
  for (let i = 0; i < v.length; i += 7) {
    x = Math.min(x, v[i]);
    X = Math.max(X, v[i]);
    y = Math.min(y, v[i + 1]);
    Y = Math.max(Y, v[i + 1]);
    z = Math.min(z, v[i + 2]);
    Z = Math.max(Z, v[i + 2]);
  }
  return {
    x: (x + X) * 0.5,
    y: (y + Y) * 0.5,
    z: (z + Z) * 0.5,
    w: (X - x) * 0.5,
    h: (Y - y) * 0.5,
    d: (Z - z) * 0.5,
  };
}
