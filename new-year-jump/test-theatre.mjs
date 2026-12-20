// Offline checks with the Three.js copy already shipped on this site.
// Only the final presentation to a canvas is stubbed. Projection, clipping,
// depth, poses, lights and the midnight effects run on the actual CPU path.
import assert from 'node:assert/strict';
import * as T from '../billiards/vendor/three.module.min.js';
import { theatre } from './stage.js';
import { celebration } from './celebration.js';
import { SoftwareTheatre } from './software.js';
import {
  AIR_MS,
  APEX_MS,
  TIMEOUT_MS,
  STAGES,
  allTitles,
  timeText,
  evaluate,
  jumpHeight,
  loadProgress,
  register,
} from './rules.js';

assert.equal(STAGES.length, 10);
assert.equal(allTitles.size, 40);
assert.equal(AIR_MS, 600);
assert.equal(APEX_MS, 300);
assert.equal(TIMEOUT_MS, 4700);
assert.equal(timeText(-0.001), '23:59:59.999');
assert.equal(timeText(0), '00:00:00.000');
assert.equal(evaluate(-600).side, 'TOO EARLY');
assert.equal(evaluate(0).side, 'TOO LATE');
assert.equal(evaluate(null).side, 'NO JUMP');
for (let i = -120000; i <= 47000; i++) {
  const t = i / 10,
    r = evaluate(t);
  assert.equal(r.ok, t > -600 && t < 0);
  assert.equal(r.ms, Math.round(Math.abs(t + 300)));
  assert.ok(allTitles.has(r.title));
  const seconds = -t / 1000;
  assert.ok(Math.abs(r.height - Math.max(0, 4.905 * seconds * (0.6 - seconds))) < 1e-10);
}

let presented = 0;
const ctx = {
  createImageData(w, h) {
    return { data: new Uint8ClampedArray(w * h * 4) };
  },
  putImageData() {
    presented++;
  },
};
const canvas = () => ({ style: {}, getContext: () => ctx });
globalThis.devicePixelRatio = 1;
globalThis.document = { createElement: canvas };
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.05, 180);
const data = loadProgress(),
  stage = theatre(T, scene, jumpHeight),
  fx = celebration(T, scene);
const renderer = new SoftwareTheatre(T, canvas(), stage, fx);
function frame(u, hold = false, age = null) {
  const h = jumpHeight(u * 0.6);
  stage.place(h, u, 0, hold);
  fx.clear();
  fx.shadow(stage.ground, h);
  if (age !== null) fx.burst(age, stage.ground, 1, true);
  renderer.focus({ x: 0.5, y: 0.5 }, 0, hold);
  renderer.render(scene, camera);
  const sole = new T.Box3().setFromObject(stage.player.root, true).min.y;
  assert.ok(Math.abs(sole - stage.ground - h) < 1e-5);
  assert.ok(renderer.depth.every((z) => Number.isFinite(z) && z >= 0));
  assert.ok(renderer.depth.some((z) => z > 0.12));
  return renderer.pixels.slice();
}
for (let i = 0; i < STAGES.length; i++) {
  const [w, h] = i % 2 ? [360, 204] : [204, 360];
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.position.set(1.25, 1.82, 5.48);
  camera.lookAt(0, 1.06, 0);
  camera.updateProjectionMatrix();
  stage.build(i);
  const floor = frame(-1);
  assert.deepEqual(frame(-1), floor, 'reusing the set must preserve the floor and shadows');
  const photo = frame(0.5, true);
  assert.notDeepEqual(photo, floor);
  assert.notDeepEqual(frame(0.5, true, 0.4), photo);
  assert.deepEqual(frame(0.5, true), photo, 'confetti must never enter the cached set');
  assert.deepEqual(frame(-1), floor, 'reset must not retain the airborne actors');
  register(data, evaluate(-300), i, -300);
}
assert.equal(presented, 60);
assert.equal(data.plays, 10);
assert.equal(data.best, 0);
assert.equal(data.stages.length, 10);
assert.ok(data.titles.includes('地球から嫌われし者'));
assert.ok(data.titles.includes('最初から地球にいない件'));
register(data, { ...evaluate(TIMEOUT_MS), timeout: true }, 9, null);
assert.equal(data.win, 0);
assert.ok(data.titles.includes('何もしなくても成功'));
assert.ok(data.titles.includes('安定の地球人'));
console.log('New Year Jump: timing, awards, all 10 venues, foot contact and photo cache passed.');
