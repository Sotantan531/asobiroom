// The fallback projects the very same indexed meshes and material atlases
// as WebGL. Inverse W is both our depth value and the correction for UVs.
// Buffer storage is reused on every frame. No per-face canvas paths or
// painter's sort (which put distant parts in front of the fingers).
import { T, vec } from './engine.js?v=20261220';

const stride = 9,
  near = 0.03;
const encode = Float32Array.from({ length: 2049 }, (_, i) => {
  const t = i / 2048;
  return Math.min(1, t < 0.0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - 0.055);
});
function srgb(value) {
  return encode[Math.min(2048, Math.max(0, Math.round(value * 2048)))];
}
const buffers = new WeakMap();
function texture(map) {
  if (!map?.image) return null;
  let image = buffers.get(map);
  if (!image) {
    const { width, height } = map.image;
    image = map.image.getContext('2d').getImageData(0, 0, width, height);
    buffers.set(map, image);
  }
  return image;
}

export class CompatibilityRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (!this.ctx) throw Error('Canvas unavailable');
    this.view = new T.Matrix4();
    this.frustum = new T.Frustum();
    this.model = new T.Matrix4();
    this.normal = new T.Matrix3();
    this.clip = new T.Matrix4();
    this.instance = new T.Matrix4();
    this.color = new T.Color();
    this.xyzuv = new Float32Array(0);
    this.stencil = new Int8Array(0);
    this.poly = new Int32Array(6);
    this.last = -1;
    this.backgroundKey = '';
    this.sphere = new T.Sphere();
    this.transparent = [];
  }
  setPixelRatio() {}
  getPixelRatio() {
    return 1;
  }
  setSize(w, h) {
    const k = Math.min(1.5, 1000 / w, 880 / h, Math.sqrt(520000 / (w * h)));
    this.width = this.canvas.width = Math.max(1, Math.round(w * k));
    this.height = this.canvas.height = Math.max(1, Math.round(h * k));
    this.image = this.ctx.createImageData(this.width, this.height);
    this.pixels = this.image.data;
    this.depth = new Float32Array(this.width * this.height);
    this.staticPixels = new Uint8ClampedArray(this.pixels.length);
    this.staticDepth = new Float32Array(this.depth.length);
    this.backgroundKey = '';
  }
  render(scene, camera, t) {
    if (t - this.last < 1 / 32) return false;
    this.last = t;
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view);
    const key = scene.background.getHex() + ':' + this.view.elements.join(',');
    if (key === this.backgroundKey) {
      this.pixels.set(this.staticPixels);
      this.depth.set(this.staticDepth);
    } else {
      this.backgroundKey = key;
      const hex = scene.background.getHex();
      new Uint32Array(this.pixels.buffer).fill(0xff000000 | ((hex & 255) << 16) | (hex & 65280) | (hex >> 16));
      this.depth.fill(0);
      scene.traverseVisible((o) => {
        if (o.isMesh && o.userData.stageStatic) this.object(o);
      });
      this.staticPixels.set(this.pixels);
      this.staticDepth.set(this.depth);
    }
    let string;
    this.transparent.length = 0;
    scene.traverseVisible((o) => {
      if (o.isLine) {
        string = o;
        return;
      }
      if (!o.isMesh || o.userData.stageStatic) return;
      if (o.material.transparent) this.transparent.push(o);
      else this.object(o);
    });
    for (const o of this.transparent) this.object(o);
    this.ctx.putImageData(this.image, 0, 0);
    if (string) {
      const points = string.geometry.attributes.position,
        c = this.ctx,
        p = vec();
      c.save();
      c.lineWidth = 1;
      c.strokeStyle = string.material.color.getStyle();
      c.globalAlpha = string.material.opacity;
      c.beginPath();
      for (let i = 0; i < points.count; i++) {
        p.fromBufferAttribute(points, i).applyMatrix4(string.matrixWorld).project(camera);
        if (p.z >= 1 || p.z < -1) continue;
        c.lineTo((1 + p.x) * 0.5 * this.width, (1 - p.y) * 0.5 * this.height);
      }
      c.stroke();
      c.restore();
    }
  }
  object(o) {
    const geo = o.geometry,
      m = o.material;
    if (!geo?.attributes.position || !m?.color || !m.opacity) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const count = o.isInstancedMesh ? o.count : 1;
    const map = texture(m.map);
    this.tex = map?.data;
    this.tw = map?.width || 0;
    this.th = map?.height || 0;
    this.loopU = m.map?.repeat.x || 1;
    this.cut = m.alphaTest * 255;
    this.alpha = m.opacity;
    this.zWrite = m.depthWrite;
    this.side = m.side;
    const { position, uv, color, normal } = geo.attributes;
    const index = geo.index?.array,
      n = position.count;
    const size = (n + 3) * stride;
    if (this.xyzuv.length < size) {
      this.xyzuv = new Float32Array(size);
      this.stencil = new Int8Array(n + 3);
    }
    const v = this.xyzuv,
      mask = this.stencil;
    const W = this.width * 0.5,
      H = this.height * 0.5;
    for (let k = 0; k < count; k++) {
      const world = this.model.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(k, this.instance);
        world.multiply(this.instance);
      }
      this.sphere.copy(geo.boundingSphere).applyMatrix4(world);
      if (!this.frustum.intersectsSphere(this.sphere)) continue;
      const c = this.color;
      if (o.instanceColor) {
        o.getColorAt(k, c);
        c.multiply(m.color);
      } else c.copy(m.color);
      const pull = o.morphTexture?.image.data[k * 2 + 1] || 0;
      const bent = geo.morphAttributes.position?.[0];
      const M = this.clip.multiplyMatrices(this.view, world).elements;
      const N = this.normal.getNormalMatrix(world).elements;
      for (let i = 0; i < n; i++) {
        const j = i * stride;
        let x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        if (pull && bent) {
          x += (bent.getX(i) - x) * pull;
          y += (bent.getY(i) - y) * pull;
          z += (bent.getZ(i) - z) * pull;
        }
        const d = x * M[3] + y * M[7] + z * M[11] + M[15];
        const nx = x * M[0] + y * M[4] + z * M[8] + M[12],
          ny = x * M[1] + y * M[5] + z * M[9] + M[13];
        // Store homogeneous screen coordinates for clipping.
        v[j] = (d + nx) * W;
        v[j + 1] = (d - ny) * H;
        v[j + 2] = d;
        mask[i] = (d < near ? 1 : 0) | (nx < -d ? 2 : nx > d ? 4 : 0) | (ny < -d ? 8 : ny > d ? 16 : 0);
        v[j + 3] = uv ? uv.getX(i) : 0;
        v[j + 4] = uv ? 1 - uv.getY(i) : 0;
        let level = 1;
        if (normal && !m.isMeshBasicMaterial) {
          const a = normal.getX(i),
            b = normal.getY(i),
            d = normal.getZ(i);
          const i0 = N[0] * a + N[3] * b + N[6] * d,
            i1 = N[1] * a + N[4] * b + N[7] * d,
            i2 = N[2] * a + N[5] * b + N[8] * d;
          const nl = Math.sqrt(i0 * i0 + i1 * i1 + i2 * i2) || 1;
          level = 0.54 + 0.52 * Math.max(0, (-0.41 * i0 + 0.81 * i1 - 0.415 * i2) / nl);
        }
        v[j + 5] = srgb(level * c.r * (color ? color.getX(i) : 1));
        v[j + 6] = srgb(level * c.g * (color ? color.getY(i) : 1));
        v[j + 7] = srgb(level * c.b * (color ? color.getZ(i) : 1));
        v[j + 8] = d >= near ? 1 / d : 0;
      }
      const length = index?.length ?? n;
      for (let i = 0; i < length; i += 3) {
        const a = index ? index[i] : i,
          b = index ? index[i + 1] : i + 1,
          c = index ? index[i + 2] : i + 2;
        if (mask[a] & mask[b] & mask[c]) continue;
        if ((mask[a] | mask[b] | mask[c]) & 1) this.intersect(a, b, c, n);
        else this.raster(a * stride, b * stride, c * stride);
      }
    }
  }
  intersect(a, b, c, n) {
    const v = this.xyzuv,
      list = this.poly;
    let size = 0,
      prev = c * stride;
    for (let k = 0; k < 3; k++) {
      const next = (k === 0 ? a : k === 1 ? b : c) * stride;
      const l = v[prev + 2],
        r = v[next + 2];
      if (l < near !== r < near) {
        const t = (near - l) / (r - l),
          out = n++ * stride;
        for (let j = 0; j < 8; j++) v[out + j] = v[prev + j] + t * (v[next + j] - v[prev + j]);
        v[out + 8] = 1 / near;
        list[size++] = out;
      }
      if (r >= near) list[size++] = next;
      prev = next;
    }
    for (let j = 2; j < size; j++) this.raster(list[0], list[j - 1], list[j]);
  }
  raster(a, b, c) {
    const v = this.xyzuv,
      wa = v[a + 8],
      wb = v[b + 8],
      wc = v[c + 8];
    const ax = v[a] * wa,
      ay = v[a + 1] * wa,
      bx = v[b] * wb,
      by = v[b + 1] * wb,
      cx = v[c] * wc,
      cy = v[c + 1] * wc;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (
      (this.side === T.FrontSide && area >= 0) ||
      (this.side === T.BackSide && area <= 0) ||
      Math.abs(area) < 0.003
    )
      return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      x1 = Math.min(this.width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      y1 = Math.min(this.height - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    if (x1 < x0 || y1 < y0) return;
    const dxB = (cy - ay) / area,
      dxC = (ay - by) / area,
      dyB = (ax - cx) / area,
      dyC = (bx - ax) / area;
    const tex = this.tex,
      depth = this.depth,
      out = this.pixels,
      opacity = this.alpha;
    for (let y = y0; y <= y1; y++) {
      let u = dxB * (x0 + 0.5 - ax) + dyB * (y + 0.5 - ay);
      let w = dxC * (x0 + 0.5 - ax) + dyC * (y + 0.5 - ay);
      let index = y * this.width + x0;
      for (let x = x0; x <= x1; x++, index++, u += dxB, w += dxC) {
        const t = 1 - u - w;
        if (t < -0.000001 || u < -0.000001 || w < -0.000001) continue;
        const d = t * wa + u * wb + w * wc;
        if (d <= depth[index]) continue;
        let r = 255,
          g = 255,
          blue = 255;
        if (tex) {
          const k = ((t * wa * v[a + 3] + u * wb * v[b + 3] + w * wc * v[c + 3]) * this.loopU) / d;
          const l = (t * wa * v[a + 4] + u * wb * v[b + 4] + w * wc * v[c + 4]) / d;
          const col = Math.min(
            this.tw - 1,
            Math.max(0, Math.floor((this.loopU > 1 ? k - Math.floor(k) : k) * this.tw)),
          );
          const row = Math.min(this.th - 1, Math.max(0, Math.floor(l * this.th)));
          const pos = (row * this.tw + col) * 4;
          if (tex[pos + 3] < this.cut) continue;
          r = tex[pos];
          g = tex[pos + 1];
          blue = tex[pos + 2];
        }
        const i = index * 4;
        out[i] = opacity * r * (t * v[a + 5] + u * v[b + 5] + w * v[c + 5]) + (1 - opacity) * out[i];
        out[i + 1] = opacity * g * (t * v[a + 6] + u * v[b + 6] + w * v[c + 6]) + (1 - opacity) * out[i + 1];
        out[i + 2] = opacity * blue * (t * v[a + 7] + u * v[b + 7] + w * v[c + 7]) + (1 - opacity) * out[i + 2];
        if (this.zWrite) depth[index] = d;
      }
    }
  }
}
