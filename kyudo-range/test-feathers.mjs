import assert from 'node:assert/strict';
import { T } from './engine.js?v=kyudo20261227';
import { buildGear, supportingGear, LENGTH } from './gear.js?v=kyudo20261227';

function checkPair(haya, otoya) {
  const a = haya.attributes, b = otoya.attributes;
  assert.deepEqual(a.uv.array, b.uv.array);
  assert.deepEqual(a.color.array, b.color.array);
  assert.equal(a.position.count, b.position.count);
  let crown = 0;
  for (let i = 0; i < a.position.count; i++) {
    for (const key of ['position', 'normal']) {
      assert.ok(Math.abs(a[key].getX(i) + b[key].getX(i)) < 1e-6);
      assert.ok(Math.abs(a[key].getY(i) - b[key].getY(i)) < 1e-6);
      assert.ok(Math.abs(a[key].getZ(i) - b[key].getZ(i)) < 1e-6);
    }
    if (a.position.getY(i) > a.position.getY(crown)) crown = i;
  }
  assert.ok(a.position.getX(crown) > 0.003, 'upper vane curls right from the nock');
  const front = haya.index.array, reverse = otoya.index.array;
  assert.equal(front.length, reverse.length);
  for (let i = 0; i < front.length; i += 3) {
    assert.equal(front[i], reverse[i]);
    assert.equal(front[i + 1], reverse[i + 2]);
    assert.equal(front[i + 2], reverse[i + 1]);
  }
}

for (const soft of [true, false]) {
  const scene = new T.Scene();
  const gear = buildGear(scene, soft);
  const batches = scene.children.filter((m) => m.userData.arrowBatch);
  const haya = batches.find((m) => m.userData.otoya === false);
  const otoya = batches.find((m) => m.userData.otoya === true);
  assert.equal(haya.material, otoya.material, 'same selectable feather texture');
  checkPair(haya.geometry, otoya.geometry);
  const support = supportingGear(soft);
  checkPair(support.shaft, support.otoya);
  for (const g of [support.shaft, support.otoya]) {
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox.min.z + LENGTH) < 1e-6, 'point matches the projectile tip');
  }
  // The supporting arrows are drawn with a single-sided material.
  const { position, normal } = support.shaft.attributes;
  const faces = new Set();
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0.0175) faces.add(Math.sign(normal.getX(i)));
  }
  assert.deepEqual(faces, new Set([-1, 1]));

  const pool = [...gear.arrowPool, ...gear.npcPool, gear.replayArrow, gear.spareArrow,...gear.reserves];
  for(const reserve of gear.reserves)reserve.owner={visible:true};
  assert.equal(new Set(pool).size, 100);
  assert.ok(pool.every((a) => !a.visible && a.otoya === (a === gear.spareArrow)));
  // Distinct translations expose any off-by-one errors during compaction.
  pool.forEach((a, i) => { a.position.x = i + 1; });
  for (const phase of ['full', 'mixed', 'replay', 'empty']) {
    pool.forEach((a, i) => {
      a.visible = phase === 'full' || (phase === 'mixed' && i % 3 !== 0) ||
        (phase === 'replay' && a === gear.replayArrow);
      a.otoya = phase === 'full' || (phase === 'mixed' && i % 2 === 1);
    });
    gear.sync();
    for (const b of batches) {
      const hand = b.userData.otoya;
      const expected = pool.filter((a) => a.visible && (hand === undefined || a.otoya === hand));
      assert.equal(b.visible, expected.length > 0);
      assert.equal(b.count, expected.length);
      expected.forEach((a, i) => assert.equal(b.instanceMatrix.array[16 * i + 12], a.position.x));
    }
  }
}
console.log('Mirrored haya/otoya vanes, supporting shafts, reserve and replay pools OK');

// Equipment belongs to each arrow, including after another archer steps
// up. Bound GPU batches by shape/colour, independent of the 108 outfits.
{
  const { ARROWS, FEATHERS, THREADS } = await import('./flight.js?v=kyudo20261227');
  const canvas = { fillRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, quadraticCurveTo(){}, fill(){}, stroke(){} };
  globalThis.document = {createElement:()=>({getContext:()=>canvas})};
  const scene = new T.Scene(), g = buildGear(scene, false);
  const [old, current, copy] = g.arrowPool;
  const chosen = {arrow:'carbon', feather:'blue', thread:'black'};
  g.equip(old,chosen);
  const saved = old.finish;
  old.visible = current.visible = true;
  current.otoya = true;
  for(const arrow of Object.keys(ARROWS))for(const feather of Object.keys(FEATHERS))for(const thread of Object.keys(THREADS)){
    g.equip(current,{ arrow, feather, thread });
    g.sync();
    assert.equal(old.finish,saved);
    assert.equal(saved.shaft.count, arrow===chosen.arrow?2:1);
    assert.equal(saved.vanes[0].count,1);
    assert.equal(current.finish.vanes[1].count,1);
    assert.equal(current.finish.thread.getHexString(),THREADS[thread].color.slice(1));
  }
  g.equip(copy,chosen);
  assert.equal(copy.finish,saved);
  assert.equal(scene.children.filter(m=>m.userData.arrowBatch).length,17);
  delete globalThis.document;
}
