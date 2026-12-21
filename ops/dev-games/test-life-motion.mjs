// Test the game's actual reel clock independently of the browser's measured frame rate.
import assert from 'node:assert/strict';
globalThis.matchMedia = () => ({ matches: false });
const cabinet = { dataset: {}, getContext: () => ({}), getBoundingClientRect: () => ({ width: 0, height: 0 }) };
globalThis.document = { getElementById: () => cabinet };
const { playRoll } = await import('./life-jackpot/perform.js');
const silent = () => {},
  audio = new Proxy({}, { get: () => silent });
const repeat = (n, t) => Array(n).fill(t);
let samples = 0,
  holds = 0,
  spins = 0;
function check(rate, dt, style, skip, manual, fast, bonus) {
  const pending = [3, 15, 12, 11, 18, 14];
  // A long FEVER announcement can already take the normal drum past 13 → 3 twice.
  const positions = [bonus === 'entry' ? 12 : 0, 19, 11, 18, 10, 2],
    locked = repeat(6, false);
  const styles = ['normal', style, 'normal', 'reverse', 'revival', 'cutin'];
  const draw = {
    carried: bonus === 'carried',
    feverHits: bonus === 'normal' ? repeat(5, '') : ['F', 'E', 'V', 'E', bonus === 'reach' ? '' : 'R'],
    feverActive: bonus === 'entry' || bonus === 'carried',
    feverNext: false,
    globalFreeze: false,
    pending,
    styles,
    revivalCounts: [1, 4, 1, 2, 3, 3],
    cuePlan: null,
  };
  const did = [],
    seen = [];
  let elapsed = 0,
    queued = null,
    done = false;
  const clock = {
    performance: { now: () => elapsed },
    requestAnimationFrame: (fn) => {
      queued = fn;
      return 1;
    },
    cancelAnimationFrame: () => (queued = null),
  };
  const reels = {
    feverDrums: repeat(5, 0),
    setFeverSlot: silent,
    paintFever: silent,
    draw: silent,
    stop: silent,
    engage: (arr) => seen.push(arr.slice()),
  };
  const controls = playRoll({
    clock,
    reels,
    draw,
    rate,
    fast,
    reduced: false,
    positions,
    locked,
    audio,
    fx: { burst: silent },
    focus: silent,
    onLand: (i, v) => {
      assert.equal(v, pending[i]);
      did.push(i);
    },
    onFever: silent,
    onCue: silent,
    report: silent,
    onFinish: () => {
      done = true;
    },
  });
  let k = 0;
  while (!done && elapsed < 60000) {
    let last = positions.slice();
    elapsed += dt === 'ragged' ? [6, 12, 34, 8, 51, 9, 16][k % 7] : dt;
    if (manual && [8, 14, 15, 16, 38, 47].includes(k)) controls.brake();
    if (skip && k === 10) controls.skip();
    assert(queued);
    const next = queued;
    queued = null;
    next(elapsed);
    for (let i = 0; i < 6; i++) {
      if (locked[i]) {
        assert.equal(positions[i], pending[i] - 1);
        continue;
      }
      let delta = (positions[i] - last[i]) * (styles[i] === 'reverse' ? -1 : 1);
      assert(
        delta >= -1e-8,
        'rewind of reel ' + i + ' by ' + delta + ' at ' + elapsed + 'ms, ' + style + ' x' + rate,
      );
      if (delta === 0 && locked.some(Boolean)) holds++;
      samples++;
    }
    k++;
  }
  assert.equal(done, true);
  assert.equal(queued, null);
  assert.deepEqual(did, [0, 1, 2, 3, 4, 5]);
  assert.equal(seen.length, 1);
  spins++;
}
for (const bonus of ['normal', 'reach', 'entry', 'carried'])
  for (const rate of [0.5, 1, 1.46, 1.82, 2, 4])
    for (const dt of [1000 / 120, 1000 / 60, 1000 / 30, 1000 / 15, 'ragged'])
      for (const style of ['reverse', 'cutin', 'revival'])
        for (const fast of [false, true])
          for (const [skip, manual] of [
            [false, false],
            [true, false],
            [false, true],
            [true, true],
          ])
            check(rate, dt, style, skip, manual, fast, bonus);
assert(holds > 0);
console.log(
  'PASS',
  spins,
  'spins,',
  samples,
  'reel steps,',
  holds,
  'stationary samples, no jumps against the intended direction',
);
