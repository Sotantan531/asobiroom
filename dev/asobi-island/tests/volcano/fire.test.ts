import test from 'node:test';
import assert from 'node:assert/strict';
import { Spinner, LEAPS } from '../../src/mini/volcano/sim/spinner';
import { Cauldron, POT_RADIUS } from '../../src/mini/volcano/sim/cauldron';
import { Shower, DASH } from '../../src/mini/volcano/sim/meteor';
import { Climb, PITCH, FLOORS } from '../../src/mini/volcano/sim/climb';
import { action, idle, axis, seats } from '../../src/mini/volcano/sim/base';

const silent = seats.map(() => idle);

test('Spinner contact times agree with both moving arms, early crouches survive, timely jumps score', () => {
  const s = new Spinner(386);
  while (!s.done) {
    const command = s.people.map((p, i) => {
      const e = p.passes[p.next];
      if (!e) return idle;
      const left = e.frame - s.frame;
      if (i === 1) return idle;
      if (i === 2) return action(false, true);
      return e.low ? action(left === 21) : action(false, left <= 14);
    });
    s.tick(command, 1);
    for (const p of s.people) {
      if (p.stamp !== s.frame) continue;
      const e = p.passes[p.next - 1];
      assert.equal(s.low(e.arm) > 0.5, e.low);
      const angle = s.angle + Math.PI * e.arm;
      assert.ok(
        Math.abs(Math.atan2(Math.sin(angle - Math.atan2(p.x, p.z)), Math.cos(angle - Math.atan2(p.x, p.z)))) <
          0.04,
      );
    }
  }
  assert.equal(s.people[0].perfect, LEAPS);
  assert.equal(s.people[1].hits, LEAPS);
  assert.ok(s.people[2].hits > 0 && s.people[2].hits < LEAPS);
  assert.ok(s.scores[0] > s.scores[2]);
  assert.equal(s.scores[2], s.scores[1]);
});

test('Climb jumps preserve air steering and upward one-way movement, rising lava removes the idle', () => {
  const s = new Climb(75);
  const p = s.people[0];
  for (let j = 0; j < 10; j++) s.tick([axis(1, 0, j === 0), idle], 2);
  assert.ok(p.x > 0.41 && p.y > 1);
  for (let j = 0; j < 30; j++) s.tick([axis(-1), idle], 2);
  assert.ok(p.x < -0.41);
  assert.ok(p.y < PITCH * 1.1);
  while (!s.done) s.tick([idle, idle], 3);
  assert.ok(s.people[1].lost);
  assert.ok(s.people[2].finished);
  assert.equal(s.people[2].best, FLOORS);
  assert.ok(s.scores[2] > s.scores[0]);
});

test('Meteor hazard uses the same radius and impact frame as the forecast, dash has a cooldown', () => {
  const s = new Shower(451);
  const p = s.people[0],
    q = s.people[1];
  s.rocks.push({ id: 200, x: p.x, z: p.z, radius: 1.12, drop: 0, impact: 4, vx: 0, vz: 0 });
  for (let j = 0; j < 3; j++) s.tick(silent, 2);
  assert.equal(p.hp, 3);
  s.tick(silent, 2);
  assert.equal(p.hp, 2);
  assert.equal(q.hp, 3);
  s.rocks.push({ id: 201, x: p.x, z: p.z, radius: 1.12, drop: 0, impact: 6, vx: 0, vz: 0 });
  s.tick([idle, axis(1, 0, true)], 1);
  assert.equal(q.cool, DASH);
  s.tick([idle, axis(1, 0, true)], 1);
  assert.equal(p.hp, 2);
  assert.equal(q.cool, DASH - 1);
});

test('Cauldron occupants alter torque, bracing drains, pot rim eliminates and active subset remains', () => {
  const a = new Cauldron(49, [0, 2]),
    b = new Cauldron(49, [0, 2]);
  a.people[0].x += 0.65;
  a.tick(silent, 3);
  b.tick(silent, 3);
  assert.ok(a.wx < b.wx);
  const p = b.people[0];
  b.tick([action()], 1);
  assert.equal(p.brace, true);
  assert.ok(p.charge < 1);
  p.x = POT_RADIUS + 0.88;
  b.tick(silent, 1);
  assert.ok(b.done && p.lost);
  assert.equal(b.order[0], 2);
  assert.equal(b.scores[1], 0);
});
