import test from 'node:test';
import assert from 'node:assert/strict';
import { Miner, RECOVERY, rhythm } from '../../src/mini/volcano/sim/miner';
import { Fuse, REACH } from '../../src/mini/volcano/sim/bomb';
import { Rolling, BALL, AIM_LIMIT, IRON_ROUNDS } from '../../src/mini/volcano/sim/rolling';
import { Guardian, ATTACKS } from '../../src/mini/volcano/sim/guardian';
import { seats, axis, action, idle } from '../../src/mini/volcano/sim/base';

const still = seats.map(() => idle);

test('Mining gives double pay only at the shining vein, with distinct hold and recovery', () => {
  const s = new Miner(720);
  while (Math.abs(rhythm(s.frame + 1)) >= 0.19) s.tick(still, 1);
  const j = s.flash;
  // Set equal veins across two different slots. This isolates the sparkle bonus.
  for (const l of [0, 1, 2]) {
    s.decks[l][0] = 0;
    s.people[l].choice = l;
    s.people[l].nodes[l].hp = 1;
  }
  s.tick([action(), action(), action(), idle], 2);
  assert.equal(s.scores[j], 2 * s.scores[(j + 1) % 3]);
  const first = s.scores[j];
  assert.ok(first > 0);
  for (let n = 0; n < RECOVERY + 11; n++)
    s.tick(
      seats.map(() => action()),
      2,
    );
  assert.equal(s.scores[j], first);
  assert.equal(s.people[j].collected, 1);
});

test('Bomb requires an unobstructed close pass, with handoff protection, dash and timed detonation', () => {
  const s = new Fuse(12, [2, 3]);
  const i = s.owner,
    j = 5 - i,
    p = s.people[i],
    q = s.people[j];
  p.x = -1.1;
  p.z = -3.2;
  q.x = 1.1;
  q.z = -3.2;
  for (let n = 0; n < 45; n++) s.tick(still, 1);
  assert.equal(s.target(i), -1);
  s.tick(
    seats.map((k) => (k === i ? action() : idle)),
    1,
  );
  assert.equal(s.owner, i);
  s.tick(still, 1);
  p.x = q.x - (REACH - 0.21);
  s.tick(
    seats.map((k) => (k === i ? action() : idle)),
    1,
  );
  assert.equal(s.owner, j);
  assert.equal(s.target(j), -1);
  s.tick(
    seats.map((k) => (k === j ? axis(1, 0, true, true) : idle)),
    1,
  );
  assert.equal(s.owner, j);
  assert.ok(q.dash);
  while (!s.done) s.tick(still, 1);
  assert.equal(s.order[0], i);
  assert.ok(q.lost);
});

test('Iron balls launch together on release and exchange momentum with no overlap', () => {
  const s = new Rolling(123, [1, 3]);
  s.tick(
    still.map(() => axis(1, 0, true)),
    1,
  );
  for (let n = 0; n < 32; n++)
    s.tick(
      still.map(() => action()),
      1,
    );
  s.tick([idle, idle, idle, action()], 1);
  assert.equal(s.phase, 'aim');
  s.tick(still, 1);
  assert.equal(s.phase, 'roll');
  const p = s.people[1],
    q = s.people[3];
  assert.ok(p.vz < 0 && q.vz < 0 && p.power > 0.45);
  p.x = -BALL - 0.01;
  q.x = BALL + 0.01;
  p.z = q.z = 0;
  p.vx = 4;
  q.vx = -4;
  p.vz = q.vz = 0;
  s.tick(still, 2);
  assert.ok(p.vx < 0 && q.vx > 0);
  assert.ok(q.x - p.x >= BALL * 2 - 1e-6);
  assert.equal(s.collisions, 1);
  while (!s.done) s.tick(still, 1);
  assert.equal(s.round, IRON_ROUNDS - 1);
  assert.ok(s.frame > 3 * AIM_LIMIT);
});

test('Guardian must match the direction and timing. Holding cannot block an entire sequence', () => {
  const s = new Guardian(642);
  const p = s.people[0];
  while (!s.done) {
    const e = s.pattern[p.next];
    const left = e?.frame - s.frame;
    const dx = left >= 26 && left <= 60 && s.frame % 3 === 0 ? Math.sign(e.lane - p.direction) : 0;
    s.tick([axis(dx, 0, left === 14), action(), idle, idle], 1);
  }
  assert.equal(p.perfect, ATTACKS);
  assert.equal(p.hits, 0);
  assert.equal(s.people[1].hits, ATTACKS);
  assert.equal(s.scores[2], 0);
  assert.equal(s.order[0], 0);
});
