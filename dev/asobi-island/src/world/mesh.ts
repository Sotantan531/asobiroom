import * as T from 'three';

export const PI = Math.PI,
  TAU = 2 * PI;
export const { clamp, lerp } = T.MathUtils;
export function smooth(a: number, b: number, x: number) {
  const v = clamp((x - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
}
export type Point = T.Vector3;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const polar = (angle: number, radius = 1, y = 0) =>
  v(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
export const offset = (p: Point, x = 0, y = 0, z = 0) => v(p.x + x, p.y + y, p.z + z);
export const radial = (p: Point, angle: number, radius: number, h = 0) => polar(angle, radius, h).add(p);
export const midway = (p: Point, q: Point, t = 0.5) => v().lerpVectors(p, q, t);
export const up = v(0, 1, 0);

export class Sequence {
  constructor(private state: number) {}
  next() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  between(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  angle() {
    return this.next() * TAU;
  }
  pick<K>(values: readonly K[]): K {
    return values[Math.floor(this.next() * values.length)];
  }
}

// Noise for eroded rock profiles. Independent of the simulation's RNG.
export function hash(x: number, z: number) {
  let i = Math.imul(x, 0x2c1b3c6d) ^ Math.imul(z, 0x297a2d39);
  i = Math.imul(i ^ (i >>> 15), 0x45d9f3b);
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const fx = smooth(0, 1, x - ix),
    fz = smooth(0, 1, z - iz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), fx), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}

export type Tint = number | T.Color;
const pigments = new Map<number, T.Color>();
export function ink(c: Tint): T.Color {
  if (typeof c !== 'number') return c;
  let color = pigments.get(c);
  if (!color) {
    color = new T.Color(c);
    pigments.set(c, color);
  }
  return color;
}
export function mix(a: Tint, b: Tint, t: number) {
  return ink(a).clone().lerp(ink(b), t);
}
export function tone(a: Tint, f: number) {
  return ink(a).clone().multiplyScalar(f);
}
// Atlas cells. UVs are local to an object or a surface, remaining continuous over its bevels.
export const enum Finish {
  Plain,
  Limestone,
  Basalt,
  Timber,
  Bark,
  Thatch,
  Leaf,
  Petal,
  Gilt,
  Sand,
  Cord,
  Canvas,
  Plank,
  Moss,
  Marble,
  Granite,
}
export type Surface = Finish | 'raw';
export type Profile = [number, number, number?, number?];
export type Radii = number | number[];
export const frame = (p: Point, yaw = 0, scale = 1) =>
  new T.Matrix4()
    .makeRotationY(yaw)
    .scale(v(scale, scale, scale))
    .setPosition(p);
const rotateInto = (axis: Point) => {
  const a = (Math.abs(axis.y) > 0.9 ? v(0, 0, 1) : up.clone()).cross(axis).normalize();
  const b = axis.clone().cross(a).normalize();
  return new T.Matrix4().makeBasis(a, axis, b.negate());
};

/** Sculpt small props directly in a local frame. Every part of a static cluster
 * is welded into one indexed BufferGeometry before it reaches the renderer. */
export class Clay {
  private xyz: number[] = [];
  private tint: number[] = [];
  private uv: number[] = [];
  private tris: number[] = [];
  private seams: number[] = [];
  seam(a: number, b: number) {
    this.seams.push(a, b);
  }
  private matrix?: T.Matrix4;
  private scratch = v();
  get size() {
    return this.xyz.length / 3;
  }
  get triangles() {
    return this.tris.length / 3;
  }

  at(m: T.Matrix4, draw: () => void) {
    const last = this.matrix;
    this.matrix = last ? new T.Matrix4().multiplyMatrices(last, m) : m;
    draw();
    this.matrix = last;
  }
  place(p: Point, yaw: number, scale: number, draw: () => void) {
    this.at(frame(p, yaw, scale), draw);
  }

  vertex(p: Point, c: Tint, s: Surface = 0, u = 0.5, w = 0.5, light = 1) {
    if (this.matrix) p = this.scratch.copy(p).applyMatrix4(this.matrix);
    const i = this.size,
      col = ink(c);
    this.xyz.push(p.x, p.y, p.z);
    this.tint.push(col.r * light, col.g * light, col.b * light);
    if (s === 'raw') this.uv.push(u, w);
    else this.uv.push(((s % 4) + 0.018 + u * 0.964) * 0.25, (Math.floor(s / 4) + 0.018 + w * 0.964) * 0.25);
    return i;
  }
  tri(a: number, b: number, c: number) {
    this.tris.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.tris.push(a, b, d, b, c, d);
  }
  sheet(a: Point, b: Point, c: Point, d: Point, col: Tint, s: Surface = 0, shade = 1) {
    const i = this.vertex(a, col, s, 0, 0, shade);
    this.vertex(b, col, s, 1, 0, shade);
    this.vertex(c, col, s, 1, 1);
    this.vertex(d, col, s, 0, 1);
    this.quad(i, i + 1, i + 2, i + 3);
  }

  /** Closed axial profile, with a shared normal strip and single cap centers. */
  body(p: Point, rings: Profile[], c: Tint, s: Surface = 0, sides = 10, start = 0) {
    const begin = this.size;
    const bottom = rings[0][0],
      h = rings.at(-1)![0] - bottom || 1;
    const r = v();
    let index = begin;
    for (let j = 0; j < rings.length; j++) {
      const [dy, rx, rz = rx, light = 1] = rings[j];
      const q = (dy - bottom) / h;
      for (let i = 0; i <= sides; i++) {
        const t = i / sides,
          a = t * TAU + start;
        r.set(p.x + rx * Math.sin(a), p.y + dy, p.z + rz * Math.cos(a));
        this.vertex(r, c, s, t, q, light);
        if (j > 0 && i > 0) this.quad(index - sides - 2, index - sides - 1, index, index - 1);
        index++;
      }
      this.seam(index - sides - 1, index - 1);
    }
    for (const top of [false, true]) {
      const row = top ? rings.length - 1 : 0,
        [dy, , , light = 1] = rings[row];
      const o = this.vertex(offset(p, 0, dy), c, s, 0.5, 0.5, light);
      let j = begin + row * (sides + 1);
      for (let i = 0; i < sides; i++, j++) {
        if (top) this.tri(o, j, j + 1);
        else this.tri(o, j + 1, j);
      }
    }
  }
  oval(p: Point, rx: number, ry: number, rz: number, c: Tint, s: Surface = 0, sides = 10, stacks = 5) {
    const rings: Profile[] = [];
    for (let j = 0; j <= stacks; j++) {
      const a = lerp(-1.36, 1.36, j / stacks),
        k = Math.cos(a);
      rings.push([ry * Math.sin(a), rx * k, rz * k, 0.7 + 0.34 * (j / stacks)]);
    }
    this.body(p, rings, c, s, sides);
  }
  /** Swept path with rotation-minimising section frames. */
  pipe(path: Point[], radius: Radii, c: Tint, s: Surface = 0, sides = 6, seal = true) {
    const base = this.size;
    let right: Point | undefined;
    const t = v(),
      n = v(),
      p = v();
    for (let j = 0; j < path.length; j++) {
      t.subVectors(path[Math.min(j + 1, path.length - 1)], path[Math.max(0, j - 1)]).normalize();
      if (!right) right = (Math.abs(t.z) < 0.93 ? v(0, 0, 1) : up.clone()).cross(t).normalize();
      else right.addScaledVector(t, -right.dot(t)).normalize();
      n.crossVectors(right, t);
      const r = typeof radius === 'number' ? radius : radius[j];
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU;
        p.copy(path[j])
          .addScaledVector(n, r * Math.cos(a))
          .addScaledVector(right, r * Math.sin(a));
        const id = this.vertex(p, c, s, i / sides, j / (path.length - 1));
        if (i && j) this.quad(id - sides - 2, id - sides - 1, id, id - 1);
        if (i === sides) this.seam(id - sides, id);
      }
    }
    if (seal)
      for (const top of [false, true]) {
        const j = top ? path.length - 1 : 0;
        const o = this.vertex(path[j], c, s);
        let i = base + j * (sides + 1);
        for (let k = 0; k < sides; k++, i++) {
          if (top) this.tri(o, i, i + 1);
          else this.tri(o, i + 1, i);
        }
      }
  }
  post(a: Point, b: Point, r: number, c: Tint, s: Surface = 0, sides = 8, tip = r) {
    this.pipe([a, b], [r, tip], c, s, sides);
  }
  /** Bevelled block, oriented faces get independent grain and normals. */
  block(p: Point, w: number, h: number, d: number, c: Tint, s: Surface = 0, round = 0.08) {
    const x = w / 2,
      y = h / 2,
      z = d / 2,
      b = Math.min(round, x * 0.44, y * 0.44, z * 0.44);
    const profile: [
      [number, number, number],
      [number, number, number],
      [number, number, number],
      [number, number, number],
    ] = [
      [-y, b, 0.72],
      [-y + b, 0, 0.87],
      [y - b, 0, 1],
      [y, b, 1.07],
    ];
    const rings = profile.map(([a, cut]) => {
      const X = x - cut,
        Z = z - cut,
        t = b - cut * 0.72;
      return [
        [-X + t, Z],
        [X - t, Z],
        [X, Z - t],
        [X, -Z + t],
        [X - t, -Z],
        [-X + t, -Z],
        [-X, -Z + t],
        [-X, Z - t],
      ].map(([dx, dz]) => offset(p, dx, a, dz));
    });
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      for (let j = 0; j < 4; j++) {
        const q = [0, 0.085, 0.915, 1][j],
          lit = profile[j][2];
        const j1 = this.vertex(rings[j][i], c, s, 0, q, lit);
        this.vertex(rings[j][k], c, s, 1, q, lit);
        if (j) this.quad(j1 - 2, j1 - 1, j1 + 1, j1);
      }
    }
    for (const j of [0, 3]) {
      const base = this.size;
      for (const a of rings[j])
        this.vertex(a, c, s, (a.x - p.x) / w + 0.5, (a.z - p.z) / d + 0.5, profile[j][2]);
      for (let i = 1; i < 7; i++) {
        if (!j) this.tri(base, base + i + 1, base + i);
        else this.tri(base, base + i, base + i + 1);
      }
    }
  }
  beam(a: Point, b: Point, w: number, h: number, c: Tint, s: Surface = 0, bevel = 0.055) {
    const d = v().subVectors(b, a);
    const l = d.length();
    const m = rotateInto(d.normalize()).setPosition(midway(a, b));
    this.at(m, () => this.block(v(), w, l, h, c, s, bevel));
  }
  /** Star relief in the XY plane. The raised facets stay legible at distance. */
  badge(p: Point, r: number, z: number, c: Tint, points = 5, phase = 0, ratio = 0.5) {
    const start = this.size;
    for (let i = 0; i < points * 2; i++) {
      const a = (i * PI) / points + phase,
        arm = i % 2 ? ratio : 1;
      this.vertex(
        offset(p, Math.sin(a) * arm * r, Math.cos(a) * arm * r),
        c,
        Finish.Gilt,
        0.5 + 0.46 * arm * Math.sin(a),
        0.5 + 0.46 * arm * Math.cos(a),
        i % 2 ? 0.82 : 1.2,
      );
    }
    const tip = this.vertex(offset(p, 0, 0, z), c, Finish.Gilt, 0.5, 0.5, 1.4);
    for (let i = 0; i < points * 2; i++) {
      this.tri(tip, start + ((i + 1) % (points * 2)), start + i);
    }
  }

  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.tris);
    this.xyz = [];
    this.tint = [];
    this.uv = [];
    this.tris = [];
    g.computeVertexNormals();
    // UV wrap duplicates the first point. Average the two seam normals.
    const normals = g.getAttribute('normal');
    const a = v(),
      b = v();
    for (let i = 0; i < this.seams.length; i += 2) {
      const k = this.seams[i],
        j = this.seams[i + 1];
      a.fromBufferAttribute(normals, k);
      b.fromBufferAttribute(normals, j);
      a.add(b).normalize();
      normals.setXYZ(k, a.x, a.y, a.z);
      normals.setXYZ(j, a.x, a.y, a.z);
    }
    this.seams = [];
    g.computeBoundingSphere();
    return g;
  }
  finish(parent: T.Object3D, material: T.Material, name: string, cast = true, receive = true) {
    const mesh = new T.Mesh(this.geometry(), material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }
}
