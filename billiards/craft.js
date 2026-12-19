// Batch static, indexed geometry by finish. All coordinates, including the
// cloth edge and cushion noses, are in the simulation's half-metre units.
import * as T from './vendor/three.module.min.js';

const cube = new T.BoxGeometry();
const swatches = new Map();
const paint = (c) => {
  if (!swatches.has(c)) swatches.set(c, new T.Color(c));
  return swatches.get(c);
};
const position = new T.Vector3(),
  normal = new T.Vector3();
const matrix = new T.Matrix4(),
  normalMatrix = new T.Matrix3(),
  rotation = new T.Quaternion(),
  scale = new T.Vector3();
export class Craft {
  constructor() {
    this.vertices = [];
    this.normals = [];
    this.indices = [];
    this.colors = [];
    this.uv = [];
    this.parent = new T.Matrix4();
  }
  space(x = 0, y = 0, z = 0, angle = 0) {
    this.parent.makeRotationY(angle).setPosition(x, y, z);
  }
  add(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geometry.attributes,
      c = paint(color);
    matrix.compose(
      position.set(x, y, z),
      rotation.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
      scale.set(sx, sy, sz),
    );
    matrix.premultiply(this.parent);
    normalMatrix.getNormalMatrix(matrix);
    const base = this.vertices.length / 3;
    for (let i = 0; i < g.position.count; i++) {
      position.fromBufferAttribute(g.position, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(g.normal, i).applyNormalMatrix(normalMatrix);
      this.vertices.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(c.r, c.g, c.b);
      this.uv.push(g.uv?.getX(i) || 0, g.uv?.getY(i) || 0);
    }
    if (geometry.index) for (const n of geometry.index.array) this.indices.push(base + n);
    else for (let i = 0; i < g.position.count; i++) this.indices.push(base + i);
  }
  box(c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    this.add(cube, c, x, y, z, rx, ry, rz, w, h, d);
  }
  turned(c, x, y, z, profile, n = 20, rx = 0, rz = 0) {
    this.add(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        n,
      ),
      c,
      x,
      y,
      z,
      rx,
      0,
      rz,
    );
  }
  tube(c, points, r, n = 8, steps = 16) {
    const spline = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    this.add(new T.TubeGeometry(spline, steps, r, n, false), c);
  }
  shape(c, plan, y, h, bevel = 0.005) {
    const contour = new T.Shape(plan.map(([x, z]) => new T.Vector2(x, -z)));
    const geometry = new T.ExtrudeGeometry(contour, {
      depth: h,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 3,
    });
    this.add(geometry, c, 0, y, 0, -Math.PI / 2);
  }
  quad(color, a, b, c, d) {
    const base = this.vertices.length / 3,
      col = paint(color);
    normal
      .set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      .cross(position.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]))
      .normalize();
    normal.transformDirection(this.parent);
    for (const p of [a, b, c, d]) {
      position.fromArray(p).applyMatrix4(this.parent);
      this.vertices.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(col.r, col.g, col.b);
    }
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  finish(parent, material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    material.vertexColors = true;
    const item = new T.Mesh(g, material);
    parent.add(item);
    return item;
  }
}
export function map(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  let seed = 591;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  draw(ctx, w, h, random);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
