import assert from 'node:assert/strict';
import test from 'node:test';
import { idle, pad } from '../../src/mini/beach/rules/base';
import { Jet } from '../../src/mini/beach/rules/jet';
import { Flags } from '../../src/mini/beach/rules/flags';
import { Shark } from '../../src/mini/beach/rules/shark';
import { Tide } from '../../src/mini/beach/rules/tide';
import { Pirates } from '../../src/mini/beach/rules/pirates';
import { Angling } from '../../src/mini/beach/rules/angling';
import { Banana } from '../../src/mini/beach/rules/banana';
import { Shells } from '../../src/mini/beach/rules/shells';
import { Chests } from '../../src/mini/beach/rules/chests';
import { tick, until } from './util';

const A = pad(0, 0, true),
  B = pad(0, 0, false, true);

test('01 · the gold speed line pays only after braking successfully, once per run', () => {
  const s = new Jet(22);
  while (!s.done) {
    const hands = s.craft.map((p, i) =>
      i >= 2 || s.phase === s.length - 1 ? A : p.braking || s.gap(i) < (i ? 3.1 : 0.67) ? B : A,
    );
    s.tick(hands, 2);
  }
  const [fast, slow, fallen] = s.craft;
  assert.equal(fast.earned, s.reward);
  assert.equal(slow.earned, 0);
  assert.equal(fallen.earned, s.reward);
  assert.equal(s.scores[2], 0);
  assert.equal(s.scores[0] - s.bank[0], Math.round(fast.distance * 100) + s.reward);
  assert.ok(s.scores[0] > s.scores[1]);
});

test('02 · four strides behind another runner bank a longer dive, spent even on an early dive', () => {
  const s = new Flags(9, [0, 1]);
  until(s, s.whistle);
  tick(s, A, A);
  until(s, s.whistle + 16);
  for (let k = 0; k < 60; k++) {
    const stride = (f: number) => (f >= 0 && f % 7 === 0 ? pad((f / 7) % 2 === 0 ? 1 : -1) : idle);
    tick(s, stride(k - 12), stride(k));
  }
  assert.equal(s.crew[0].draft, s.readyDraft);
  assert.equal(s.crew[1].draft, 0);
  assert.ok(s.diveReach(0) > s.diveReach(1) + 0.75);
  tick(s, B, B);
  assert.equal(s.crew[0].draft, 0);
  assert.ok(s.crew[0].slingshot);
  until(s, s.frame + 25);
  assert.ok(s.crew[0].miss >= 0);
  assert.equal(s.winner, -1);
});

test('03 · a short dive avoids the ring. A late rise gives a single extra push. Holding until air runs out does not', () => {
  const s = new Shark(17);
  const at = s.hazards.find((h) => h.kind === 'tube')!.at;
  until(s, at - 17);
  while (s.frame < at + 38) s.tick([s.frame < at + 16 ? B : idle, s.frame < at ? B : idle, B, idle], 2);
  const [push, safe, stale] = s.crew;
  assert.ok(push.clears === safe.clears && push.clears > 0);
  assert.equal(push.jets, 1);
  assert.equal(safe.jets, 0);
  assert.equal(stale.jets, 0);
  assert.equal(stale.air, 0);
  assert.equal(push.points - safe.points, 12);
});

test('06 · a held trigger never loops. A shield during the final descent primes a gold counter', () => {
  const s = new Pirates(29, [0, 1]);
  until(s, 22, () => A);
  assert.equal(s.shots.length, 0);
  tick(s);
  const shot = s.shots[0];
  assert.ok(shot.charged);
  until(s, shot.land - 10, () => A);
  tick(s, A, B);
  until(s, shot.land, () => A);
  assert.equal(s.crew[1].hp, 3);
  assert.equal(s.scores[0], 0);
  assert.equal(s.crew[1].counters, 1);
  assert.ok(shot.parried);
  tick(s, A, A);
  tick(s, A, idle);
  assert.ok(s.shots.some((q) => q.player === 1 && q.charged));
  assert.equal(s.crew[1].riposte, false);
  until(s, 310, () => A);
  assert.equal(s.scores[0], 0);
});

test('06 · a tap, a gold release and a late release have distinct reach and travel time', () => {
  const shot = (held: number) => {
    const s = new Pirates(4, [0, 1]);
    until(s, held, () => A);
    tick(s);
    return s.shots[0];
  };
  const weak = shot(4),
    gold = shot(26),
    over = shot(48);
  assert.equal(weak.radius, over.radius);
  assert.ok(gold.radius > weak.radius);
  assert.ok(gold.land - gold.fired < weak.land - weak.fired);
});

test('06 · easing off the helm steadies the gold reticle. A guard riposte also cancels drift', () => {
  for (const move of ['coast', 'steady', 'riposte']) {
    const s = new Pirates(16, [0, 1]);
    Object.assign(s.crew[0], { x: 0, z: 2.43 });
    Object.assign(s.crew[1], { x: 0, z: -2.41 });
    until(s, 16, () => pad(1, 0, true));
    const steering = move === 'steady' ? 0 : 1;
    until(s, 26, () => pad(steering, 0, true));
    if (move === 'riposte') s.crew[0].riposte = true;
    const reticle = s.aim(0)!;
    tick(s, pad(steering));
    const shot = s.shots[0];
    assert.ok(shot.charged);
    assert.deepEqual(shot.dst, reticle.dst);
    assert.equal(shot.dst.x === 0, move !== 'coast');
    until(s, shot.land);
    assert.equal(s.crew[1].hp, move === 'coast' ? 3 : 2);
  }
});

test('08 · the high hop clears ordinary waves. A short then long pair pays only when both clear', () => {
  const s = new Tide(9);
  while (!s.done) {
    const n = s.next,
      left = n ? n.at - s.frame : 999;
    const adaptive = n?.pair === 1 ? left <= 22 && left > 18 : left <= 26;
    tick(s, adaptive ? A : idle, left <= 26 ? A : idle);
  }
  assert.equal(s.crew[0].doubles, s.waves.filter((w) => w.pair === 2).length);
  assert.ok(s.crew[0].doubles >= 2);
  assert.equal(s.crew[1].doubles, 0);
  assert.equal(s.crew[0].clears, s.waves.length);
  assert.ok(s.scores[0] > s.scores[1]);
});

test('11 · reservations follow physical shells through both swaps and can be corrected at reduced value', () => {
  const s = new Shells(11);
  until(s, s.pauseAt + 1);
  const home = s.puzzle.home;
  assert.equal(s.correct, 2);
  s.tick([A, pad(1, 0, true), idle, idle], 1);
  for (let f = 0; f < s.holdFor; f++) tick(s, A, A);
  assert.equal(s.crew[0].tag, home);
  assert.notEqual(s.crew[1].tag, home);
  until(s, s.answerAt + 1);
  assert.equal(s.correct, 0);
  assert.equal(s.crew[0].cursor, s.correct);
  while (s.crew[1].cursor !== s.correct && s.phase < s.reveal - 2) {
    tick(s, idle, pad(-1));
    tick(s);
  }
  tick(s, idle, A);
  until(s, s.reveal + 1);
  assert.ok(s.scores[0] >= 154);
  assert.ok(s.scores[1] > 70 && s.scores[1] < 100);
  assert.equal(s.scores[2], 0);
});

test('12 · leaning out and correcting earns a lifebuoy. A fall uses it once and idle earns nothing', () => {
  const s = new Banana(2, [0, 1]);
  while (!s.done && !s.crew[0].ring) s.tick([null, idle, idle, idle], 1);
  assert.equal(s.crew[0].ring, true);
  const p = s.crew[0];
  while (!s.done && !p.rescues) tick(s, pad(1));
  assert.equal(p.rescues, 1);
  assert.equal(p.ring, false);
  assert.equal(p.fall, -1);
  while (!s.done) tick(s, pad(1));
  assert.ok(p.fall > p.saved);
  assert.equal(s.scores[1], 0);
});

test('12 · an extra ring scores, but riders cannot stack multiple lives', () => {
  const s = new Banana(4, [0, 1]);
  const p = s.crew[0];
  while (!s.done && p.catches < 2) s.tick([null, null, null, null], 3);
  assert.equal(p.ringScore, 64);
  assert.ok(p.ring);
  assert.equal(p.rescues, 0);
  while (!s.done) s.tick([pad(1), null, null, null], 3);
  assert.equal(p.rescues, 1);
  assert.ok(p.fall > p.saved);
});

test('14 · easing once under the lunging fish trades speed for a heavier catch. Holding slack cannot catch it', () => {
  const s = new Angling(6);
  while (!s.done && (!s.crew[0].count || !s.crew[1].count)) {
    const hands = s.crew.map((p, i) =>
      i === 2
        ? B
        : i === 0 && s.frame + 1 === p.switchAt
          ? B
          : p.tension > 0.849
            ? B
            : p.tension < 0.8
              ? A
              : idle,
    );
    s.tick(hands, 2);
  }
  const [large, normal, loose] = s.crew;
  assert.equal(large.bigFish, 1);
  assert.ok(large.last > normal.last + 1000);
  assert.ok(large.catch > normal.catch);
  assert.equal(loose.count, 0);
});

test('15 · a long press spends one private token, even on a duplicate or seal', () => {
  for (const contest of [false, true]) {
    const s = new Chests(7);
    until(s, s.open);
    tick(s, A, contest ? A : pad(-1, 0, true));
    until(s, s.open + s.commit + 1, () => A);
    assert.equal(s.crew[0].chipRound, -1);
    assert.equal(s.crew[0].bold, true);
    assert.deepEqual(s.scores, [0, 0, 0, 0]);
    until(s, s.reveal + 1);
    assert.equal(s.crew[0].chipRound, 0);
    assert.equal(s.scores[0], contest ? 0 : s.cash[2] * 2);
    until(s, s.length + s.open);
    until(s, s.length + s.open + 48, () => A);
    assert.equal(s.crew[0].bold, false);
  }
  const duel = new Chests(9, [0, 1]);
  until(duel, duel.open);
  tick(duel, A, pad(1, 0, true));
  until(duel, duel.open + 33, () => A);
  until(duel, duel.protect);
  tick(duel, idle, A);
  until(duel, duel.reveal + 1);
  assert.ok(duel.crew[0].trapped);
  assert.equal(duel.crew[0].chipRound, 0);
  assert.equal(duel.scores[0], 0);
});
