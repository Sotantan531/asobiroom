import test from 'node:test';
import assert from 'node:assert/strict';
import { Honeycomb, deckY, cell, lattice, PITCH } from '../../src/mini/volcano/sim/honeycomb';
import { axis, idle, action } from '../../src/mini/volcano/sim/base';

test('47 all 61 cells per floor and the six neighboring edge normals', () => {
  assert.equal(lattice.length, 61);
  for (const [i, c] of lattice.entries()) {
    assert.equal(cell(c.x, c.z), i);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      assert.equal(cell(c.x + Math.cos(a) * PITCH * 0.49, c.z + Math.sin(a) * PITCH * 0.49), i);
      assert.notEqual(cell(c.x + Math.cos(a) * PITCH * 0.51, c.z + Math.sin(a) * PITCH * 0.51), i);
    }
  }
  assert.equal(cell(0, 6.9), -1);
});

test('47 footsteps crack each floor once, gravity drops through holes and lava eliminates', () => {
  const s = new Honeycomb(9, [1, 3]),
    p = s.people[1];
  const id = cell(p.x, p.z);
  const support = new Set<number>();
  while (!s.done) {
    s.tick([idle, idle, idle, idle], 0);
    if (p.grounded) {
      assert.equal(p.y, deckY(p.deck));
      assert.ok(s.remaining(p.deck, id) > 0);
      support.add(p.deck);
    }
  }
  assert.equal(support.size, 3);
  assert.ok(p.lost);
  assert.ok(s.cracks.every((level) => level[id].pressed > 0 && level[id].until < s.frame));
});

test('47 short grace permits a last-moment recovery jump over a new hole', () => {
  const s = new Honeycomb(17, [0, 1]),
    p = s.people[0];
  const id = cell(p.x, p.z);
  while (p.grounded) s.tick([idle, idle], 0);
  assert.ok(p.grace > 0 && p.y < 0);
  const dx = -p.x / Math.hypot(p.x, p.z),
    dz = -p.z / Math.hypot(p.x, p.z);
  s.tick([axis(dx, dz, true), idle], 0);
  assert.ok(p.vy > 0);
  assert.equal(p.queued, 0);
  assert.ok(!s.remaining(0, id));
  for (let n = 0; n < 41; n++) s.tick([axis(dx, dz), idle], 0);
  assert.equal(p.deck, 0);
  assert.ok(p.grounded);
  assert.notEqual(cell(p.x, p.z), id);
  assert.ok(s.people[1].deck > 0);
});

test('47 body-to-body collision exchanges momentum and high jumps clear a rival', () => {
  const colliding = new Honeycomb(9, [0, 1]),
    high = new Honeycomb(9, [0, 1]);
  for (const s of [colliding, high]) {
    const [p, q] = s.people;
    p.x = -0.367;
    q.x = 0.367;
    p.z = q.z = 0;
    p.vx = 4;
    q.vx = -4;
    if (s === high) {
      p.y = 1.2;
      p.vy = 0;
      p.grounded = false;
    }
    s.tick([action(), idle], 0);
  }
  assert.ok(colliding.people[0].vx < 0 && colliding.people[1].vx > 0);
  assert.ok(high.people[0].vx > 0 && high.people[1].vx < 0);
});
