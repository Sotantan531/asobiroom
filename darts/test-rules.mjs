// node darts/test-rules.mjs
// The game is loaded as classic scripts. Give it inert paint, timers and
// storage so we can exercise its actual scoring path without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
const skip = () => {};
const nodes = new Map();
function element(id) {
  if (!nodes.has(id))
    nodes.set(id, {
      style: { setProperty: skip },
      classList: { toggle: skip, add: skip, remove: skip },
      dataset: {},
      children: [],
      setAttribute: skip,
      addEventListener: skip,
      closest: () => element('root'),
      querySelectorAll: () => [],
      insertAdjacentHTML: skip,
      remove: skip,
      getContext: () => ({ save: skip, resetTransform: skip, clearRect: skip, restore: skip }),
    });
  return nodes.get(id);
}
const context = createContext({
  window: { addEventListener: skip },
  document: {
    addEventListener: skip,
    getElementById: element,
    body: element('body'),
    documentElement: element('html'),
    querySelectorAll: () => [],
  },
  matchMedia: () => ({ matches: true }),
  addEventListener: skip,
  requestAnimationFrame: skip,
  cancelAnimationFrame: skip,
  ResizeObserver: class {
    observe() {}
  },
  setTimeout: () => 1,
  clearTimeout: skip,
  crypto,
  performance,
  assert,
});
for (const name of [
  'party',
  'board',
  'workshop',
  'rival',
  'flight',
  'modes',
  'ranking',
  'arena',
  'sound',
  'game',
]) {
  runInContext(readFileSync(new URL('./' + name + '.js', import.meta.url), 'utf8'), context, {
    filename: name + '.js',
  });
}
runInContext('(' + tests.toString() + ')()', context);
console.log('Darts — 22 modes, sectors, out rules, scoring, party, medals, input timing and flight passed');
function tests() {
  const start = (entry, opponent = 'local', out = 'open', bull = 'fat') => {
    rules = { entry, opponent, out, bull, bonus: [0, 0] };
    reset();
  };
  const fire = (n = 25, m = 2) => play(...targetCenter(n, m));
  assert.equal(Object.keys(names).length, 22);
  for (const entry of Object.keys(names)) {
    start(entry);
    assert.equal(cap(), is01() ? (+mode >= 701 ? 20 : 15) : cricket() || mode === 'balloon' ? 20 : 8);
    assert.equal(player, 0);
    assert.equal(round, 1);
    fire(20, 3);
    if (mode !== 'balloon') {
      fire(20, 1);
      fire(4, 2);
    }
    assert(busy && waiting);
    assert(finishPause());
    assert.equal(player, 1);
    assert.equal(round, 1);
    assert(!finishPause());
  }
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    for (const [key, lo, hi, m] of bands) {
      for (const frac of [-0.499, 0, 0.499]) {
        const h = hit(...polar((lo + hi) / 2, (i + frac) * rad));
        assert.equal(h.key, key + n);
        assert.equal(h.v, n * m);
      }
    }
  }
  assert.equal(hit(0, -170).key, 'D20');
  assert.equal(hit(0, -170.01).label, 'MISS');
  assert.equal(hit(0, boardSize.innerBull).key, 'SB');
  assert.equal(hit(0, boardSize.bull).key, 'I3');
  for (const kind of ['open', 'double', 'master']) {
    for (const bull of ['fat', 'split']) {
      start('501', 'local', kind, bull);
      assert.equal(pointsOf(hit(9, 0)), bull === 'fat' ? 50 : 25);
      assert.equal(finishes(hit(9, 0)), kind !== 'double');
      assert.equal(finishes(hit(0, -100)), kind !== 'double');
      assert.equal(finishes(hit(0, -132)), kind === 'open');
      // Independent reachable totals: start with every legal finishing
      // dart, prepend 0-2 ordinary hits, compare all possible checkouts.
      const hs = [hit(0, 0), hit(10, 0), ...nums.flatMap((n) => [1, 2, 3].map((m) => hit(...targetCenter(n, m))))];
      let totals = new Set(hs.filter(finishes).map(pointsOf));
      for (let count = 1; count <= 3; count++) {
        for (let total = 1; total <= 181; total++) {
          const path = checkoutRoute(total, count);
          assert.equal(!!path.length, totals.has(total));
          if (path.length) {
            assert(path.length <= count && finishes(path.at(-1)));
            assert.equal(
              path.reduce((n, h) => n + pointsOf(h), 0),
              total,
            );
          }
        }
        totals = new Set([...totals, ...[...totals].flatMap((a) => hs.map((h) => a + pointsOf(h)))]);
      }
    }
  }
  start('301', 'local', 'double', 'split');
  fire(20, 3);
  fire(20, 3);
  fire(20, 3);
  assert.equal(impacts[2].award, 'TON 80');
  finishPause();
  fire();
  fire();
  fire();
  assert.equal(impacts[5].award, 'THREE IN THE BLACK');
  finishPause();
  fire(20, 3);
  fire(20, 3);
  assert.equal(scores[0], 121);
  assert(darts.at(-1).bust);
  for (const kind of ['cr', 'cut']) {
    start(kind);
    fire(20, 3);
    fire(19, 3);
    fire(18, 3);
    assert.equal(impacts[2].award, 'WHITE HORSE');
    finishPause();
    fire(17, 3);
    fire(17, 1);
    assert.equal(scores[kind === 'cut' ? 0 : 1], 17);
  }
  start('cc');
  fire(19, 3);
  fire(20, 3);
  assert.equal(scores[0], 60);
  start('center');
  fire();
  play(9, 0);
  play(0, 171);
  assert.equal(scores[0], 1100);
  start('eagle');
  fire();
  play(9, 0);
  fire(20, 3);
  assert.equal(scores[0], 75);
  start('multi');
  fire(20, 3);
  fire(20, 3);
  fire(20, 3);
  assert.equal(scores[0], 360);
  start('jack');
  fire(20, 3);
  assert.equal(pot, 70);
  fire();
  assert.equal(scores[0], 130);
  assert.equal(pot, 50);
  start('exact');
  party.goals[0] = 100;
  fire();
  fire(20, 2);
  fire(10, 1);
  assert.equal(scores[0], 150);
  start('treasure');
  party.maps[0] = { 1: 'gold', 2: 'steal', 3: 'trap' };
  scores[1] = 40;
  fire(1, 1);
  fire(2, 1);
  fire(3, 1);
  assert.deepEqual(scores, [70, 10]);
  start('territory');
  fire(7, 3);
  fire(7, 2);
  fire(11, 2);
  finishPause();
  fire(7, 2);
  assert.equal(party.owners[7].shield, 1);
  fire(7, 1);
  assert.deepEqual(scores, [11, 7]);
  start('balloon');
  party.pressure = party.limit - 14;
  play(0, 200);
  assert(party.popped);
  assert.deepEqual(scores, [0, 0]);
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 40, x: 80, y: 0 },
    { t: 110, x: 150, y: 140 },
  ];
  assert.deepEqual(releaseSpeed(samples), [110 / 90, 140 / 90]);
  assert.deepEqual(releaseSpeed([...samples, { ...samples.at(-1), t: 220 }]), [0, 0]);
  assert.deepEqual(
    releaseSpeed([
      { x: 0, y: 0, t: 0 },
      { x: 16, y: 0, t: 5 },
    ]),
    [0.5, 0],
  );
  let previous = -Infinity;
  for (let weight = 14; weight <= 26; weight++) {
    kit.weight = weight;
    const start = hold({ x: -11, y: 62 });
    swipeFlight(start, 0.5, -1.6);
    const { seconds, velocity, last } = flight;
    const f = (6200 + (3100 * Math.hypot(0.5, 1.6)) / (Math.hypot(0.5, 1.6) + 1.2)) * Math.sqrt(20 / weight);
    assert(Math.abs(velocity[2] - f) < 1e-8);
    assert(Math.abs(last.pos[2] - 2400) < 1e-8);
    assert(seconds > previous);
    previous = seconds;
    const steer = 370 / (1 + Math.hypot(0.5, 1.6) / 3.5);
    const y = (start[1] * 2400) / start[2] + seconds * (-1.6 * steer - 759 + 3300 * seconds);
    assert(Math.abs(last.pos[1] - y) < 1e-8);
    for (const hz of [30, 60, 90, 120]) {
      const frames = Math.ceil(seconds * hz);
      const p = atTime(flight, Math.min(frames / hz, seconds));
      assert.deepEqual(p, last);
    }
  }
}
