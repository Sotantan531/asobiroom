import test from 'node:test';
import assert from 'node:assert/strict';
import { Rolling, BANK_BONUS, HOUSE, bankLine, speed } from '../../src/mini/volcano/sim/rolling';
import { Guardian, STAR_REWARD } from '../../src/mini/volcano/sim/guardian';
import { Sinking, CLUE_REWARD } from '../../src/mini/volcano/sim/sinking';
import { Furnace, TOP_UP_COST, LIMIT } from '../../src/mini/volcano/sim/furnace';
import { Lift, TRACE_DELAY, TRACE_COST, trace } from '../../src/mini/volcano/sim/lift';
import { axis, action, idle, clamp } from '../../src/mini/volcano/sim/base';

const still = [idle, idle, idle, idle];

test('42 real aiming, charging and release bank a ball. Stopping outside the ring cannot claim a bank', () => {
  function shot(extra: number) {
    const s = new Rolling(61, [2, 3]);
    s.target.x = 0;
    s.target.z = -2.48;
    const p = s.people[2],
      path = bankLine(p.start, s.target);
    const hold = Math.round(((path.speed - speed(0)) * 67) / (speed(1) - speed(0))) + extra;
    // The other player waits for the throw clock. No ball is placed by hand.
    while (s.phase === 'aim') {
      const x = clamp(((path.angle - p.direction) * 60) / 0.91, -1, 1);
      s.tick([idle, idle, axis(x, 0, s.frame >= 80 && s.frame < 80 + hold), idle], 2);
    }
    while (s.phase === 'roll') s.tick(still, 2);
    assert.ok(p.banked);
    return p;
  }
  const good = shot(0),
    short = shot(-18);
  assert.ok(good.distance < 0.42 && short.distance > HOUSE);
  assert.equal(good.banks, 1);
  assert.equal(good.score, Math.round(1050 - 136 * good.distance) + BANK_BONUS);
  assert.equal(short.banks, 0);
  assert.equal(short.score, Math.max(5, Math.round(1050 - 136 * short.distance)));
});

test('43 the first new direction commits the counter, even if the next tap would correct a mistake', () => {
  const s = new Guardian(45, [0, 1, 3]);
  const shot = s.pattern[0];
  shot.lane = 0;
  shot.star = -1;
  while (s.frame < shot.frame) {
    const key = action(shot.frame - s.frame === 14);
    s.tick([key, key, key, key], 1);
  }
  const before = s.scores[0];
  assert.ok(before > 0 && s.people[0].counter);
  s.tick([axis(-1), axis(1), idle, idle], 1);
  s.tick(still, 1);
  s.tick([axis(-1), axis(-1), idle, idle], 1);
  assert.deepEqual(s.scores, [before + STAR_REWARD, before, 0, before]);
  assert.equal(s.people[0].stars, 1);
  assert.ok(!s.people[1].counter && s.people[3].counter);
});

test('44 a late crack preserves uncertainty. Waiting for steam trades the declaration bonus for more time', () => {
  const s = new Sinking(89, [0, 1, 2]);
  const seen = new Set<number>();
  while (s.age < s.wave.select - 29 - 9) {
    for (let n = 0; n < s.wave.count; n++) if (s.moving(n)) seen.add(n);
    if (s.age === 52) assert.ok(seen.size <= s.wave.count - 2);
    s.tick(still, 0);
  }
  const safe = s.wave.clues.findIndex((_, i) => !seen.has(i));
  assert.equal(seen.size, s.wave.count - 1);
  const select = (i: number) => (s.people[i].choice === safe ? action() : axis(s.frame % 2 ? 1 : 0));
  while (s.air < 37) {
    s.tick(
      [
        s.phase === 'clue' ? select(0) : idle,
        s.phase === 'choose' ? select(1) : idle,
        action(s.frame % 2 === 0),
        idle,
      ],
      0,
    );
  }
  assert.equal(s.people[0].reward, 150 + 4 + CLUE_REWARD);
  assert.equal(s.people[1].hits, 1);
  assert.ok(s.scores[0] > s.scores[1] && s.scores[1] > 0);
  assert.equal(s.scores[2], 0);
});

test('45 pause between heats never counts or leaks. A third press cannot extend the second heat', () => {
  const s = new Furnace(193);
  const one = s.target / 2;
  for (let t = 0; t < LIMIT; t++) {
    const first = t < one;
    const second = t >= one + 36 && t < s.target + 36;
    const third = t >= s.target + 66 && t < s.target + 108;
    s.tick([action(first || second || third), action(first), action(first || second), action(t < s.target)], 1);
    if (t < LIMIT - 1) {
      assert.ok(s.people.every((p) => !p.twice && !p.score && !p.start && !p.stop));
      assert.equal(s.privateFrom, 0);
      assert.ok(!s.effects.length);
    }
  }
  assert.equal(s.privateFrom, -1);
  assert.equal(s.people[0].measured, s.target);
  assert.equal(s.people[0].stop, s.people[2].stop);
  assert.equal(s.scores[0], 600 - TOP_UP_COST);
  assert.equal(s.scores[2], s.scores[0]);
  assert.equal(s.scores[3], 600);
  assert.ok(s.scores[1] < s.scores[0]);
});

test('46 identify a different lock per seat. Guidance costs only the illuminated part. No cutting a default answer', () => {
  const s = new Lift(99),
    w = s.puzzle;
  for (const board of s.shafts) {
    assert.equal(new Set(board.answers).size, 4);
    board.tops.forEach((start, i) => assert.equal(board.answers[i], trace(start, board.swaps)));
  }
  const age = TRACE_DELAY + w.guide / 2;
  while (s.age < age + 1) {
    const t = s.age;
    const inputs = s.people.map((p, i) => {
      const x = i === 3 || p.choice === w.answers[i] ? 0 : t % 2;
      return axis(x, 0, i === 3 ? t % 2 === 0 : i === 0 ? t === age - 1 : t < age);
    });
    s.tick(inputs, 1);
  }
  const [a, b, , d] = s.people;
  assert.equal(a.hint, 0);
  assert.equal(b.hint, 0.5);
  assert.ok(!d.locked && d.choice < 0);
  while (!s.reveal) s.tick(still, 1);
  assert.equal(a.score - b.score, TRACE_COST / 2);
  assert.equal(a.unassisted, 1);
  assert.equal(b.unassisted, 0);
  assert.equal(d.score, 0);
});
