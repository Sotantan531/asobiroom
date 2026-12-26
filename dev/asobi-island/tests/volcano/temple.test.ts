import test from 'node:test';
import assert from 'node:assert/strict';
import { axis, action, idle, seats } from '../../src/mini/volcano/sim/base';
import { Dials, solve, DIALS, DETENT } from '../../src/mini/volcano/sim/dials';
import { Auction, BID, PUBLIC, WALLET, lots } from '../../src/mini/volcano/sim/auction';
import { Escape, RAIL, GLIDE, END } from '../../src/mini/volcano/sim/escape';

test('48 modular geared locks have equal exact minimum steps for each seat, all solvable using A and B', () => {
  for (let seed = 0; seed < 30; seed++) {
    const s = new Dials(seed);
    for (const row of s.trials) {
      for (const w of row) {
        const steps = solve(w, w.start);
        assert.equal(
          steps.reduce((a, b) => a + Math.abs(b), 0),
          w.minimum,
        );
        for (let i = 0; i < w.count; i++) {
          const value = w.start[i] + steps[i] + (i ? steps[i - 1] * w.signs[i - 1] : 0);
          assert.ok(value % w.size === 0);
        }
      }
    }
    const p = s.people[0],
      tick = (k = idle) => s.tick([k, idle, idle, idle], 1);
    for (let j = 0; j < DIALS; j++) {
      const w = s.lock(0);
      assert.equal(p.trial, j);
      const plan = solve(w, p.index);
      for (const [n, step] of plan.entries()) {
        if (n !== 0) {
          tick(axis(1));
          tick();
        }
        for (let k = 0; k < Math.abs(step); k++) {
          tick(action(step > 0, step < 0));
          for (let d = 0; d < DETENT; d++) tick();
        }
      }
      assert.equal(p.solved, j + 1);
      if (j < DIALS - 1) while (!s.done && p.trial === j) tick();
    }
    assert.ok(p.finished);
    assert.equal(p.turns, 18);
    assert.equal(s.order[0], 0);
  }
});

test('49 hidden bids do not change fixed clocks, public history, sound, CPU inputs or ranks before simultaneous reveal', () => {
  const a = new Auction(28),
    b = new Auction(28);
  for (let index = 0; index < BID - 1; index++) {
    const k = index === 1 ? axis(-1) : index === 3 ? action() : idle;
    a.tick([k], 3);
    b.tick([idle], 3);
    assert.equal(a.privateFrom, 0);
    assert.equal(a.age, b.age);
    assert.deepEqual(a.people, b.people);
    assert.deepEqual(a.effects, b.effects);
    assert.deepEqual(a.scores, b.scores);
    assert.deepEqual(a.order, b.order);
    for (let j = 1; j < 4; j++) {
      assert.deepEqual(a.keys[j], b.keys[j]);
      assert.deepEqual(a.hud(j), b.hud(j));
    }
  }
  assert.deepEqual(a.ownOffer(0), { amount: WALLET, confirmed: true });
  assert.deepEqual(b.ownOffer(0), { amount: 0, confirmed: false });
  a.tick([idle], 3);
  assert.ok(a.revealed);
  assert.equal(a.privateFrom, -1);
  assert.equal(a.people[0].bids[0], 18);
  assert.equal(a.people[0].score, a.jewel.value);
  assert.equal(a.people[0].wallet, 0);
  for (let t = 0; t < PUBLIC; t++) a.tick([idle], 3);
  assert.equal(a.privateFrom, BID + PUBLIC);
  assert.equal(a.round, 1);
  assert.deepEqual(a.ownOffer(0), { amount: 0, confirmed: false });
});

test('49 unconfirmed offers expire, a tied highest price awards no gem, the same clock ends every replay', () => {
  const a = new Auction(11);
  for (let r = 0; r < lots.length; r++) {
    assert.equal(a.privateFrom, r * (BID + PUBLIC));
    for (let frame = 0; frame < BID; frame++) {
      a.tick(
        [
          frame === 1 ? axis(1) : frame === 3 ? action() : idle,
          frame === 1 ? axis(1) : frame === 4 ? action() : idle,
          frame === 1 ? axis(-1) : idle,
          idle,
        ],
        1,
      );
    }
    assert.equal(a.winner, -1);
    assert.equal(a.price, 1);
    assert.equal(a.privateFrom, -1);
    assert.deepEqual(
      a.people.map((p) => p.bids[r]),
      [1, 1, 0, 0],
    );
    assert.ok(a.people.every((p) => p.wallet === WALLET));
    assert.deepEqual(a.scores, [0, 0, 0, 0]);
    for (let i = 0; i < PUBLIC; i++)
      a.tick(
        seats.map(() => idle),
        1,
      );
  }
  assert.equal(a.time, 36);
  assert.ok(a.done);
});

test('50 independent race inputs jump, brake and compensate for wind in all three legs', () => {
  const a = new Escape(412, [0, 3]),
    p = a.people[0],
    q = a.people[3];
  let running = false,
    braking = false,
    flying = false;
  while (!a.done) {
    const e = a.next(0),
      left = (e?.d ?? END) - p.d;
    const jump = e?.kind === 'crevasse' || e?.kind === 'barrel';
    const steer = e?.kind === 'star' || e?.kind === 'hoop' ? Math.max(-1, Math.min(1, (e.x - p.x) * 2.47)) : 0;
    const slow = e?.kind === 'curve' && left < 8.9;
    a.tick([axis(steer, 0, jump && left / Math.max(1, p.speed) < 0.29, slow), idle, idle, idle], 1);
    if (p.h && p.d < RAIL) running = true;
    if (p.braking && p.d >= RAIL && p.d < GLIDE) braking = true;
    if (p.d >= GLIDE && Math.abs(p.vx) > 0.31) flying = true;
  }
  assert.ok(running && braking && flying);
  assert.ok(p.tokens >= 9);
  assert.equal(p.faults, 0);
  assert.ok(q.faults > 5);
  assert.equal(p.d, END);
  assert.equal(a.order[0], 0);
  assert.equal(a.hud(0).progress, 1);
});
