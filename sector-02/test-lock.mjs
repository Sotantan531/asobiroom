// node sector-02/test-lock.mjs
import assert from 'node:assert/strict';
import {
  LEVELS,
  LOCK,
  getApproachScale,
  circleDistance,
  createGame,
  STAGE_DISTANCES,
} from './rules.js?v=20261220';
import { timeline, HZ } from './timeline.js?v=20261220';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
const seeded = (x) => () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
const advance = (game, sec) => {
  for (let j = 0; j < Math.round(sec * HZ); j++) game.update(1 / HZ);
};
function test(level, random = () => 0.5) {
  const log = [],
    game = createGame((...a) => log.push(a), random);
  const s = game.start(level);
  return { game, s, log, e: s.enemies[0] };
}
assert.equal(LOCK.decay, 0);
assert.equal(LOCK.missLoss, 0);
assert.deepEqual(STAGE_DISTANCES, [16, 10, 5, 1.8]);
near(circleDistance(0.988, 0.003), 0.015);
assert.equal(test('constructor').s.level, 'normal');
for (const [level, period, width, gain, perfect, capacity, seconds, rush, scales] of [
  ['easy', [2.5, 4], 0.115, 6, 10, 5, 2, 0.1, [1, 0.88, 0.77]],
  ['normal', [1.25, 2.1], 0.085, 4, 8, 3, 3, 0.25, [1, 0.75, 0.58]],
  ['hard', [1, 1.8], 0.065, 3, 6, 2, 4, 0.35, [1, 0.72, 0.55]],
]) {
  const expected = {
    interval: period,
    window: width,
    pressure: scales,
    missRush: rush,
    capacity,
    charge: seconds,
    gain,
    perfect,
  };
  assert.deepEqual(LEVELS[level], expected);
  for (const d of [-1, 1])
    for (const [ratio, add] of [
      [0, perfect],
      [0.179999, perfect],
      [0.18001, gain],
      [0.49999, gain],
      [0.50001, 0],
    ]) {
      const { game, s, e } = test(level, () => 0.005);
      const distance = e.remaining,
        needle = s.needle;
      assert.ok(game.action((s.target + 1 + d * width * ratio) % 1));
      near(s.needle, needle);
      near(s.progress, add);
      near(e.remaining, add ? distance : Math.max(0.25, distance - period[1] * rush));
      assert.equal(s.misses, +!add);
      const cooldown = add ? 0.42 : 1.05;
      near(s.lockCooldown, cooldown);
      advance(game, cooldown - 1 / HZ);
      assert.ok(!game.action());
      advance(game, 1 / HZ);
      near(s.lockCooldown, 0);
      assert.equal(s.progress, add);
    }
  for (const side of [-1, 1])
    for (const stage of [1, 2, 3, 4]) {
      const { game, s, e, log } = test(level, () => (side === 1 ? 0.75 : 0.25));
      while (e.stage < stage) game.update(1 / HZ);
      assert.equal(e.distance, STAGE_DISTANCES[stage - 1]);
      const pos = e.distance;
      game.look(side);
      assert.ok(game.action());
      assert.equal(s.energy, capacity - 1);
      if (stage === 4) {
        assert.equal(s.cause, 'flash');
        assert.equal(s.phase, 'scare');
        assert.ok(!game.action());
        advance(game, 1.19);
        assert.equal(s.phase, 'scare');
        advance(game, 0.01);
        assert.equal(s.phase, 'end');
        advance(game, 2);
        assert.equal(log.filter(([k]) => k === 'lose').length, 1);
      } else {
        assert.equal(e.stage, Math.max(1, stage - 1));
        near(e.retreat.from, pos);
        near(e.retreat.to, Math.max(pos + 4, e.distance));
        near(s.flashTime, 0.55);
        advance(game, 0.55);
        assert.ok(e.retreat);
        assert.equal(s.flashTime, 0);
        assert.ok(!game.action());
        advance(game, 0.1);
        assert.equal(s.flashCooldown, 0);
        advance(game, 0.99);
        assert.ok(e.retreat);
        advance(game, 0.01);
        assert.equal(e.retreat, null);
        assert.equal(e.stage, 1);
        assert.equal(e.distance, 16);
      }
    }
  {
    const { game, s, e } = test(level, () => 0.92);
    game.look(-1);
    assert.ok(game.action());
    assert.equal(e.retreat, null);
    assert.equal(e.side, 1);
    game.charge(true);
    assert.ok(!game.action());
    game.look(0);
    assert.ok(!game.action());
    advance(game, 0.2);
    const energy = s.energy;
    near(energy, capacity - 1 + (0.2 * capacity) / seconds);
    game.pause();
    assert.ok(!s.charging);
    const snapshot = JSON.stringify(s);
    advance(game, 8);
    game.look(1);
    assert.ok(!game.action());
    game.charge(true);
    assert.equal(JSON.stringify(s), snapshot);
    game.pause();
    game.charge(true);
    advance(game, Math.ceil((seconds / capacity - 0.2) * HZ + 1) / HZ);
    assert.equal(s.energy, capacity);
    assert.ok(!s.charging);
    game.home();
    assert.ok(!game.action());
    game.start(level);
    assert.equal(s.energy, capacity);
    assert.equal(s.progress, 0);
    assert.equal(s.time, 0);
    assert.ok(!s.flashCooldown);
  }
  {
    const { game, s, e } = test(level, () => 0.3);
    while (e.stage < 4) game.update(1 / HZ);
    game.look(-e.side);
    game.action();
    assert.equal(s.phase, 'play');
    while (s.phase === 'play') game.update(1 / HZ);
    assert.equal(s.cause, 'approach');
    assert.equal(s.phase, 'scare');
  }
  for (const [p, i] of [
    [49, 0],
    [50, 1],
    [79, 1],
    [80, 2],
    [100, 2],
  ])
    near(getApproachScale(level, p), scales[i]);
}
// Force identical input timestamps through different presentation cadences.
// Leave the threat, retreat, energy and lock simulation completely intact.
function recordedRun(level) {
  const { game, s, e, log } = test(level, seeded(20));
  const inputs = [];
  function send(step, kind, ...args) {
    inputs.push([step, kind, ...args]);
    game[kind](...args);
  }
  for (let t = 0; t < 120 * HZ && s.phase !== 'end'; t++) {
    if (s.phase === 'play') {
      if (e.stage === 3 && !e.retreat) {
        send(t, 'charge', false);
        send(t, 'look', e.side);
        assert.ok(s.energy >= 1 && !s.flashCooldown);
        send(t, 'action');
        send(t, 'look', 0);
      }
      if (!s.charging && s.lockCooldown > 0.3 && s.energy < LEVELS[level].capacity) send(t, 'charge', true);
      if (s.charging && s.lockCooldown < 0.015) send(t, 'charge', false);
      if (s.lockCooldown === 0 && circleDistance(s.target, s.needle) < LEVELS[level].window * 0.12)
        send(t, 'action');
    }
    game.update(1 / HZ);
  }
  assert.equal(s.phase, 'end');
  assert.ok(s.success);
  assert.equal(s.progress, 100);
  assert.equal(s.misses, 0);
  assert.deepEqual(
    log.filter(([id]) => id === 'pressure').map((a) => a[1]),
    [50, 80],
  );
  assert.ok(log.some(([id]) => id === 'repel'));
  assert.equal(log.filter(([id]) => id === 'win').length, 1);
  assert.equal(log.filter(([id]) => id === 'escape').length, 1);
  return { inputs, s, log };
}
for (const level of Object.keys(LEVELS)) {
  const data = recordedRun(level);
  for (const fps of [15, 24, 30, 60, 90, 120, 144, 240, 0]) {
    const { game, s, log } = test(level, seeded(20));
    const clock = timeline(game, () => assert.fail());
    let i = 0,
      now = 0,
      frame = 0;
    clock.start(now);
    while (now < 120000 && s.phase !== 'end') {
      now += fps ? 1000 / fps : [11.23, 49, 74.1, 6, 126, 8.6][frame++ % 6];
      while (i < data.inputs.length && (data.inputs[i][0] * 1000) / HZ <= now) {
        const [at, kind, ...args] = data.inputs[i++];
        clock.advance((at * 1000) / HZ);
        game[kind](...args);
      }
      clock.advance(now);
    }
    assert.deepEqual(s, data.s);
    assert.deepEqual(log, data.log);
  }
  console.log(
    'PASS',
    level,
    'escape',
    data.s.time.toFixed(3),
    'sec;',
    data.s.successes,
    'hits,',
    data.log.filter(([id]) => id === 'repel').length,
    'repels',
  );
}
