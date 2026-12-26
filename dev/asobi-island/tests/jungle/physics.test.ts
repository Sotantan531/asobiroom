import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Recorder } from '../../src/game/tape';
import { Hands, type Jungle, cardinal, idle, key, tap, seats, sample } from '../../src/mini/jungle/rules/base';
import { createJungle } from '../../src/mini/jungle/sim';
import { VineJump, LogRoll, Archery, Sentinel, bullScore } from '../../src/mini/jungle/rules/skills';
import { Crossing, Bridge, Fishing, Canoe, footing } from '../../src/mini/jungle/rules/river';
import { Cipher, Counting, Changes, HideSeek } from '../../src/mini/jungle/rules/memory';
import { Bananas, Honey, Maze, Vault } from '../../src/mini/jungle/rules/hunt';

const jungleIds = [...Array.from({ length: 16 }, (_, k) => 19 + k), 58, 59, 60, 61, 62, 63, 64];
const cpu = seats.map(() => null);
const neutral = seats.map(() => idle);
const solo = (s: Jungle, command = idle) => s.tick([command, idle, idle, idle], 1);
const advance = (s: Jungle, ticks: number) => {
  for (let t = 0; t < ticks; t++) solo(s);
};
const run = (s: Jungle, difficulty: number) => {
  while (!s.done && s.time < s.duration) s.tick(cpu, difficulty);
  assert.ok(s.done, 'did not finish');
  assert.equal(new Set(s.order).size, 4);
  assert.deepEqual(s.order.slice().sort(), [0, 1, 2, 3]);
  assert(s.scores.every(Number.isSafeInteger));
  assert.deepEqual(
    s.order.map((i) => s.scores[i]),
    s.scores.slice().sort((a, b) => b - a),
  );
  assert(s.duration >= 15 && s.duration <= 45);
};

test('Inputs are finite, normalized, and turn held buttons into just one edge', () => {
  const h = new Hands();
  assert.equal(h.command(key(Infinity, NaN, true)).pressA, true);
  const c = h.command(key(1, 1, true));
  assert.equal(c.pressA, false);
  assert(Math.hypot(c.x, c.y) <= 1);
  assert.equal(h.command(idle).releaseA, true);
});

test('All jungle games support 2–4 active seats at all four CPU levels', () => {
  for (const id of jungleIds)
    for (let l = 0; l <= 3; l++) {
      const players = [
        [2, 0],
        [2, 3, 1],
        [3, 2, 1, 0],
        [1, 3],
      ][l];
      const s = createJungle(id, id * 2117, players) as Jungle;
      run(s, l);
      assert.deepEqual(s.order.slice(0, players.length).sort(), players.slice().sort());
      for (const i of seats) if (!players.includes(i)) assert.equal(s.scores[i], 0);
      const frame = s.frame,
        points = [...s.scores];
      s.tick(neutral, l);
      assert.equal(s.frame, frame);
      assert.deepEqual(s.scores, points);
    }
});

test('Each fixed-step jungle game can be replayed after mixed controls and CPU handover', () => {
  for (const id of jungleIds) {
    const rng = { seed: id },
      a = createJungle(id, 9645) as Jungle,
      b = createJungle(id, 9645) as Jungle;
    const tape = new Recorder();
    while (!a.done) {
      const pad = () =>
        key(
          Math.round(sample(rng) * 40 - 20) / 20,
          Math.round(sample(rng) * 40 - 20) / 20,
          sample(rng) > 0.59,
          sample(rng) > 0.7,
        );
      const row = [a.frame % 51 < 39 ? pad() : null, null, pad(), a.frame % 4 === 0 ? tap(true, true) : null];
      tape.append(row);
      a.tick(row, 2);
    }
    new Recorder().seek(b, 2, tape.data);
    assert.deepEqual(b, a, 'game ' + id + ' diverged');
  }
});
test('19 forward kick and ballistic release beat an early backward release', () => {
  const s = new VineJump(4);
  for (let f = 0; f < 600; f++) {
    const p = s.people[0];
    s.tick(
      [
        tap(p.w > 0 && Math.abs(p.angle) < 0.12, p.w > 0 && p.angle > 0.59 && f > 305),
        tap(false, f === 2),
        idle,
        idle,
      ],
      2,
    );
  }
  assert(s.scores[0] > 1320);
  assert.equal(s.scores[1], 0);
  assert(s.people[0].landed);
  assert.equal(s.people[0].y, 0);
});
test('20 a jump reaches a moving log and a diving crocodile submerges', () => {
  const s = new Crossing(1);
  const log = s.fleet.findIndex(
    (o) => o.row === 1 && !o.reptile && Math.abs(s.at(s.fleet.indexOf(o), 32).x) < 6,
  );
  const p = s.people[0];
  p.x = s.at(log, 32).x;
  solo(s, tap());
  advance(s, 31);
  assert.equal(p.raft, log);
  const at = p.x;
  advance(s, 8);
  assert.notEqual(at, p.x);
  assert.equal(p.row, 1);
  const id = s.fleet.findIndex((o) => o.reptile);
  const c = s.fleet[id];
  assert(s.at(id, c.cycle - c.phase - 103).warning);
  assert(s.at(id, c.cycle - c.phase - 47).dive > 0.99);
});
test('21 standing still breaks the deck but a jump can clear the first slat', () => {
  const s = new Bridge(31);
  advance(s, 110);
  const p = s.people[0];
  const x = p.x < 0 ? 1 : -1;
  for (let k = 0; k < 37; k++) solo(s, key(x, 0, k === 0));
  advance(s, 8);
  assert.equal(p.out, 0);
  assert(s.people[1].out);
  assert.notEqual(footing(p.x, p.z), s.people[1].slat);
});
test('22 matching cardinal strokes count once, including same-symbol repeats', () => {
  const s = new Cipher(95);
  advance(s, s.start);
  for (const d of s.pattern) {
    solo(s, cardinal(d));
    solo(s, cardinal(d));
    solo(s);
  }
  assert(s.people[0].complete);
  assert.equal(s.people[0].position, s.pattern.length);
});
test('23 a swipe works behind a rival but fails face to face', () => {
  for (const forward of [true, false]) {
    const s = new Bananas(8, [0, 1]);
    const [a, b] = s.people;
    Object.assign(a, { x: 0, z: 0, face: 0 });
    Object.assign(b, { x: 0, z: 1.4, face: forward ? 0 : Math.PI });
    s.fruit.forEach((f) => (f.ready = 32));
    s.scores[1] = 6;
    solo(s, tap());
    assert.equal(s.scores[0], forward ? 4 : 0);
    assert.equal(s.scores[0] + s.scores[1], 6);
  }
});
test('24 the visible passers determine the answer, which locks after A', () => {
  const s = new Counting(7);
  advance(s, s.ask);
  const right = s.herd.filter((o) => o.kind === s.species && !o.turns).length;
  for (let k = 0; k < right; k++) {
    solo(s, key(1));
    solo(s);
  }
  solo(s, tap());
  solo(s, key(-1));
  advance(s, s.reveal - s.beat);
  assert.equal(s.people[0].value, right);
  assert(s.scores[0] >= 40);
});
test('25 each changed pedestal scores once; completing all unlocks the time bonus', () => {
  const s = new Changes(12),
    p = s.people[0];
  for (const [turn, q] of s.riddles.entries()) {
    const changed = q.before.flatMap((v, k) => (q.after[k] !== v ? [k] : []));
    assert.equal(changed.length, [1, 2, 2, 3][turn]);
    assert.deepEqual(changed, [...q.spots].sort());
    advance(s, turn * s.span + s.ask - s.frame);
    const startingScore = s.scores[0];
    for (const [index, slot] of changed.entries()) {
      while (p.value !== slot && s.beat < s.reveal) {
        solo(s, key(Math.sign(slot - p.value)));
        solo(s);
      }
      solo(s, tap());
      solo(s);
      assert(s.marked(0, slot));
      assert.equal(p.count, index + 1);
      const earned = s.scores[0];
      solo(s, tap());
      solo(s);
      assert.equal(s.scores[0], earned);
      if (index + 1 < changed.length) assert.equal(earned - startingScore, 24 * (index + 1));
    }
    assert(p.lock && !p.wrong);
    assert(s.scores[0] - startingScore >= 24 * changed.length + 18);
  }
});
test('26 the same log spins for all riders and going over the rim eliminates a seat', () => {
  const s = new LogRoll(76);
  solo(s, key(-1, 0, true));
  assert(s.omega > 0.9);
  assert(s.people[0].velocity < s.people[1].velocity);
  for (let k = 0; k < 190; k++) solo(s, key(-1));
  assert(s.people[0].out);
});
test('27 increasing draw speed reduces gravitational drop, with a ten point bullseye', () => {
  const s = new Archery(1);
  const results = [];
  for (const draw of [43, 72]) {
    const sim = new Archery(1);
    for (let j = 0; j < draw; j++) solo(sim, tap());
    solo(sim);
    advance(sim, 96);
    const p = sim.people[0];
    assert(Math.sign(p.ax) === Math.sign(sim.wind));
    results.push(p.ay);
  }
  assert(results[1] > results[0]);
  assert.equal(bullScore(0), 10);
  assert.equal(bullScore(2.01), 0);
});
test('28 honey only scores once the return run has finished', () => {
  const s = new Honey(55);
  for (let f = 0; f <= s.attack; f++)
    s.tick([tap(f === 30, f === 120), tap(f === 30, f === s.attack - 8), idle, idle], 1);
  assert(s.people[0].home);
  assert(s.scores[0]);
  assert(s.people[1].stung);
  assert.equal(s.scores[1], 0);
});
test('29 a scoop catches a fish while piranha contact costs points', () => {
  const s = new Fishing(43, [0, 1]),
    p = s.people[0];
  for (const f of s.fish) f.off = 120;
  Object.assign(s.fish[0], { off: 0, value: 5, x: p.x, z: p.z + 0.6 });
  solo(s, tap());
  advance(s, 6);
  assert.equal(s.scores[0], 5);
  Object.assign(s.fish[1], { off: 0, x: p.x, z: p.z });
  solo(s);
  assert.equal(s.scores[0], 2);
  assert(p.stun);
});
test('30 alternating strokes accelerate and the hull is slowed by a rock', () => {
  const s = new Canoe(60);
  s.rocks[0].d = 30;
  for (let k = 0; k < 120; k++) s.tick([tap(k % 24 === 0, k % 24 === 12), tap(k % 12 === 0), idle, idle], 2);
  const [a, b] = s.people;
  assert(a.speed > b.speed);
  Object.assign(s.rocks[0], { d: a.distance + 0.15, x: a.x });
  const before = a.speed;
  solo(s);
  assert(a.speed < before);
  assert(a.stun);
});
test('31 braking at the signal avoids the penalty for running during the gaze', () => {
  const s = new Sentinel(16);
  for (let j = 0; j < s.windows[0].safe + 56; j++)
    s.tick([tap(!s.warning && !s.watching), tap(), idle, idle], 1);
  assert.equal(s.people[0].caught, 0);
  assert(s.people[1].caught);
});
test('32 every carved chamber is reachable via reciprocal doors, including elevated exit', () => {
  for (let k = 0; k < 50; k++) {
    const s = new Maze(k);
    assert(s.lengths.every(Number.isFinite));
    s.passages.forEach((dirs, n) =>
      dirs.forEach((v, d) => {
        if (v >= 0) assert.equal(s.passages[v][(d + 2) % 4], n);
      }),
    );
    assert(s.exit < 9);
  }
});
test('33 a private hide choice is not disclosed before the reveal', () => {
  const s = new HideSeek(89, [1, 0]);
  s.tick([key(-1, 0, true), key(1, 0, true), idle, idle], 1);
  advance(s, 161);
  assert(!s.hud(0).hint.includes('左'));
  s.tick([key(1, 0, true), tap(), idle, idle], 1);
  advance(s, 315 - s.beat);
  assert.equal(s.people[0].found, 1);
  assert(!s.people[0].caught);
  assert(s.people[1].caught);
});
test('34 heavy loot slows the carrier, can be dropped and must be banked', () => {
  const s = new Vault(21, [0, 1]);
  const p = s.people[0],
    t = s.treasure[0];
  Object.assign(p, { x: 0, z: 2.44 });
  Object.assign(t, { x: 0, z: 2.44, type: 2 });
  solo(s, tap());
  assert.equal(p.weight, 4);
  assert.equal(s.scores[0], 0);
  solo(s, tap(false, true));
  assert.equal(p.weight, 0);
  advance(s, 20);
  solo(s, tap());
  assert.equal(p.weight, 4);
  for (let k = 0; k < 18; k++) solo(s, key(0, 1));
  assert.equal(s.scores[0], 0);
  assert(p.vz < 2.1);
  for (let k = 0; k < 26; k++) solo(s, key(0, 1));
  assert.equal(s.scores[0], 36);
  assert(t.banked);
  assert.equal(p.weight, 0);
});

test('33 both votes remain private until the reveal tick in each of four rounds', () => {
  const s = new HideSeek(591, [0, 3]);
  for (let j = 0; j < 4; j++) {
    const start = 420 * j;
    assert.equal(s.privateFrom, start);
    solo(s, key(-1, 0, true));
    advance(s, 161);
    assert.equal(s.privateFrom, start);
    solo(s, key(1, 0, true));
    advance(s, 152);
    assert.equal(s.frame, start + 315);
    assert.equal(s.privateFrom, start);
    solo(s);
    assert.equal(s.privateFrom, undefined);
    advance(s, 104);
  }
  assert.equal(s.done, true);
  assert.equal(s.privateFrom, undefined);
});
