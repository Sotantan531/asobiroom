import assert from 'node:assert/strict';
import test from 'node:test';
import { createBeach } from '../../src/mini/beach/sim';
import { BeachGame, idle, pad, rng, seats, set4 } from '../../src/mini/beach/rules/base';
import type { Input } from '../../src/contracts';

const ids = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 51, 52, 53, 54, 55, 56, 57];
const match = (id: number, seed: number, active?: readonly number[]) =>
  createBeach(id, seed, active) as BeachGame;
function simulate(s: BeachGame, poll: () => (Input | null)[], d = 2) {
  const frames = Math.round(s.duration * 60);
  assert.ok(s.duration >= 15 && s.duration <= 45);
  for (let f = 0; f < frames && !s.done; f++) {
    s.tick(poll(), d);
    if (f % 61) continue;
    for (const i of seats) assert.ok(Number.isSafeInteger(s.scores[i]) && s.scores[i] >= 0);
    for (const i of s.players) assert.doesNotMatch(s.hud(i).label ?? '', /undefined|NaN|Infinity/);
    assert.deepEqual([...s.order].sort(), [0, 1, 2, 3]);
    assert.deepEqual(s.order.slice(0, s.players.length).sort(), s.players);
    for (let j = 1; j < s.players.length; j++) assert.ok(s.scores[s.order[j - 1]] >= s.scores[s.order[j]]);
  }
  assert.equal(s.done, true);
  const state = JSON.stringify(s);
  s.tick(
    set4(() => pad(-1, 1, true, true)),
    0,
  );
  assert.equal(JSON.stringify(s), state);
  return { time: s.time, scores: s.scores, order: s.order, effects: s.effects };
}
const auto = () => [null, null, null, null];
for (const id of ids) {
  test('Beach ' + id + ' · CPU input replay, independent of tier and host clock', () => {
    for (let level = 0; level <= 3; level++) {
      const game = match(id, 819 + level);
      const frames: Input[][] = [];
      const cpu = simulate(
        game,
        () => {
          if (game.frame) frames.push(game.pads.map((p) => pad(p.x, p.y, p.a, p.b)));
          return auto();
        },
        level,
      );
      frames.push(game.pads.map((p) => pad(p.x, p.y, p.a, p.b)));
      let n = 0;
      const human = simulate(match(id, 819 + level), () => frames[n++], 3 - level);
      assert.deepEqual(human, cpu);
      assert.ok(cpu.scores.some((v) => v > 0));
    }
  });
  test('Beach ' + id + ' · interrupted control rejoins as a CPU through the same stick limits', () => {
    const run = () => {
      const game = match(id, 5902);
      const input = [pad(0.699, 0.713), idle, null, null];
      while (!game.done) {
        const f = game.frame;
        const auto = f >= 86 && !(f > 593 && f < 710);
        game.tick(auto ? [null, idle, null, null] : input, 3);
        const raw = game.pads[0];
        assert.ok(Math.hypot(raw.x, raw.y) <= 1.036);
        if (raw.x) assert.ok(Math.abs(raw.x) >= 0.15);
        if (raw.y) assert.ok(Math.abs(raw.y) >= 0.15);
        assert.ok(Number.isInteger(raw.x * 20) && Number.isInteger(raw.y * 20));
        if (f < 86) assert.deepEqual([raw.x, raw.y], [0.7, 0.7]);
      }
      return [game.order, game.scores, game.effects];
    };
    assert.deepEqual(run(), run());
  });
  test('Beach ' + id + ' · inactive seats never act, score or receive effects', () => {
    for (const active of [
      [0, 2],
      [1, 3],
      [1, 2, 3],
    ]) {
      const game = match(id, 71, active);
      const baseline = simulate(game, auto, 1);
      for (const i of seats) if (!game.enabled[i]) assert.equal(game.scores[i], 0);
      assert.ok(game.effects.every((event) => active.includes(event.player)));
      const test = match(id, 71, [...active].reverse());
      const noisy = set4((i) => (active.includes(i) ? null : pad(-1, 1, true, true)));
      assert.deepEqual(
        simulate(test, () => noisy, 1),
        baseline,
      );
    }
  });
  test('Beach ' + id + ' · seeded co-op and malformed analogue input replay', () => {
    const play = () => {
      const game = match(id, 830271);
      const random = rng(55193);
      return simulate(game, () => [
        pad(random() * 3 - 1.5, random() * 3 - 1.5, random() < 0.23, random() < 0.2),
        null,
        pad(NaN, Infinity, false, false),
        null,
      ]);
    };
    assert.deepEqual(play(), play());
    const demo = match(id, 4371);
    assert.throws(() => match(id, 4371, []), RangeError);
    simulate(demo, () => [idle, idle, idle, idle]);
  });
}
test('The raft remains owned by the dedicated action module', () =>
  assert.throws(() => createBeach(9, 3), RangeError));
