// A transparent stage for browsers without WebGL2. The room is rendered
// once behind it. Both passes share the original Three meshes, their camera,
// and the same folding, fan and turntable transforms as the hardware renderer.
import { MeshRaster } from '../asobi-raster.js?v=7';

export class PaperStage extends MeshRaster {
  constructor(T, canvas) {
    super(T, canvas, { alpha: true });
    this.domElement = canvas;
    this.T = T;
    this.plates = new WeakMap();
    this.prints = new WeakMap();
    this.gloss = new WeakMap();
    this.light = { x: 0.391, y: 0.651, z: 0.651, ambient: 0.48, strength: 0.81 };
    this.overlay = [];
    this.paint = (o) => {
      if (o.isPoints || (o.isMesh && o.material.transparent)) this.overlay.push(o);
      else if (o.isMesh) this.object(o);
    };
  }
  // Resample printed lines once for this stage size. Reading a single point
  // out of the 1024 px artwork per output pixel made the textile shimmer.
  paper(m) {
    const image = m.map.image;
    const size = Math.max(image.width, image.height);
    const edge = Math.ceil((Math.max(this.width, this.height) * 0.84) / 32) * 32;
    if (edge >= size * 0.96) return m;
    const cached = this.prints.get(m);
    if (cached?.edge === edge) return cached.ink;
    // Repeated bills in a fan share the same print on both faces.
    // Keep a single size per source so repeated rotations stay bounded.
    let plate = this.plates.get(image);
    if (plate?.edge !== edge) {
      const panel = document.createElement('canvas');
      panel.width = Math.max(1, Math.round((edge * image.width) / size));
      panel.height = Math.max(1, Math.round((edge * image.height) / size));
      const brush = panel.getContext('2d', { willReadFrequently: true });
      brush.imageSmoothingQuality = 'high';
      brush.drawImage(image, 0, 0, panel.width, panel.height);
      const map = Object.create(m.map);
      // Do not assign Texture.image; its setter modifies the shared Source.
      Object.defineProperty(map, 'image', { value: panel });
      this.plates.set(image, (plate = { edge, map }));
    }
    const ink = Object.create(m);
    ink.map = plate.map;
    this.prints.set(m, { edge, ink });
    return ink;
  }
  // The gift rotates in front of a fixed camera. Approximate the broad
  // ceiling panel and two studio strips in world space, keeping the shared
  // buffers untouched so GPU restoration can reuse the original materials.
  sheen(o, m) {
    const { geometry } = o;
    const { normal, color } = geometry.attributes;
    let proxy = this.gloss.get(o);
    if (!proxy) {
      proxy = Object.create(o);
      proxy.geometry = Object.create(geometry);
      proxy.geometry.attributes = {
        ...geometry.attributes,
        color: new this.T.BufferAttribute(new Float32Array(normal.count * 3), 3),
      };
      proxy.material = Object.create(m);
      proxy.material.color = new this.T.Color();
      proxy.material.isMeshBasicMaterial = true;
      this.gloss.set(o, proxy);
    }
    const N = this.normal.getNormalMatrix(o.matrixWorld).elements;
    const shade = proxy.geometry.attributes.color.array;
    const metal = m.metalness;
    const smooth = 1 - m.roughness;
    const reflectance = 0.065 + (m.clearcoat || 0) * 0.27 + 0.56 * metal;
    for (let i = 0; i < normal.count; i++) {
      const a = normal.getX(i),
        b = normal.getY(i),
        c = normal.getZ(i);
      let x = N[0] * a + N[3] * b + N[6] * c,
        y = N[1] * a + N[4] * b + N[7] * c,
        z = N[2] * a + N[5] * b + N[8] * c;
      const r = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      x *= r;
      y *= r;
      z *= r;
      const diffuse = 0.51 + 0.83 * Math.max(0, 0.391 * x + 0.651 * y + 0.651 * z);
      const rx = 2 * z * x,
        ry = 2 * z * y,
        rz = 2 * z * z - 1;
      const strip = Math.max(0, (Math.max(Math.abs(rx), ry * 1.03) - 0.78) * 4.5);
      const softbox = Math.max(0, (0.391 * rx + 0.651 * ry + 0.651 * rz - 0.79) * 4.76);
      const gloss = reflectance * smooth * (strip * strip + softbox * softbox);
      const level = diffuse * (1 - metal * 0.23) + metal * gloss * 0.72;
      const highlight = gloss * (1 - metal * 0.69);
      shade[3 * i] = m.color.r * (color ? color.getX(i) : 1) * level + highlight;
      shade[3 * i + 1] = m.color.g * (color ? color.getY(i) : 1) * level + highlight * 0.958;
      shade[3 * i + 2] = m.color.b * (color ? color.getZ(i) : 1) * level + highlight * 0.903;
    }
    return proxy;
  }
  object(o, m = o.material, group) {
    if (!group && !o.isInstancedMesh && o.geometry.attributes.normal && (m.metalness > 0.4 || m.clearcoat > 0.2)) {
      o = this.sheen(o, m);
      m = o.material;
    }
    super.object(o, m.map?.image && this.prize ? this.paper(m) : m, group);
  }
  setSize(w, h) {
    const scale = Math.min(1.5, Math.sqrt(760000 / Math.max(1, w * h)));
    if (this.width !== Math.round(w * scale) || this.height !== Math.round(h * scale))
      this.resizeSurface(w, h, scale);
  }
  render(scene, camera) {
    this.project(scene, camera);
    const color = scene.background?.getHex();
    this.prize = color == null;
    this.rgb32.fill(color == null ? 0 : 0xff000000 | ((color & 255) << 16) | (color & 65280) | (color >> 16));
    this.depth.fill(0);
    this.overlay.length = 0;
    scene.traverseVisible(this.paint);
    for (const o of this.overlay) {
      if (o.isPoints) this.stars(o);
      else this.object(o);
    }
    this.overlay.length = 0;
    this.ctx.putImageData(this.image, 0, 0);
  }
  visible() {
    let n = 0;
    for (let i = 3; i < this.pixels.length; i += 4) if (this.pixels[i] > 35 && ++n >= 8) return true;
    return false;
  }
  // Each point in the spiral galaxy has its own depth and colour. Blend
  // the small discs additively in premultiplied space, testing against the
  // opaque nucleus and the moving envelope before writing straight RGBA.
  stars(o) {
    const { position, color } = o.geometry.attributes;
    const m = this.clip.multiplyMatrices(this.view, o.matrixWorld).elements;
    const { width, height, pixels, depth } = this;
    const opacity = o.material.opacity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const w = x * m[3] + y * m[7] + z * m[11] + m[15];
      if (w <= 0.1) continue;
      const d = 1 / w;
      const u = (1 + (x * m[0] + y * m[4] + z * m[8] + m[12]) * d) * width * 0.5;
      const v = (1 - (x * m[1] + y * m[5] + z * m[9] + m[13]) * d) * height * 0.5;
      const radius = 0.5 + 0.25 * height * o.material.size * d;
      const x1 = Math.min(width - 1, Math.floor(u + radius));
      const y1 = Math.min(height - 1, Math.floor(v + radius));
      for (let row = Math.max(0, Math.floor(v - radius)); row <= y1; row++) {
        for (let col = Math.max(0, Math.floor(u - radius)); col <= x1; col++) {
          const p = row * width + col;
          if (depth[p] >= d) continue;
          const a = opacity * Math.min(1, radius - Math.hypot(col + 0.5 - u, row + 0.5 - v));
          if (a <= 0) continue;
          const k = p * 4,
            before = pixels[k + 3] / 255,
            after = Math.min(1, before + a);
          pixels[k] = (pixels[k] * before + 255 * a * Math.sqrt(color.getX(i))) / after;
          pixels[k + 1] = (pixels[k + 1] * before + 255 * a * Math.sqrt(color.getY(i))) / after;
          pixels[k + 2] = (pixels[k + 2] * before + 255 * a * Math.sqrt(color.getZ(i))) / after;
          pixels[k + 3] = after * 255;
        }
      }
    }
  }
  dispose() {
    this.canvas.width = this.canvas.height = 1;
    this.overlay.length = 0;
  }
}
