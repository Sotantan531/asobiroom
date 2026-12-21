import * as T from './vendor/three.module.min.js';
import { R } from './physics.js?v=20261220';

const turn = 2 * Math.PI;
const color = new T.Color();
const linear = Float32Array.from({ length: 256 }, (_, i) => color.setScalar(i / 255).convertSRGBToLinear().r);
const encode = Uint8ClampedArray.from(
  { length: 2049 },
  (_, i) => 255 * color.setScalar(i / 2048).convertLinearToSRGB().r,
);
const channel = (value) => encode[Math.min(2048, Math.max(0, Math.round(value * 2048)))];
function smooth(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}
function bulb(rx, ry, rz, x, y, z) {
  const a = (rx * x + ry * y + rz * z) / Math.sqrt(x * x + y * y + z * z);
  return a < 0.83 ? 0 : 0.27 * a ** 46 + 0.92 * smooth((a - 0.99) / 0.008);
}

// Sample the hand-painted set at three resolutions. The small versions
// prefilter the fine lines in the numbers for an overhead or distant view.
function atlas(source, width) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 4;
  canvas.height = width * 2;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { width, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}

export class BallFinish {
  static fromSheet(source) {
    return new BallFinish([atlas(source, 64), atlas(source, 128), atlas(source, 256)]);
  }
  constructor(levels) {
    this.levels = levels;
    this.center = new T.Vector3();
    this.rotation = new T.Matrix4();
  }
  // Intersect one camera ray per covered pixel with the actual ball.
  // Solve for the reciprocal depth of the closer intersection. Use it
  // for occlusion against the cue, the table and all the other balls.
  draw(target, camera, b) {
    const { width, height, pixels, depth } = target;
    const { x, y, z } = this.center.set(b.x, b.y, b.z).applyMatrix4(camera.matrixWorldInverse);
    const d = -z;
    if (d <= R) return;
    const p = camera.projectionMatrix.elements;
    const fx = 0.5 * width * p[0],
      fy = 0.5 * height * p[5];
    const cx = width * 0.5 + (fx * x) / d,
      cy = height * 0.5 - (fy * y) / d;
    // A conservative perspective bound that also covers off-axis balls.
    const dx = (fx * R * Math.sqrt(1 + (x * x) / (d * d))) / (d - R);
    const dy = (fy * R * Math.sqrt(1 + (y * y) / (d * d))) / (d - R);
    const x0 = Math.max(0, Math.floor(cx - dx)),
      x1 = Math.min(width, Math.ceil(cx + dx));
    const y0 = Math.max(0, Math.floor(cy - dy)),
      y1 = Math.min(height, Math.ceil(cy + dy));
    if (x0 >= x1 || y0 >= y1) return;
    const c = x * x + y * y + d * d - R * R;
    const view = camera.matrixWorld.elements;
    const spin = this.rotation.makeRotationFromQuaternion(b.rotation).elements;
    const { width: size, pixels: paint } = this.levels[dx < 14 ? 0 : dx < 30 ? 1 : 2];
    const row = size * 4;
    const start = (b.id >> 2) * size * 0.5 * row + (b.id % 4) * size;
    const invR = 1 / R;
    for (let j = y0; j < y1; j++) {
      const v = (height * 0.5 - j - 0.5) / fy;
      let u = (x0 + 0.5 - width * 0.5) / fx;
      for (let i = j * width + x0, end = j * width + x1; i < end; i++, u += 1 / fx) {
        const lengthSq = 1 + u * u + v * v;
        const dot = u * x + v * y + d;
        const det = dot * dot - c * lengthSq;
        if (det <= 0) continue;
        const root = Math.sqrt(det),
          w = (dot + root) / c;
        if (w <= depth[i]) continue;
        const t = 1 / w;
        const a = (u * t - x) * invR,
          h = (v * t - y) * invR,
          g = (d - t) * invR;
        const nx = view[0] * a + view[4] * h + view[8] * g;
        const ny = view[1] * a + view[5] * h + view[9] * g;
        const nz = view[2] * a + view[6] * h + view[10] * g;
        // Only the atlas rotates. SphereGeometry uses -X at its seam,
        // with +Z at a quarter turn and +Y at the north pole.
        const sx = spin[0] * nx + spin[1] * ny + spin[2] * nz;
        const sy = spin[4] * nx + spin[5] * ny + spin[6] * nz;
        const sz = spin[8] * nx + spin[9] * ny + spin[10] * nz;
        const az = Math.atan2(sz, -sx) / turn;
        const col = Math.min(size - 1, Math.floor((az < 0 ? az + 1 : az) * size));
        const lat = Math.acos(Math.min(1, Math.max(-1, sy))) / turn;
        const index = (start + Math.min(size / 2 - 1, Math.floor(lat * size)) * row + col) * 4;

        const wx = b.x + nx * R,
          wy = b.y + ny * R,
          wz = b.z + nz * R;
        const inv = 1 / Math.sqrt(lengthSq);
        const eye = root * inv * invR;
        const rx = (view[0] * u + view[4] * v - view[8]) * inv + 2 * nx * eye;
        const ry = (view[1] * u + view[5] * v - view[9]) * inv + 2 * ny * eye;
        const rz = (view[2] * u + view[6] * v - view[10]) * inv + 2 * nz * eye;
        const lx = -0.65 - wx,
          ly = 3.6 - wy,
          lz = 0.7 - wz;
        const direct = Math.max(0, (lx * nx + ly * ny + lz * nz) / Math.sqrt(lx * lx + ly * ly + lz * lz));
        const under = smooth((ny + 0.88) / 1.09);
        const diffuse = 0.084 + 0.55 * under + 0.46 * direct;
        const fres = (1 - eye) ** 3 * (0.24 + 0.76 * under);
        const light =
          bulb(rx, ry, rz, -wx, 2.75 - wy, -1.26 - wz) +
          bulb(rx, ry, rz, -wx, 2.75 - wy, -wz) +
          bulb(rx, ry, rz, -wx, 2.75 - wy, 1.26 - wz);
        const edge = Math.max(0, (-0.98 * rx + 0.6 * ry + 0.25 * rz) / Math.sqrt(1.3829)) ** 28;
        const k = i * 4;
        pixels[k] = channel(
          linear[paint[index]] * diffuse + 0.005 * (1 - under) + light + 0.36 * edge + 0.19 * fres,
        );
        pixels[k + 1] = channel(
          linear[paint[index + 1]] * diffuse + 0.042 * (1 - under) + 0.9 * light + 0.49 * edge + 0.245 * fres,
        );
        pixels[k + 2] = channel(
          linear[paint[index + 2]] * diffuse + 0.033 * (1 - under) + 0.72 * light + 0.56 * edge + 0.215 * fres,
        );
        depth[i] = w;
      }
    }
  }
}
