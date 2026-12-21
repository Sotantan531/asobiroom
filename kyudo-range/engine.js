import { meshTools } from '../asobi-mesh.js?v=20261220';

// Use the site's existing Three.js sources. A failed CDN request must not
// disable archery when the local copy is available.
export const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(
  () => import('../billiards/vendor/three.module.min.js'),
);
export const Batch = meshTools(T);
export const { clamp, lerp } = T.MathUtils;
export const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Scenery and audio have their own noise source. Never consume gameplay
// randomness when swapping equipment, switching venues or rendering particles.
export function sequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function pigment(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  // The WebGL upload will read all these pixels immediately. Rasterise
  // the fixed brushwork in software instead of queuing thousands of GPU draws.
  paint(c.getContext('2d', { willReadFrequently: true }), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function surface(parent, geometry, material, point, angles = [0, 0, 0]) {
  const o = new T.Mesh(geometry, material);
  o.position.fromArray(point);
  o.rotation.set(...angles);
  parent.add(o);
  return o;
}
