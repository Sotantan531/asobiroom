import type { BufferGeometry } from 'three';
import { Vector3 } from 'three';
import { signature } from '../../src/mini/feature/stage/light';

// Orthographic depth slices provide directional visibility for static sets.
// Atrous sampling would blur thin leaves and ropes. Jittered sunlight instead
// gives subpixel coverage, including the sand below a thatched roof.
export function bake(g: BufferGeometry, sun: Vector3, resolution = 1024, samples = 24) {
  const nv = g.getAttribute('position').count;
  const points = g.getAttribute('position').array;
  const index = g.getIndex()!.array;
  const u = new Float32Array(nv),
    v = new Float32Array(nv),
    z = new Float32Array(nv);
  const light = new Float32Array(nv);
  const pixels = new Float32Array(resolution * resolution);
  const sunDir = sun.clone().normalize();
  for (let k = 0; k < samples; k++) {
    const direct = k % 2 === 0;
    const t = (k + 0.5) / samples;
    const theta = k * 2.3999632;
    const r = Math.sqrt(1 - t * t);
    const direction = new Vector3(Math.cos(theta) * r, t, Math.sin(theta) * r);
    if (direct) direction.multiplyScalar(0.071).add(sunDir).normalize();
    const right = new Vector3().crossVectors(direction, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(right, direction);
    let u0 = Infinity,
      u1 = -Infinity,
      v0 = Infinity,
      v1 = -Infinity;
    for (let i = 0; i < nv; i++) {
      const x = points[3 * i],
        y = points[3 * i + 1],
        w = points[3 * i + 2];
      u[i] = x * right.x + y * right.y + w * right.z;
      v[i] = x * up.x + y * up.y + w * up.z;
      z[i] = x * direction.x + y * direction.y + w * direction.z;
      u0 = Math.min(u0, u[i]);
      u1 = Math.max(u1, u[i]);
      v0 = Math.min(v0, v[i]);
      v1 = Math.max(v1, v[i]);
    }
    const su = (resolution - 2) / Math.max(0.001, u1 - u0),
      sv = (resolution - 2) / Math.max(0.001, v1 - v0);
    for (let i = 0; i < nv; i++) {
      u[i] = (u[i] - u0) * su + 0.5;
      v[i] = (v[i] - v0) * sv + 0.5;
    }
    pixels.fill(-1e8);
    for (let j = 0; j < index.length; j += 3) {
      const a = index[j],
        b = index[j + 1],
        c = index[j + 2];
      const ux = u[a],
        uy = v[a],
        dx = u[b] - ux,
        dy = v[b] - uy,
        ex = u[c] - ux,
        ey = v[c] - uy;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-8) continue;
      const inv = 1 / det;
      const minX = Math.ceil(Math.min(ux, u[b], u[c])),
        minY = Math.ceil(Math.min(uy, v[b], v[c]));
      const maxX = Math.floor(Math.max(ux, u[b], u[c])),
        maxY = Math.floor(Math.max(uy, v[b], v[c]));
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const s = ((x - ux) * ey - (y - uy) * ex) * inv;
          if (s < 0 || s > 1) continue;
          const q = (dx * (y - uy) - dy * (x - ux)) * inv;
          if (q < 0 || s + q > 1) continue;
          const d = z[a] * (1 - s - q) + z[b] * s + z[c] * q;
          const loc = y * resolution + x;
          if (d > pixels[loc]) pixels[loc] = d;
        }
    }
    const bias = 1.14 / Math.min(su, sv);
    for (let i = 0; i < nv; i++) {
      const p = Math.round(v[i]) * resolution + Math.round(u[i]);
      const d = pixels[p] - z[i];
      if (d > bias) light[i] += direct ? 1.14 : 0.46;
    }
  }
  const out = new Uint8Array(nv + 4);
  new DataView(out.buffer).setUint32(0, signature(g), true);
  for (let i = 0; i < nv; i++) out[i + 4] = Math.round(255 * (1 - Math.min(0.76, light[i] / samples)));
  return out;
}
