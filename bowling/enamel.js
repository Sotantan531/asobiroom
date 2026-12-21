import { BALL_R, PIN_COM, SPEC, DECK_END, HALF } from './physics.js?v=20261220';

// These are CPU views of shared meshes. Keep the GPU attributes, shader
// uniforms and instance buffers intact across a lost / restored context.
function copy(mesh, material, geometry = mesh.geometry.clone()) {
  const proxy = Object.create(mesh);
  proxy.material = material;
  proxy.geometry = geometry;
  return proxy;
}
function paint(T, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return new T.CanvasTexture(c);
}
function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function porcelain(T) {
  const map = paint(T, 256, 512, (c, w, h) => {
    c.fillStyle = '#fffdf4';
    c.fillRect(0, 0, w, h);
    c.scale(w / (Math.PI * SPEC.pinDiameter), h / SPEC.pinHeight);
    c.fillStyle = '#f01e32';
    for (const y of [0.277, 0.303]) c.fillRect(0, SPEC.pinHeight - y - 0.0066, Math.PI * SPEC.pinDiameter, 0.0132);
    c.strokeStyle = '#314271';
    c.lineWidth = 0.003;
    for (const x of [0, Math.PI * SPEC.pinDiameter]) {
      c.save();
      c.translate(x, SPEC.pinHeight - 0.161);
      c.rotate(Math.PI / 4);
      c.strokeRect(-0.013, -0.013, 0.026, 0.026);
      c.restore();
    }
  });
  const mat = new T.MeshStandardMaterial({ map });
  const models = new WeakMap();
  return (mesh) => {
    let model = models.get(mesh);
    if (model) return model;
    model = copy(mesh, mat);
    const { position, uv } = model.geometry.attributes;
    const shaded = [];
    for (let i = 0; i < position.count; i++) {
      const height = position.getY(i) + PIN_COM;
      uv.setY(i, height / SPEC.pinHeight);
      const ao = 0.43 + 0.57 * smooth(0, 0.085, height);
      shaded.push(ao, ao, ao);
    }
    model.geometry.setAttribute('color', new T.Float32BufferAttribute(shaded, 3));
    models.set(mesh, model);
    return model;
  };
}

let transfer;
const fract = (value) => value - Math.floor(value);
// Do the expensive part of the resin shader only where the real ball mesh
// (including its three bores) won the depth test. World normals follow the
// sphere. Local coordinates turn with the ball, so the veins move but the
// reflected strip lights stay fixed to the room.
export class Pearl {
  constructor(T, source) {
    this.model = copy(source, new T.MeshBasicMaterial());
    const g = this.model.geometry,
      colors = [];
    for (const coat of g.attributes.coat.array) colors.push(coat, coat, coat);
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.saved = new Float32Array(0);
    transfer ??= Uint8ClampedArray.from(
      { length: 2049 },
      (_, i) => 255 * (i < 7 ? (i / 2048) * 12.92 : 1.055 * (i / 2048) ** (1 / 2.4) - 0.055),
    );
  }
  draw(target, rig, source) {
    const {
      ink: { value: ink },
      pearl: { value: pearl },
    } = source.material.uniforms;
    const { width: w, height: h, pixels, depth } = target;
    const { fx, fy, fz, rx, rz, ux, uy, uz, eye } = rig;
    const e = source.matrixWorld.elements;
    const p = rig.project(e[12], e[13], e[14]);
    if (p.depth + BALL_R < 0.03) return;
    const localX = p.x - rig.w * 0.5,
      localY = p.y - rig.h * 0.5;
    const extent = BALL_R / Math.max(0.001, p.depth - BALL_R);
    const halfW = (Math.abs(localX) + rig.zoom) * extent;
    const halfH = (Math.abs(localY) + rig.zoom) * extent;
    const left = Math.max(0, Math.floor(((p.x - halfW) * w) / rig.w) - 1),
      right = Math.min(w, Math.ceil(((p.x + halfW) * w) / rig.w) + 1),
      top = Math.max(0, Math.floor(((p.y - halfH) * h) / rig.h) - 1),
      bottom = Math.min(h, Math.ceil(((p.y + halfH) * h) / rig.h) + 1);
    if (left >= right || top >= bottom) return;
    const size = (right - left) * (bottom - top);
    if (this.saved.length < size) this.saved = new Float32Array(Math.ceil(size / 8192) * 8192);
    const saved = this.saved;
    let k = 0;
    for (let y = top; y < bottom; y++)
      for (let i = y * w + left, last = y * w + right; i < last; i++) saved[k++] = depth[i];
    target.object(this.model);
    const dx = eye[0] - e[12],
      dy = eye[1] - e[13],
      dz = eye[2] - e[14];
    const step = rig.w / (w * rig.zoom);
    k = 0;
    for (let row = top; row < bottom; row++) {
      const y0 = ((h * 0.5 - row - 0.5) * rig.h) / (h * rig.zoom),
        x0 = (left + 0.5 - w * 0.5) * step;
      let a = fx + y0 * ux + x0 * rx,
        b = fy + y0 * uy,
        c = fz + y0 * uz + x0 * rz;
      for (let i = row * w + left, last = row * w + right; i < last; i++, a += step * rx, c += step * rz) {
        if (saved[k++] === depth[i]) continue;
        const t = 1 / depth[i],
          u = dx + a * t,
          v = dy + b * t,
          l = dz + c * t;
        const scale = 1 / Math.sqrt(u * u + v * v + l * l);
        const nx = u * scale,
          ny = v * scale,
          nz = l * scale;
        const lx = nx * e[0] + ny * e[1] + nz * e[2],
          ly = nx * e[4] + ny * e[5] + nz * e[6],
          lz = nx * e[8] + ny * e[9] + nz * e[10];
        const curl =
          ly * 4.8 + lx * 3 + 1.8 * Math.sin(3.7 * lx + lz * 2.65) + 0.7 * Math.cos(5.5 * ly + 2.7 * lz);
        const seam = Math.sin(curl * 2 + 0.35 * Math.sin(curl * 4 + lz * 7));
        const pig = smooth(-0.93, 1, seam) * 0.84 + 0.09;
        const veil =
          (0.5 + 0.5 * Math.cos(curl * 3.5 + Math.sin(lz * 3))) ** 14 * (0.78 + 0.22 * Math.sin(curl * 34));
        const inv = 1 / Math.sqrt(a * a + b * b + c * c);
        const dot = -(nx * a + ny * b + nz * c) * inv;
        const fres = (1 - Math.max(0, dot)) ** 4;
        const wrap = smooth(-0.85, 0.3, ny);
        const light = 0.14 + 0.4 * wrap + 0.48 * Math.max(0, 0.17 * nx + 0.85 * ny + 0.495 * nz);
        const x = 2 * dot * nx + a * inv,
          y = 2 * dot * ny + b * inv,
          z = 2 * dot * nz + c * inv;
        const flood = Math.max(0, -0.737 * x + 0.617 * y + 0.279 * z) ** 21;
        const tube =
          y > 0
            ? y *
              y *
              smooth(0.095, 0.064, Math.abs(fract((x / y + 0.22) * 1.45) - 0.5)) *
              smooth(0.24, 0.22, Math.abs(fract((z / y + 0.16) * 0.84) - 0.5))
            : 0;
        const line = smooth(0.04, 0.012, Math.abs(y - 0.23)) * 0.76;
        const cool = smooth(-0.5, 0.5, x);
        const r =
          (ink.r + (pearl.r - ink.r) * pig + 0.19 * veil) * light +
          0.19 * fres +
          0.17 * (1 - wrap) +
          0.44 * flood +
          (0.05 + 0.6 * cool) * line +
          1.018 * tube;
        const g =
          (ink.g + (pearl.g - ink.g) * pig + 0.13 * veil) * light +
          0.4 * fres +
          0.072 * (1 - wrap) +
          0.59 * flood +
          (0.37 - 0.14 * cool) * line +
          1.087 * tube;
        const blue =
          (ink.b + (pearl.b - ink.b) * pig + 0.19 * veil) * light +
          0.58 * fres +
          0.029 * (1 - wrap) +
          0.75 * flood +
          (0.53 - 0.44 * cool) * line +
          1.163 * tube;
        const j = 4 * i,
          polish = 2048 * (pixels[j] / 255) ** 2;
        pixels[j] = transfer[Math.min(2048, Math.round(r * polish))];
        pixels[j + 1] = transfer[Math.min(2048, Math.round(g * polish))];
        pixels[j + 2] = transfer[Math.min(2048, Math.round(blue * polish))];
      }
    }
  }
}
export function shadowPad(T, mesh) {
  const map = paint(T, 64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(70,44,30,.54)');
    g.addColorStop(0.5, 'rgba(70,44,30,.16)');
    g.addColorStop(1, 'rgba(70,44,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  return copy(mesh, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), mesh.geometry);
}

// Project the same reduced rack used by the mirror shader onto the
// varnish. Per-vertex height controls transparency, including fallen pins.
export class Mirror {
  constructor(T, source) {
    this.source = source;
    this.at = new T.Matrix4();
    const map = paint(T, 2, 128, (c, w, h) => {
      for (let y = 0; y < h; y++) {
        c.fillStyle = 'rgba(255,255,255,' + 0.28 * Math.exp(((-7.4 * (y + 0.5)) / h) * 0.5) + ')';
        c.fillRect(0, y, w, 1);
      }
    });
    const mat = new T.MeshBasicMaterial({ map, side: T.BackSide, transparent: true, depthWrite: false });
    const geometry = source.geometry.clone();
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), 40);
    this.mirror = new T.Mesh(geometry, mat);
  }
  draw(target, camera) {
    const { source, at, mirror } = this;
    const { position, uv } = mirror.geometry.attributes;
    const s = source.geometry.attributes.position.array;
    const { x, y, z } = camera.position;
    const center = source.material.uniforms.offset.value;
    mirror.material.color.copy(source.material.uniforms.pigment.value);
    for (let k = 0; k < source.count; k++) {
      source.getMatrixAt(k, at);
      const e = at.elements;
      for (let i = 0, j = 0; i < position.count; i++, j += 3) {
        const a = s[j],
          b = s[j + 1],
          c = s[j + 2];
        const h = a * e[1] + b * e[5] + c * e[9] + e[13];
        const t = (y - 0.0031) / (y + Math.max(0.001, h));
        const u = x + t * (a * e[0] + b * e[4] + c * e[8] + e[12] - x);
        const v = Math.max(DECK_END, z + t * (a * e[2] + b * e[6] + c * e[10] + e[14] - z));
        position.setXYZ(i, v > 0 ? u : center + Math.max(-HALF, Math.min(HALF, u - center)), 0.0031, v);
        uv.setXY(i, 0.5, h < 0 ? 0 : 1 - h * 2);
      }
      target.object(mirror);
    }
  }
}
