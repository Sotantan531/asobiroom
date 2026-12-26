import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3, type SkinnedMesh } from 'three';
import { J, Kai, Luna, Marine, Roy } from '../../src/art/design.ts';
import { createHero } from '../../src/art/index.ts';
import { allMotions, clipSeconds } from '../../tools/characters/clips.ts';

// Independent of the mesh generator. With both palms facing us and fingers
// down, the thumb of the person's right hand is at the viewer's left.
const pairs = [
  { sign: -1, wrist: J.RHand, thumb: J.RThumb, fingers: [J.RIndex, J.RMiddle, J.RRing, J.RPinky] },
  { sign: 1, wrist: J.LHand, thumb: J.LThumb, fingers: [J.LIndex, J.LMiddle, J.LRing, J.LPinky] },
] as const;
const local = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
for (const id of [Kai, Marine, Roy, Luna]) {
  test('Handedness, wrist and thumb articulation across all motions • ' + id, async () => {
    const actor = await createHero(id);
    try {
      const mesh = actor.root.children[1] as SkinnedMesh;
      const bones = mesh.skeleton.bones;
      for (const { sign, wrist, thumb, fingers } of pairs) {
        const p = mesh.geometry.getAttribute('position');
        const skin = mesh.geometry.getAttribute('skinIndex');
        for (const bone of [thumb, ...fingers]) {
          assert.equal(bones[bone].parent, bones[wrist]);
          assert.equal(bones[bone + 1].parent, bones[bone]);
          let mean = 0,
            count = 0;
          for (let i = 0; i < skin.count; i++)
            if (skin.getX(i) === bone + 1) {
              mean += p.getX(i);
              count++;
            }
          assert.ok(count > 12, 'skin reaches all five fingertips');
          assert.ok((mean / count) * sign > 0.2);
        }
      }
      const at = (bone: number) => bones[bone].getWorldPosition(local());
      for (const action of allMotions) {
        actor.pose(action, 0);
        for (const t of [0.15, clipSeconds[action] * 0.8]) {
          actor.pose(action, t);
          actor.root.updateMatrixWorld(true);
          for (const { sign, wrist, thumb, fingers } of pairs) {
            const palm = bones[wrist],
              center = at(wrist);
            const normal = palm.localToWorld(local(0, 0, 1)).sub(center);
            const reach = palm.localToWorld(local(0, -1, 0)).sub(center);
            const forearm = center.clone().sub(at(sign > 0 ? J.LElbow : J.RElbow));
            assert.ok(reach.angleTo(forearm) < 1.43, action + ' wrist overextension');
            const side = normal.cross(reach).normalize().multiplyScalar(sign);
            const distance = (j: number) => at(j).sub(center).dot(side);
            assert.ok(distance(thumb) > 0.033, action + ' thumb base on radial side');
            assert.ok(distance(fingers[0]) > distance(fingers[1]));
            assert.ok(distance(fingers[1]) > distance(fingers[2]));
            assert.ok(distance(fingers[2]) > distance(fingers[3]));
            if (action === 'open') assert.ok(distance(thumb + 1) > distance(fingers[0]));
            if (action === 'punch') {
              const tip = palm.worldToLocal(
                bones[thumb + 1].localToWorld(
                  bones[thumb + 1].position.clone().normalize().multiplyScalar(0.045),
                ),
              );
              assert.ok(tip.z > 0.059 && Math.abs(tip.x) < 0.024, 'thumb outside the curled fingers');
            }
          }
          if (id === Marine && action === 'win' && t < 0.75) {
            assert.ok(at(J.RIndexTip).x > at(J.RMiddleTip).x + 0.052);
            assert.ok(at(J.RMiddleTip).y > at(J.RPinkyTip).y + 0.021);
            assert.ok(at(J.RThumb).x > at(J.RHand).x);
          }
          if (action === 'idle') {
            if (id === Marine) {
              for (const { wrist, fingers } of pairs) {
                assert.ok(at(wrist).y < 0.65);
                assert.ok(at(fingers[0] + 1).y < at(wrist).y);
              }
            }
            if (id === Roy) {
              const chart = bones[J.Chart],
                palm = bones[J.RHand];
              const axis = palm.worldToLocal(chart.localToWorld(local(0, 0.15, 0)));
              const center = palm.worldToLocal(at(J.Chart));
              assert.ok(axis.sub(center).normalize().x > 0.999);
              assert.ok(center.distanceTo(local(0, -0.049, 0.086)) < 0.0001);
            }
            for (const { wrist } of pairs)
              if (id === Luna || (id === Kai && wrist === J.LHand)) {
                assert.ok(
                  bones[wrist].localToWorld(local(0, 0, 0.1)).z < at(wrist).z,
                  'palm rests against the hip',
                );
              }
          }
        }
      }
    } finally {
      actor.dispose();
    }
  });
}

test('Marine rests both hands and only flashes a V and wink once at victory', async () => {
  const actor = await createHero(Marine);
  try {
    const bones = (actor.root.children[1] as SkinnedMesh).skeleton.bones;
    const face = actor.root.children[2] as SkinnedMesh;
    const eyes = face.morphTargetDictionary!;
    const weights = face.morphTargetInfluences!;
    const at = (j: number) => bones[j].getWorldPosition(local());
    for (const action of ['idle', 'win', 'idle'] as const) {
      for (let frame = 0; frame <= 180; frame++) {
        const t = frame / 30;
        actor.pose(action, t);
        actor.root.updateMatrixWorld(true);
        if (t < 0.14) continue;
        const wrist = at(J.RHand);
        const axis = bones[J.RHand].localToWorld(local(0, -1, 0)).sub(wrist);
        assert.ok(axis.angleTo(wrist.clone().sub(at(J.RElbow))) < 1.43, action + ' wrist at ' + t);
        if (action === 'idle' || t > 0.6) assert.equal(weights[eyes.blinkR], weights[eyes.blinkL]);
        if (action === 'idle') {
          assert.ok(wrist.y < 0.65 && at(J.LHand).y < 0.65);
        } else if (t > 0.3 && t < 0.45) {
          assert.ok(weights[eyes.blinkR] > 0.5 && weights[eyes.blinkL] < 0.1);
          assert.ok(bones[J.RIndexTip].rotation.x > -0.1 && bones[J.RMiddleTip].rotation.x > -0.1);
        } else if (t > 1.05) {
          assert.ok(bones[J.RIndexTip].rotation.x < -1.5 && bones[J.RMiddleTip].rotation.x < -1.5);
        }
      }
    }
  } finally {
    actor.dispose();
  }
});
