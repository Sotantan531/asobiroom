import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICE, Sinking, WAVES } from '../../src/mini/volcano/sim/sinking';
import { Furnace, HEATS, LIMIT, REVEAL } from '../../src/mini/volcano/sim/furnace';
import { Lift, SHAFTS, trace } from '../../src/mini/volcano/sim/lift';
import { action, idle, axis } from '../../src/mini/volcano/sim/base';

test('Stones show a unique safe choice per wave, then hide it until landing', () => {
  const s = new Sinking(21);
  const seen = new Set<number>();
  let correct = -1;
  while (!s.done) {
    if (s.phase === 'rise') {
      seen.clear();
      correct = -1;
    }
    for (let j = 0; j < s.wave.count; j++) if (s.moving(j)) seen.add(j);
    if (s.phase === 'choose' && correct < 0) {
      const safe = s.wave.clues.map((_c, k) => k).filter((k) => !seen.has(k));
      assert.deepEqual(safe, [s.wave.safe]);
      correct = safe[0];
    }
    const p = s.people[0],
      gap = correct - p.choice;
    const click = !p.locked && correct >= 0 && !gap;
    const choose = s.phase === 'choose' && s.age - s.wave.select < CHOICE;
    s.tick([choose ? axis(s.frame % 2 ? Math.sign(gap) : 0, 0, click) : idle, idle, idle, idle], 2);
  }
  assert.equal(s.people[0].hits, WAVES);
  assert.equal(s.scores[1], 0);
});

test('Furnace measures from each independent press, without score or sound leaks before reveal', () => {
  const s = new Furnace(40);
  let seen = 0;
  while (!s.done) {
    const locked = s.reveal;
    const t = s.age + 1;
    const play = (n: number) => (!locked && t >= n && t < n + s.target ? action() : idle);
    s.tick([play(5), play(51), play(18), t < 93 ? action() : idle], 0);
    if (!locked && s.reveal) {
      seen++;
      for (const i of [0, 1, 2]) {
        const p = s.people[i];
        assert.equal(p.measured, s.target);
        assert.equal(p.reward, 600);
      }
    }
    if (!s.reveal) {
      assert.equal(s.scores[0], seen * 600);
      assert.ok(s.effects.every((e) => e.time < s.begin / 60));
    }
  }
  assert.equal(seen, HEATS);
});

test('45 timing stays private until each fixed release even if all keys were already released', () => {
  const s = new Furnace(40, [1, 2]);
  const hidden = new Furnace(40, [1, 2]);
  assert.equal(s.privateFrom, 0);
  const cycle = LIMIT + REVEAL;
  for (let n = 0; n < HEATS * cycle; n++) {
    const held = n % cycle < 20 ? action() : idle;
    s.tick([idle, held, held, idle], 1);
    hidden.tick([idle, idle, idle, idle], 1);
    const offset = n + 1 - s.round * cycle;
    const from = offset >= LIMIT ? -1 : s.round * cycle;
    assert.equal(s.privateFrom, from);
    assert.equal(hidden.privateFrom, from);
    assert.equal(s.reveal, hidden.reveal);
    assert.equal(s.done, hidden.done);
    if (n + 1 === 720) assert.equal(s.privateFrom, 550);
    if (offset < LIMIT) {
      assert.ok(s.people.every((p) => p.start === 0 && p.stop === 0 && p.measured === 0));
      if (offset > 20) assert.ok(s.ownTimer(1).stop);
      if (s.round === 0) {
        assert.deepEqual(s.people, hidden.people);
        assert.deepEqual(s.order, hidden.order);
        assert.deepEqual(s.scores, hidden.scores);
      }
    } else {
      assert.equal(s.people[1].measured, 20);
      assert.equal(hidden.people[1].measured, 0);
    }
  }
  assert.equal(s.privateFrom, -1);
  assert.ok(s.done);
});

test('Cables from the lock form a permutation and following the correct strand raises every lift', () => {
  const s = new Lift(82);
  while (!s.done) {
    const w = s.puzzle,
      origins = Array.from({ length: w.count }, (_, i) => i);
    const route = origins.map((i) => trace(i, w.swaps));
    const correct = route[w.top];
    assert.equal(w.answer, correct);
    assert.deepEqual([...route].sort(), origins);
    const gap = correct - s.people[0].choice;
    const u = s.reveal ? idle : axis(s.frame % 2 ? Math.sign(gap) : 0, 0, !gap && !s.people[0].hold);
    s.tick([u, idle, idle, idle], 0);
  }
  assert.equal(s.people[0].level, SHAFTS);
  assert.equal(s.people[1].falls, SHAFTS);
});
