// In hand-local space, an arrow shaft parallel to Z projects to a disk.
// Check the actual triangles, including nails and cuff, on both hand LODs.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261229';
import { hands, HAYA_SLOT, OTOYA_SLOT, RIGHT_SLOT } from './hands.js?v=kyudo20261229';
import { NOCK_X, NOCK_Y } from './anchor.js?v=kyudo20261229';

// Blend two absolute poses. A null pose is the settled, zero-weight hand.
function shaftGaps(mesh, slot, a, b = a, t = 0, end = Infinity) {
  const indices = mesh.index.array;
  const pose = id => id === null ? mesh.attributes.position : mesh.morphAttributes.position[id];
  const start = pose(a), finish = pose(b);
  const shaft = vec(slot[0], slot[1], 0);
  const tri = new T.Triangle(), hit = vec(), tmp = vec();
  const corners = [tri.a, tri.b, tri.c];
  const nearest = [Infinity, Infinity];
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const n = indices[i + j];
      const p = corners[j].fromBufferAttribute(start, n);
      p.lerp(tmp.fromBufferAttribute(finish, n), t);
    }
    if (corners.every(p => p.z > end)) continue;
    for (const p of corners) p.z = 0;
    tri.closestPointToPoint(shaft, hit);
    const d = hit.distanceTo(shaft);
    assert.ok(d >= 0.0045, '9 mm shaft intersects hand geometry');
    const side = Number(hit.y > shaft.y);
    nearest[side] = Math.min(nearest[side], d);
  }
  return nearest;
}

function checkSlot(...args) {
  assert.ok(shaftGaps(...args).every(d => d <= 0.0051), 'both pads must grip the shaft within 0.6 mm');
}

function checkTenouchi(mesh) {
  const settled=mesh.attributes.position,loose=mesh.morphAttributes.position[1];
  const {thumb,index,middle,little}=mesh.userData.digits;
  const end=([start,sides,steps])=>start+sides*(steps+1);
  const p=vec(),q=vec();
  // The shared contact runs along two actual distal pads, not just the
  // old vertex at the end of a thumb folded across the middle finger.
  for(const digit of [thumb,middle]) for(const pose of [settled,loose]) {
    let upper=-Infinity,lower=Infinity;
    for(let i=digit[0];i<end(digit);i++){
      p.fromBufferAttribute(pose,i);
      if(p.x<.019||p.x>.033||Math.abs(p.y-.0098)>.0002)continue;
      lower=Math.min(lower,p.z);
      upper=Math.max(upper,p.z);
    }
    assert.ok(upper-lower>.009,'tenouchi pad must be seated along the finger');
  }
  assert.ok(settled.getZ(end(index)-1)<-.075 && settled.getZ(end(thumb)-1)<-.038,'extend toward the target');
  let curl=false;
  for(let i=little[0];i<end(little);i++){
    p.fromBufferAttribute(loose,i);q.fromBufferAttribute(settled,i);
    if(q.y<-.029 && p.x-q.x>.0015 && q.y-p.y>.001)curl=true;
  }
  assert.ok(curl,'little finger must curl and draw up towards thumb');
}

function checkTorikake(mesh) {
  const settled = mesh.attributes.position;
  const [, hook, middle] = mesh.morphAttributes.position;
  const p = vec(), q = vec(), r = vec();
  let first = 0, second = 0;
  for (let i = 0; i < settled.count; i++) {
    p.fromBufferAttribute(hook, i);
    q.fromBufferAttribute(middle, i);
    r.fromBufferAttribute(settled, i);
    if (!p.equals(q)) {
      assert.ok(q.equals(r), 'middle finger must stay still when index closes');
      if (p.distanceTo(q) > 0.015 && p.y < -0.022) first++;
    } else if (!q.equals(r) && q.distanceTo(r) > 0.015 && q.y > -0.022) second++;
    if (p.z > 0.045 || p.y < -0.045) {
      assert.ok(p.equals(q) && q.equals(r), 'wrist and bare fingers must hold position');
    }
  }
  assert.ok(first > 0 && second > 0, 'middle and index fingers must close separately');
}

for (const detail of [false, true]) {
  const { hand, drawHand, drawHand4 } = hands(detail);
  for (const mesh of [hand, drawHand, drawHand4]) {
    for (const key of ['position', 'normal']) {
      const targets = mesh.morphAttributes[key];
      assert.equal(targets.length, mesh === hand ? 14 : 11);
      for (const target of targets) {
        assert.equal(target.count, mesh.attributes[key].count);
        assert.ok(target.array.every(Number.isFinite));
      }
    }
  }
  checkSlot(hand, HAYA_SLOT, 0);
  checkSlot(hand, OTOYA_SLOT, 0);
  checkSlot(hand, HAYA_SLOT, 13);
  checkTenouchi(hand);
  checkTorikake(drawHand);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    for (const [a,b] of [[1,5],[5,2]]) {
      checkSlot(drawHand4,RIGHT_SLOT,a,b,t);
      shaftGaps(drawHand4,[0,0],a,b,t,0);
    }
    for(let j=2;j<=7;j++) shaftGaps(hand,[NOCK_X,NOCK_Y],null,j,t);
    const [below] = shaftGaps(hand, [NOCK_X, NOCK_Y], 1, null, t);
    assert.ok(below <= 0.0053, 'thumb must support the nocked arrow throughout tenouchi');
    for (const [a, b] of [[null, 1], [1, 2], [2, null], [null, 0]]) {
      checkSlot(drawHand, RIGHT_SLOT, a, b, t);
      checkSlot(drawHand4, RIGHT_SLOT, a, b, t);
      shaftGaps(drawHand4, [0, 0], a, b, t, 0);
      // Shaft extends from the nock towards -Z only, not through the cuff.
      shaftGaps(drawHand, [0, 0], a, b, t, 0);
    }
  }
}
console.log('PASS shaft clearances during carry, tenouchi, torikake and release, both hand detail levels');
