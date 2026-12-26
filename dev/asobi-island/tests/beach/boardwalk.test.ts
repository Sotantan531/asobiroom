import assert from 'node:assert/strict';
import test from 'node:test';
import { idle, pad } from '../../src/mini/beach/rules/base';
import { Drums } from '../../src/mini/beach/rules/drums';
import { Juice } from '../../src/mini/beach/rules/juice';
import { Camera, birdAt } from '../../src/mini/beach/rules/camera';
import { Puffer } from '../../src/mini/beach/rules/puffer';
import { Turf, turfX, turfZ } from '../../src/mini/beach/rules/turf';
import { Volley } from '../../src/mini/beach/rules/volley';
import { Crane, hookRest } from '../../src/mini/beach/rules/crane';
import { tick, until } from './util';

const A = pad(0, 0, true),
  B = pad(0, 0, false, true);

test('51 · answering a missed beat on the opposite drum restores the old chain. Only one try per star', () => {
  const s = new Drums(4);
  const hit = (mask: number) => pad(0, 0, !!(mask & 1), !!(mask & 2));
  const echo = s.notes.find((n) => n.echo)!;
  for (const note of s.notes) {
    if (note.at === echo.at) break;
    until(s, note.at - 1);
    tick(s, hit(note.mask), hit(note.mask));
  }
  assert.equal(s.crew[0].combo, 3);
  until(s, echo.echo! - 1);
  assert.equal(s.crew[0].combo, 0);
  const earned = s.scores[0];
  const response = hit(3 - echo.mask);
  tick(s, response, hit(echo.mask));
  tick(s);
  tick(s, response, response);
  assert.equal(s.crew[0].combo, 3);
  assert.equal(s.crew[0].restored, 1);
  assert.equal(s.crew[0].doubles, 1);
  assert.equal(s.scores[0], earned + s.follow);
  assert.equal(s.crew[1].restored, 0);
  assert.equal(s.scores[1], earned - 6);
  until(s, s.notes[4].at - 1);
  tick(s, hit(s.notes[4].mask));
  assert.equal(s.crew[0].combo, 4);
});

test('52 · stop pouring on the second matching fruit. Manually tapping the same order is safe but smaller', () => {
  const s = new Juice(18);
  s.cards[0] = [1, 1, 0];
  for (let f = 0; f <= s.flow; f++) s.tick([A, f === 0 || f === s.flow ? A : idle, A, idle], 2);
  assert.equal(s.crew[0].batch, 1);
  assert.equal(s.crew[1].batch, 0);
  s.tick([idle, idle, A, idle], 2);
  const last = pad(-1, 0, true);
  s.tick([last, last, A, idle], 2);
  assert.equal(s.crew[0].served, 1);
  assert.equal(s.scores[0] - s.scores[1], s.extra);
  while (s.frame < 2 * s.flow + 2) s.tick([idle, idle, A, idle], 2);
  assert.equal(s.crew[2].served, 0);
  assert.equal(s.crew[2].errors, 1);
  assert.equal(s.crew[2].batch, 0);
  s.tick([idle, idle, B, idle], 2);
  s.tick([idle, idle, last, idle], 2);
  assert.equal(s.crew[2].served, 1);
  assert.equal(s.crew[2].bonus, 0);
});

test('53 · wide framing both wingmates scores once, while zoom at that midpoint misses', () => {
  const s = new Camera(4);
  const pair = s.birds.filter((g) => g.family === 2);
  assert.equal(pair.length, 2);
  s.birds.splice(0, s.birds.length, ...pair);
  const at = Math.round(pair[0].at + pair[0].life * 0.5);
  until(s, at - 1);
  const [a, b] = pair.map((g) => birdAt(g, at));
  for (const p of s.crew) {
    p.x = 0.5 * (a.x + b.x);
    p.y = 0.5 * (a.y + b.y);
  }
  tick(s, A, pad(0, 0, true, true));
  assert.equal(s.crew[0].good, 2);
  assert.equal(s.crew[0].pairs, 1);
  assert.ok(s.scores[0] >= 100);
  assert.equal(s.crew[1].good, 0);
  const value = s.scores[0];
  until(s, s.frame + 39);
  tick(s, A);
  assert.equal(s.scores[0], value);
  assert.equal(s.crew[0].pairs, 1);
});

test('54 · a 60–80% launch catches a visible updraft. High pressure or missing the gust does not', () => {
  const s = new Puffer(4);
  const first = s.gusts[0];
  until(s, first - 2);
  const launch = (n: number, pct: number) => (s.crew[n].volume = s.limit(n) * pct + 0.00053);
  launch(0, 0.72);
  tick(s, B);
  launch(1, 0.72);
  launch(2, 0.94);
  launch(3, 0.809);
  s.tick([idle, B, B, B], 2);
  assert.equal(s.scores[1] - s.scores[0], s.bonus);
  assert.equal(s.crew[2].catches, 0);
  assert.equal(s.crew[3].catches, 1);
  assert.ok(s.within(0.6));
  assert.ok(!s.within(0.599));
  assert.ok(!s.within(0.81));
  until(s, first + s.window);
  assert.ok(!s.wind);
  launch(0, 0.72);
  tick(s, B);
  assert.equal(s.crew[0].catches, 0);
});

test('55 · close a line by stepping into a gap. A vacant middle tile breaks the chain', () => {
  for (const empty of [false, true]) {
    const s = new Turf(4, [0, 2]);
    until(s, s.interval - 1);
    assert.ok(s.tiles.every((t) => t.owner === -1));
    for (const [j, k] of [
      [35, 0],
      [36, empty ? -1 : 2],
      [37, 2],
    ])
      s.tiles[j].owner = k;
    const p = s.crew[0];
    p.x = turfX(38);
    p.z = turfZ(38);
    if (!empty) assert.equal(s.opportunity(0), 38);
    tick(s, pad(1));
    assert.equal(p.crossed, empty ? 0 : 2);
    assert.equal(s.tiles[37].owner, empty ? 2 : 0);
    assert.equal(s.scores[0], empty ? 2 : 4);
    assert.equal(s.scores[2], empty ? 1 : 0);
    until(s, s.frame + s.life + 1);
    assert.ok(s.tiles.every((t) => t.owner === -1));
  }
});

test('55 · crossing simultaneous flanks cannot steal a disputed center by seat order', () => {
  const s = new Turf(4);
  const setup = (seat: number, from: number, to: number) => {
    s.crew[seat].x = turfX(from);
    s.crew[seat].z = turfZ(from);
    s.tiles[to].owner = seat;
  };
  setup(0, 37, 39);
  setup(1, 27, 49);
  s.tiles[38].owner = 2;
  tick(s, pad(1), pad(0, 1));
  assert.equal(s.tiles[38].owner, 2);
  assert.equal(s.crew[0].stolen + s.crew[1].stolen, 0);
});

test('56 · the direction called at contact and the actual rising crossing must both match the star', () => {
  const s = new Volley(6);
  until(s, 44);
  for (const p of s.crew) Object.assign(p, { x: 0, h: 1.739, dy: -0.117, ball: 0, dx: 0 });
  const gate = s.goal(0);
  const correct = pad(gate.side, 0, true),
    reverse = pad(-gate.side, 0, true);
  s.tick([correct, reverse, A, correct], 2);
  until(s, 63);
  s.tick([reverse, correct, correct, idle], 2);
  until(s, 85);
  assert.equal(s.crew[0].prizes, 1);
  assert.equal(s.crew[3].prizes, 1);
  assert.equal(s.crew[1].prizes + s.crew[2].prizes, 0);
  assert.equal(s.scores[0] - s.scores[1], gate.award);
  assert.equal(s.goal(0).side, -gate.side);
});

test('56 · jump before contact to reach the third, higher target', () => {
  const s = new Volley(8);
  until(s, 22);
  tick(s, B);
  until(s, 44);
  for (const p of s.crew)
    Object.assign(p, { x: 0, h: 1.739 + p.height, dy: -0.117, ball: 0, dx: 0, series: 2 });
  const gate = s.goal(0);
  assert.equal(gate.high, true);
  const press = pad(gate.side, 0, true);
  tick(s, press, press);
  until(s, 91);
  assert.equal(s.crew[0].gift, 24);
  assert.equal(s.crew[1].gift, 0);
  assert.equal(s.crew[1].combo, 1);
});

test('57 · spines dropped in the cyan band charge just one attempt. Empty and early releases spend it', () => {
  const s = new Crane(4);
  const lift = (i: number, item: number, h: number) =>
    Object.assign(s.crew[i], { phase: 2, item, catch: 0, h });
  const band = (s.bottom + s.top) * 0.5;
  lift(0, 3, band);
  lift(1, 3, s.bottom - 0.1);
  lift(2, 3, band);
  lift(3, 2, band);
  s.tick([B, B, B, B], 2);
  until(s, 14);
  assert.ok(s.crew[0].magnet && s.crew[2].magnet);
  assert.ok(!s.crew[1].magnet && !s.crew[3].magnet);
  s.tick([A, A, A, idle], 2);
  lift(0, 2, hookRest - 0.01);
  lift(1, 2, hookRest - 0.01);
  lift(2, -1, hookRest - 0.01);
  tick(s);
  assert.equal(s.scores[0], 68);
  assert.equal(s.scores[1], 34);
  assert.ok(!s.crew.some((p) => p.magnet));
  s.tick([A, idle, A, idle], 2);
  lift(0, 2, hookRest - 0.01);
  lift(2, 2, hookRest - 0.01);
  tick(s);
  assert.equal(s.scores[0], 102);
  assert.equal(s.scores[2], 34);
  assert.equal(s.crew[0].hits, 1);
});
