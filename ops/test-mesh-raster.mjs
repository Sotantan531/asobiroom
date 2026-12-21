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

// Check the cached tile against individual perspective-correct samples.
// Negative UVs, both wrap directions, changing depth, alpha and partial
// geometry ranges occur on the infield and in the batter's trail.
const texels = new Uint8ClampedArray(8 * 8 * 4);
for (let k = 0; k < 64; k++) texels.set([(k % 8) * 31, (k >> 3) * 31, k + 100, 255], 4 * k);
const tile = new T.CanvasTexture({
  width: 8,
  height: 8,
  getContext: () => ({ getImageData: () => ({ width: 8, height: 8, data: texels }) }),
});
tile.wrapS = tile.wrapT = T.RepeatWrapping;
tile.repeat.set(3.021, -2.302);
panel.material.map = tile;
panel.material.color.set(0x8f7024);
let tiled = 0;
plain.flatSpan = function (...args) {
  if (args.at(-1)) tiled++;
  return scan.apply(this, args);
};
for (let i = 0; i < 60; i++) {
  panel.rotation.set(i * 0.081, i * 0.073, i * 0.013);
  panel.position.set(0.12, 0.04, (i % 6) * 0.531);
  geo.setDrawRange(i % 3 === 0 ? 3 : 0, i % 3 === 2 ? 6 : 3);
  for (const target of [plain, render]) {
    target.backgroundKey = '';
    target.project(scene, camera);
    target.background(scene);
    panel.material.transparent = target === render;
    target.object(panel);
  }
  assert.deepEqual(plain.pixels, render.pixels, 'texture repetition, step ' + i);
}
assert(tiled > 35);
geo.setDrawRange(0, 0);
plain.background(scene);
plain.object(panel);
assert(!plain.depth.some(Boolean));
geo.setDrawRange(0, 6);
panel.position.set(0, 0, 0);
panel.rotation.set(0, 0, 0);
panel.material.map = map;
panel.material.color.set(0xffffff);
panel.material.depthWrite = false;
light = [213, 121, 83, 128];
map.needsUpdate = true;
render.backgroundKey = '';
render.project(scene, camera);
render.background(scene);
render.object(panel);
assert.deepEqual(center(), [112, 71, 62, 255]);
assert.equal(render.depth[middle], 0);
console.log('PASS. Tiled lighting, negative UVs, partial batches and translucent decals.');

// Floor planks have rectangular images shared across many different shades.
// Compare tinted and unlit clamp-to-edge panels and a translucent partition
// against individual samples. Cover mixed aspect ratios and clipped corners.
const rectangular = new Uint8ClampedArray(17 * 29 * 4);
for (let k = 0; k < 17 * 29; k++) rectangular.set([(k % 17) * 14, (k % 29) * 8, k % 221, 255], 4 * k);
const plank = new T.CanvasTexture({
  width: 17,
  height: 29,
  getContext: () => ({ getImageData: () => ({ width: 17, height: 29, data: rectangular }) }),
});
plank.repeat.set(1.729, 1.312);
let large = 0;
plain.flatSpan = function (...args) {
  large++;
  return scan.apply(this, args);
};
for (const finish of ['tinted', 'clear', 'untinted']) {
  const glass = finish === 'clear';
  const before = large;
  panel.material.color.set(finish === 'untinted' ? 0xffffff : 0xac774e);
  panel.material.opacity = glass ? 0.22 : 1;
  panel.material.depthWrite = !glass;
  for (let i = 0; i < 72; i++) {
    panel.rotation.set(0.035 * i, 0.099 * i, 0.033 * i);
    panel.position.set(0.07, -0.124, (i % 7) * 0.43);
    for (const target of [plain, render]) {
      target.backgroundKey = '';
      target.project(scene, camera);
      target.background(scene);
      target.object(frame);
      // An opaque white 1 x 1 image forces per-pixel shading of the glass
      // in the reference path. The fast path sees the same colour directly.
      light = [255, 255, 255, 255];
      map.needsUpdate = true;
      panel.material.map = glass ? (target === plain ? null : map) : plank;
      panel.material.transparent = glass || target === render;
      target.object(panel);
    }
    assert.deepEqual(plain.pixels, render.pixels, 'panel coverage ' + i + ' material=' + finish);
    for (let j = 0; j < render.depth.length; j++) {
      assert(Math.abs(render.depth[j] - plain.depth[j]) <= render.depth[j] * 1.2e-7);
    }
  }
  assert(large - before > 45);
}
// Opaque materials discard source alpha. Check the packed copy path
// against the same unlit texture rendered from an unaligned byte offset.
const offset = new Uint8ClampedArray(new ArrayBuffer(rectangular.length + 1), 1);
for (let k = 0; k < rectangular.length; k += 4) rectangular[k + 3] = (k * 27) % 251;
offset.set(rectangular);
const unaligned = new T.CanvasTexture({
  width: 17,
  height: 29,
  getContext: () => ({ getImageData: () => ({ data: offset }) }),
});
unaligned.repeat.copy(plank.repeat);
plank.needsUpdate = true;
panel.rotation.set(0.052, 0.181, 0.26);
panel.position.set(0, 0, 0);
panel.material.transparent = false;
for (const target of [plain, render]) {
  target.backgroundKey = '';
  target.project(scene, camera);
  target.background(scene);
  panel.material.map = target === plain ? plank : unaligned;
  target.object(panel);
}
assert.ok(plain.packedTexture && !render.packedTexture);
assert.deepEqual(render.pixels, plain.pixels);
assert.deepEqual(render.depth, plain.depth);
console.log(
  'PASS. Rectangular panels and translucent dividers at 216 orientations, plus source alpha and alignment.',
);

// Tube facets and railings have different light at the two edges.
// Compare against the full bounding-box path across near-plane cuts.
const channel = new T.Mesh(
  new T.CylinderGeometry(0.11, 0.11, 6, 18, 1, true),
  new T.MeshStandardMaterial({ side: T.DoubleSide }),
);
let shaded = 0;
plain.flatSpan = function (...args) {
  if (args[13] === null) shaded++;
  return scan.apply(this, args);
};
for (let i = 0; i < 92; i++) {
  channel.rotation.set(0.12 * i, 0.055 * i, 0.509 * i);
  channel.position.set(0.19 * Math.cos(i * 0.24), -0.16, (i % 18) * 0.19);
  for (const target of [plain, render]) {
    target.backgroundKey = '';
    target.project(scene, camera);
    target.background(scene);
    channel.updateMatrixWorld(true);
    channel.material.map = target === plain ? null : map;
    target.object(channel);
  }
  assert.deepEqual(plain.pixels, render.pixels, 'rail shading ' + i);
  for (let j = 0; j < render.depth.length; j++) {
    assert(Math.abs(render.depth[j] - plain.depth[j]) <= render.depth[j] * 1.2e-7);
  }
}
assert(shaded > 100);
console.log('PASS. Curved rail colours and inverse depth across 92 rotations.');

// A floating printed tile has a different face on each side. Keep the
// page visible outside the silhouette, even when a texture has no alpha.
const floating = new MeshRaster(
  T,
  {
    getContext(kind, options) {
      assert.equal(kind, '2d');
      assert.equal(options.alpha, true);
      return canvas.getContext();
    },
  },
  { alpha: true },
);
floating.resizeSurface(65, 49, 1);
const piece = new T.BoxGeometry(1.4, 1.4, 0.1);
const red = new T.MeshBasicMaterial({ color: 0xff0000 });
const blue = new T.MeshBasicMaterial({ color: 0x0000ff });
const green = new T.MeshBasicMaterial({ color: 0x00ff00 });
const card = new T.Mesh(piece, [green, green, green, green, red, blue]);
function layer(o, clear = true) {
  if (clear) {
    floating.depth.fill(0);
    floating.rgb32.fill(0);
  }
  o.updateMatrixWorld(true);
  floating.project(scene, camera);
  floating.object(o);
  assert.equal(floating.pixels[3], 0);
  assert.equal(floating.staticPixels, null);
  // Sample off the diagonal between face triangles.
  const at = middle + 1;
  return Array.from(floating.pixels.subarray(4 * at, 4 * at + 4));
}
assert.deepEqual(layer(card), [255, 0, 0, 255]);
card.rotation.y = Math.PI;
assert.deepEqual(layer(card), [0, 0, 255, 255]);
card.rotation.y = 0;
piece.setDrawRange(0, piece.groups[4].start);
assert.deepEqual(layer(card), [0, 0, 0, 0]);
piece.setDrawRange(0, Infinity);
red.transparent = blue.transparent = true;
red.opacity = blue.opacity = 0.5;
red.depthWrite = blue.depthWrite = false;
assert.deepEqual(layer(card), [255, 0, 0, 128]);
assert.equal(floating.pixels[middle * 4 + 3], 128, 'shared diagonal is blended only once');
for (let i = 3; i < floating.pixels.length; i += 4) {
  assert.ok(floating.pixels[i] === 128 || floating.pixels[i] === 0);
}
card.rotation.y = Math.PI;
assert.deepEqual(layer(card, false), [85, 0, 170, 192]);
assert.equal(floating.depth[middle + 1], 0);
assert.equal(piece.drawRange.count, Infinity);
assert.equal(piece.groups.length, 6);
console.log('PASS. Alpha over the page, front/back materials and partial draw ranges.');
