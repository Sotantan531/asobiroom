// Offline structural regression for all poses, using the site's existing
// vendored math classes and Cannon-es. The production page still loads r160.
// node gravity-crash/test-stage.mjs --all also settles every standard plan.
import assert from 'node:assert/strict';
import * as T from '../billiards/vendor/three.module.min.js';
import * as C from '../bowling/cannon-es.js';
import { meshTools, disposeModel } from '../asobi-mesh.js';
import { assemble, POST_H, TOP, PITCH, NORMAL_BASE, NORMAL_NAMES, DECK_COUNT } from './assembly.js';
import { balance, calibration } from './balance.js';
import { buildPilot } from './pilot.js';

const Batch = meshTools(T);
assert.equal(NORMAL_NAMES.length, 20);
assert.equal(new Set(NORMAL_NAMES).size, 20);
for (let v = 0; v < 20; v++)
  for (const deck of [false, true]) {
    const n = deck ? 8 : NORMAL_BASE[v],
      seed = 809 + v;
    const stage = assemble(T, C, n, v, seed);
    const { world, posts, robot, links, deckRods, deckBoard, contestTorsos, scene } = stage;
    assert.equal(world.gravity.y, -9.82);
    assert.equal(world.solver.iterations, deck ? 55 : 45);
    assert.equal(posts.length, 64);
    assert.equal(new Set(posts.map((p) => p.color * 16 + p.num)).size, 64);
    for (const [i, p] of posts.entries()) {
      assert.equal(p.b.position.y + POST_H / 2, TOP);
      assert.equal(p.b.position.x, ((i % 8) - 3.5) * PITCH);
      assert.equal(p.b.position.z, ((i >> 3) - 3.5) * PITCH);
      assert.equal(p.b.mass, 0);
    }
    const sumo = !deck && (v === 8 || v === 9);
    assert.equal(contestTorsos.length, sumo ? 2 : 1);
    assert.equal(robot.length, deck ? 40 : sumo ? 30 : 16);
    assert.equal(world.constraints.length, links.length);
    assert(links.every((l) => l.j instanceof C.LockConstraint && !l.broken));
    for (const r of robot) {
      assert(r.b.mass > 0 && Number.isFinite(r.b.inertia.length()));
      if (r.style === 'foot') assert.equal(r.b.shapes.length, 3);
    }
    if (deck) {
      assert.equal(deckBoard, robot[0]);
      assert.equal(robot[26], contestTorsos[0]);
      assert.equal(deckRods.length, DECK_COUNT);
      assert.equal(new Set(deckRods.map((r) => r.deckPost)).size, 24);
      assert.deepEqual(
        deckRods.map((r) => r.deckPost),
        assemble(T, C, 8, v, seed).deckRods.map((r) => r.deckPost),
      );
      for (const rod of deckRods) {
        assert.equal(rod.b.mass, 2.2);
        assert.equal(rod.b.shapes[0].vertices.length, 32);
        assert.equal(posts[rod.deckPost].rod, rod);
      }
    } else {
      assert.equal(robot[1], contestTorsos[0]);
      if (sumo) assert.equal(robot[16], contestTorsos[1]);
    }
    const expression = buildPilot(T, Batch, stage, v % 2 === 0);
    expression('safe', 100, false);
    for (const r of robot) {
      assert(r.g.children.length > 0);
      r.g.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry;
        for (const attr of Object.values(g.attributes)) assert(attr.array.every(Number.isFinite));
        assert(g.index.count > 0 && g.index.count % 3 === 0);
        assert(g.boundingSphere.radius > 0);
      });
    }
    if (!deck && (v === 0 || process.argv.includes('--all'))) {
      const gen = balance(C, stage).plan(v);
      let step,
        frames = 0;
      do {
        step = gen.next();
        frames++;
      } while (!step.done);
      const { base, keep, removed } = step.value;
      assert(frames >= 641);
      assert.equal(keep.size, 16);
      assert.equal(keep.size + removed.length, base);
      assert(removed.every((i) => !keep.has(i)));
      // Hand off once with all posts present and once in the reduced-support
      // trial. Compare the physical state to the uninterrupted reference.
      const copy = assemble(T, C, n, v, seed);
      const job = calibration(balance(C, copy), v);
      for (const stop of [11, 219, 220, 221, 430, 639, 640]) {
        assert.equal(job.advance(Infinity, stop), null);
        assert.equal(job.frames, stop);
        assert.equal(copy.world.stepnumber, stop);
      }
      const result = job.advance(Infinity);
      assert(job.ready);
      assert.equal(job.frames, frames);
      assert.equal(job.advance(Infinity), result);
      assert.equal(copy.world.stepnumber, world.stepnumber);
      assert.deepEqual(result.keep, keep);
      assert.deepEqual(result.removed, removed);
      assert.equal(result.base, base);
      const state = ({ world }) =>
        world.bodies.map((b) => [
          b.position.toArray(),
          b.quaternion.toArray(),
          b.velocity.toArray(),
          b.angularVelocity.toArray(),
          b.collisionFilterMask,
        ]);
      assert.deepEqual(state(copy), state(stage));
      disposeModel(copy.scene);
      if (!v) assert.deepEqual([...keep], [9, 21, 23, 25, 26, 29, 31, 32, 34, 37, 39, 40, 42, 47, 53, 54]);
    }
    disposeModel(scene);
    assert.equal(scene.children.length, 0);
  }
console.log('PASS 20 normal and 20 suspended stages, seeded geometry and contact plans');
