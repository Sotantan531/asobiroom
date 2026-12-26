import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Jungle, cardinal, idle, key, tap } from '../../src/mini/jungle/rules/base';
import {
  Stones,
  Trail,
  Pursuit,
  Pinball,
  bumpers,
  pushRock,
  tableHalf,
  ballRadius,
  tableEnd,
} from '../../src/mini/jungle/rules/ruins';
import { Fireflies, Capture, Canopy, vineGap } from '../../src/mini/jungle/rules/expedition';

const solo = (s: Jungle, command = idle) => s.tick([command, idle, idle, idle], 1);
function wait(s: Jungle, n: number) {
  for (let k = 0; k < n; k++) solo(s);
}

test('58 all six generated rooms lead to the seal in exactly par legal moves', () => {
  for (let k = 0; k < 100; k++) {
    const s = new Stones(Math.imul(777203, k + 1));
    for (const room of s.rooms) {
      let p = { at: room.start, stone: room.rock };
      assert(room.par >= 3);
      for (let j = room.par; j > 0; j--) {
        const id = p.at + p.stone * 16;
        assert.equal(room.costs[id], j);
        const next = pushRock(room.walls, p, room.route[id]);
        assert(next);
        assert.notEqual(next.at, next.stone);
        p = next;
      }
      assert.equal(p.stone, room.goal);
    }
  }
});
test('58 undo and reset restore both positions without awarding the same progress twice', () => {
  const s = new Stones(98);
  const p = s.people[0],
    r = s.rooms[0];
  const next = () => {
    solo(s, cardinal(r.route[p.at + p.stone * 16]));
    wait(s, 10);
  };
  next();
  const initial = s.scores[0];
  assert(initial > 0);
  solo(s, tap());
  wait(s, 10);
  assert.equal(p.at, r.start);
  assert.equal(p.stone, r.rock);
  next();
  assert.equal(s.scores[0], initial);
  next();
  solo(s, tap(false, true));
  wait(s, 8);
  assert.equal(p.at, r.start);
  assert.equal(p.stone, r.rock);
  assert.equal(p.history.length, 0);
  for (let j = 0; j < r.par; j++) next();
  assert.equal(p.wins, 1);
  assert(s.scores[0] >= 115);
});
test('59 holding the correct side or neutral through every landing builds the fast combo', () => {
  const s = new Trail(54);
  while (!s.done) {
    const lane = s.playing ? s.route[s.step] : 1;
    s.tick([key(lane - 1), key(((lane + 1) % 3) - 1), idle, idle], 1);
    if (s.signaling) assert(!s.playing);
  }
  assert.equal(s.people[0].correct, 21);
  assert.equal(s.people[1].correct, 0);
  assert.equal(s.people[0].fast, 21);
  assert.equal(s.scores[0], 426);
  assert.equal(s.scores[1], 0);
});
test('60 checkpoint order, inertia, and braking all affect flight', () => {
  const s = new Fireflies(19);
  wait(s, 13);
  const [p, q] = s.people;
  Object.assign(p, s.trail[1]);
  solo(s);
  assert.equal(s.scores[0], 0);
  Object.assign(p, s.trail[0]);
  solo(s);
  assert.equal(s.scores[0], 10);
  Object.assign(q, p, { vx: 4 });
  p.vx = 4;
  for (let k = 0; k < 10; k++) s.tick([tap(false, true), idle, idle, idle], 1);
  assert(p.vx > 0 && p.vx < q.vx * 0.5);
  for (const star of s.trail.slice(1)) {
    Object.assign(p, star, { vx: 0, vz: 0 });
    solo(s);
  }
  assert(p.done);
  assert(s.scores[0] > 7 * 10 + 22);
});
test('61 stealing has a protected interval, carriers cannot dash, and only their own base banks the flag', () => {
  const s = new Capture(81, [0, 1]);
  const [a, b] = s.people;
  Object.assign(a, { x: 0, z: 0 });
  Object.assign(b, { x: 1.09, z: 0 });
  solo(s, tap());
  assert.equal(s.owner, 0);
  assert(a.shield > 0);
  s.tick([tap(false, true), tap(), idle, idle], 1);
  assert.equal(s.owner, 0);
  assert.equal(a.dash, 0);
  wait(s, a.shield + 1);
  s.tick([idle, tap(), idle, idle], 1);
  assert.equal(s.owner, 1);
  assert(a.stun);
  Object.assign(b, s.homes[0]);
  solo(s);
  assert.equal(s.owner, 1);
  Object.assign(b, s.homes[1]);
  solo(s);
  assert.equal(s.owner, -1);
  assert.equal(b.goals, 1);
  assert.equal(s.scores[1], 30);
  Object.assign(a, s.center);
  Object.assign(b, { x: 3, z: 3 });
  wait(s, 32);
  solo(s, tap());
  assert.equal(s.owner, -1);
});
test('62 every jump has its own net window; a cast is irrevocable for that jump', () => {
  const s = new Pursuit(42),
    [a, b] = s.people;
  let count = 0;
  for (const [turn, chase] of s.chases.entries()) {
    wait(s, turn * 480 + s.start + 1 - s.frame);
    assert.equal(s.position, chase.target);
    for (const [step, jump] of chase.swaps.entries()) {
      const origin = turn * 480 + s.start + step * s.period;
      wait(s, origin + 1 - s.frame);
      assert.equal(s.position, jump.a);
      assert.equal(s.landingSlot, jump.b);
      while (a.slot !== jump.b && s.hop < s.open) {
        const move = key(Math.sign(jump.b - a.slot));
        s.tick([move, move, idle, idle], 1);
        solo(s);
      }
      wait(s, origin + s.open - 1 - s.frame);
      s.tick([idle, tap(), idle, idle], 1);
      wait(s, origin + s.landing - s.frame);
      s.tick([tap(), tap(), idle, idle], 1);
      solo(s, key(jump.b === 0 ? 1 : -1));
      assert.equal(a.slot, jump.b);
      wait(s, origin + s.landing + 9 - s.frame);
      assert.equal(a.correct, ++count);
      assert.equal(b.correct, 0);
      assert.equal(b.slot, jump.b);
      assert.equal(a.perfect, count);
    }
  }
  assert.equal(count, 22);
  assert.equal(s.scores[0], 22 * 20);
  assert.equal(s.scores[1], 0);
});
test('63 climbing burns stamina, resting restores it, a thorn knocks a climber back and a gold fruit recharges', () => {
  const s = new Canopy(49),
    p = s.people[0];
  for (let j = 0; j < 20; j++) solo(s, tap());
  const lower = p.stamina;
  assert(lower < 1);
  solo(s, key(1));
  wait(s, 14);
  assert(p.stamina > lower);
  assert.equal(p.x, vineGap);
  const first = s.branches[0];
  first.thorns = 2;
  Object.assign(p, { y: first.height - 0.001, pace: 3 });
  solo(s, tap());
  assert(p.stun);
  wait(s, 20);
  assert(p.y < first.height - 0.2);
  const next = s.branches[2];
  assert(next.nectar >= 0);
  assert.notEqual(next.thorns, next.nectar);
  Object.assign(p, {
    y: next.height - 0.001,
    pace: 3,
    next: 2,
    lane: next.nectar,
    x: (next.nectar - 1) * vineGap,
    stamina: 0.21,
    stun: 0,
  });
  solo(s, tap());
  assert.equal(p.stamina, 1);
  assert(p.pulse);
});
test('64 the right and left flippers impart separate impulses and a gold strike awards twelve', () => {
  const s = new Pinball(1);
  const [right, left] = s.people;
  Object.assign(right, { x: 0.635, y: 1.175, vy: -3, vx: 0, launch: 0 });
  Object.assign(left, { x: -0.635, y: 1.175, vy: -3, vx: 0, launch: 0 });
  s.tick([tap(), tap(false, true), idle, idle], 1);
  wait(s, 2);
  assert(right.vy > 7 && left.vy > 7);
  assert(right.deflect && left.deflect);
  assert(right.angle[1] > right.angle[0]);
  assert(left.angle[0] > left.angle[1]);
  const target = bumpers[s.gold];
  Object.assign(right, { x: target.x, y: target.y - target.r - ballRadius - 0.007, vy: 6, vx: 0 });
  solo(s);
  assert.equal(s.scores[0], 12);
  assert(right.vy < 0);
  const lives = right.lives;
  Object.assign(right, { x: 0, y: 0.281, vy: -5, vx: 0 });
  solo(s);
  assert.equal(right.lives, lives + 1);
  assert.equal(right.combo, 0);
  assert(right.launch > s.frame);
});
test('64 repeated shots cannot escape the rails or ceiling, and active play beats unattended launches', () => {
  let active = 0,
    idleScore = 0;
  for (let trial = 0; trial < 8; trial++) {
    const s = new Pinball(137 * trial, [0, 1]);
    while (!s.done) {
      s.tick([null, idle, idle, idle], 3);
      const p = s.people[0];
      assert(Math.abs(p.x) <= tableHalf + 0.01 && p.y <= tableEnd && p.y > 0);
    }
    active += s.scores[0];
    idleScore += s.scores[1];
  }
  assert(active > idleScore * 2);
});

test('58 a single undo pressed while the cube is sliding is buffered exactly once', () => {
  const s = new Stones(7),
    p = s.people[0],
    r = s.rooms[0];
  solo(s, cardinal(r.route[p.at + p.stone * 16]));
  assert.equal(p.history.length, 1);
  solo(s, tap());
  wait(s, 22);
  assert.equal(p.at, r.start);
  assert.equal(p.stone, r.rock);
  assert.equal(p.undo, 1);
  assert.equal(p.history.length, 0);
  assert.equal(p.queued, -1);
});
