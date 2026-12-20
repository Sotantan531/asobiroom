// Exercise the actual stop planner without GPU load or a real-time clock.
import assert from 'node:assert/strict';
import { cellAt, crossedCells } from './life-jackpot/sweep.js';
import { keysFor, lifeScore } from './life-jackpot/song.js';
import { schedule } from './life-jackpot/spins.js';

globalThis.matchMedia = () => ({ matches: false });
const cabinet = { dataset: {}, getContext: () => ({}) };
globalThis.document = { getElementById: () => cabinet };
const { playRoll } = await import('./life-jackpot/perform.js');
const quiet = () => {};
const audio = new Proxy({}, { get: () => quiet });
const center = (i) => [0.5 + (i % 3), 0.5 + Math.floor(i / 3)];
let swept = 0,
  spins = 0,
  samples = 0;
const six = [0, 1, 2, 3, 4, 5];
for (const a of six) {
  assert.equal(cellAt(center(a)), a);
  for (const b of six) {
    const cells = crossedCells(center(a), center(b));
    assert.deepEqual(
      cells,
      a === b
        ? []
        : Math.abs((a % 3) - (b % 3)) === 2
          ? a < 3 === b < 3
            ? [a, (a + b) / 2, b]
            : [a, a < 3 ? 1 : 4, b < 3 ? 1 : 4, b]
          : [a, b],
    );
    swept++;
  }
}
assert.deepEqual(crossedCells([3.2, 0.2], [-1, 0.2]), [2, 1, 0]);
assert.deepEqual(crossedCells([-5, 1], [5, 1]), []);
assert.deepEqual(crossedCells([0.9, -1], [0.9, 4]), [0, 3]);
for (const lead of six) {
  const log = Array.from({ length: 12 }, () => ({ v: six.map((i) => (i === lead ? 10 : 1)) }));
  const music = lifeScore(log);
  for (let i = 0; i < 12; i++) assert.equal(music.ticks[music.starts[i]].pitch, keysFor(i)[lead]);
}
function* arrangements(values, chosen = []) {
  if (!values.length) yield chosen;
  for (const v of values)
    yield* arrangements(
      values.filter((i) => i !== v),
      [...chosen, v],
    );
}
function run(requests, dt, mode) {
  const positions = [7, 19, 18, 0, 11, 2];
  const locked = six.map(() => false);
  const draw = {
    pending: [13, 7, 4, 18, 20, 3],
    styles: ['reverse', 'normal', 'normal', 'revival', 'cutin', 'normal'],
    revivalCounts: [0, 0, 0, 4, 0, 0],
    feverHits: ['F', '', 'V', 'E', 'R'],
    carried: false,
    feverActive: false,
    globalFreeze: false,
    cuePlan: null,
  };
  const original = JSON.stringify(draw);
  const fast = mode === 'partial',
    reduced = mode === 'still';
  const { order } = schedule(draw, fast);
  let next = null,
    at = 0,
    done = false,
    clicked = 0,
    frame = 0;
  const waits = [],
    landed = [],
    wanted = [];
  const clock = {
    performance: { now: () => at },
    requestAnimationFrame(f) {
      next = f;
      return 1;
    },
    cancelAnimationFrame() {
      next = null;
    },
  };
  const controls = playRoll({
    clock,
    draw,
    rate: 1.82,
    fast,
    reduced,
    positions,
    locked,
    audio,
    fx: { burst: quiet },
    onFever: quiet,
    onCue: quiet,
    focus: quiet,
    report: quiet,
    reels: {
      setFeverSlot: quiet,
      paintFever: quiet,
      draw: quiet,
      engage: quiet,
      stop: quiet,
      feverDrums: [0, 0, 0, 0, 0],
    },
    onLand(i, v) {
      assert.equal(v, draw.pending[i]);
      assert.equal(locked[i], true);
      assert(!landed.includes(i));
      if (!wanted.includes(i)) wanted.push(i);
      landed.push(i);
      waits.push(at);
    },
    onFinish() {
      assert(!done);
      done = true;
    },
  });
  const count = mode === 'partial' ? 3 : 6;
  const gap = mode === 'one' ? 96 : mode === 'mixed' ? 54 : 0;
  const start = mode === 'partial' ? 366 : 26;
  while (!done && at < 12000) {
    const old = positions.slice();
    at += dt[frame++ % dt.length];
    while (clicked < count && at >= start + clicked * gap) {
      const generic = mode === 'mixed' && clicked % 2;
      const target = generic ? order.find((i) => !wanted.includes(i)) : requests[clicked];
      const ok = controls.brake(generic ? -1 : target);
      if (!wanted.includes(target)) {
        assert(ok);
        wanted.push(target);
      } else assert(!ok);
      assert.equal(controls.brake(target), false);
      clicked++;
    }
    if (mode === 'cancel' && at > 210) controls.skip();
    assert(next);
    const tick = next;
    next = null;
    tick(at);
    for (const i of six) {
      if (locked[i]) assert.equal(positions[i], draw.pending[i] - 1);
      else {
        assert((positions[i] - old[i]) * (draw.styles[i] === 'reverse' ? -1 : 1) >= -1e-8);
        samples++;
      }
    }
  }
  assert(done);
  assert(!next);
  assert.equal(landed.length, 6);
  if (mode !== 'cancel') {
    assert.deepEqual(landed, wanted);
    if (['one', 'burst', 'still'].includes(mode)) assert.deepEqual(landed, requests);
    for (let k = 1; k < 6; k++) assert(waits[k] > waits[k - 1]);
  }
  assert.equal(JSON.stringify(draw), original);
  spins++;
}
for (const keys of arrangements(six)) {
  run(keys, [1000 / 120], 'burst');
  run(keys, [1000 / 30], 'one');
  run(keys, [1000 / 15], 'partial');
  run(keys, [41, 12, 7, 51, 16], 'mixed');
  run(keys, [32, 10, 30, 70, 25], 'cancel');
  run(keys, [17], 'still');
}
console.log(
  'PASS',
  swept,
  'strokes, 72 melody starts, 720 permutations,',
  spins,
  'spins,',
  samples,
  'positions, no duplicate award',
);
