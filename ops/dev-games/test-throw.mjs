import assert from 'node:assert/strict';
import { createSimulation } from '../../hanger-toss/simulation.js';
import * as C from '../../bowling/cannon-es.js';
import { layout } from '../../hanger-toss/layout.js';
import { HOOK } from '../../hanger-toss/rig.js';
import { recorder, tip } from './trick-shot-room/tape.js';
const shots = [
  null,
  [[139]],
  [[181]],
  [[168]],
  [[178.5]],
  [[184.5]],
  [[172.5]],
  [[218]],
  [[173.5, 11]],
  [[130, -31.5], [160.5], [202.5, 18.5]],
  [[205]],
];
const sim = createSimulation(C, (...args) => desk.event(...args));
const desk = recorder(sim);
const angle = (a) => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
let step = 0,
  clips = 0,
  samples = 0;
function tick() {
  sim.step();
  desk.sample();
  step++;
}
function verify(f) {
  clips++;
  assert(f.count >= 2 && f.count <= 722);
  assert(f.duration > 0 && f.time <= f.end + 0.0001);
  assert(tip(f).length > 0);
  const [, x, y, z, qx, qy, qz, qw, rx] = f.sample(f.time);
  const point = new C.Quaternion(qx, qy, qz, qw).vmult(new C.Vec3(HOOK.x, HOOK.y, 0));
  point.vadd(new C.Vec3(x, y, z), point);
  const rod = new C.Vec3(Math.min(rx + f.rod.half, Math.max(rx - f.rod.half, point.x)), f.rod.y, f.rod.z);
  assert(Math.abs(point.distanceTo(rod) - f.closest.dist) < 1e-8);
  for (let t = 0; t <= f.duration; t += 0.0025) {
    const pose = f.sample(t);
    assert(pose.every(Number.isFinite));
    assert(Math.abs(Math.hypot(...pose.slice(4, 8)) - 1) < 1e-5);
    samples++;
  }
  assert.deepEqual(f.sample(-2), f.sample(0));
  assert.deepEqual(f.sample(8), f.sample(f.duration));
  if (f.level === 8) assert(Math.abs(rx - f.sample(0)[8]) > 0.04);
}
for (let n = 1; n <= 10; n++) {
  const boxes = layout(n).boxes;
  sim.load(n, boxes);
  for (const seq of [shots[n], [[46, -24]], [[230, 7]]]) {
    sim.reset();
    desk.reset(false);
    for (const [p, a = 0] of seq) {
      const previous = desk.history[0];
      assert(sim.launch(p, angle(a), step / 0.48));
      for (let i = 0; i < 9000 && desk.history[0] === previous; i++) tick();
      const film = desk.history[0];
      assert(film && film !== previous);
      assert.equal(film.shot, sim.throws);
      if (seq === shots[n]) assert(film.success);
      verify(film);
    }
    if (seq === shots[n]) assert(sim.winner);
  }
}
// Recycle the same physics bodies while the six most recent snapshots remain
// independently seekable. Multiple detached hangers may share the scene.
sim.load(1, layout(1).boxes);
desk.reset(false);
for (let i = 0; i < 55; i++) {
  assert(sim.launch(22 + (i % 5), angle(-3), step / 0.48));
  for (let j = 0; j < 144; j++) tick();
}
for (let j = 0; j < 1000; j++) tick();
assert.equal(desk.history.length, 6);
for (const [i, f] of desk.history.entries()) {
  assert.equal(f.shot, 55 - i);
  verify(f);
}
desk.reset(false);
assert.equal(desk.history.length, 0);
console.log('PASS · all rooms, moving rack, relay, misses, reused bodies', { step, clips, samples });
