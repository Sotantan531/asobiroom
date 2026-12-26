// Headless geometry regression. The material canvases can be blank; inspect
// the ring drawing commands and raycast against the real Three.js meshes.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { createRange, printTarget } from './range.js?v=kyudo20261227';
import { TARGET, TARGETS, targetPoint } from './targets.js?v=kyudo20261227';

const bands = [];
const recorder = {
  save() {}, restore() {}, beginPath() {},
  arc(x, y, r) { this.radius = r; },
  stroke() { bands.push([this.radius - this.lineWidth / 2, this.radius + this.lineWidth / 2].map(Math.round)); },
  fill() { bands.push([Math.round(this.radius), this.fillStyle]); },
};
printTarget(recorder, 'enteki', 500);
assert.deepEqual(bands, [...TARGETS.enteki.rings].reverse().map(r => [r.radius * 1000, r.color]));
bands.length = 0;
printTarget(recorder, 'entekiKasumi', 500);
assert.deepEqual(bands.slice(1), [[110, 210], [290, 330], [410, 500]]);
bands.length = 0;
printTarget(recorder, 'standard', 180);
assert.deepEqual(bands.slice(1), [[36, 72], [102, 117], [147, 180]]);

const gradient = () => ({ addColorStop() {} });
const ctx = new Proxy({
  createLinearGradient: gradient,
  createRadialGradient: gradient,
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
}, { get: (obj, key) => obj[key] ?? (() => {}) });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
const scene = new T.Scene();
scene.background = new T.Color();
scene.fog = new T.Fog(0xffffff, 32, 82);
const range = createRange(scene, true, lane => lane * 1.5);
const direction = vec(0, -0.14, -1).normalize();
for (const type of ['enteki', 'entekiKasumi']) {
  range.switchTo('enteki');
  range.reset(type);
  range.update(1, 0, 0, 1);
  const field = range.stages.enteki;
  assert.equal(field.getObjectByName('azuchi-bank'), undefined);
  assert.equal(scene.getObjectByName('actual-target').count, 1);
  const mount = field.userData.targets[0];
  assert.deepEqual(mount.position.toArray(), [0, 0.97, -60]);
  assert.equal(mount.rotation.x, -Math.PI / 12);
  const center = mount.position;
  for (const [u, v] of [[0, 0], [-0.5, 0], [0.5, 0], [0, 0.5], [0, -0.5]]) {
    const paper = vec().copy(targetPoint(u, v, type, center));
    const hit = range.stick(paper, direction, type);
    assert.ok(paper.distanceTo(hit) > 0.14 && paper.distanceTo(hit) < 0.15, 'tip seated in straw');
  }
  const net = range.backstop(center.clone().setX(0.83), direction);
  assert.ok(net.z < -62.99 && net.z > -63.15, 'a wide shot stops at the safety net');
  const flag = field.getObjectByName('enteki-streamer');
  assert.ok(!flag.userData.stageStatic);
  for (const wind of [-2, 0, 2]) {
    range.air(1, wind, false);
    const { position } = flag.geometry.attributes;
    const endX = (position.getX(10) + position.getX(21)) * 0.5;
    assert.equal(Math.sign(endX), Math.sign(wind));
  }
  range.switchTo('school');
  range.reset('standard');
  range.update(1, -1, 0, 3);
  assert.equal(field.visible, false);
  assert.equal(scene.getObjectByName('actual-target').count, 3);
  assert.deepEqual([TARGET.y, TARGET.z, TARGET.radius], [0.27, -28, 0.18]);
  assert.deepEqual([scene.fog.near, scene.fog.far], [32, 82]);
}
delete globalThis.document;
console.log('PASS 60 m field and papers, tips at five offsets, wind signs, net and 28 m return');
