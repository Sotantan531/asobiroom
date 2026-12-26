import assert from 'node:assert/strict';
import test from 'node:test';
import { idle, pad } from '../../src/mini/beach/rules/base';
import { Dive } from '../../src/mini/beach/rules/dive';
import { Shells } from '../../src/mini/beach/rules/shells';
import { Banana } from '../../src/mini/beach/rules/banana';
import { Skip } from '../../src/mini/beach/rules/skip';
import { Angling } from '../../src/mini/beach/rules/angling';
import { Chests } from '../../src/mini/beach/rules/chests';
import { Hunt } from '../../src/mini/beach/rules/hunt';
import { Surf } from '../../src/mini/beach/rules/surf';
import { tick, until } from './util';

test('10 · shallow finds must be banked, oxygen rescue drops unbanked loot with a cooldown', () => {
  const s = new Dive(124);
  const p = s.crew[0],
    r = s.seabed[0][0];
  const dive = () => pad((r.x - p.x - p.vx * 0.057) * 6, 0, true);
  for (let k = 0; k < 38; k++) tick(s, dive(), dive());
  assert.equal(p.value, r.value);
  assert.equal(s.scores[0], 0);
  assert.ok(s.seabed[0].at(-1)!.value > p.value);
  for (let k = 0; k < 370; k++) tick(s, pad(0, 0, false, true), pad(0, 0, true));
  assert.equal(s.scores[0], r.value);
  assert.equal(p.air, 1);
  assert.equal(p.bag.length, 0);
  const lost = s.crew[1];
  assert.equal(lost.lost, 1);
  assert.equal(lost.value, 0);
  assert.equal(lost.depth, 0);
  assert.equal(s.scores[1], 0);
  assert.equal(s.recovery(1), true);
  until(s, lost.drown + s.rescue);
  assert.equal(s.recovery(1), false);
});
test('11 · shuffled shells maintain a permutation, timing blocks early answers and locks the first valid pick', () => {
  const s = new Shells(352);
  const p = s.crew[0];
  until(s, s.answerAt, () => pad(-1, 0, true));
  assert.equal(p.locked, -1);
  assert.equal(p.cursor, 2);
  for (let j = 0; j <= s.puzzle.swaps.length; j++) {
    const positions = [0, 1, 2, 3, 4].map((i) => s.outside(i, j));
    assert.deepEqual(positions.sort(), [0, 1, 2, 3, 4]);
  }
  const crab = s.puzzle.swaps.reduce((x, [a, b]) => (x === a ? b : x === b ? a : x), s.puzzle.home);
  assert.equal(s.correct, crab);
  tick(s);
  while (p.cursor !== crab && s.phase < s.reveal) {
    tick(s, pad(1));
    tick(s);
  }
  tick(s, pad(0, 0, true));
  const at = p.locked;
  until(s, s.reveal, () => pad(s.frame % 2 ? 1 : -1));
  assert.equal(s.scores[0], 0);
  tick(s);
  assert.equal(s.scores[0], 100 + Math.floor((s.reveal - at) * 0.16));
  assert.equal(p.right, 1);
  assert.equal(s.scores[1], 0);
});
test('12 · sustained tipping leads to a fall, timed countersteering extends survival, last second rewards stability', () => {
  const s = new Banana(351, [0, 1]);
  const p = s.crew[0],
    q = s.crew[1];
  while (!s.done) {
    const tilt = -(s.force * 0.168 + p.lean * 0.98 + p.omega * 0.495);
    tick(s, pad(tilt), pad(1));
  }
  assert.equal(p.fall, -1);
  assert.ok(q.fall > 0 && q.fall < s.frame);
  assert.equal(s.scores[1], q.fall);
  assert.ok(s.scores[0] > s.frame);
  assert.equal(s.order[0], 0);
  const all = new Banana(351, [0, 1]);
  while (!all.done) tick(all, pad(1), pad(-1));
  assert.equal(all.frame, Math.max(all.crew[0].fall, all.crew[1].fall) + 62);
});
test('13 · throw angle and power lock separately, repeated spin taps conserve skips, steep throws sink', () => {
  const s = new Skip(143);
  const p = s.crew[0],
    q = s.crew[1];
  until(s, s.powerAt, () => {
    const dir = Math.abs(p.angle - 9) > 0.23 ? Math.sign(9 - p.angle) : 0;
    return pad(dir, 0, !dir);
  });
  assert.ok(p.locked && Math.abs(p.angle - 9) < 0.24);
  while (s.frame < s.fire) {
    const tap = s.frame === 257;
    tick(s, pad(-1, 0, tap, s.frame % 7 === 0), pad(-1, 0, tap, true));
  }
  assert.equal(p.power, 1);
  assert.equal(q.power, 1);
  assert.ok(p.spin > q.spin && p.angle < q.angle);
  until(s, s.length);
  assert.ok(p.bounce > 5 && p.bounce > q.bounce);
  assert.ok(p.dist > q.dist && p.wet);
  assert.equal(s.scores[2], 0);
  assert.equal(Math.floor(s.scores[0] / 100), p.bounce);
});
test('14 · reeling in bursts catches more weight than pulling continuously. Constant slack loses fish', () => {
  const s = new Angling(1988);
  const p = s.crew[0],
    q = s.crew[1];
  while (!s.done) {
    s.tick([pad(0, 0, p.tension < 0.8, p.tension > 0.849), pad(0, 0, true), pad(0, 0, false, true), idle], 2);
  }
  assert.ok(p.count >= 4);
  assert.equal(p.losses, 0);
  assert.ok(s.scores[0] > s.scores[1] && q.losses > 0);
  assert.equal(
    p.grams,
    s.fish.slice(0, p.index).reduce((sum, f) => sum + f.grams, 0),
  );
  assert.equal(s.scores[2], 0);
  assert.ok(s.crew[2].losses > 0);
});
test('15 · undisclosed duplicate bids pay nothing and fund the next pot, only a unique choice pays', () => {
  const s = new Chests(7);
  until(s, s.open);
  s.tick([pad(0, 0, true), pad(0, 0, true), pad(1, 0, true), idle], 1);
  until(s, s.reveal);
  assert.deepEqual(s.bids, [0, 0, 0, 0, 0]);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  tick(s);
  assert.deepEqual(s.bids, [0, 0, 2, 1, 0]);
  assert.deepEqual(s.scores, [0, 0, s.cash[3], 0]);
  const disputed = s.carry[2];
  assert.ok(disputed > 0 && disputed <= 9);
  until(s, s.length + 1);
  assert.equal(s.cash[2], s.base[1][2] + disputed);
  assert.deepEqual(s.bank, s.scores);
  assert.equal(s.crew[2].position[3], 1);
  assert.equal(s.crew[0].dupes, 1);
});
test('15 · a CPU cannot read unrevealed bids even when the other player decides first', () => {
  for (const active of [
    [0, 2],
    [0, 1, 2, 3],
  ]) {
    const play = (direction: number) => {
      const s = new Chests(342, active);
      while (s.frame < s.reveal)
        s.tick(
          [
            s.frame === s.open || (s.duel && s.frame === s.protect) ? pad(direction, 0, true) : idle,
            idle,
            null,
            idle,
          ],
          3,
        );
      return s.crew;
    };
    const a = play(-1),
      b = play(1);
    assert.notEqual(a[0].cursor, b[0].cursor);
    if (active.length === 2) assert.notEqual(a[0].pick, b[0].pick);
    assert.deepEqual(a[2], b[2]);
  }
});
test('15 · a two-seat duel separates blind bids from blind seals and never blocks one’s own chest', () => {
  const s = new Chests(14, [0, 1]);
  assert.ok(s.duel && s.duration <= 45);
  until(s, s.open);
  tick(s, pad(1, 0, true), pad(-1, 0, true));
  until(s, s.protect);
  assert.equal(s.guarding, true);
  assert.equal(s.crew[0].pick, 3);
  assert.equal(s.crew[0].cursor, 2);
  tick(s, pad(-1, 0, true), pad(-1, 0, true));
  until(s, s.reveal);
  assert.deepEqual(s.bids, [0, 0, 0, 0, 0]);
  tick(s);
  assert.equal(s.crew[1].trapped, true);
  assert.equal(s.crew[0].trapped, false);
  assert.equal(s.barred[1], 1);
  assert.deepEqual(s.scores, [s.cash[3], 0, 0, 0]);
  until(s, s.length + s.open);
  tick(s, pad(0, 0, true), pad(1, 0, true));
  until(s, s.length + s.protect);
  tick(s, pad(0, 0, true), pad(1, 0, true));
  until(s, s.length + s.reveal + 1);
  assert.equal(s.crew[0].won, s.cash[2]);
  assert.equal(s.crew[1].won, s.cash[3]);
  assert.equal(s.crew[1].trapped, false);
});

test('16 · simultaneous digs resolve by distance once, then the detector stays silent over a spent site', () => {
  const s = new Hunt(32, [0, 1]);
  const site = s.sites[0],
    p = s.crew[0],
    q = s.crew[1];
  p.x = site.x - 0.305;
  q.x = site.x + 0.11;
  p.z = q.z = site.z;
  assert.ok(s.signal(0) < s.signal(1));
  tick(s, pad(0, 0, true), pad(0, 0, true));
  until(s, s.strike);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  tick(s);
  assert.deepEqual(s.scores, [0, site.value, 0, 0]);
  assert.ok(s.signal(1) < 0.85);
  assert.equal(s.holes.length, 2);
  assert.ok(site.ready > s.frame + s.cool);
  until(s, s.cool + 1, () => pad(1, 1, true));
  assert.equal(p.dug, 1);
  until(s, site.ready);
  assert.equal(s.holes.length, 0);
});
test('16 · walking contestants separate without moving a committed dig', () => {
  const s = new Hunt(42, [0, 1]);
  const p = s.crew[0],
    q = s.crew[1];
  p.x = -0.45;
  q.x = 0.45;
  p.z = q.z = 0;
  tick(s, pad(0, 0, true), pad(-1));
  for (let k = 0; k < s.cool - 1; k++) tick(s, idle, pad(-1));
  assert.equal(p.x, -0.45);
  assert.ok(q.x - p.x >= 0.708);
  for (let k = 0; k < 32; k++) tick(s, pad(1), pad(-1));
  assert.ok(q.x - p.x >= 0.708);
});

test('17 · an aligned jump and release secures a landing bonus. Unrecovered tilt causes a wipeout', () => {
  const s = new Surf(93, [0, 1, 2]);
  const p = s.crew[0],
    q = s.crew[1];
  const steer = (i: number) => {
    const a = s.crew[i],
      r = s.next(i);
    const x = r ? (r.x - a.x - a.vx * 0.064) * 6 : 0;
    return pad(
      x,
      0,
      s.until(i) < 0.24 && s.until(i) > 0.02,
      i === 0 ? s.frame - a.jump >= 5 && s.frame - a.jump < 36 : s.frame - a.jump > 17,
    );
  };
  while (!s.done) tick(s, steer(0), steer(1));
  assert.ok(p.tricks > 4 && p.clear > 4 && p.boost > 0);
  assert.ok(q.wipe > 0);
  assert.ok(p.finish > 0 && p.finish < s.duration);
  assert.equal(p.distance, s.length);
  assert.equal(s.order[0], 0);
  assert.ok(s.scores[0] > s.scores[1] && s.scores[0] > s.scores[2]);
});
