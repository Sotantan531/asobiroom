import assert from 'node:assert/strict';
import test from 'node:test';
import { tick, until } from './util';
import { pad, idle } from '../../src/mini/beach/rules/base';
import { Drums } from '../../src/mini/beach/rules/drums';
import { Juice } from '../../src/mini/beach/rules/juice';
import { Camera, birdAt } from '../../src/mini/beach/rules/camera';
import { Puffer } from '../../src/mini/beach/rules/puffer';
import { Turf } from '../../src/mini/beach/rules/turf';
import { Volley } from '../../src/mini/beach/rules/volley';
import { Crane, prizes, hookRest, descent } from '../../src/mini/beach/rules/crane';

const A = pad(0, 0, true),
  B = pad(0, 0, false, true);
test('51 · right, left and two-paddle notes use the same timing window', () => {
  const s = new Drums(81);
  const p = s.crew[0];
  s.notes.splice(0, 3, { at: 25, mask: 1 }, { at: 56, mask: 2 }, { at: 89, mask: 3 });
  until(s, 24);
  tick(s, A);
  assert.equal(p.perfect, 1);
  until(s, 55);
  tick(s, B);
  assert.equal(p.combo, 2);
  until(s, 87);
  tick(s, A);
  assert.equal(p.partial, 1);
  until(s, 91);
  tick(s, B);
  assert.equal(p.combo, 3);
  assert.equal(s.scores[0], 69);
  assert.equal(p.partial, 0);
});
test('51 · wrong drum and stale chords cannot score by holding or tapping both paddles', () => {
  const s = new Drums(82);
  s.notes[1].mask = 3;
  until(s, s.notes[0].at - 1);
  tick(s, B);
  assert.equal(s.scores[0], 0);
  until(s, s.notes[1].at - 4);
  tick(s, A);
  until(s, s.notes[1].at + 2);
  tick(s, B);
  assert.equal(s.crew[0].combo, 0);
  assert.equal(s.scores[0], 0);
  const held = new Drums(83);
  until(held, 539, () => pad(0, 0, true, true));
  assert.equal(held.scores[0], 0);
});

test('52 · a wrong ingredient blocks delivery until the bad suffix is popped', () => {
  const s = new Juice(24);
  const p = s.crew[0];
  s.cards[0] = [1, 0, 2];
  tick(s, A);
  tick(s);
  tick(s, A);
  tick(s);
  assert.equal(s.correct(0), 1);
  tick(s, pad(1, 0, true));
  tick(s);
  assert.equal(s.scores[0], 0);
  tick(s, B);
  tick(s);
  tick(s, B);
  tick(s);
  assert.deepEqual(p.tray, [1]);
  tick(s, pad(1, 0, true));
  tick(s);
  tick(s, pad(-1, 0, true));
  assert.equal(p.served, 1);
  assert.equal(s.scores[0], 42);
  assert.deepEqual(p.tray, []);
  until(s, s.frame + 10);
  tick(s, A);
  assert.deepEqual(p.tray, [], 'the celebration interval has not passed');
});
test('52 · each player receives identical orders, independent of the other seat’s speed', () => {
  const s = new Juice(21);
  const previous = s.recipe(2).slice();
  for (let j = 0; j < 111; j++) s.tick([null, idle, idle, null], 3);
  assert.deepEqual(s.recipe(2), previous);
  assert.equal(s.crew[2].served, 0);
  assert.ok(s.crew[0].served >= 1);
});

test('53 · zoom rewards exact framing, each visible bird can be printed once per seat', () => {
  const s = new Camera(65);
  const bird = { at: -90, life: 180, from: 1, gold: true, phase: 0, wave: 0, base: 2.8 };
  s.birds.splice(0, s.birds.length, bird);
  const q = birdAt(bird, 1);
  for (const i of [0, 1]) Object.assign(s.crew[i], q);
  tick(s, pad(0, 0, true, true), A);
  assert.equal(s.scores[1], 52);
  assert.equal(s.scores[0], 104);
  assert.equal(s.crew[0].good, 1);
  until(s, 37);
  Object.assign(s.crew[0], birdAt(bird, 38));
  tick(s, A);
  assert.equal(s.crew[0].good, 1);
  assert.equal(s.crew[0].shots, 2);
  assert.equal(s.crew[0].bonus, 0);
});
test('53 · shutter recovery blocks spamming and the wide lens can frame a pair', () => {
  const s = new Camera(76);
  const bird = { at: -90, life: 180, from: 1, gold: false, phase: 0, wave: 0, base: 2.8 };
  s.birds.splice(0, s.birds.length, bird, { ...bird, base: 3.29 });
  tick(s, A);
  tick(s);
  tick(s, A);
  assert.equal(s.crew[0].good, 2);
  assert.equal(s.crew[0].shots, 1);
});

test('54 · the hose transfers gas after button release, a held pump cannot repeat', () => {
  const a = new Puffer(82),
    b = new Puffer(82);
  tick(a, A);
  tick(b, A);
  assert.ok(a.crew[0].reservoir > 0);
  assert.equal(a.crew[0].volume, 0);
  until(a, 21, () => A);
  until(b, 21);
  assert.equal(a.crew[0].volume, b.crew[0].volume);
  assert.equal(a.crew[0].reservoir, 0);
  assert.equal(a.crew[0].pumped, 1);
});
test('54 · the red line pops before release, a safe near-limit launch earns a bonus', () => {
  const s = new Puffer(2);
  s.crew[0].volume = s.limit(0) * 0.964;
  s.crew[1].volume = s.limit(1) - 0.001;
  s.crew[1].reservoir = 0.0158;
  tick(s, B, B);
  assert.ok(s.scores[0] > 100);
  assert.equal(s.scores[1], 0);
  assert.equal(s.crew[1].popped, 1);
  assert.equal(s.crew[0].launches, 1);
});

test('55 · a walk cannot steal; a charging dash does and the pulse awards the tile once', () => {
  const s = new Turf(3, [0, 1]);
  Object.assign(s.crew[0], { x: 0, z: 0 });
  Object.assign(s.crew[1], { x: 4, z: 2 });
  s.tiles[38].owner = 1;
  tick(s, pad(1));
  assert.equal(s.tiles[38].owner, 1);
  tick(s, pad(1, 0, true));
  assert.equal(s.tiles[38].owner, 0);
  assert.equal(s.crew[0].stolen, 1);
  until(s, 119);
  assert.equal(s.scores[0], 0);
  tick(s);
  assert.equal(s.scores[0], s.crew[0].tiles);
  const balance = s.scores[0];
  tick(s);
  assert.equal(s.scores[0], balance);
  until(s, 420);
  assert.equal(s.tiles[38].owner, -1);
});
test('55 · opposite simultaneous dashes tie without a seat priority advantage', () => {
  const s = new Turf(4, [0, 1]);
  Object.assign(s.crew[0], { x: -0.249, z: 0 });
  Object.assign(s.crew[1], { x: 0.249, z: 0 });
  tick(s, pad(1, 0, true), pad(-1, 0, true));
  assert.equal(s.tiles[38].owner, -1);
  assert.equal(s.tiles[38].conflict, true);
});

test('56 · only a descending ball within reach can score, jumping earns more', () => {
  const s = new Volley(12);
  const a = s.crew[0],
    b = s.crew[1];
  until(s, 44);
  Object.assign(a, { x: 0, ball: 0, h: 2.904, dy: -0.111, jump: 24 });
  Object.assign(b, { x: 0, ball: 0, h: 1.739, dy: -0.117 });
  tick(s, A, A);
  assert.equal(a.spikes, 1);
  assert.equal(b.spikes, 0);
  assert.ok(s.scores[0] > s.scores[1]);
  assert.ok(a.dy > 0 && b.dy > 0);
  const last = s.scores[0];
  until(s, 53, () => A);
  assert.equal(s.scores[0], last);
});
test('56 · a missed serve resets the chain and feeds a new ball without giving points', () => {
  const s = new Volley(32);
  const a = s.crew[0];
  until(s, 77);
  assert.equal(a.combo, 0);
  assert.ok(a.drop >= 0);
  until(s, a.drop + 40);
  assert.ok(a.h > 4);
  assert.equal(s.scores[0], 0);
});

test('57 · an object must reach the top to score; rejecting it gives zero', () => {
  const s = new Crane(7, [0, 1]);
  tick(s, A, A);
  assert.ok(s.crew[0].h < hookRest);
  assert.equal(s.crew[0].h, hookRest - descent);
  let attempts = 0;
  while (s.crew[0].item === -1 && attempts++ < 52) tick(s);
  const first = s.crew[0].item;
  assert.ok(first >= 0);
  assert.equal(s.scores[0], 0);
  tick(s, idle, B);
  assert.equal(s.crew[1].item, -1);
  until(s, 162);
  assert.equal(s.scores[0], Math.max(0, prizes[first]));
  assert.equal(s.scores[1], 0);
  assert.equal(s.crew[1].phase, 0);
});
test('57 · an occupied socket is absent until replacement and hazards can be rejected', () => {
  const s = new Crane(7);
  s.kinds[0].fill(3);
  tick(s, A);
  let attempts = 0;
  while (s.crew[0].item < 0 && attempts++ < 52) tick(s);
  const p = s.crew[0];
  assert.equal(p.item, 3);
  const anchor = p.catch;
  assert.ok(p.reload[anchor] > s.frame);
  assert.equal(p.collected[anchor], 1);
  tick(s, B);
  assert.equal(p.item, -1);
  assert.equal(p.reload[anchor], s.frame + 24);
  until(s, 113);
  assert.equal(s.scores[0], 0);
});
