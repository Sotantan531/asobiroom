import assert from 'node:assert/strict';
import * as T from '../billiards/vendor/three.module.min.js';
import { MeshRaster } from '../asobi-raster.js';

// An unlit test panel has predictable byte values without depending on the
// host's own WebGL, graphics driver, image decoder or system fonts.
const canvas = {
  getContext() {
    return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  },
};
const render = new MeshRaster(T, canvas);
render.resizeSurface(65, 49, 1);
const camera = new T.PerspectiveCamera(60, 65 / 49, 0.03, 50);
camera.position.z = 3;
const scene = new T.Scene();
scene.background = new T.Color(0x0b1528);
let reads = 0;
let light = [60, 140, 252, 255];
const map = new T.CanvasTexture({
  width: 1,
  height: 1,
  getContext: () => ({
    getImageData: () => {
      reads++;
      return { width: 1, height: 1, data: Uint8ClampedArray.from(light) };
    },
  }),
});
const geo = new T.PlaneGeometry(1.4, 1.4);
const panel = new T.Mesh(geo, new T.MeshBasicMaterial({ map }));
const frame = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xed921a }));
frame.position.z = -0.15;
scene.add(panel, frame);
const middle = 32 + 24 * render.width;
const center = () => [...render.pixels.slice(middle * 4, middle * 4 + 4)];
function draw(first = false) {
  render.project(scene, camera);
  const dirty = render.background(scene);
  assert.equal(dirty, first);
  if (dirty) {
    render.object(frame);
    render.saveBackground();
  }
  render.object(panel);
}
draw(true);
assert.deepEqual(center(), light);
assert.equal(reads, 1);
const depth = render.depth[middle];
light = [241, 184, 68, 255];
draw();
assert.notDeepEqual(center(), light);
map.needsUpdate = true;
draw();
draw();
assert.equal(reads, 2);
assert.deepEqual(center(), light);
assert.equal(render.depth[middle], depth);

// The fixture remains in the cached background as the camera cuts away
// nearby service bays. Moving the model must move it relative to that plane.
const plane = new T.Plane(new T.Vector3(0, 0, -1), 0.3);
panel.material.clippingPlanes = [plane];
panel.rotation.y = Math.PI / 12;
panel.position.z = 0.75;
draw();
assert.deepEqual(center(), [237, 146, 26, 255]);
assert(render.depth[middle] < depth);
plane.constant = 1.5;
draw();
assert.deepEqual(center(), light);
assert(render.depth[middle] > depth);
panel.position.z = -0.8;
draw();
assert.deepEqual(center(), [237, 146, 26, 255]);
camera.position.x = 0.05;
draw(true);
assert.equal(reads, 2);
assert(render.depth.every(Number.isFinite));
console.log('PASS. CanvasTexture refresh, camera cutaway, cache invalidation and depth occlusion.');

// A white texture exercises the regular perspective-correct path with the
// same colour as a flat face. Compare both paths at grazing angles, through
// the near plane and with either winding. Inverse depth is stored as Float32.
light = [255, 255, 255, 255];
map.needsUpdate = true;
panel.material.color.set(0x6491c5);
panel.material.side = T.DoubleSide;
panel.material.clippingPlanes = null;
const plain = new MeshRaster(T, canvas);
plain.resizeSurface(65, 49, 1);
let spans = 0;
const scan = plain.flatSpan;
plain.flatSpan = function (...args) {
  spans++;
  return scan.apply(this, args);
};
for (let step = 0; step < 90; step++) {
  panel.rotation.set(0.03 * step, 0.103 * step, 0.27 * step);
  panel.position.set(Math.cos(step * 0.37) * 0.6, Math.sin(step * 0.15) * 0.7, (step % 14) * 0.25);
  for (const target of [plain, render]) {
    target.backgroundKey = '';
    target.project(scene, camera);
    target.background(scene);
    panel.material.map = target === plain ? null : map;
    target.object(panel);
  }
  assert.deepEqual(plain.pixels, render.pixels, 'pixel coverage, step ' + step);
  for (let i = 0; i < render.depth.length; i++) {
    assert(Math.abs(plain.depth[i] - render.depth[i]) <= render.depth[i] * 1.2e-7);
  }
}
assert(spans > 90);
console.log('PASS. Flat surface coverage and perspective depth at 90 camera-relative angles.');
