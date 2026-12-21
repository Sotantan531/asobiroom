// Run with node otoshidama-gacha/test-showcase.mjs. No DOM or requests.
import assert from 'node:assert/strict';
import * as T from '../billiards/vendor/three.module.min.js';
import { ITEMS, draw, TOTAL_WEIGHT } from './items.js';
import { denominations } from './money.js';
import { brilliant } from './brilliant.js';
import { PaperStage } from './paper-stage.js';

assert.equal(ITEMS.length, 100);
assert.equal(TOTAL_WEIGHT, 20000);
let slot = 0;
for (const [i, item] of ITEMS.entries()) {
  assert.equal(item.id, i + 1);
  for (let j = 0; j < item.weight; j++, slot++)
    assert.equal(
      draw(() => (slot + 0.5) / TOTAL_WEIGHT),
      item,
    );
  if (item.model !== 'cash') continue;
  const bills = denominations(item);
  if (item.id === 60 || item.id === 75) {
    assert.deepEqual(bills, [5000]);
    assert.equal(item.amount, 0);
  } else {
    assert.equal(
      bills.reduce((n, v) => n + v, 0),
      Math.abs(item.amount),
    );
  }
}
assert.equal(slot, TOTAL_WEIGHT);
assert.equal(ITEMS[18].amount, -5000);
assert.deepEqual(denominations(ITEMS[6]), [2000]);
assert.deepEqual(denominations(ITEMS[45]), [500]);
console.log('PASS 20,000 slots, 100 prizes, negative and souvenir bills');

const jewel = brilliant(T);
const { position, normal, color } = jewel.geometry.attributes;
const index = jewel.geometry.index;
const read = (i) => new T.Vector3().fromBufferAttribute(position, i);
const directions = new Map();
const key = (p) => p.toArray().join(',');
for (let t = 0; t < index.count; t += 3) {
  const ids = [0, 1, 2].map((k) => index.getX(t + k));
  const [a, b, c] = ids.map(read);
  const face = b.clone().sub(a).cross(c.clone().sub(a));
  assert.ok(face.length() > 1e-5 && face.dot(a) > 0, 'non-degenerate outward winding');
  face.normalize();
  for (const i of ids) assert.ok(face.dot(new T.Vector3().fromBufferAttribute(normal, i)) > 0.99999);
  for (const [u, v] of [
    [a, b],
    [b, c],
    [c, a],
  ]) {
    const side = key(u) + '|' + key(v);
    directions.set(side, (directions.get(side) || 0) + 1);
  }
}
// Each edge has exactly one oppositely wound neighbour, even across seams.
for (const [k, n] of directions) {
  assert.equal(n, 1);
  assert.equal(directions.get(k.split('|').reverse().join('|')), 1);
}

const camera = new T.PerspectiveCamera(37, 1, 0.1, 50);
camera.position.z = 6.65;
const scene = new T.Scene().add(jewel);
const printer = new PaperStage(T, {
  getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
  }),
});
const original = color.array.slice();
printer.setSize(142, 142);
const image = printer.image;
for (let i = 0; i < 72; i++) {
  jewel.rotation.y = (i * Math.PI) / 36;
  printer.render(scene, camera);
  assert.equal(printer.image, image);
  assert.equal(printer.visible(), true);
  assert.equal(printer.pixels[3], 0);
  const center = Math.floor(printer.height / 2) * printer.width + Math.floor(printer.width / 2);
  assert.equal(printer.pixels[4 * center + 3], 255);
  assert.ok(printer.depth[center] > 0);
}
assert.deepEqual(color.array, original);
scene.remove(jewel);
printer.render(scene, camera);
assert(!printer.visible());
printer.dispose();
jewel.geometry.dispose();
jewel.material.dispose();
console.log('PASS 110 triangles, closed cut, 72 spins, transparent clear and unchanged GPU colours');
