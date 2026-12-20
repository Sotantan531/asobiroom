// Rendering never changes the actual rank or the position of a stop.
import assert from 'node:assert/strict';
import { rankFor } from './life-jackpot/catalog.js';
import { rankFill, meterFrame, shutter } from './life-jackpot/reels.js';
let cases = 0,
  crossings = 0;
for (let previous = 0; previous <= 220; previous++) {
  for (let delta = 1; delta <= 20; delta++) {
    const value = previous + delta;
    const change = rankFor(previous) !== rankFor(value);
    const final = rankFill(value);
    if (change) crossings++;
    assert.equal(meterFrame(value, delta, 0), rankFill(previous));
    assert.equal(meterFrame(value, delta, Infinity), final);
    if (value >= 150) assert.equal(final, 1);
    if (change) assert.equal(meterFrame(value, delta, 180), 1);
    let last = 0;
    for (let at = 0; at <= 480; at += 4) {
      const fill = meterFrame(value, delta, at);
      assert.ok(fill >= 0 && fill <= 1);
      if (!change || value >= 150 || at !== 196) assert.ok(fill >= last - 1e-10);
      last = fill;
    }
    assert.equal(last, final);
    cases++;
  }
}
// Input is displacement since the previous paint. Never look beyond
// that actual arc, even with sparse paints or a direction reversal.
let checks = 0;
for (const ms of [0, 2, 4, 6, 8.33, 10, 12, 16.67, 22, 31, 60, 100, Infinity])
  for (let rate = -500; rate <= 500; rate++) {
    const distance = (rate * ms) / 1000;
    const smudge = shutter(distance, ms);
    assert.ok(Number.isFinite(smudge));
    if (!rate || ms < 2 || ms > 90) assert.equal(smudge, 0);
    else {
      assert.ok(Math.abs(smudge) <= Math.min(Math.abs(distance), 0.27));
      assert.ok(!smudge || Math.sign(smudge) === Math.sign(distance));
    }
    checks++;
  }
console.log('PASS', cases, 'awards,', crossings, 'promotions,', checks, 'exposures');
