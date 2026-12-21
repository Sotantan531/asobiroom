// Pure travel checks on either side of animation joins. Also run
// test-life-motion for the real scheduler and test-life-sweep for input.
import assert from 'node:assert/strict';
import { spinPlan, drumAt, brakePlan, segment } from './life-jackpot/drums.js';

const show = (n) => 1 + (((n % 20) + 20) % 20);
const joins = (plan, time) => {
  const dt = 0.001;
  const here = drumAt(plan, time);
  const before = (here - drumAt(plan, time - dt)) / dt;
  const after = (drumAt(plan, time + dt) - here) / dt;
  assert(Math.abs(before - after) < 0.00001, 'change of speed at handoff');
};
const modes = [
  ['normal', 1, 1150],
  ['normal', 1, 140, true],
  ['normal', 1, 29800],
  ['reverse', 1, 4080],
  ['global', 1, 2400],
  ['cutin', 1, 3250],
  ...[1, 2, 3, 4].map((n) => ['revival', n, 4000 + (n - 1) * 280]),
];
let drums = 0,
  brakes = 0,
  restarts = 0;
for (let i = 0; i < 6; i++) {
  for (const rate of [0.5, 1, 1.46, 1.82, 2, 4]) {
    for (let origin = 0; origin < 20; origin++) {
      for (const [style, steps, run, fast = false] of modes) {
        const start = fast ? 440 : 3850;
        const stop = start + run;
        const ref = spinPlan(i, origin, 1, style, steps, start, stop, rate, fast);
        for (let value = 1; value <= 20; value++) {
          const p = spinPlan(i, origin, value, style, steps, start, stop, rate, fast);
          assert.equal(drumAt(p, 0), origin);
          // Initial travel is independent of the hidden value.
          assert.equal(p.from, ref.from);
          assert.equal(show(p.target), value);
          assert.equal(drumAt(p, stop), p.target);
          assert.equal(drumAt(p, stop + 100), p.target);
          // No cubic overshoot in the body, even if the hidden symbol
          // and the current symbol are the same.
          assert((p.edge - p.from) * p.dir > 0);
          assert(Math.abs(p.a) + Math.abs(p.b) <= 3 * Math.abs(p.edge - p.from));
          joins(p, start);
          joins(p, start + p.run);
          if (style === 'revival') {
            assert.equal(drumAt(p, stop - 0.6 * p.tail), p.target - steps);
            for (let k = 0; k < steps; k++) {
              const hold = 0.53 + (0.47 * (k + 0.9)) / steps;
              assert.equal(drumAt(p, stop - p.tail * (1 - hold)), p.target - steps + k + 1);
              restarts++;
            }
          }
          let last = origin;
          for (let j = 1; j < 44; j++) {
            const current = drumAt(p, (j * stop) / 43);
            assert((current - last) * p.dir >= -1e-8);
            last = current;
          }
          const from = drumAt(p, start + p.run * 0.47);
          for (const length of [82, 134, 1060]) {
            const { to, slope } = brakePlan(from, value, p.dir, 0.035, length, 3);
            assert.equal(show(to), value);
            assert.equal(segment(from, to, 0, slope), from);
            assert(Math.abs(segment(from, to, 1, slope) - to) < 1e-9);
            assert((to - from) * p.dir > 0 && slope * p.dir >= 0 && Math.abs(slope) <= 3 * Math.abs(to - from));
            brakes++;
          }
          drums++;
        }
      }
    }
  }
}
console.log(
  'PASS',
  drums,
  'drum paths,',
  brakes,
  'manual brakes,',
  restarts,
  'revival steps; continuous speed and exact faces',
);
