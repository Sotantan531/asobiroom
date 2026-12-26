/**
 * Small indexed-surface toolkit for the four explorers. All design dimensions are in metres
 * in bind space. Cross sections, their centres and their colouring can vary independently.
 * The vertex streams are assembled once, not one Mesh/material per accessory.
 */
import { BufferGeometry, BufferAttribute, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';

export type V = [number, number, number];
export type RGB = [number, number, number];
export type Paint = number | RGB | ((u: number, v: number, point: V) => number | RGB);
export type Ring = [y: number, rx: number, rz: number, x?: number, z?: number, shape?: number];
export type Knot = [x: number, y: number, z: number, width?: number, depth?: number];
export type Weight = number | [a: number, b: number, second: number];
export type Finish = [rough: number, metal: number, grain: number];
export const FABRIC: Finish = [0.74, 0, 0.7],
  SKIN: Finish = [0.64, 0.01, 0.08],
  HAIR: Finish = [0.42, 0, 0.33],
  LEATHER: Finish = [0.56, 0.01, 0.46],
  ENAMEL: Finish = [0.32, 0.035, 0.1],
  METAL: Finish = [0.31, 0.72, 0.12],
  GLASS: Finish = [0.15, 0.28, 0],
  MATTE: Finish = [0.89, 0, 0];
export const TAU = 2 * Math.PI;
export const SIDES = [-1, 1] as const;
export const sq = (n: number) => n * n;
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const signed = (n: number, e: number) => Math.sign(n) * Math.pow(Math.abs(n), e);
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const lut = new Map<number, RGB>();
export function rgb(hex: number | RGB): RGB {
  if (Array.isArray(hex)) return hex;
  let c = lut.get(hex);
  if (!c) {
    c = new Color(hex).toArray() as RGB;
    lut.set(hex, c);
  }
  return c;
}
export function stain(hex: number | RGB, f: number): RGB {
  const a = rgb(hex);
  return [a[0] * f, a[1] * f, a[2] * f];
}
export function blend(from: number | RGB, to: number | RGB, f: number): RGB {
  const a = rgb(from),
    b = rgb(to);
  return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
}
export function smooth(f: number) {
  f = clamp(f);
  return f * f * (3 - 2 * f);
}
const ZERO: V = [0, 0, 0];
const identity = new Matrix4();
const cardinalX = new Vector3(1, 0, 0),
  cardinalY = new Vector3(0, 1, 0);

export class Surface {
  readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly elements: Uint16Array;
  private readonly bones: Uint8Array;
  private readonly weights: Float32Array;
  private readonly material: Float32Array;
  private readonly flow: Float32Array;
  private frame = identity;
  private indices = 0;
  private readonly positionsOnly: boolean;
  vertices = 0;
  muted = false;
  bone: Weight = 0;
  finish: Finish = FABRIC;
  /** Reserve contiguous streams for direct GPU upload. Morph variants only write positions. */
  constructor(
    readonly detail = true,
    capacity = detail ? 34800 : 20800,
    base?: Float32Array,
  ) {
    this.positionsOnly = base !== undefined;
    this.pos = base ? base.slice() : new Float32Array(capacity * 3);
    const n = base ? 0 : capacity;
    this.col = new Float32Array(n * 3);
    this.elements = new Uint16Array(n * 6);
    this.bones = new Uint8Array(n * 4);
    this.weights = new Float32Array(n * 4);
    this.material = new Float32Array(n * 3);
    this.flow = new Float32Array(n * 3);
  }
  at(p: V, rotation: V, draw: () => void) {
    const old = this.frame;
    const next = new Matrix4().makeRotationFromEuler(new Euler(...rotation));
    next.setPosition(...p);
    this.frame = old.clone().multiply(next);
    draw();
    this.frame = old;
  }
  bind(joint: Weight, draw: () => void) {
    const old = this.bone;
    this.bone = joint;
    draw();
    this.bone = old;
  }
  /** Absolute axis-aligned ring transform. Local y follows the supplied axis. */
  along(a: V, b: V, draw: (length: number) => void) {
    const old = this.frame;
    const tangent = new Vector3(...b).sub(new Vector3(...a));
    const len = tangent.length();
    const q = new Quaternion().setFromUnitVectors(cardinalY, tangent.normalize());
    const next = new Matrix4().makeRotationFromQuaternion(q).setPosition(...a);
    this.frame = old.clone().multiply(next);
    draw(len);
    this.frame = old;
  }
  vertex(p: V, c: number | RGB, weight: Weight = this.bone, finish: Finish = this.finish) {
    const i = this.vertices++,
      j = i * 3,
      k = i * 4;
    const x = p[0],
      y = p[1],
      z = p[2],
      pos = this.pos;
    if (this.frame === identity) {
      pos[j] = x;
      pos[j + 1] = y;
      pos[j + 2] = z;
    } else {
      const m = this.frame.elements;
      pos[j] = m[0] * x + m[4] * y + m[8] * z + m[12];
      pos[j + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      pos[j + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    if (this.positionsOnly) return i;
    const color = rgb(c);
    this.col[j] = color[0];
    this.col[j + 1] = color[1];
    this.col[j + 2] = color[2];
    this.material[j] = finish[0];
    this.material[j + 1] = finish[1];
    this.material[j + 2] = finish[2];
    if (typeof weight === 'number') {
      this.bones[k] = weight;
      this.weights[k] = 1;
    } else {
      this.bones[k] = weight[0];
      this.bones[k + 1] = weight[1];
      this.weights[k] = 1 - weight[2];
      this.weights[k + 1] = weight[2];
    }
    return i;
  }
  tri(a: number, b: number, c: number) {
    const i = this.indices;
    this.elements[i] = a;
    this.elements[i + 1] = b;
    this.elements[i + 2] = c;
    this.indices += 3;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.tri(a, b, d);
    this.tri(b, c, d);
  }
  patch(
    cols: number,
    rows: number,
    sample: (u: number, v: number) => V,
    paint: Paint,
    wrap = true,
    weight?: (u: number, v: number, p: V) => Weight,
    flip = false,
  ) {
    const start = this.vertices;
    const stride = cols + (wrap ? 0 : 1);
    if (this.muted) {
      this.vertices += (rows + 1) * stride;
      return start;
    }
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < stride; i++) {
        const u = i / cols,
          v = j / rows,
          p = sample(u, v);
        if (this.positionsOnly) {
          this.vertex(p, 0);
          continue;
        }
        const ink = typeof paint === 'function' ? paint(u, v, p) : paint;
        const index = this.vertex(p, ink, weight?.(u, v, p));
        if (this.finish === HAIR) {
          this.flow[3 * index] = Math.sin(TAU * u);
          this.flow[3 * index + 1] = Math.cos(TAU * u);
          this.flow[3 * index + 2] = v;
        }
      }
    if (this.positionsOnly) return start;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = start + j * stride + i,
          b = i + 1 === stride ? a + 1 - stride : a + 1;
        if (flip) this.quad(a, a + stride, b + stride, b);
        else this.quad(a, b, b + stride, a + stride);
      }
    return start;
  }
  /** Loft closed, matching horizontal sections. Profile progression is bottom to top. */
  loft(rings: Ring[], paint: Paint, steps = 16, weights?: Weight[], caps = true) {
    const n = this.segments(steps);
    const start = this.patch(
      n,
      rings.length - 1,
      (u, v) => {
        const [y, rx, rz, x = 0, z = 0, k = 1] = rings[Math.round(v * (rings.length - 1))];
        const t = u * TAU;
        return [x + rx * signed(Math.sin(t), k), y, z + rz * signed(Math.cos(t), k)];
      },
      paint,
      true,
      weights ? (_, v) => weights[Math.round(v * (rings.length - 1))] : undefined,
    );
    if (caps) this.cap(start, n, rings.length - 1);
    return start;
  }
  /** Symmetric fans avoid a stretched normal or colour at the seam of closed sections. */
  cap(start: number, n: number, rows: number) {
    if (this.muted) {
      this.vertices += 2;
      return;
    }
    for (const side of [0, 1]) {
      const root = start + side * rows * n;
      const center = this.vertices++;
      for (const attr of [this.pos, this.col, this.material, this.flow]) {
        let x = 0,
          y = 0,
          z = 0;
        for (let i = root * 3; i < (root + n) * 3; i += 3) {
          x += attr[i];
          y += attr[i + 1];
          z += attr[i + 2];
        }
        attr[center * 3] = x / n;
        attr[center * 3 + 1] = y / n;
        attr[center * 3 + 2] = z / n;
        if (this.positionsOnly) break;
      }
      if (this.positionsOnly) continue;
      for (let j = 0; j < 4; j++) {
        this.bones[center * 4 + j] = this.bones[root * 4 + j];
        this.weights[center * 4 + j] = this.weights[root * 4 + j];
      }
      for (let i = 0; i < n; i++) {
        const a = root + i,
          b = root + ((i + 1) % n);
        this.tri(center, side ? a : b, side ? b : a);
      }
    }
  }
  segments(n: number) {
    return this.detail ? n : Math.max(4, Math.round(0.62 * n));
  }
  orb(c: V, r: V, paint: Paint, n = 12, m = 7, shape = 1) {
    n = this.segments(n);
    if (!this.detail) m = Math.max(4, Math.round(m * 0.73));
    const base = this.patch(
      n,
      m,
      (u, v) => {
        const a = u * TAU,
          b = (v - 0.5) * (Math.PI - 0.075);
        const d = signed(Math.cos(b), shape);
        return [
          c[0] + r[0] * signed(Math.sin(a), shape) * d,
          c[1] + r[1] * signed(Math.sin(b), shape),
          c[2] + r[2] * signed(Math.cos(a), shape) * d,
        ];
      },
      paint,
    );
    this.cap(base, n, m);
  }
  /**
   * Catmull-Rom loft. Width is the radius across the visible face, depth along its normal.
   * The front follows an approximately rotation-minimising frame through vertical tangents.
   */
  sweep(path: Knot[], radius: number, paint: Paint, n = 7, divisions = 2, front: V = [0, 0, 1]) {
    const segs = path.length - 1;
    const rows = segs * (this.detail ? divisions : Math.max(1, Math.round(divisions * 0.6)));
    n = this.segments(n);
    if (this.muted) {
      this.vertices += n * (rows + 1) + 2;
      return;
    }
    const normal = new Vector3(...front),
      axis = new Vector3(),
      across = new Vector3(),
      center = new Vector3();
    let w = 0,
      dep = 0;
    const start = this.patch(
      n,
      rows,
      (u, v) => {
        if (!u) {
          const step = v * segs,
            k = Math.min(segs - 1, Math.floor(step)),
            t = step - k;
          const p0 = path[Math.max(0, k - 1)],
            p1 = path[k],
            p2 = path[k + 1],
            p3 = path[Math.min(segs, k + 2)];
          const t2 = t * t,
            t3 = t * t2;
          const a = t2 - 0.5 * (t + t3),
            b = 1 - 2.5 * t2 + 1.5 * t3,
            c = 0.5 * t + 2 * t2 - 1.5 * t3,
            d = 0.5 * (t3 - t2);
          const a1 = -0.5 + 2 * t - 1.5 * t2,
            b1 = -5 * t + 4.5 * t2,
            c1 = 0.5 + 4 * t - 4.5 * t2,
            d1 = 1.5 * t2 - t;
          center.set(
            a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
            a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
            a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
          );
          axis
            .set(
              a1 * p0[0] + b1 * p1[0] + c1 * p2[0] + d1 * p3[0],
              a1 * p0[1] + b1 * p1[1] + c1 * p2[1] + d1 * p3[1],
              a1 * p0[2] + b1 * p1[2] + c1 * p2[2] + d1 * p3[2],
            )
            .normalize();
          const w0 = p0[3] ?? radius,
            w1 = p1[3] ?? radius,
            w2 = p2[3] ?? radius,
            w3 = p3[3] ?? radius;
          w = Math.max(0.0003, a * w0 + b * w1 + c * w2 + d * w3);
          dep = Math.max(0.0003, a * (p0[4] ?? w0) + b * (p1[4] ?? w1) + c * (p2[4] ?? w2) + d * (p3[4] ?? w3));
          across.crossVectors(axis, normal);
          if (across.lengthSq() < 1e-8)
            across.crossVectors(axis, Math.abs(axis.y) > 0.9 ? cardinalX : cardinalY);
          across.normalize();
          normal.crossVectors(across, axis).normalize();
        }
        const x = Math.sin(u * TAU) * w,
          z = Math.cos(u * TAU) * dep;
        return [
          center.x + x * across.x + z * normal.x,
          center.y + x * across.y + z * normal.y,
          center.z + x * across.z + z * normal.z,
        ];
      },
      paint,
    );
    this.cap(start, n, rows);
  }
  /** Soft bevelled strap, plate or case with full thickness, facing +Z. */
  case(c: V, size: V, round: number, paint: Paint, n = 3) {
    const [x, y, z] = c,
      [w, h, d] = size.map((v) => v / 2);
    const r = Math.min(w * 0.97, h * 0.97, round);
    const bevel = Math.min(r * 0.67, d * 0.45, 0.009);
    const k = this.detail ? n : Math.max(1, n - 1);
    const rings = [
      [bevel, -d],
      [0, bevel - d],
      [0, d - bevel],
      [bevel * 0.26, d - bevel * 0.26],
      [bevel, d],
    ];
    const steps = (k + 1) * 4;
    const start = this.patch(
      steps,
      4,
      (u, v) => {
        const i = Math.round(u * steps),
          side = Math.floor(i / (k + 1));
        const a = (side + (i % (k + 1)) / k) * Math.PI * 0.5;
        const [cut, dz] = rings[Math.round(v * 4)];
        return [
          x - (side < 2 ? 1 : -1) * (w - r) - Math.sin(a) * (r - cut),
          y + (side === 0 || side === 3 ? 1 : -1) * (h - r) + Math.cos(a) * (r - cut),
          z + dz,
        ];
      },
      paint,
    );
    this.cap(start, steps, 4);
  }
  finishGeometry() {
    const g = new BufferGeometry();
    if (this.vertices * 3 > this.pos.length || this.indices > this.elements.length)
      throw new RangeError(
        'Surface capacity exceeded: ' + this.vertices + ' vertices, ' + this.indices + ' indices',
      );
    const n = this.vertices;
    g.setIndex(new BufferAttribute(this.elements.subarray(0, this.indices), 1));
    g.setAttribute('position', new BufferAttribute(this.pos.subarray(0, n * 3), 3));
    g.setAttribute('color', new BufferAttribute(this.col.subarray(0, n * 3), 3));
    g.setAttribute('finish', new BufferAttribute(this.material.subarray(0, n * 3), 3));
    g.setAttribute('flow', new BufferAttribute(this.flow.subarray(0, n * 3), 3));
    g.setAttribute('skinIndex', new BufferAttribute(this.bones.subarray(0, n * 4), 4));
    g.setAttribute('skinWeight', new BufferAttribute(this.weights.subarray(0, n * 4), 4));
    // Accumulate area-weighted normals directly in the contiguous streams.
    const normal = new Float32Array(3 * n),
      p = this.pos,
      idx = this.elements;
    for (let i = 0; i < this.indices; i += 3) {
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3;
      const x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2];
      const u = p[c] - p[a],
        v = p[c + 1] - p[a + 1],
        w = p[c + 2] - p[a + 2];
      const nx = y * w - z * v,
        ny = z * u - x * w,
        nz = x * v - y * u;
      normal[a] += nx;
      normal[a + 1] += ny;
      normal[a + 2] += nz;
      normal[b] += nx;
      normal[b + 1] += ny;
      normal[b + 2] += nz;
      normal[c] += nx;
      normal[c + 1] += ny;
      normal[c + 2] += nz;
    }
    for (let i = 0; i < normal.length; i += 3) {
      const x = normal[i],
        y = normal[i + 1],
        z = normal[i + 2],
        len = Math.sqrt(x * x + y * y + z * z);
      if (!len) {
        normal[i + 2] = 1;
        continue;
      }
      const inv = 1 / len;
      normal[i] = x * inv;
      normal[i + 1] = y * inv;
      normal[i + 2] = z * inv;
    }
    g.setAttribute('normal', new BufferAttribute(normal, 3));
    return g;
  }
}
export const ORIGIN = ZERO;
