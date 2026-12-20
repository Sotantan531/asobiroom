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
