import assert from 'node:assert/strict';
import test from 'node:test';
import { pad, idle } from '../../src/mini/beach/rules/base';
import { Melon } from '../../src/mini/beach/rules/melon';
import { Fruit } from '../../src/mini/beach/rules/fruit';
import { Sand } from '../../src/mini/beach/rules/sand';
import { Dive } from '../../src/mini/beach/rules/dive';
import { Skip } from '../../src/mini/beach/rules/skip';
import { Hunt } from '../../src/mini/beach/rules/hunt';
import { Surf } from '../../src/mini/beach/rules/surf';
import { tick, until } from './util';

test('04 · the hint is approximate, available after the cutoff, and still useful to a lost player', () => {
  const s = new Melon(3);
  const command = (i: number, when: number) => {
    const p = s.crew[i],
      t = s.phase >= s.trail ? s.footprint(i) : s.targets[i];
    return pad((t.x - p.x - p.vx * 0.05) * 6, (t.z - p.z - p.vz * 0.05) * 6, s.frame === when);
  };
  until(s, s.hide);
  while (s.frame < s.length) tick(s, command(0, s.trail - 1), command(1, s.trail + 44));
  const [fast, safe] = s.crew;
  assert.ok(fast.early && !safe.early);
  assert.ok(s.scores[0] > s.scores[1] && s.scores[1] > 84);
  assert.ok(safe.error > 0.01);
  assert.ok(fast.error < 0.1);
  assert.equal(s.scores[2], 0);
});
test('05 · passing up a duplicate protects the two-fruit set and gold can replace any fruit', () => {
  const race = (last: number) => {
    const s = new Fruit(81);
    s.drops.length = 0;
    [0, 1, 0, last, 4].forEach((kind, j) =>
      s.drops.push({ kind, at: 49 + j * 59, lane: j === 2 ? 0.79 : 0, drift: 0, life: 96 }),
    );
    while (s.frame < 230) {
      const p = s.crew[1];
      const aim = s.drops[s.cursor].lane;
      tick(s, idle, pad((aim - p.x - 0.063 * p.speed) * 6));
    }
    return s;
  };
  for (const kind of [2, 3]) {
    const s = race(kind);
    assert.equal(s.crew[0].mixes, 1);
    assert.equal(s.crew[1].mixes, 0);
    assert.ok(s.scores[0] > s.scores[1]);
    assert.equal(s.crew[0].tray.length, 0);
    assert.equal(s.crew[1].tray.length, 2);
    until(s, 290);
    assert.equal(s.crew[1].tray.length, 0);
  }
});
test('07 · loose and cured sand react differently to the tide. Only a timed loose crest pays', () => {
  const s = new Sand(9);
  while (s.frame < s.judge + 1) {
    s.tick(
      [0, 1, 2, 3].map((i) => {
        const p = s.crew[i];
        const want = s.frame <= s.wave && i !== 1 ? s.crest : s.goal;
        const delta = want - p.height - (p.rate * Math.abs(p.rate)) / 1020;
        return pad(0, 0, delta > 0.38 || (i === 0 && s.frame === s.wave - 6), delta < -0.38);
      }),
      2,
    );
  }
  const [timed, safe, high] = s.crew;
  assert.equal(timed.lost, s.erosion);
  assert.equal(timed.bonus, s.surge);
  assert.ok(safe.hard && high.hard);
  assert.equal(safe.lost + safe.bonus + high.lost + high.bonus, 0);
  assert.ok(timed.exact > safe.exact && safe.exact >= 98);
});

test('10 · a vent triggers only when rising with B, adds breath once and stops boosting on release', () => {
  const s = new Dive(42, [0, 1]);
  const [p, q] = s.crew;
  const x = s.vent(0).x;
  for (let k = 0; k < 100; k++) {
    const dive = pad((x - p.x - 0.067 * p.vx) * 6, 0, true);
    tick(s, dive, dive);
  }
  assert.ok(p.depth > s.vent(0).depth + 0.34);
  assert.equal(p.lifts, 0);
  const b = pad(0, 0, false, true);
  for (let k = 0; k < 60 && !p.jet; k++) tick(s, b, pad(0, -1));
  assert.equal(p.lifts, 1);
  assert.equal(q.lifts, 0);
  assert.ok(p.air > q.air + 0.26);
  for (let k = 0; k < 13; k++) tick(s, b, pad(0, -1));
  assert.ok(q.depth > p.depth + 0.21);
  tick(s);
  assert.ok(!p.jet && !s.breathing(0));
  until(s, p.plume + s.ventDelay);
  assert.ok(s.breathing(0));
  assert.notEqual(x, s.vent(0).x);
});

test('13 · the ring prediction agrees with the first crossing, never awards a fake bounce', () => {
  const s = new Skip(9);
  while (s.frame < s.length) {
    const controls = s.crew.map((p, i) =>
      pad(
        s.frame < 130 && Math.abs(s.guide - p.angle) > 0.169 ? Math.sign(s.guide - p.angle) : 0,
        0,
        s.frame === (i ? 279 : 267),
        s.frame % 8 === 0,
      ),
    );
    s.tick(controls, 2);
  }
  const [ring, short] = s.crew;
  assert.ok(ring.ringAt > s.fire && short.ringAt < 0);
  assert.ok(ring.power >= ring.lower && ring.power <= ring.upper);
  assert.ok(short.power < short.lower);
  for (const p of [ring, short]) assert.ok(Math.abs(p.impact - s.landing(p.angle, p.power)) < 0.001);
  assert.ok(ring.bounce > short.bounce);
  assert.equal(Math.floor(s.scores[0] / 100), ring.bounce);
});

test('16 · a rival can claim the next public cache once and the trail expires', () => {
  const s = new Hunt(186, [0, 2]);
  const first = s.sites[0];
  const p = s.crew[0],
    rival = s.crew[2];
  p.x = first.x;
  p.z = first.z;
  rival.x = 0;
  tick(s, pad(0, 0, true));
  until(s, s.strike + 1);
  const clue = s.clue!;
  assert.ok(clue);
  const cache = s.sites[clue.site];
  while (s.frame < clue.at + 130 && s.clue === clue) {
    const dx = clue.toX - rival.x,
      dz = clue.toZ - rival.z;
    s.tick(
      [
        idle,
        idle,
        pad((dx - rival.vx * 0.047) * 5, (dz - rival.vz * 0.047) * 5, Math.hypot(dx, dz) < 0.214),
        idle,
      ],
      2,
    );
  }
  assert.equal(rival.claims, 1);
  assert.equal(rival.score, cache.value + s.chain);
  assert.notEqual(s.clue?.site, clue.site);
  until(s, s.frame + s.flash);
  assert.equal(s.clue, null);
  assert.equal(rival.claims, 1);
});

test('17 · the high red route requires a spin and a level landing. Gold is viable without the risk', () => {
  const s = new Surf(1);
  while (!s.done)
    s.tick(
      s.crew.map((p, i) => {
        const ramp = s.next(i),
          red = ramp?.ruby != null && i < 2;
        if (i === 3 || !ramp) return idle;
        const x = red ? ramp.ruby! : ramp.x;
        return pad(
          (x - p.x - p.vx * 0.067) * 6,
          0,
          s.until(i) < (red ? 0.321 : 0.238) && s.until(i) > 0.014,
          i !== 1 && s.frame - p.jump > 4 && s.frame - p.jump < 36,
        );
      }),
      2,
    );
  const [risk, unturned, safe, idlePlayer] = s.crew;
  assert.ok(risk.rubies >= 3 && unturned.clear > 6 && safe.tricks > 6);
  assert.equal(unturned.rubies + safe.rubies + idlePlayer.rubies, 0);
  assert.ok(risk.finish < safe.finish && safe.finish < unturned.finish);
  assert.equal(s.order[3], 3);
});
