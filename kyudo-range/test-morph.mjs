import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { CompatibilityRenderer } from './software.js?v=kyudo20261227';
import { tailor } from './garb.js?v=kyudo20261227';
import { otherBow } from './stave.js?v=kyudo20261227';
import { MODELS } from './bows.js?v=kyudo20261227';

const renderer = new CompatibilityRenderer({
  getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }),
});
renderer.resizeSurface(256, 256, 1);
const camera = new T.PerspectiveCamera(32, 1, 0.03, 20);
camera.position.z = 4;
const material = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true });
function pixels(objects) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x161615);
  scene.add(...objects);
  renderer.project(scene, camera);
  renderer.background(scene);
  for (const o of objects) renderer.object(o);
  assert.ok(renderer.depth.some(Boolean), 'test meshes must be in frame');
  return renderer.pixels.slice();
}

// Bake each instance separately with Three's own position calculation and
// the same object-space normal weighting as its morphnormal_vertex shader.
function bake(batch, index) {
  const g = batch.geometry, source = new T.Mesh(g, material);
  batch.getMorphAt(index, source);
  const weights = source.morphTargetInfluences;
  const base = g.morphTargetsRelative ? 1 : 1 - weights.reduce((a, b) => a + b, 0);
  const baked = g.clone(), p = vec(), n = vec(), tmp = vec();
  baked.morphAttributes = {};
  for (let i = 0; i < g.attributes.position.count; i++) {
    source.getVertexPosition(i, p);
    baked.attributes.position.setXYZ(i, p.x, p.y, p.z);
    n.fromBufferAttribute(g.attributes.normal, i).multiplyScalar(base);
    weights.forEach((w, j) => n.addScaledVector(tmp.fromBufferAttribute(g.morphAttributes.normal[j], i), w));
    baked.attributes.normal.setXYZ(i, n.x, n.y, n.z);
  }
  const mesh = new T.Mesh(baked, material);
  batch.getMatrixAt(index, mesh.matrix);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

function check(name, geometry) {
  const count = geometry.morphAttributes.position.length;
  const batch = new T.InstancedMesh(geometry, material, 4);
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere;
  const scale = 0.51 / radius;
  const rest = Array(count).fill(0), held = [...rest], mixed = [...rest], partial = [...rest];
  held[count - 1] = 1;
  mixed[0] = mixed[count - 1] = 0.5;
  if (count === 3) mixed[0] = mixed[1] = 0.25;
  partial[count - 1] = 0.25;
  for (const [i, weights] of [held, rest, mixed, partial].entries()) {
    const at = vec(i % 2 ? 0.55 : -0.55, i < 2 ? -0.55 : 0.55, 0).addScaledVector(center, -scale);
    batch.setMatrixAt(i, new T.Matrix4().makeScale(scale, scale, scale).setPosition(at));
    batch.setMorphAt(i, { morphTargetInfluences: weights });
  }
  const reference = [0, 1, 2, 3].map(i => bake(batch, i));
  assert.deepEqual(pixels([batch]), pixels(reference), name + ' four separate poses');
  // A hidden archer frees the first slot. The next visible actor now uses
  // that row without shrinking the texture or changing the original mesh.
  batch.count = 1;
  batch.setMorphAt(0, { morphTargetInfluences: partial });
  const single = bake(batch, 0);
  assert.deepEqual(pixels([batch]), pixels([single]), name + ' after compaction');
  const mesh = new T.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(single.matrix);
  mesh.morphTargetInfluences = partial;
  assert.deepEqual(pixels([mesh]), pixels([single]), name + ' plain mesh');
}

// Exercise both row widths even when a model changes its number of poses.
for (const relative of [false, true]) for (const count of [2, 3]) {
  const g = new T.PlaneGeometry(1, 1);
  g.morphTargetsRelative = relative;
  for (let i = 0; i < count; i++) {
    const p = g.attributes.position.clone(), n = g.attributes.normal.clone();
    for (let j = 0; j < p.count; j++) {
      p.setXYZ(j, (relative ? 0 : p.getX(j)) + (i - 1) / 8, (relative ? 0 : p.getY(j)) + i / 8, 0);
      n.setXYZ(j, i === 0 ? -1 : 0, i ? 1 : 0, relative ? -1 : 0);
    }
    (g.morphAttributes.position ??= []).push(p);
    (g.morphAttributes.normal ??= []).push(n);
  }
  check((relative ? 'relative ' : 'absolute ') + count, g);
}
for (const detail of [false, true]) {
  const { hand, drawHand, pants } = tailor(detail);
  check('bow hand', hand);
  check('drawing glove', drawHand);
  check('hakama', pants);
  check('yumi ' + (detail ? 5 : 1), otherBow(MODELS.shiranagi, !detail));
}
console.log('PASS compatibility renderer morph positions, normals, mixed weights and compacted instance rows');
