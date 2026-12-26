import test from 'node:test';
import assert from 'node:assert/strict';
import { Honeycomb, lattice, ROW_DELAY, deckY } from '../../src/mini/volcano/sim/honeycomb';
import { Dials, DETENT, solve, KEY_POINTS } from '../../src/mini/volcano/sim/dials';
import { Auction, BID, PUBLIC, WALLET } from '../../src/mini/volcano/sim/auction';
import { Escape, GLIDE, THRUST, TURBO } from '../../src/mini/volcano/sim/escape';
import { axis, action, idle } from '../../src/mini/volcano/sim/base';
const still = [idle, idle, idle, idle];

test('47 a lower pressure plate signals the matching upper stripe, without touching lower decks or neighbours', () => {
  const s = new Honeycomb(22, [0, 3]),
    p = s.people[0];
  const id = s.cracks[1].findIndex((k) => k.switch);
  const tile = lattice[id];
  p.x = tile.x;
  p.z = tile.z;
  p.y = deckY(1);
  p.deck = 1;
  s.tick(still, 1);
  assert.equal(p.switches, 1);
  for (const [i, c] of lattice.entries()) {
    for (let d = 0; d < 3; d++) {
      const hit = c.r === tile.r && d <= 1;
      assert.equal(!!s.cracks[d][i].blast, hit);
      if (hit) assert.ok(s.remaining(d, i) > 0 && s.remaining(d, i) <= ROW_DELAY);
    }
  }
  for (let t = 0; t < ROW_DELAY; t++) s.tick([axis(0, 1, t === 2), idle, idle, idle], 1);
  assert.equal(s.remaining(0, id), 0);
  assert.equal(s.remaining(1, id), 0);
  assert.ok(s.remaining(2, id) > 0);
  assert.equal(p.switches, 1);
});

test('48 taking a detour still opens the gate but loses its minimum-turn golden key', () => {
  const play = (detour: boolean) => {
    const s = new Dials(871),
      p = s.people[0];
    const send = (d: number) => {
      s.tick([action(d > 0, d < 0), idle, idle, idle], 1);
      for (let f = 0; f < DETENT; f++) s.tick(still, 1);
    };
    if (detour) {
      send(1);
      send(-1);
      assert.equal(p.chance, false);
    }
    for (const [j, n] of solve(s.lock(0), p.index).entries()) {
      if (j) s.tick([axis(1), idle, idle, idle], 1);
      for (let k = 0; k < Math.abs(n); k++) send(Math.sign(n));
    }
    assert.equal(p.solved, 1);
    assert.equal(p.keys, detour ? 0 : 1);
    return s.scores[0];
  };
  assert.equal(play(false) - play(true), KEY_POINTS[0]);
});

test('49 a public positive tie carries exactly once. The new offers stay sealed and zero bids cannot carry', () => {
  const s = new Auction(784, [0, 2]);
  const first = s.jewel.value;
  for (let t = 0; t < BID; t++) {
    const offer = t === 8 ? axis(1, 0, true) : idle;
    s.tick([offer, idle, offer, idle], 1);
    if (t < BID - 1) assert.ok(!s.rollover && !s.bundle.length && !s.advertised.length);
  }
  assert.equal(s.price, 1);
  assert.equal(s.winner, -1);
  assert.equal(s.rollover, true);
  for (let t = 0; t < PUBLIC; t++) s.tick(still, 1);
  const combined = first + s.jewel.value;
  assert.equal(s.value, combined);
  for (let t = 0; t < BID; t++) {
    s.tick([t === 2 ? axis(-1, 0, true) : idle, idle, t === 7 ? axis(1, 0, true) : idle, idle], 1);
    if (t < BID - 1) {
      assert.equal(s.privateFrom, BID + PUBLIC);
      assert.deepEqual(s.advertised, [first]);
      assert.equal(s.people[0].wallet, WALLET);
      assert.equal(s.people[0].score, 0);
    }
  }
  assert.equal(s.people[0].score, combined);
  assert.equal(s.people[0].wallet, 0);
  assert.equal(s.people[2].wallet, WALLET);
  for (let t = 0; t < PUBLIC + BID; t++) s.tick(still, 1);
  assert.equal(s.value, s.jewel.value);
  assert.equal(s.price, 0);
  assert.ok(!s.rollover);
  for (let t = 0; t < PUBLIC; t++) s.tick(still, 1);
  assert.equal(s.bundle.length, 0);
});

test('50 fuel persists across stages, cannot auto-fire, and rewards a press after a clean hoop', () => {
  const s = new Escape(3);
  const p = s.people[0],
    q = s.people[1],
    z = s.people[2];
  // Identical entry height/speed to isolate each pilot’s decision.
  for (const seat of s.people) {
    seat.d = GLIDE;
    seat.speed = 13;
    seat.fuel = 1;
    seat.next = s.course.findIndex((e) => e.kind === 'hoop');
  }
  z.fuel = 0;
  for (let n = 0; n < 2; n++) {
    const event = s.course[p.next + n];
    event.d = GLIDE + 3 + n * 4;
    event.x = 0;
  }
  s.tick([idle, action(), idle, action()], 1);
  assert.equal(q.turbo, THRUST);
  while (!p.window) s.tick([idle, idle, idle, action()], 1);
  s.tick([action(), idle, idle, action()], 1);
  assert.equal(p.turbo, TURBO);
  assert.equal(p.wings, 1);
  assert.ok(!p.fuel);
  for (let t = 0; t < 48; t++) s.tick([action(), idle, idle, action()], 1);
  assert.ok(p.d > q.d);
  assert.equal(z.fuel, 1);
  assert.equal(p.wings, 1);
  assert.equal(s.people[3].wings, 0);
  assert.equal(s.people[3].fuel, 1);
});

test('50 collecting a star and braking through a curve both load a later jump', () => {
  const s = new Escape(8, [1, 2]);
  const p = s.people[1];
  const star = s.course[0],
    curve = s.course.findIndex((e) => e.kind === 'curve');
  p.d = star.d - 0.05;
  p.speed = 10;
  p.x = star.x;
  s.tick(still, 1);
  assert.equal(p.fuel, 1);
  p.d = s.course[curve].d - 0.05;
  p.next = curve;
  p.speed = 15;
  s.tick([idle, action(false, true), idle, idle], 1);
  assert.equal(p.fuel, 2);
});
