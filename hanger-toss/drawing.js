import { rackSegments, hangerSegments } from './rig.js?v=20261220';
import { MeshRaster } from '../asobi-raster.js?v=4';

// Share the same props, cutaways, target paint and camera as WebGL.
// The course does not move during a throw. Hold its colour and depth,
// then draw the rack, hooks and translucent partitions at live poses.
export class RoomView extends MeshRaster {
  constructor(T, canvas) {
    super(T, canvas);
    this.sun = new T.Vector3();
    this.ghosts = [];
    this.contact = [];
    this.roomLight = { x: 0, y: 1, z: 0, ambient: 0.7, strength: 0.58 };
    this.polish = { x: 0, y: 1, z: 0, ambient: 0.72, strength: 0.72 };
    this.T = T;
    this.shadows = new RigShadows(T);
    this.local = new T.Vector3();
    this.inverse = new T.Matrix4();
    this.mirrors = new WeakMap();
    this.mesh = (o) => {
      if (o.isMesh) this.object(this.shine(o));
    };
  }
  // The WebGL scene uses an equirectangular room reflection. Sample the
  // same painted windows on the chrome hook and rack. Keep CPU colours
  // separate from the shared BufferGeometry so restore has the exact base.
  shine(o) {
    if (!(o.material.metalness >= 0.7)) return o;
    const g = o.geometry;
    let item = this.mirrors.get(o);
    if (!item) {
      const T = this.T;
      const copy = new T.BufferGeometry();
      copy.index = g.index;
      copy.setAttribute('position', g.attributes.position);
      copy.setAttribute('normal', g.attributes.normal);
      copy.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      const image = this.environment.image;
      this.sky ??= image.getContext('2d').getImageData(0, 0, image.width, image.height);
      item = { mesh: new T.Mesh(copy, o.material), eye: new T.Vector3(Infinity, 0, 0) };
      this.mirrors.set(o, item);
    }
    const { mesh, eye } = item;
    if (eye.equals(this.camera.position) && mesh.matrixWorld.equals(o.matrixWorld)) return mesh;
    eye.copy(this.camera.position);
    mesh.matrixWorld.copy(o.matrixWorld);
    const local = this.local.copy(eye).applyMatrix4(this.inverse.copy(mesh.matrixWorld).invert());
    const p = g.attributes.position.array,
      n = g.attributes.normal.array,
      c = g.attributes.color.array,
      out = mesh.geometry.attributes.color.array,
      e = o.matrixWorld.elements;
    const { data, width, height } = this.sky;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] - local.x,
        y = p[i + 1] - local.y,
        z = p[i + 2] - local.z;
      const r = 2 * (x * n[i] + y * n[i + 1] + z * n[i + 2]);
      const a = x - r * n[i],
        b = y - r * n[i + 1],
        d = z - r * n[i + 2];
      const rx = a * e[0] + b * e[4] + d * e[8],
        ry = a * e[1] + b * e[5] + d * e[9],
        rz = a * e[2] + b * e[6] + d * e[10];
      const u = Math.min(width - 1, Math.floor((0.5 + Math.atan2(rz, rx) / (Math.PI * 2)) * width));
      const v = Math.min(
        height - 1,
        Math.floor((0.5 - Math.atan2(ry, Math.sqrt(rx * rx + rz * rz)) / Math.PI) * height),
      );
      const j = 4 * (v * width + u);
      for (let k = 0; k < 3; k++) {
        const lit = data[j + k] / 255;
        out[i + k] = c[i + k] * (0.055 + 1.07 * lit * lit);
      }
    }
    return mesh;
  }
  invalidate() {
    this.backgroundKey = null;
  }
  dispose() {
    this.canvas.width = this.canvas.height = 1;
  }
  resize(w, h, dpr) {
    const k = Math.min(dpr, 1440 / w, 1280 / h, Math.sqrt(960000 / (w * h)));
    if (this.width !== Math.round(w * k) || this.height !== Math.round(h * k)) this.resizeSurface(w, h, k);
  }
  draw(scene, camera, stage, hangers, racks, sun, first, menu) {
    this.environment = scene.environment;
    this.camera = camera;
    this.project(scene, camera);
    if (this.background(scene, first)) {
      const { x, y, z } = this.sun.copy(sun.position).sub(sun.target.position).normalize();
      Object.assign(this.roomLight, { x, y, z });
      Object.assign(this.polish, { x, y, z });
      this.ghosts.length = this.contact.length = 0;
      this.light = this.roomLight;
      for (const o of stage.children) {
        if (!o.visible) continue;
        if (!o.material.transparent) this.object(o);
        else if (o.material.isMeshBasicMaterial) this.contact.push(o);
        else this.ghosts.push(o);
      }
      for (const o of this.contact) this.object(o);
      this.saveBackground();
      this.shadows.receivers(camera, this);
    }
    this.shadows.apply(this, hangers, racks, menu);
    this.light = this.polish;
    for (const r of racks) r.traverseVisible(this.mesh);
    for (const o of hangers) o.traverseVisible(this.mesh);
    this.light = this.roomLight;
    for (const o of this.ghosts) this.object(o);
    this.ctx.putImageData(this.image, 0, 0);
  }
}
// A directional shadow map in room coordinates. Use the same finite wire,
// rods and feet as the simulation. Cache where the lit surfaces project,
// not a planar decal that floats off the landings or draws over a wall.
// Each 12.5 mm cell stores an 8-bit occluder height and opacity. The
// high bits of a receiver store its surface height in 25 mm increments.
const density = 80,
  columns = 896,
  rows = 1024,
  x0 = 4.45,
  z0 = 4.6;
const surfaceBits = 20,
  cellMask = (1 << surfaceBits) - 1,
  heightsPerMetre = 40;
class RigShadows {
  constructor(T) {
    this.a = new T.Vector3();
    this.b = new T.Vector3();
    this.mask = new Uint16Array(columns * rows);
  }
  receivers(camera, view) {
    const { width, height, depth } = view;
    const m = camera.matrixWorld.elements,
      p = camera.projectionMatrix.elements;
    if (this.lookup?.length !== depth.length) this.lookup = new Uint32Array(depth.length);
    const tx = (this.tx = view.sun.x / view.sun.y);
    const tz = (this.tz = view.sun.z / view.sun.y);
    const dx = 2 / (p[0] * width),
      x = (1 / width - 1 + p[8]) / p[0];
    const step = (axis) => dx * m[axis];
    const sx = step(0) - tx * step(1),
      sy = step(1),
      sz = step(2) - tz * step(1);
    const X = m[12] - tx * m[13] + x0,
      Y = m[13],
      Z = m[14] - tz * m[13] + z0;
    for (let row = 0; row < height; row++) {
      const y = (1 - (row * 2 + 1) / height + p[9]) / p[5];
      const dir = (k) => x * m[k] + y * m[k + 4] - m[k + 8];
      let a = dir(0) - tx * dir(1),
        b = dir(1),
        c = dir(2) - tz * dir(1);
      for (let i = row * width, end = i + width; i < end; i++, a += sx, b += sy, c += sz) {
        this.lookup[i] = 0;
        if (!depth[i]) continue;
        const dist = 1 / depth[i],
          vy = Y + b * dist;
        if (vy > 6.34 || vy < -0.03) continue;
        const u = Math.floor((X + a * dist) * density),
          v = Math.floor((Z + c * dist) * density);
        if (u >= 0 && u < columns && v >= 0 && v < rows)
          this.lookup[i] = (Math.round(Math.max(0, vy) * heightsPerMetre) << surfaceBits) | (v * columns + u);
      }
    }
  }
  cast(model, segments) {
    const { a, b, tx, tz, mask } = this;
    for (const [from, to, r] of segments) {
      a.fromArray(from).applyMatrix4(model.matrixWorld);
      b.fromArray(to).applyMatrix4(model.matrixWorld);
      const x = (a.x - tx * a.y + x0) * density,
        y = (a.z - tz * a.y + z0) * density;
      const dx = (b.x - tx * b.y + x0) * density - x,
        dy = (b.z - tz * b.y + z0) * density - y;
      const inv = 1 / Math.max(0.001, dx * dx + dy * dy);
      const w = density * (r + 0.013 + 0.015 * Math.min(2, (a.y + b.y) * 0.5));
      const l = Math.max(0, Math.floor(x + Math.min(dx, 0) - w)),
        right = Math.min(columns, Math.ceil(x + Math.max(dx, 0) + w));
      const top = Math.max(0, Math.floor(y + Math.min(dy, 0) - w)),
        bottom = Math.min(rows, Math.ceil(y + Math.max(dy, 0) + w));
      for (let j = top; j < bottom; j++)
        for (let i = l; i < right; i++) {
          const u = i + 0.5 - x,
            v = j + 0.5 - y;
          const t = Math.min(1, Math.max(0, (u * dx + v * dy) * inv));
          const k = u - dx * t,
            h = v - dy * t;
          const s = 1 - (k * k + h * h) / (w * w);
          if (s <= 0) continue;
          const height = Math.max(1, Math.min(255, Math.round((a.y + (b.y - a.y) * t) * heightsPerMetre)));
          const amount = Math.round(87 * s);
          const index = j * columns + i;
          if (amount > (mask[index] & 255)) mask[index] = (height << 8) | amount;
        }
    }
  }
  apply(view, hangers, racks, menu) {
    const { lookup, mask } = this;
    mask.fill(0);
    for (const o of racks) if (o.visible) this.cast(o, rackSegments);
    if (!menu) for (const o of hangers) if (o.visible) this.cast(o, hangerSegments);
    const p = view.pixels;
    for (let i = 0; i < lookup.length; i++) {
      const coord = lookup[i];
      if (!coord) continue;
      const value = mask[coord & cellMask];
      const dy = (value >>> 8) - (coord >>> surfaceBits);
      if (!value || dy <= 0) continue;
      const amount = (value & 255) / (255 + dy * 3);
      const k = i * 4;
      p[k] *= 1 - amount;
      p[k + 1] *= 1 - amount * 0.91;
      p[k + 2] *= 1 - amount * 0.7;
    }
  }
}
