import test from 'node:test';
import assert from 'node:assert/strict';
import { createVolcano } from '../../src/mini/volcano/sim';
import type { Volcano } from '../../src/mini/volcano/sim/base';
import { axis, seats } from '../../src/mini/volcano/sim/base';

const ids = [35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 65, 66, 67, 68, 69, 70];
const snapshot = (sim: Volcano) =>
  JSON.stringify(sim, (key, value) => {
    if (typeof value === 'number') assert.ok(Number.isFinite(value), 'Nonfinite field ' + key);
    if (value instanceof Set) return [...value];
    if (value instanceof Map) return [...value.entries()];
    return value;
  });
for (const id of ids) {
  test('Volcano ' + id + ' stable replay, local seats, CPU substitution and terminal state', () => {
    const pair = [3, 1];
    for (const active of [[...seats], pair, [2, 0, 1]]) {
      for (let level = 0; level < 4; level++) {
        const seed = 0x191818 * level + id * 53;
        const a = createVolcano(id, seed, active) as Volcano;
        const b = createVolcano(id, seed, [...active].reverse()) as Volcano;
        let frames = 0;
        while (!a.done) {
          const t = frames++;
          const command = seats.map((i) =>
            (i === 1 && t < 420) || (i === 2 && t > 120)
              ? axis(Math.sin(t * 0.049 + i), Math.cos(t * 0.038), t % 43 < 11, t % 71 < 14)
              : null,
          );
          a.tick(command, level);
          b.tick(
            command.map((u, i) => (active.includes(i) ? u : axis(-1, 1, true, true))),
            level,
          );
          assert.ok(frames <= Math.ceil(a.duration * 60) + 1);
          if (frames % 91 === 0) {
            assert.deepEqual(a.scores, b.scores);
            if (frames % 364 === 0) assert.equal(snapshot(a), snapshot(b));
            assert.deepEqual(a.order, b.order);
            for (const i of active) assert.equal(a.hud(i).rank, a.order.indexOf(i) + 1);
          }
        }
        assert.ok(b.done);
        assert.ok(Math.abs(a.time - frames / 60) < 1e-8);
        assert.deepEqual(a.order.slice().sort(), [0, 1, 2, 3]);
        assert.deepEqual(a.order.slice(0, active.length).sort(), active.slice().sort());
        assert.ok(a.scores.every((n, i) => Number.isInteger(n) && n >= 0 && (active.includes(i) || n === 0)));
        assert.ok(a.order.every((i, n) => n === 0 || a.scores[a.order[n - 1]] >= a.scores[i]));
        const state = snapshot(a);
        assert.equal(state, snapshot(b));
        for (let j = 0; j < 5; j++) a.tick([], level);
        assert.equal(state, snapshot(a));
      }
    }
  });
}

test('Every CPU match replays from four ordinary input streams without CPU state, boosts or hidden actions', () => {
  for (const id of ids) {
    const seed = 0x972234 ^ id;
    const game = createVolcano(id, seed) as Volcano;
    const replay = createVolcano(id, seed) as Volcano;
    while (!game.done) {
      game.tick([], 2);
      // Feed only input fields a controller can send. The replay has no
      // CPU decisions and uses a different difficulty setting.
      replay.tick(
        game.keys.map(({ x, y, a, b }) => ({ x, y, a, b })),
        0,
      );
      assert.equal(game.done, replay.done);
      if (game.frame % 89 === 0 || game.done) {
        assert.deepEqual(game.order, replay.order, 'order ' + id);
        assert.deepEqual(game.scores, replay.scores, 'score ' + id);
        assert.deepEqual(game.effects, replay.effects, 'effect ' + id);
        for (const i of seats) assert.deepEqual(game.hud(i), replay.hud(i), 'HUD ' + id);
      }
    }
  }
});
