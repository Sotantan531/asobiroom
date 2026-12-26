import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { reliefName } from '../../src/art/sculpt.ts';
import { Vector3, Box3 } from 'three';
import type { SkinnedMesh } from 'three';
import { createHero } from '../../src/art/index.ts';
import { J, designs, joints } from '../../src/art/design.ts';
import { allMotions, clipSeconds } from '../../tools/characters/clips.ts';
import { expressions } from '../../src/art/face.ts';

const close = (x: number, y: number, e = 1e-5) => assert.ok(Math.abs(x - y) < e, x + ' ≈ ' + y);

for (const detail of [true, false])
  for (let id = 0; id < 4; id++) {
    test(
      designs[id].name + (detail ? ' full' : ' budget') + ' • geometry, rig, motion, floor and blink',
      async () => {
        const actor = await createHero(id, detail);
        try {
          const { root } = actor;
          const body = root.children[1] as SkinnedMesh,
            face = root.children[2] as SkinnedMesh;
          const bones = body.skeleton.bones;
          const light = readFileSync(
            new URL('../../public/models/' + reliefName(id, detail, body.geometry), import.meta.url),
          );
          assert.equal(light.length, body.geometry.getAttribute('position').count);
          assert.ok(light.some((n) => n <= 100) && light.some((n) => n >= 235), 'contact light coverage');
          if (detail) {
            const portrait = readFileSync(
              new URL('../../public/art/portraits/' + id + '.webp', import.meta.url),
            );
            assert.equal(portrait.toString('ascii', 8, 12), 'WEBP');
            assert.equal(portrait.toString('ascii', 12, 16), 'VP8X');
            assert.equal(portrait[20] & 16, 16, 'alpha');
            assert.equal(portrait.readUIntLE(24, 3) + 1, 448);
            assert.equal(portrait.readUIntLE(27, 3) + 1, 448);
          }
          assert.equal(root.name, designs[id].name);
          assert.equal(body.skeleton, face.skeleton);
          assert.equal(bones.length, joints.length);
          assert.equal(bones.length, 37);
          const home = new Box3().setFromObject(root, true);
          assert.ok(home.max.y > 1.68 && home.max.y < 1.965);
          close(home.min.y, 0.0005, 0.001);
          for (const mesh of [body, face]) {
            const g = mesh.geometry,
              p = g.getAttribute('position');
            for (const attribute of [...Object.values(g.attributes), ...(g.morphAttributes.position ?? [])]) {
              assert.equal(attribute.count, p.count);
              assert.ok(attribute.array.every(Number.isFinite));
            }
            assert.ok(g.index!.array.every((n) => n >= 0 && n < p.count));
            assert.ok(g.getAttribute('skinIndex').array.every((n) => n >= 0 && n < bones.length));
            const weight = g.getAttribute('skinWeight');
            for (let i = 0; i < p.count; i++)
              close(weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i), 1);
          }
          const dictionary = face.morphTargetDictionary!,
            morph = face.morphTargetInfluences!;
          assert.deepEqual(Object.keys(dictionary), [...expressions.slice(1), 'closeR', 'closeL']);
          const sole = [J.RBoot, J.LBoot].map((bone) => {
            const indices: number[] = [];
            const skin = body.geometry.getAttribute('skinIndex'),
              p = body.geometry.getAttribute('position');
            for (let i = 0; i < p.count; i++) if (skin.getX(i) === bone && p.getY(i) < 0.09) indices.push(i);
            return indices;
          });
          const v = new Vector3();
          function foot(index: number) {
            let y = 10;
            for (const i of sole[index]) {
              v.fromBufferAttribute(body.geometry.getAttribute('position'), i);
              y = Math.min(y, body.applyBoneTransform(i, v).y);
            }
            return y;
          }
          for (const motion of allMotions) {
            const end = clipSeconds[motion];
            actor.pose(motion, 0.14);
            for (let j = 0; j <= 6; j++) {
              const time = (end * j) / 6;
              actor.pose(motion, time);
              root.updateMatrixWorld(true);
              body.skeleton.update();
              assert.ok(body.skeleton.boneMatrices!.every(Number.isFinite), motion);
              assert.ok(
                morph.every((n) => Number.isFinite(n) && n >= 0 && n < 1.23),
                motion,
              );
              for (const b of bones) close(b.quaternion.length(), 1);
              const a = foot(0),
                b = foot(1);
              assert.ok(a >= -0.001 && b >= -0.001, motion + ' foot clipping ' + a + ' ' + b);
              if (['idle', 'walk', 'slide', 'roll', 'ride', 'clap', 'lose'].includes(motion)) {
                assert.ok(Math.min(a, b) < 0.002, motion + ' ground contact ' + a + ' ' + b);
              }
              if (motion === 'roll') {
                assert.ok(Math.max(a, b) < 0.002, 'dice stance feet');
                const raised = bones[J.LHand].getWorldPosition(v);
                assert.ok(raised.y > 1.06 && raised.x > 0.36, 'fist silhouette');
              }
              if (motion === 'ride') {
                for (const hand of [J.RHand, J.LHand]) {
                  const p = bones[hand].localToWorld(v.set(0, -0.051, 0.01));
                  close(Math.abs(p.x), 0.204, 0.047);
                  close(p.y, 0.758, 0.052);
                  close(p.z, 0.34, 0.052);
                }
              }
              if (j === 6 && ['trip', 'slide', 'lose'].includes(motion)) {
                const min = new Box3().setFromObject(root, true).min.y;
                assert.ok(min >= -0.002, motion + ' collision with floor ' + min);
              }
            }
          }
          // Body speed matches the horizontal velocity of the planted boot.
          for (const [motion, speed, interval] of [
            ['walk', 1.17, 0.266],
            ['run', 2.8, 0.089],
          ] as const) {
            actor.pose(motion, 0.15);
            function toe(t: number) {
              actor.pose(motion, t);
              root.updateMatrixWorld(true);
              return bones[J.RBoot].getWorldPosition(v).z;
            }
            close((toe(0.024) - toe(0.024 + interval)) / interval, speed, 0.021);
          }
          for (const direction of [-1, 1]) {
            actor.pose('ride', 0.49, direction);
            assert.ok(bones[J.Head].rotation.y * direction > 0.53);
          }
          let closed = false;
          for (let frame = 0; frame < 184; frame++) {
            actor.pose('roll', frame / 60);
            if (morph[dictionary.blinkL] > 0.67) {
              closed = true;
              assert.equal(morph[dictionary.closeL], 1);
              assert.equal(morph[dictionary.lookUp], 0);
            }
          }
          assert.ok(closed, 'blink cycle');
          assert.deepEqual(root.position.toArray(), [0, 0, 0]);
          assert.deepEqual(root.scale.toArray(), [1, 1, 1]);
        } finally {
          actor.dispose();
        }
      },
    );
  }

test('Copies share static buffers, remain independently animatable and release exactly once', async () => {
  const [a, b] = await Promise.all([createHero(0), createHero(0)]);
  const body = a.root.children[1] as SkinnedMesh;
  const other = b.root.children[1] as SkinnedMesh;
  assert.equal(body.geometry, other.geometry);
  assert.notEqual(body.skeleton, other.skeleton);
  const q = body.skeleton.bones[J.Head].quaternion.clone();
  b.pose('roll', 0.38);
  assert.ok(q.equals(body.skeleton.bones[J.Head].quaternion));
  let released = 0;
  body.geometry.addEventListener('dispose', () => released++);
  a.dispose();
  a.dispose();
  assert.equal(released, 0);
  b.dispose();
  b.dispose();
  assert.equal(released, 1);
  await assert.rejects(createHero(4), RangeError);
});
