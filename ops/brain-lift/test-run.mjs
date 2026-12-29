// Pure simulated clock, in milliseconds. No DOM, timer mocks or test hooks
// in the production state machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Deck, LIMIT, ROOF, Run, STEP, order, path, tier, travel } from '../../brain-lift/run.js';

const near = (x, y, tolerance = 1e-7) => assert(Math.abs(x - y) <= tolerance, x + ' vs ' + y);
function start(options = {}) {
  let id = 0;
  const run = new Run({ mode: 'solo', seconds: 5, ...options }, { next: () => ({ q: { id: ++id } }) });
  run.deal(0);
  run.arm(0);
  return run;
}

function settle(run) {
  const now = run.move.start + run.move.duration * 1000 + .01;
  run.tick(now);
  if (run.state === 'QUESTION') run.arm(now);
  return now;
}

function answer(run, correct, delay = 300) {
  assert.equal(run.state, 'QUESTION');
  const stamp = run.opened + delay;
  assert(run.submit(correct, stamp));
  assert.equal(run.state, correct ? 'CORRECT' : 'WRONG');
  assert.equal(run.submit(!correct, stamp), false);
  return stamp;
}

function climb(run, n) {
  for (let i = 0; i < n; i++) {
    answer(run, true);
    settle(run);
  }
}

test('countdown and rendering do not consume the first 5 or 60 seconds', () => {
  assert.equal(LIMIT, 60000);
  assert.equal(STEP, 4.5);
  assert.equal(ROOF, 11);
  const run = new Run({ mode: 'solo', seconds: 5 }, { next: () => ({ q: {} }) });
  assert.equal(run.state, 'READY');
  run.countdown(100);
  run.tick(2049);
  assert.equal(run.state, 'COUNTDOWN');
  run.tick(2050);
  assert.equal(run.state, 'QUESTION');
  assert.equal(run.submit(true, 2150), false);
  run.tick(105000);
  assert.equal(run.left(105000), LIMIT);
  run.arm(105500);
  run.arm(106500);
  assert.equal(run.opened, 105500);
  assert.equal(run.started, 105500);
  assert.equal(run.submit(false, 105499), false);
  assert.equal(run.submit(true, 110501), false);
  run.tick(110520);
  assert(run.submit(true, 110500));
  assert.equal(run.history.length, 1);
  assert.equal(run.totalMs, 5000);
  const next = settle(run);
  assert.equal(run.state, 'QUESTION');
  near(run.opened, next);
  near(run.left(next), LIMIT - 5000 - 2200.01);
});

test('default ascent departs at 180 ms, arrives at 1200 and hands off at 2200', () => {
  for (const options of [{}, { fast: false }]) {
    const run = start(options);
    const first = run.card;
    const t = answer(run, true);
    const m = run.move;
    const frame = offset => run.frame(t + offset);
    assert.equal(m.motion, 'rise');
    near(m.depart, .18);
    near(m.enter, 1);
    near(m.stop, 1.2);
    near(m.open, 2.02);
    near(m.duration, 2.2);
    assert.equal(run.final, 2);
    assert.equal(path(m, .18), 1);
    run.tick(t + 179);
    assert.equal(run.state, 'CORRECT');
    run.tick(t + 180);
    assert.equal(run.state, 'ASCENDING');
    assert(frame(220).floor > 1);
    assert(frame(690).speed > frame(320).speed);
    assert(frame(690).speed > frame(1060).speed);
    near(frame(1200).floor, 2);
    const bounce = frame(1250).floor;
    assert(bounce > 2 && bounce < 2.04);
    near(frame(1800).floor, 2);
    near(frame(1800).speed, 0);
    for (const offset of [1200, 1800, 2020, 2199]) {
      run.tick(t + offset);
      assert.equal(run.state, 'ASCENDING');
      assert.equal(run.card, first);
      assert.equal(run.submit(false, t + offset), false);
      assert.equal(run.left(t + offset), LIMIT - t - offset);
    }
    run.tick(t + 2200);
    assert.equal(run.state, 'QUESTION');
    assert.notEqual(run.card, first);
    assert.equal(run.opened, null);
    assert.equal(frame(2200).speed, 0);
    near(frame(2200).floor, 2);
    run.arm(t + 2200);
    assert.equal(run.opened, t + 2200);
    assert.equal(run.totalMs, t);
    assert.equal(run.wrong, 0);
  }
});

test('explicit fast ascent retains the 76 ms launch, 620 ms stop, recoil and 790 ms handoff', () => {
  const run = start({ fast: true });
  const t = answer(run, true);
  const m = run.move;
  assert.equal(m.motion, 'rise');
  near(m.depart, .076);
  near(m.enter, .355);
  near(m.stop, .62);
  near(m.open, .623);
  near(m.duration, .79);
  near(path(m, .076), 1);
  run.tick(t + 75);
  assert.equal(run.state, 'CORRECT');
  run.tick(t + 76);
  assert.equal(run.state, 'ASCENDING');
  assert.equal(path(m, 0), 1);
  assert.equal(path(m, .03), 1);
  assert.equal(run.final, 2); // accepted immediately, before the camera moves
  run.tick(t + 120);
  assert.equal(run.state, 'ASCENDING');
  const frame = offset => run.frame(t + offset);
  assert(frame(350).speed > frame(140).speed);
  assert(frame(350).speed > frame(545).speed);
  near(frame(m.stop * 1000).floor, 2);
  const bounce = path(m, m.stop + (m.duration - m.stop) / 4);
  assert(bounce > 2 && bounce < 2.04);
  near(path(m, m.duration), 2);
  run.tick(t + 789);
  assert.equal(run.state, 'ASCENDING');
  assert.equal(run.submit(false, t + 789), false);
  const now = settle(run);
  assert.equal(run.state, 'QUESTION');
  near(now, t + 790.01);
  assert.equal(run.frame(now).speed, 0);
  near(run.frame(now).remaining, (LIMIT - now) / 1000);
});

test('door preview deals one future clue without unlocking, arming or spending answer time', () => {
  for (const fast of [false, true]) {
    const run = start({ fast });
    const previous = run.card;
    assert.equal(run.preview(), null);
    const t = answer(run, true);
    const open = t + run.move.open * 1000;
    run.tick(open);
    const next = run.preview();
    assert.equal(next.q.id, 2);
    assert.equal(run.preview(), next);
    assert.equal(run.card, previous);
    assert.equal(run.submit(true, open + 50), false);
    const time = settle(run);
    assert.equal(run.card, next);
    assert.equal(run.opened, time);
    assert.equal(run.totalMs, 300);
    answer(run, false);
    assert.equal(run.preview(), null);
    settle(run);
    assert.equal(run.card.q.id, 3);

    const practice = start({ mode: 'practice', fast });
    answer(practice, true);
    assert.equal(practice.preview(), null);
    settle(practice);
    assert.equal(practice.state, 'REVIEW');

    const late = nearEnd(9, fast);
    answer(late, true, LIMIT - 100 - late.opened);
    assert.equal(late.preview(), null);
    settle(late);
    assert.equal(late.state, 'TIME_UP');
    assert.equal(late.final, 10);
  }
});

test('all upper floors travel through every intermediate floor and brake at the bottom', () => {
  for (const from of [2,3,4,5,6,7,8,9,10,20,30,50,100]) {
    const m = { from, to: 1, ...travel(from, false, false) };
    if (from <= 10) near(m.duration, .7 + .2 * (from - 2), .05);
    assert(m.stop < m.duration);
    near(path(m, .2), from);
    near(path(m, m.stop), 1);
    near(path(m, m.duration), 1);
    near(path(m, m.duration + 100), 1);
    const seen = new Set();
    const dt = (m.stop - .2) / 4000;
    let last = from, distance = 0, maxSpeed = 0, fastestAt = 0;
    for (let i = 0; i <= 4000; i++) {
      const current = path(m, .2 + dt * i);
      const delta = (last - current) * STEP;
      const speed = delta / dt;
      if (speed > maxSpeed) { maxSpeed = speed; fastestAt = i / 4000; }
      assert(delta >= -1e-10 && current >= 1 - 1e-10);
      distance += delta;
      seen.add(Math.round(current));
      last = current;
    }
    assert.equal(seen.size, from);
    near(distance, STEP * (from - 1));
    assert(fastestAt > .65 && fastestAt < .92);
    assert(maxSpeed > 1.5 * distance / (m.stop - .2));
    const recoil = path(m, m.stop + (m.duration - m.stop) / 4);
    assert(recoil < 1 && recoil > .94);
  }
});

test('misses from 1F through 10F lock answers and preserve the peak, streak and fall count', () => {
  for (let floor = 1; floor <= 10; floor++) {
    const run = start();
    climb(run, floor - 1);
    const t = answer(run, false);
    assert.equal(run.final, 1);
    assert.equal(run.best, floor);
    assert.equal(run.streak, 0);
    assert.equal(run.longest, floor - 1);
    assert.equal(run.drops, Number(floor > 1));
    assert.equal(run.biggest, floor - 1);
    assert.equal(run.errors[0].id, floor);
    if (floor === 1) {
      assert(run.move.duration < .6);
      assert(run.frame(t + 220).floor < 1 && run.frame(t + 220).floor > .94);
    } else {
      run.tick(t + 201);
      assert.equal(run.state, 'FALLING');
      assert(run.frame(t + 250).speed < 0);
      assert.equal(run.submit(true, t + 250), false);
    }
    run.tick(t + run.move.stop * 1000 + .1);
    assert.equal(run.state, 'LANDING');
    settle(run);
    assert.equal(run.state, 'QUESTION');
    assert.equal(run.final, 1);
    assert.equal(run.card.q.id, floor + 1);
    assert.equal(run.wrong, 1);
  }
});

test('question timeout is a single committed miss at the deadline for each input time', () => {
  for (const seconds of [5, 8, 12, 20]) {
    const run = start({ seconds });
    climb(run, 1);
    const deadline = run.opened + seconds * 1000;
    run.tick(deadline - 1);
    assert.equal(run.state, 'QUESTION');
    run.tick(deadline + 100);
    assert(run.expired);
    assert.equal(run.final, 1);
    assert.equal(run.move.start, deadline);
    assert.equal(run.totalMs, 300 + seconds * 1000);
    assert.deepEqual(run.history, [1, 0]);
    assert.equal(run.submit(true, deadline - .1), false);
    settle(run);
    assert.equal(run.wrong, 1);
    assert.equal(run.best, 2);
  }
});

test('10 consecutive correct answers clear at the input time, never counting rooftop FX as play time', () => {
  for (const mode of ['solo', 'coop', 'battle']) {
    const run = start({ mode, players: ['A', 'B', 'C'] });
    climb(run, 9);
    assert.equal(run.final, 10);
    assert.equal(run.clearMs, null);
    const t = answer(run, true, 123.4);
    assert.equal(run.final, ROOF);
    assert.equal(run.best, ROOF);
    assert.equal(run.clearMs, Math.round(t));
    assert.equal(run.longest, 10);
    assert.equal(run.move.motion, 'roof');
    near(run.move.duration, 1.42);
    near(run.move.stop, 1.23);
    const finish = settle(run);
    assert.equal(run.state, 'ROOFTOP');
    assert.equal(run.durationMs, Math.round(t));
    near(run.frame(finish + 2250).roofTime, 2.25);
    run.tick(finish + 5000);
    assert.equal(run.state, 'RESULT');
    assert.equal(run.submit(false, finish), false);
    assert.equal(run.correct, 10);
  }
});

test('fast only shortens ordinary ascents, without changing falls, rooftop or deadlines', () => {
  for (const fast of [false, true]) {
    const run = start({ fast });
    const ascent = fast ? 790 : 2200;
    assert.equal(run.limit, LIMIT);
    assert.equal(run.questionMs, 5000);
    climb(run, 9);
    const stamp = answer(run, true);
    near(stamp, 3000 + 9 * (ascent + .01));
    near(run.move.stop, 1.23);
    near(run.move.duration, 1.42);
    assert.equal(run.clearMs, Math.round(stamp));
    settle(run);
    assert.equal(run.state, 'ROOFTOP');
    for (let floor = 1; floor <= 10; floor++) {
      const retry = start({ fast });
      climb(retry, floor - 1);
      answer(retry, false);
      const reference = travel(floor, false, false);
      near(retry.move.duration, reference.duration);
      near(retry.move.stop, reference.stop);
      settle(retry);
      assert.equal(retry.final, 1);
      assert.equal(retry.best, floor);
    }
  }
});

// A late frame before the prompt is armed simulates a busy browser. The
// current 5 s question straddles the 60 s buzzer.
function nearEnd(floor, fast = false) {
  const run = start({ fast });
  climb(run, floor - 1);
  run.deal(57000);
  run.arm(57000);
  return run;
}

test('0.1 s left, exact buzzer and queued events all use the native input timestamp', () => {
  for (const timestamp of [59900, 60000]) {
    for (const [from, ok] of [[9,true],[10,true],[10,false],[1,false]]) {
      const run = nearEnd(from);
      if (timestamp === LIMIT) run.tick(LIMIT + 25);
      assert(run.submit(ok, timestamp));
      run.tick(LIMIT + 40);
      assert.equal(run.left(LIMIT + 40), 0);
      assert.equal(run.final, ok ? from + 1 : 1);
      assert.equal(run.best, ok ? from + 1 : from);
      assert.equal(run.submit(!ok, timestamp), false);
      const clear = from === 10 && ok;
      const arrival = settle(run);
      assert.equal(run.state, clear ? 'ROOFTOP' : 'TIME_UP');
      assert.equal(run.durationMs, clear ? timestamp : LIMIT);
      assert.equal(run.clearMs, clear ? timestamp : null);
      run.tick(arrival + 6000);
      assert.equal(run.state, 'RESULT');
      assert.equal(run.final, ok ? from + 1 : 1);
    }
  }
});

test('global expiry alone keeps the current floor, without awarding late input or inventing a miss', () => {
  const run = nearEnd(7);
  assert.equal(run.submit(true, LIMIT + .01), false);
  assert.equal(run.submit(false, LIMIT + .01), false);
  run.tick(LIMIT + 43);
  assert.equal(run.state, 'TIME_UP');
  assert.equal(run.wrong, 0);
  assert.equal(run.final, 7);
  assert.equal(run.durationMs, LIMIT);
  run.tick(LIMIT + 2000);
  assert.equal(run.state, 'RESULT');
  assert.equal(run.frame(LIMIT + 2000).remaining, 0);
});

test('9F peak, miss, one correct, 2F finish, total response time excludes travel', () => {
  const run = nearEnd(9);
  answer(run, false, 100);
  settle(run);
  answer(run, true, 700);
  settle(run);
  assert.equal(run.state, 'TIME_UP');
  assert.equal(run.best, 9);
  assert.equal(run.final, 2);
  assert.equal(run.drops, 1);
  assert.equal(run.biggest, 8);
  assert.equal(run.longest, 8);
  assert.equal(run.totalMs, 8 * 300 + 100 + 700);
  assert.deepEqual(run.history, [...Array(8).fill(1),0,1]);
});

test('co-op 2–5 players advance only on success and wrap in configured order', () => {
  for (let n = 2; n <= 5; n++) {
    const players = ['C','A','D','B','E'].slice(0, n);
    const run = start({ mode: 'coop', players });
    for (let i = 0; i < n; i++) {
      assert.equal(players[run.turn], players[i]);
      answer(run, false);
      settle(run);
      assert.equal(run.turn, i);
      answer(run, true);
      settle(run);
    }
    assert.equal(run.turn, 0);
  }
});

test('team order uses final floor first and clear time only for clears', () => {
  const a = { final: 2, best: 10, clearMs: null };
  const b = { final: 3, best: 3, clearMs: null };
  const c = { final: 11, clearMs: 14000 };
  const d = { final: 11, clearMs: 12000 };
  assert.deepEqual([c,b,a,d].sort(order), [d,c,b,a]);
  assert.equal(order(a, { ...a, best: 2 }), 0);
  assert.equal(order(d, { ...d }), 0);
});

test('practice waits for review on either outcome and endless continues above 100F', () => {
  const practice = start({ mode: 'practice', seconds: 20 });
  for (const correct of [true,false,true,true]) {
    const card = practice.card;
    answer(practice, correct, 19000);
    const t = settle(practice);
    assert.equal(practice.state, 'REVIEW');
    assert.equal(practice.card, card);
    assert.equal(practice.submit(true, t), false);
    practice.tick(t + 10000);
    assert.equal(practice.state, 'REVIEW');
    practice.deal(t + 10000);
    practice.arm(t + 10000);
  }
  assert.equal(practice.left(120000), Infinity);
  const endless = start({ mode: 'endless' });
  climb(endless, 100);
  assert.equal(endless.best, 101);
  assert.equal(endless.clearMs, null);
  assert.equal(endless.state, 'QUESTION');
  answer(endless, false);
  const now = settle(endless);
  assert.equal(endless.final, 1);
  assert.equal(endless.biggest, 100);
  endless.finish(now);
  assert.equal(endless.state, 'RESULT');
  assert(endless.durationMs > LIMIT);
});

test('question selection respects tier, filters, recency, no repeats and balanced choices', () => {
  assert.deepEqual(Array.from({ length: 10 }, (_, i) => tier(i + 1)), [1,1,2,2,3,3,4,4,5,6]);
  assert.deepEqual([11,20,30,50,100].map(n => tier(n,true)), [3,4,4,5,6]);
  const bank = Array.from({ length: 24 }, (_, i) => ({
    id: i, genre: i % 2 ? 'A' : 'B', difficulty: 1 + Math.floor(i / 4),
    answer: 'yes', image: 'image.svg', wrong: ['x','y','z'],
  }));
  const deck = new Deck(bank, { mode: 'solo' }, [0,1,2]);
  const ids = new Set();
  let correct = [];
  for (let i = 0; i < bank.length; i++) {
    const { q, choices } = deck.next(i ? 10 : 1);
    if (i === 0) assert.equal(q.id, 3);
    if (i === 1) assert.equal(q.difficulty, 6);
    assert(!ids.has(q.id));
    ids.add(q.id);
    correct.push(choices.indexOf(q.answer));
    if (correct.length === 4) {
      assert.deepEqual(correct.sort(), [0,1,2,3]);
      correct = [];
    }
  }
  assert.equal(deck.next(1), null);
  const filtered = new Deck(bank, { mode: 'practice', genre: 'A', difficulty: 3 });
  assert.deepEqual([filtered.next(1).q.id, filtered.next(1).q.id].sort((a,b)=>a-b), [9,11]);
  assert.equal(filtered.next(1), null);
});

test('question expiry at the global deadline counts once and the fall still finishes', () => {
  const run = start();
  climb(run, 7);
  run.deal(55000);
  run.arm(55000);
  run.tick(60045);
  assert(run.expired);
  assert.equal(run.best, 8);
  assert.equal(run.final, 1);
  assert.equal(run.wrong, 1);
  assert.equal(run.move.start, LIMIT);
  settle(run);
  assert.equal(run.state, 'TIME_UP');
  assert.equal(run.durationMs, LIMIT);
  assert.equal(run.wrong, 1);
});

test('scoring is independent of intermediate draw frequency, including skipped motion frames', () => {
  for (const interval of [1000/120, 1000/60, 1000/30, 1000/12, 3000]) {
    const run = start();
    for (const bit of [1,1,1,1,1,1,1,1,1,0,1]) {
      const t = answer(run, !!bit, 540);
      const end = t + run.move.duration * 1000;
      for (let now = t; now < end - .001; now += interval) {
        run.tick(now);
        const { floor, speed } = run.frame(now);
        assert(Number.isFinite(floor) && Number.isFinite(speed));
      }
      settle(run);
    }
    assert.equal(run.final, 2);
    assert.equal(run.best, 10);
    assert.equal(run.longest, 9);
    assert.equal(run.wrong, 1);
    near(run.totalMs, 5940);
  }
});
