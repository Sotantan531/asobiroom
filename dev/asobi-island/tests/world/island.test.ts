import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { tiles } from '../../src/game/board';
import { Terrain, placeTiles } from '../../src/world/terrain';
import { boardCurve, tileRadius } from '../../src/world/route';
import { islandView } from '../../src/world/camera';
import { hour } from '../../src/world/lagoon';
import { makeCrab, makeDolphin, makeMonkey, makeCrocodile } from '../../src/world/animals';

const terrain = new Terrain();
const spots = terrain.spots;
test('The continuous trail uses the official 0–80 indices with physically disjoint pads', () => {
  assert.equal(spots.length, 81);
  assert.deepEqual(spots, placeTiles());
  for (let n = 0; n < spots.length; n++) {
    const p = spots[n];
    assert.equal(n, tiles[n].n);
    if (n < 43 || n > 47) assert.ok(Math.abs(p.x - (tiles[n].x - 768) * 0.078) < 1e-6);
    for (let m = n + 1; m < spots.length; m++) {
      const b = spots[m];
      assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > 2 * tileRadius, 'overlap ' + n + ' and ' + m);
    }
  }
  assert.ok(spots[80].y > spots[55].y + 12 && spots[55].y > spots[25].y + 9);
  assert.ok(spots[45].y < spots[44].y && spots[45].y < spots[46].y);
});
test('Board curves meet the stand surfaces and leave clearance under every trail', () => {
  for (let n = 0; n < 80; n++) {
    assert.ok(boardCurve(spots, n, 0).distanceTo(spots[n]) < 1e-5);
    assert.ok(boardCurve(spots, n, 1).distanceTo(spots[n + 1]) < 1e-5);
    for (let i = 0; i <= 32; i++) {
      const p = boardCurve(spots, n, i / 32);
      assert.ok(p.toArray().every(Number.isFinite));
      assert.ok(p.y - terrain.y(p.x, p.z) > 0.52, 'sunken trail at ' + n + ' + ' + i + '/32');
    }
  }
  assert.ok(terrain.y(spots[45].x, spots[45].z) < -0.3);
});
test('Framing preserves the full hero and leaves the dice space above the shoulders', () => {
  for (const aspect of [16 / 9, 19.5 / 9, 4 / 3, 9 / 16]) {
    const camera = new PerspectiveCamera(36, aspect, 0.1, 600);
    for (const [n, p] of spots.entries())
      for (const mode of ['map', 'turn', 'event', 'roll', 'goal'] as const) {
        const shot = islandView(spots, n, mode, aspect, 4);
        camera.position.copy(shot.eye);
        camera.lookAt(shot.target);
        camera.fov = shot.fov;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const foot = p.clone().project(camera);
        const top = p
          .clone()
          .add(new Vector3(0, 4.4, 0))
          .project(camera);
        if (mode === 'map') {
          assert.ok(Math.abs(foot.x) < 0.9 && Math.abs(foot.y) < 0.9);
        } else {
          assert.ok(Math.abs(foot.x) < 1e-6);
          assert.ok(foot.y < -0.29 && foot.y > -0.66);
          assert.ok(top.y < 0.32 && top.y > -0.16);
        }
      }
  }
});
test('Time of day is stable through the six round ranges', () => {
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 24].map(hour), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});
test('Each independently posed animal has finite geometry and releases its meshes', () => {
  for (const build of [makeCrab, makeDolphin, makeMonkey, makeCrocodile]) {
    const actor = build();
    let count = 0,
      disposed = 0;
    actor.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const geo = o.geometry;
      assert.ok(geo.index.count > 0);
      for (const attribute of ['position', 'normal', 'color', 'uv']) {
        const values = geo.getAttribute(attribute).array as Float32Array;
        assert.ok(values.every(Number.isFinite), o.name + ' ' + attribute);
      }
      count++;
      geo.addEventListener('dispose', () => disposed++);
    });
    for (const t of [0, 0.52, 1.22, 2.126, 12.67]) {
      actor.pose(t, t % 1);
      const box = new Box3().setFromObject(actor.root, true);
      const dim = box.getSize(new Vector3());
      assert.ok(!box.isEmpty() && dim.y > 0.5 && dim.y < 6 && dim.x < 10 && dim.z < 10);
    }
    actor.dispose();
    assert.equal(disposed, count);
    assert.equal(actor.root.children.length, 0);
  }
});
