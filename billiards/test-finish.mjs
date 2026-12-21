// The software set shares the WebGL camera and texture convention. Compare
// against independent Three.js ray/sphere hits, including a partly hidden ball.
import assert from 'node:assert/strict';
import * as T from './vendor/three.module.min.js';
import { BallFinish } from './finish.js';
import { R, createRack } from './physics.js';
import { Lens } from './lens.js';
import { ShotFilm } from './motion.js';

const size = 64;
const pixels = new Uint8ClampedArray(4 * size * 4 * size * 2);
for (let i = 0; i < pixels.length; i += 4) {
  const u = (i / 4) % size;
  const v = ((i / (16 * size)) | 0) % (size / 2);
  pixels.set([u * 4, v * 8, 0, 255], i);
}
const finish = new BallFinish(Array(3).fill({ width: size, pixels }));
const camera = new T.PerspectiveCamera(32, 1, 0.01, 48);
const ball = { id: 8, x: 0, y: 0, z: 0, rotation: new T.Quaternion() };
camera.position.set(0, 0, 1);
camera.updateMatrixWorld();
const point = { width: 1, height: 1, pixels: new Uint8ClampedArray(4), depth: new Float32Array(1) };
function face(x, y) {
  point.depth[0] = 0;
  ball.rotation.setFromEuler(new T.Euler(x, y, 0));
  finish.draw(point, camera, ball);
  return [...point.pixels];
}
const first = face(0, 0);
assert.ok(face(0, Math.PI)[0] > first[0] + 70, 'numbered faces half a turn apart');
assert.ok(face(0, 0.64)[0] < first[0], 'spin around vertical axis follows painted longitudes');
assert.ok(face(0.79, 0)[1] < first[1], 'rolling along the cloth follows painted latitudes');
assert.ok(Math.abs(point.depth[0] - 1 / (1 - R)) < 1e-6);
point.depth[0] = 2;
point.pixels.fill(47);
finish.draw(point, camera, ball);
assert.ok(
  point.pixels.every((x) => x === 47),
  'do not draw through a foreground rail',
);

const lens = new Lens(),
  film = new ShotFilm();
const ray = new T.Raycaster(),
  uv = new T.Vector2(),
  hit = new T.Vector3();
const rack = createRack('8');
let checked = 0,
  onBall = 0;
for (const [width, height] of [
  [177, 107],
  [103, 179],
]) {
  film.align(rack, true);
  lens.resize(width, height);
  const target = {
    width,
    height,
    depth: new Float32Array(width * height),
    pixels: new Uint8ClampedArray(4 * width * height),
  };
  for (const view of ['title', 'overhead', 'player', 'close', 'replay']) {
    const pose = film.live;
    const data = { phase: view === 'title' ? 'title' : 'game', view, mode: '8', aim: 0.37, pose };
    if (view === 'replay') {
      Object.assign(pose[9], { x: 1.338, y: -0.012, z: 0 });
      data.replay = { hit: { id: 9, x: 1.27, z: 0, index: 3 } };
    }
    const previousHits = onBall;
    lens.look(data, 0, true);
    const visible = pose.filter((b) => b.visible);
    const spheres = visible.map((b) => new T.Sphere(new T.Vector3(b.x, b.y, b.z), R));
    target.depth.fill(0);
    for (const b of visible) finish.draw(target, lens.camera, b);
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        uv.set(((i + 0.5) / width) * 2 - 1, 1 - ((j + 0.5) / height) * 2);
        ray.setFromCamera(uv, lens.camera);
        let expected = 0;
        for (const sphere of spheres) {
          if (!ray.ray.intersectSphere(sphere, hit)) continue;
          const z = -hit.applyMatrix4(lens.camera.matrixWorldInverse).z;
          expected = Math.max(expected, 1 / z);
        }
        const actual = target.depth[j * width + i];
        assert.ok(Math.abs(actual - expected) < 1e-6, view + ' bounds or depth at ' + i + ',' + j);
        if (actual > 0) onBall++;
        checked++;
      }
    assert.ok(onBall > previousHits, view + ' should include a visible ball');
  }
}
assert.ok(onBall > 1500);
console.log('PASS pool spin and ' + checked + ' sightlines (' + onBall + ' hits) in five views');
