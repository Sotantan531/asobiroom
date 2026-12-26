// Run with Node. Uses the real actor hierarchy and perspective camera.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { DEFAULTS, TARGET, TEMPO } from './flight.js?v=kyudo20261227';
import { buildArchers, poseHuman, poseOther } from './archers.js?v=kyudo20261227';
import { shootingForm, carryForm } from './form.js?v=kyudo20261227';
import { cameraRig } from './lens.js?v=kyudo20261227';

const { human, lineup } = buildArchers(new T.Scene(), true);
const x = TARGET.x;
human.g.position.x = x;
const forward = vec(0, 0, -1);
const up = vec(0, 1, 0);
const noSway = { x: 0, y: 0 };
const front = (piece) => vec(-1, 0, 0).transformDirection(piece.matrixWorld);

function checkStance(actor) {
  actor.g.updateMatrixWorld(true);
  const chest = front(actor.top);
  const left = up.clone().cross(chest);
  assert.ok(left.dot(forward) > 0.99, 'left shoulder faces the target');
  assert.ok(actor.shoulderL.clone().sub(actor.shoulderR).dot(left) > 0.3);
  assert.ok(actor.handL.clone().sub(actor.handR).dot(left) > 0.8);
  assert.equal(actor.left.name, 'hand');
  assert.equal(actor.right.name, 'drawHand');
  assert.ok(forward.clone().transformDirection(actor.head.matrixWorld).dot(forward) > 0.97);
  for (const [i, foot] of actor.feet.entries()) {
    const direction = front(foot);
    assert.ok(direction.dot(chest) > 0.7);
    // Ashibumi: the two feet together open by about 60°, not 74–90°.
    assert.ok(Math.abs(direction.dot(left) * (i ? -1 : 1) - 0.5) < 0.008, '30° toe-out on each side');
  }
}

function draw(phase, age, aim) {
  const shot = shootingForm(DEFAULTS, phase, age, x, 0, aim, noSway, 0, 0);
  const form = carryForm(shot, phase, age, x, 0);
  if (phase === 'kai') assert.equal(form, shot);
  poseHuman(human, { position: form.grip }, form.rotation, form.nock, age, form.stretch, 0, 1, 1, false);
  return form;
}

for (const dx of [-0.1, -0.035, 0, 0.1]) {
  for (const dy of [-0.12, 0, 0.1]) {
    const aim = { x: dx, y: dy };
    const last = new Map();
    for (const phase of ['breathe', 'uchi', 'hiki', 'kai']) {
      const ticks = Math.round((TEMPO[phase] || 0) * 120);
      for (let i = 0; i <= ticks; i++) {
        const form = draw(phase, i / 120, aim);
        for (const joint of ['handL', 'handR', 'elbowL', 'elbowR']) {
          const point = human[joint];
          if (last.has(joint)) assert.ok(last.get(joint).distanceTo(point) < 0.012, phase + ' jump in ' + joint);
          last.set(joint, point.clone());
        }
        for (const sign of [-1, 1]) {
          const socket = vec(0, 1.378, sign * 0.179)
            .multiply(human.body.scale)
            .applyQuaternion(human.body.quaternion)
            .add(human.body.position);
          assert.ok(socket.distanceTo(sign < 0 ? human.shoulderL : human.shoulderR) < 0.055, 'sleeve detached');
        }
        if (phase !== 'kai') continue;
        checkStance(human);
        const lip = vec(0, -0.063, -0.104).applyMatrix4(human.head.matrixWorld);
        const shaft = form.nock.clone().addScaledVector(form.dir, (lip.z - form.nock.z) / form.dir.z);
        assert.ok(Math.abs(shaft.y - lip.y) < 0.005, 'kuchiwari at upper lip');
        assert.ok(shaft.x > lip.x && shaft.x < lip.x + 0.09, 'shaft on right cheek');
      }
    }
  }
}
for (const actor of lineup) {
  poseOther(actor, 0, 1);
  poseOther(actor, 0.4, 1);
  checkStance(actor);
  assert.ok(actor.handL.distanceTo(actor.yumi.position) < 1e-6);
  assert.ok(actor.handR.distanceTo(actor.shaft.getWorldPosition(vec())) < 1e-6);
}

const form = draw('kai', 0, noSway);
for (const [width, screenHeight, poster] of [
  [1366, 716, 314],
  [390, 800, 433],
  [844, 351, 155],
]) {
  const camera = new T.PerspectiveCamera(45, width / screenHeight, 0.01, 80);
  cameraRig(camera)({ dt: 0, mode: 'school', state: 'menu', x, height: 0, width, screenHeight, poster, tray: 0 });
  const bow = form.grip.clone().project(camera);
  const glove = form.nock.clone().project(camera);
  const face = human.head.getWorldPosition(vec()).project(camera);
  assert.ok(
    -1 < glove.x && glove.x < face.x && face.x < bow.x && bow.x < 1,
    'front view must show bow on screen right',
  );
}
console.log('PASS kyudo stance, draw continuity, cheek, 24 teammates and 3 camera frames');
