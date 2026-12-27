// node --test ops/next/asobi-island/test-post.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chart, flight, tick, target, modes, jst, grade, shadow } from './post/flight.mjs';
import { journal, dispatchEvent, orderOfDay } from './post/postbook.mjs';
import { satchel, spots, districts, slips } from './post/walk.mjs';

const fixtures = Array.from({ length: 70 }, (_, i) => ({
  id: i + 1,
  area: i < 17 || (i >= 50 && i < 57) ? 0 : i < 34 || (i >= 57 && i < 64) ? 1 : 2,
}));
const store = new Map();
const io = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const scope = 'island.local.';
const history = () => journal(io, scope, (id) => (id === 9 ? { score: 31, wins: 1 } : null));
function pilot(route, style, bias = 0, step = 10) {
  const run = flight(route);
  let stick = {};
  const drive = (v) => (Math.abs(v) < 0.23 ? 0 : Math.sign(v));
  while (!run.done) {
    assert(run.tick < 3600);
    const aim = target(run);
    if (aim && run.tick % step === 0) {
      stick = {
        x: drive((aim.x - run.x + bias) * 1.15 - run.vx * 0.17),
        y: -drive((aim.y - run.y) * 1.31 - run.vy * 0.17),
        a: style === 'boost',
        b: style === 'brake',
      };
    }
    tick(run, style === 'zero' ? {} : stick, style === 'alone' || style === 'zero' ? {} : stick);
  }
  return run;
}

test('static charts and JST day rollovers are deterministic for all regions', () => {
  const zero = Date.parse('2026-10-13T14:59:59.999Z');
  assert.equal(jst(zero) + 1, jst(zero + 1));
  for (let area = 0; area < 3; area++) {
    const n = fixtures.filter((g) => g.area === area).length;
    const cards = Array.from({ length: n }, (_, i) => orderOfDay(fixtures, area, jst(zero) + i).id);
    assert.equal(new Set(cards).size, n);
    assert(cards.every((id) => fixtures[id - 1].area === area));
    for (const mode of modes) {
      assert.deepEqual(chart(area, mode, jst(zero)), chart(area, mode, jst(zero)));
      assert.equal(
        chart(area, mode, jst(zero)).seed === chart(area, mode, jst(zero + 1)).seed,
        mode !== 'today',
      );
    }
  }
  assert.throws(() => chart(-1), RangeError);
  assert.throws(() => chart(2, 'ghost'), RangeError);
});
test('routes are playable using only discrete keys, require control input and never change after finish', () => {
  for (let area = 0; area < 3; area++)
    for (const mode of modes)
      for (let d = 0; d < (mode === 'today' ? 75 : 1); d++) {
        const route = chart(area, mode, 20510 + d);
        const neutral = pilot(route, 'zero');
        assert(!grade(neutral).clear);
        if (mode === 'pair') assert(!grade(pilot(route, 'alone')).clear);
        const steady = pilot(route, 'steady'),
          fast = pilot(route, 'boost'),
          slow = pilot(route, 'brake');
        assert(grade(steady).clear && grade(slow).clear && grade(fast).clear);
        assert(steady.tick < slow.tick && steady.tick > fast.tick);
        assert(grade(fast).bonus > 0);
        assert.deepEqual(steady, pilot(route, 'steady'));
        const before = JSON.stringify(steady);
        tick(steady, { a: true, x: -1 });
        assert.equal(JSON.stringify(steady), before);
        assert(steady.trace.length <= 1353);
        const point = shadow(steady.trace, steady.tick + 8);
        assert(Math.abs(point.at - route.length) < 0.02 && Math.abs(point.x - steady.x) < 0.011);
        assert.deepEqual(shadow(steady.trace, steady.tick, steady.tick), point);
        assert.deepEqual(shadow(steady.trace, steady.tick + 7, steady.tick), point);
        assert(
          steady.perfect <= steady.hits && steady.hits <= steady.gate && steady.gate === route.gates.length,
        );
      }
});
test('new flight ledger retains the best ribbon, compact replay and permanent stamps', () => {
  store.clear();
  const log = history();
  for (let area = 0; area < 3; area++)
    for (const mode of modes) {
      const route = chart(area, mode, 20614);
      const run = pilot(route, 'steady');
      assert(!log.best(route));
      assert(!log.deliver(pilot(route, 'zero')));
      assert(log.deliver(run));
      assert(!log.deliver(run));
      assert.equal(log.best(route).score, grade(run).score);
      assert.deepEqual(log.best(route).trace, run.trace);
      if (mode === 'today') {
        const tomorrow = chart(area, mode, 20615);
        assert.equal(log.best(tomorrow), null);
        assert(log.deliver(pilot(tomorrow, 'boost')));
        assert(!log.deliver(run));
      }
    }
  const fresh = history();
  assert.equal(fresh.progress(1, fixtures, 20616).daily, null);
  assert.equal(fresh.progress(1, fixtures, 20616).trips, 4);
  assert([...store].every(([k, v]) => k.startsWith(scope + 'airmail.v1.') && v.length < 8100));
  assert.equal(fresh.progress(0, fixtures).stamps, 1);
  assert.equal(fresh.game(9).won, true);
  assert.equal(fresh.game(9).joint, false);
  assert.equal(fresh.game(9).day, 0);
});
test('a faster delivery can set a record without replacing a better medal', () => {
  const route = chart(0, 'shore');
  const clean = pilot(route, 'steady', 0.7),
    rush = pilot(route, 'boost', 0.75);
  assert.equal(grade(clean).stars, 3);
  assert.equal(grade(rush).stars, 2);
  assert(grade(rush).score > grade(clean).score);
  store.clear();
  const log = history();
  assert(log.deliver(clean));
  assert(log.deliver(rush));
  assert(!log.deliver(clean));
  assert.equal(log.best(route).score, grade(rush).score);
  assert.equal(log.progress(0, fixtures).stars[0], 3);
});
test('steady keyboard steering at 333 ms intervals clears the daily routes', () => {
  for (let area = 0; area < 3; area++)
    for (let n = 0; n < 50; n++) {
      const route = chart(area, 'today', 20522 + n);
      assert(grade(pilot(route, 'steady', 0, 20)).clear);
    }
});
test('a real podium is necessary, spectators, practice, restoration, replay and the debug panel do not count', () => {
  const state = {
    players: [0, 1, 2, 3].map((i) => ({ human: i !== 1 })),
    challenge: { id: 56, teams: false, players: [0, 1, 3] },
    stage: { type: 'podium', order: [0, 3, 1] },
  };
  const evt = { state, online: false, official: true, before: 'play' };
  assert.deepEqual(dispatchEvent(evt), { id: 56, won: true, joint: true, pair: true, remote: false });
  for (const skip of [
    { official: false },
    { demo: true },
    { before: 'podium' },
    { practice: true },
    { playback: true },
    { reload: true },
  ]) {
    assert.equal(dispatchEvent({ ...evt, ...skip }), null);
  }
  const live = { ...evt, online: true, self: 3, live: [0, 2, 3], official: false };
  assert.equal(dispatchEvent({ ...live, self: 2 }), null);
  assert.deepEqual(dispatchEvent(live), { id: 56, won: false, joint: true, pair: true, remote: true });
  assert.deepEqual(dispatchEvent({ ...live, live: [3] }), {
    id: 56,
    won: false,
    joint: false,
    pair: false,
    remote: true,
  });
  state.challenge.teams = true;
  assert.deepEqual(dispatchEvent(live), { id: 56, won: false, joint: true, pair: false, remote: true });
});
test('all 70 competition stamps merge without duplicate credit or old-save writes', () => {
  store.clear();
  const prior = scope + 'resume';
  store.set(prior, 'original game save');
  const log = history();
  for (let area = 0; area < 3; area++)
    for (const mode of modes) log.deliver(pilot(chart(area, mode, 20615), 'steady'));
  for (const game of fixtures) {
    const stamp = { id: game.id, won: true, joint: true, pair: true, remote: true };
    assert(log.stamp(stamp, 20615));
    assert(!log.stamp(stamp, 20615));
    assert(!log.stamp({ ...stamp, joint: false, pair: false, remote: false }, 20614));
  }
  for (let area = 0; area < 3; area++) {
    const d = log.progress(area, fixtures, 20615);
    const n = fixtures.filter((g) => g.area === area).length;
    assert(d.stamps === n && d.joint === n && d.pair === n && d.posted && d.level === 4);
    assert(!log.progress(area, fixtures, 20616).posted);
  }
  assert.equal(store.get(prior), 'original game save');
  assert(store.size <= 95);
});
test('corrupt entries, quotas and disabled storage do not erase data or block play', () => {
  store.clear();
  const key = scope + 'airmail.v1.route.0.gust';
  const malformed = '{"v":99,"data":"future"}';
  store.set(key, malformed);
  const run = pilot(chart(0, 'gust'), 'steady');
  for (const access of [
    io,
    {
      getItem() {
        throw Error('denied');
      },
    },
    {
      getItem: () => null,
      setItem() {
        throw Error('full');
      },
    },
  ]) {
    const log = journal(access, scope, () => null);
    assert.equal(log.best(run.route), null);
    assert(log.deliver(run));
    assert(log.temporary);
    assert.equal(log.best(run.route).score, grade(run).score);
    assert.equal(store.get(key), malformed);
  }
});
test('the 27 riddles have three distinct choices and exactly one solution on the district walk', () => {
  store.clear();
  const bag = satchel(io, scope);
  const done = new Set();
  for (const [area, [a, b]] of districts.entries()) {
    assert.deepEqual(bag.list(area), Array(9).fill(false));
    for (let i = 0; i < slips[area].length; i++) {
      const clue = spots(area, i);
      assert(!done.has(clue.tile));
      done.add(clue.tile);
      assert.equal(new Set(clue.choices).size, 3);
      assert(clue.choices.includes(clue.tile) && clue.choices.every((t) => t >= a && t <= b));
      assert(clue.name && clue.clue && clue.reply);
      for (let n = a; n <= b; n++) if (n !== clue.tile) assert(!bag.give(area, i, n));
      assert(bag.give(area, i, clue.tile));
      assert(!bag.give(area, i, clue.tile));
    }
    assert.deepEqual(satchel(io, scope).list(area), Array(9).fill(true));
  }
  assert.equal(done.size, 27);
  assert.equal(store.size, 27);
  assert.throws(() => spots(3, 0));
  assert.throws(() => spots(0, 9));
  assert.throws(() => spots(0, '0'));
  const k = scope + 'airmail.v1.stroll.0.7';
  store.set(k, 'future');
  const local = satchel(io, scope);
  assert(local.give(0, 0, 7));
  assert(!local.give(0, 0, 7));
  assert(local.temporary && local.list(0)[0]);
  assert.equal(store.get(k), 'future');
});
