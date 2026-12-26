// In hand-local space, an arrow shaft parallel to Z projects to a disk.
// Check the actual triangles, including nails and cuff, on both hand LODs.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=20261224r1';
import { hands, HAYA_SLOT, OTOYA_SLOT, RIGHT_SLOT } from './hands.js?v=20261224r1';

function checkSlot(mesh, slot, weight) {
  const indices = mesh.index.array;
  const morph = mesh.morphAttributes.position[0];
  const shaft = vec(slot[0], slot[1], 0);
  const tri = new T.Triangle(), hit = vec(), tmp = vec();
  const corners = [tri.a, tri.b, tri.c];
  const nearest = [Infinity, Infinity];
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const n = indices[i + j];
      const p = corners[j].fromBufferAttribute(mesh.attributes.position, n);
      p.lerp(tmp.fromBufferAttribute(morph, n), weight);
      p.z = 0;
    }
    tri.closestPointToPoint(shaft, hit);
    const d = hit.distanceTo(shaft);
    assert.ok(d >= 0.0045, '9 mm shaft intersects hand geometry');
    const side = Number(hit.y > shaft.y);
    nearest[side] = Math.min(nearest[side], d);
  }
  assert.ok(nearest.every(d => d <= 0.0051), 'both pads must grip the shaft within 0.6 mm');
}

for (const detail of [false, true]) {
  const { hand, drawHand } = hands(detail);
  for (const mesh of [hand, drawHand]) {
    for (const key of ['position', 'normal']) {
      const targets = mesh.morphAttributes[key];
      assert.equal(targets.length, 1);
      assert.equal(targets[0].count, mesh.attributes[key].count);
      assert.ok(targets[0].array.every(Number.isFinite));
    }
  }
  checkSlot(hand, HAYA_SLOT, 1);
  checkSlot(hand, OTOYA_SLOT, 1);
  for (let i = 0; i <= 10; i++) checkSlot(drawHand, RIGHT_SLOT, i / 10);
}
console.log('PASS two left slots and spare through glove release, both mesh detail levels');
