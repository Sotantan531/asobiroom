import assert from 'node:assert/strict';
import test from 'node:test';
import { idle, pad } from '../../src/mini/beach/rules/base';
import { Jet } from '../../src/mini/beach/rules/jet';
import { Flags } from '../../src/mini/beach/rules/flags';
import { Shark } from '../../src/mini/beach/rules/shark';
import { Melon } from '../../src/mini/beach/rules/melon';
import { Fruit } from '../../src/mini/beach/rules/fruit';
import { Pirates } from '../../src/mini/beach/rules/pirates';
import { Sand } from '../../src/mini/beach/rules/sand';
import { Tide } from '../../src/mini/beach/rules/tide';
import { tick, until } from './util';

test('01 · a held brake overrides acceleration and stopping 0–100 cm from the lip beats falling', () => {
  const s = new Jet(481);
  while (s.frame < s.length) {
    const brake = s.gap(0) < 0.83 || s.craft[0].braking;
    tick(s, pad(0, 0, true, brake), pad(0, 0, true));
  }
  assert.equal(s.craft[0].drop, -1);
  assert.equal(s.craft[0].speed, 0);
  assert.ok(s.gap(0) >= 0 && s.gap(0) < 1);
  assert.equal(s.scores[0], Math.round(s.craft[0].distance * 100));
  assert.ok(s.craft[1].drop > 0);
  assert.equal(s.scores[1], 0);
  assert.ok(s.craft[2].late);
  assert.equal(s.craft[2].drop, -1);
});
test('02 · anticipation triggers a false start, only alternating steps build speed, diving claims the flag', () => {
  const s = new Flags(492);
  tick(s, idle, pad(0, 0, true));
  until(s, s.whistle);
  tick(s, pad(0, 0, true), pad(0, 0, true));
  assert.equal(s.crew[0].ready, s.whistle);
  assert.equal(s.crew[1].ready, -1);
  until(s, s.whistle + 16);
  for (let k = 0; k < 5; k++) {
    tick(s, pad(1));
    for (let j = 0; j < 7; j++) tick(s);
  }
  assert.equal(s.crew[0].step, 1);
  while (s.frame < s.length - 1) {
    const p = s.crew[0];
    tick(s, pad(s.frame % 7 ? 0 : -p.side, 0, false, p.distance >= 16.1));
  }
  assert.equal(s.winner, 0);
  assert.ok(s.crew[0].grab >= 0);
  assert.ok(s.scores[0] >= 90);
});
test('03 · timed jumps and short dives clear every hazard, continuous diving runs out of oxygen', () => {
  const s = new Shark(11);
  while (!s.done) {
    const event = s.next,
      go = !!event && event.at - s.frame <= (event.kind === 'tube' ? 16 : 25);
    tick(s, pad(0, 0, go && event?.kind !== 'tube', go && event?.kind === 'tube'), pad(0, 0, false, true));
  }
  assert.equal(s.crew[0].clears, s.hazards.length);
  assert.equal(s.crew[0].bites, 0);
  assert.equal(s.crew[1].air, 0);
  assert.ok(s.crew[1].bites > 0);
});
test('04 · memory window locks controls, first swing locks position through reveal', () => {
  const s = new Melon(5);
  const p = s.crew[0],
    target = s.targets[0];
  until(s, s.hide, () => pad(1, 1, true));
  assert.equal(p.x, 0);
  assert.equal(p.strike, -1);
  for (let k = 0; k < 130; k++)
    tick(s, pad((target.x - p.x - p.vx * 0.052) * 6, (target.z - p.z - p.vz * 0.052) * 6));
  tick(s, pad(0, 0, true));
  const pos = [p.x, p.z, p.strike];
  until(s, s.length, () => pad(-1, -1, s.frame % 2 === 0));
  assert.deepEqual([p.x, p.z, p.strike], pos);
  assert.equal(s.scores[0], 100);
  assert.equal(s.scores[1], 0);
  assert.ok(p.marks.length > 0);
});
test('05 · clean catches, streak points and penalties share a single rim-crossing event', () => {
  const s = new Fruit(81);
  while (!s.done) {
    const d = s.drops[s.cursor],
      p = s.crew[0];
    const aim = d?.kind === 4 ? -Math.sign(d.lane) : (d?.lane ?? p.x);
    tick(s, pad((aim - p.x - 0.063 * p.speed) * 6), pad(d ? (d.lane - s.crew[1].x) * 4 : 0));
  }
  assert.ok(s.crew[0].caught > 22);
  assert.ok(s.scores[0] > s.scores[1]);
  assert.ok(s.crew[1].stun > 0);
});
test('06 · shots have flight time, reload, splash radius, sink and respawn, moving targets can dodge', () => {
  const s = new Pirates(7, [0, 1]);
  until(s, 20, () => pad(0, 0, true));
  assert.equal(s.shots.length, 0);
  tick(s);
  const shell = s.shots[0];
  assert.ok(shell.charged);
  assert.equal(shell.player, 0);
  until(s, shell.land - 1);
  assert.equal(s.crew[1].hp, 3);
  assert.equal(s.shots.length, 1);
  tick(s);
  assert.equal(s.crew[1].hp, 2);
  until(s, 260, () => pad(0, 0, s.frame % 81 < 20));
  assert.ok(!s.afloat(1));
  assert.equal(s.scores[0], 3 * 14 + 20);
  until(s, s.crew[1].under + s.sink);
  assert.equal(s.crew[1].hp, 3);
  assert.equal(s.vulnerable(1), false);
  const evasive = new Pirates(7, [0, 1]);
  until(evasive, 20, () => pad(0, 0, true));
  tick(evasive);
  for (let k = 0; k < 90; k++) tick(evasive, idle, pad(-Math.sign(evasive.crew[1].x), 0, false, true));
  assert.equal(evasive.crew[1].hp, 3);
});
test('07 · settled height beats overfilling. The last grains carry after release', () => {
  const s = new Sand(9);
  until(s, 44, () => pad(0, 0, true));
  const h = s.crew[0].height;
  tick(s);
  assert.ok(s.crew[0].height > h);
  until(s, s.judge + 1, () => {
    const p = s.crew[0],
      error = s.goal - p.height - (p.rate * Math.abs(p.rate)) / 1020;
    return pad(0, 0, error > 0.38, error < -0.38);
  });
  assert.ok(s.scores[0] > 95);
  const t = new Sand(9);
  until(t, t.stop, () => pad(0, 0, true));
  assert.ok(t.crew[0].slide > 0);
});
test('08 · held jumps can clear high swells, taps cannot', () => {
  const s = new Tide(9);
  while (!s.done) {
    const until = s.next ? s.next.at - s.frame : 100;
    tick(s, pad(0, 0, until <= 26), pad(0, 0, until === 26));
  }
  assert.equal(s.crew[0].clears, s.waves.length);
  assert.ok(s.crew[1].clears < s.waves.length);
  assert.equal(s.crew[2].clears, 0);
});
