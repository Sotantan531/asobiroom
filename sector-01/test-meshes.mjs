// node sector-01/test-meshes.mjs
// All three paths (WebGL1, software and line-of-sight) consume the same
// indexed positions. A stray point also expands the sculpture's hit volume.
import assert from 'node:assert/strict';
import { garden } from './garden.js?v=20261223garden';
import { relics, trapMeshes } from './relics.js?v=20261223garden';
import { plates } from './traps.js?v=20261223garden';
import { stone } from './stone.js?v=20261223garden';

let triangleCount = 0,
  bytes = 0;
function check({ vertices: v, index }) {
  assert.ok(v.every(Number.isFinite));
  assert.equal(v.length % 7, 0);
  assert.equal(index.length % 3, 0);
  assert.ok(index.length > 0 && v.length / 7 <= 65535);
  for (let i = 0; i < v.length; i += 7) {
    assert.ok(Math.abs(Math.hypot(v[i + 3], v[i + 4], v[i + 5]) - 1) < 0.001, 'normal must be unit length');
  }
  for (let j = 0; j < index.length; j += 3) {
    const a = 7 * index[j],
      b = 7 * index[j + 1],
      c = 7 * index[j + 2];
    assert.ok(Math.max(a, b, c) < v.length);
    assert.equal(v[a + 6], v[b + 6]);
    assert.equal(v[a + 6], v[c + 6]);
    const ax = v[b] - v[a],
      ay = v[b + 1] - v[a + 1],
      az = v[b + 2] - v[a + 2];
    const bx = v[c] - v[a],
      by = v[c + 1] - v[a + 1],
      bz = v[c + 2] - v[a + 2];
    const x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx;
    assert.ok(Math.hypot(x, y, z) > 1e-11, 'collapsed face');
    assert.ok(
      x * (v[a + 3] + v[b + 3] + v[c + 3]) +
        y * (v[a + 4] + v[b + 4] + v[c + 4]) +
        z * (v[a + 5] + v[b + 5] + v[c + 5]) >=
        0,
      'winding',
    );
  }
  triangleCount += index.length / 3;
  bytes += index.byteLength + v.byteLength;
}
const scenery = garden();
check(scenery.floor);
for (const chunk of [...scenery.walls, ...scenery.detail]) check(chunk.mesh);
plates.flatMap(trapMeshes).forEach(check);
Object.values(relics()).forEach(check);
for (const key of ['smallpose', 'smallhead', 'pose', 'head']) {
  for (let i = 0; i < 4; i++) check(stone(key + i));
}
check(stone('scarehead'));
console.log('PASS indexed geometry (all detail variants)', { triangleCount, bytes });
