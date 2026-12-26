import test from 'node:test';
import assert from 'node:assert/strict';
import type { Input, MiniSim } from '../../src/contracts';
import { createFeature } from '../../src/mini/feature/sim';
import { idle, seats } from '../../src/mini/feature/sim/base';
import { Raft, RAFT_RADIUS, DASH_RELOAD, BODY_RADIUS } from '../../src/mini/feature/sim/raft';
import { Boulder, RUN_LANE, runTarget, RUN_LENGTH } from '../../src/mini/feature/sim/boulder';
import {
  Cart,
  DERAIL,
  BOOST,
  LIMIT,
  SPLITS,
  splitAt,
  trackX,
  occupied,
  TOP,
} from '../../src/mini/feature/sim/cart';

const input = (x = 0, y = 0, a = false, b = false): Input => ({ x, y, a, b });
const jump = input(0, 0, true);
const defend = input(0, 0, false, true);
const empty = seats.map(() => idle);
function ticks(s: MiniSim, n: number, inputs: (Input | null)[] = empty) {
  for (let i = 0; i < n && !s.done; i++) s.tick(inputs, 2);
}

for (const id of [9, 18, 36]) {
  test(id + ' deterministic full sessions, active seats only, final rank and no mutation after finish', () => {
    for (let level = 0; level < 4; level++) {
      const seed = 34689 + level,
        active = level === 0 ? [1, 3] : level === 1 ? [1, 2, 0] : [...seats];
      const a = createFeature(id, seed, active),
        b = createFeature(id, seed, active);
      let commands: (Input | null)[] = [];
      let frame = 0;
      while (!a.done && frame <= a.duration * 60) {
        const i = frame++;
        commands = [
          null,
          input(Math.sin(0.02 * i), Math.cos(0.03 * i), i % 88 === 0, i % 53 < 7),
          null,
          i < 240 ? input(-1) : null,
        ];
        a.tick(commands, level);
        b.tick(commands, level);
        if (i % 313 === 0) assert.equal(JSON.stringify(a), JSON.stringify(b));
      }
      assert.ok(a.done && a.time <= a.duration);
      assert.deepEqual([...a.order].sort(), [0, 1, 2, 3]);
      assert.deepEqual([...a.order.slice(0, active.length)].sort(), [...active].sort());
      assert.ok(
        a.scores.every((score, i) => Number.isInteger(score) && score >= 0 && (active.includes(i) || !score)),
      );
      assert.ok(a.order.every((seat, j) => !j || a.scores[seat] <= a.scores[a.order[j - 1]]));
      const old = JSON.stringify(a);
      for (let i = 0; i < 7; i++) a.tick([jump, jump, jump, jump], level);
      assert.equal(JSON.stringify(a), old);
      assert.equal(JSON.stringify(b), old);
    }
  });
  test(id + ' independent local controllers and CPU replacement', () => {
    const a = createFeature(id, 100, [0, 1, 2, 3]);
    const first = [input(-1, 0, true), input(1, 0, false, true), input(1), input(-1)];
    for (let j = 0; j < 180; j++) a.tick(j === 1 ? empty : first, 1);
    const before = JSON.stringify(a);
    ticks(a, 60, []);
    assert.notEqual(JSON.stringify(a), before);
    assert.ok(a.hud?.(3).rank);
  });
}

test('raft displacement, changing slope, weight transfer and restoring buoyancy', () => {
  const s = new Raft(991);
  const slope: number[] = [],
    height: number[] = [];
  for (let k = 0; k < 330; k++) {
    s.tick(empty, 1);
    slope.push(s.sx);
    height.push(s.h);
    assert.ok(Number.isFinite(s.deck(0, 0)) && Number.isFinite(s.water(0, 0)));
    assert.ok(Math.abs(s.sx) < 0.8 && Math.abs(s.sz) < 0.8);
  }
  assert.ok(Math.max(...slope) - Math.min(...slope) > 0.03);
  assert.ok(Math.max(...height) - Math.min(...height) > 0.026);
  const loaded = new Raft(991, [0, 1]),
    other = new Raft(991, [0, 1]);
  for (const i of [0, 1]) {
    loaded.people[i].x = 2.1;
    other.people[i].x = -2.1;
  }
  ticks(loaded, 16);
  ticks(other, 16);
  assert.ok(loaded.sx < other.sx);
});

test('tackle connects, bracing deflects, charge is finite, exhaustion and recovery', () => {
  function duel(brace: boolean) {
    const s = new Raft(118, [0, 2]);
    Object.assign(s.people[0], { x: -0.99, z: 0 });
    Object.assign(s.people[2], { x: 0.99, z: 0 });
    ticks(s, 12, [input(1, 0, true), null, brace ? defend : idle]);
    return s;
  }
  const solid = duel(false),
    defended = duel(true);
  assert.ok(solid.effects.some((e) => e.kind === 'push'));
  assert.ok(defended.effects.some((e) => e.kind === 'block'));
  assert.ok(solid.people[2].x > defended.people[2].x);
  assert.ok(defended.people[0].recoil > 0);
  assert.ok(defended.people[2].counterUntil > defended.time && defended.people[2].cool === 0);
  assert.ok(solid.people[0].cool > 0 && solid.people[0].cool < DASH_RELOAD);
  assert.ok(
    Math.hypot(solid.people[0].x - solid.people[2].x, solid.people[0].z - solid.people[2].z) >=
      BODY_RADIUS * 2 - 0.001,
  );
  const hold = new Raft(82);
  ticks(hold, 136, [defend, idle, idle, idle]);
  assert.ok(hold.people[0].broken > 0 && !hold.people[0].guard);
  ticks(hold, 107);
  assert.ok(hold.people[0].stamina > 0.35);
});

test('raft ring out uses edge crossing time; last survivor wins', () => {
  const s = new Raft(933, [2, 1]);
  const p = s.people[2];
  p.x = RAFT_RADIUS - 0.05;
  p.z = 0;
  p.vx = 8;
  ticks(s, 2);
  assert.ok(s.done && p.lost > 0 && p.lost < 2 / 60);
  assert.equal(s.living, 1);
  assert.equal(s.order[0], 1);
  assert.equal(s.hud(1).remaining, 1);
  assert.ok(s.effects.some((e) => e.kind === 'splash' && e.player === 2));
});

test('runner lanes, held movement repeat, directional edge and jump edges', () => {
  const s = new Boulder(83, [0]);
  const p = s.people[0];
  p.x = p.lane = 0;
  ticks(s, 4, [input(1)]);
  assert.equal(p.lane, 1);
  ticks(s, 18, [input(1)]);
  assert.equal(p.lane, 2);
  ticks(s, 3, [input(-1)]);
  assert.equal(p.lane, 1);
  ticks(s, 64, [jump]);
  assert.equal(p.air, 0);
  assert.equal(s.effects.filter((e) => e.kind === 'jump').length, 1);
  assert.equal(runTarget(-RUN_LANE * 2), 0);
  assert.equal(runTarget(RUN_LANE * 2), 4);
});

test('runner preview windows: log, branch, no jump through a boulder and bonus collection', () => {
  function row(which: number, action: Input, lane = 0) {
    const s = new Boulder(86, [0]),
      p = s.people[0],
      row = s.rows[which];
    Object.assign(p, {
      speed: 10.45,
      distance: row.d - 3.1,
      x: lane * RUN_LANE,
      lane,
      row: which,
      bonusRow: which,
    });
    s.rock = p.distance - 12;
    ticks(s, 22, [action]);
    return s;
  }
  assert.equal(row(0, idle).people[0].faults, 1);
  assert.equal(row(0, jump).people[0].faults, 0);
  assert.equal(row(1, jump).people[0].faults, 1);
  assert.equal(row(1, defend).people[0].faults, 0);
  assert.equal(row(2, jump).people[0].faults, 1);
  const clear = row(2, idle, 2);
  ticks(clear, 25);
  assert.equal(clear.people[0].faults, 0);
  assert.equal(clear.people[0].tokens, 1);
  assert.ok(clear.people[0].boost > 0);
  const chain = row(2, idle, 2);
  chain.people[0].chain = 1;
  ticks(chain, 25);
  assert.equal(chain.people[0].chain, 2);
  assert.ok(chain.people[0].boost > clear.people[0].boost);
});

test('an idle runner is overtaken; a correctly timed single-player run finishes', () => {
  const failure = new Boulder(113, [0]);
  ticks(failure, 2600);
  assert.ok(failure.done && failure.people[0].out && !failure.people[0].finished);
  const s = new Boulder(114, [0]),
    p = s.people[0];
  for (let k = 0; !s.done && k < 2450; k++) {
    const row = s.rows[p.row],
      aim = row?.cells[0],
      near = row && row.d - p.distance < 3.85;
    const lane = (aim === 'rock' ? 1 : 0) - 2;
    const safe = row?.cells[lane + 2];
    s.tick([input(Math.sign(lane - p.lane), 0, !!near && safe === 'log', !!near && safe === 'gate')], 2);
  }
  assert.ok(s.done && p.finished && p.distance === RUN_LENGTH);
  assert.equal(s.hud(0).distance, 0);
  assert.equal(s.hud(0).progress, 1);
});

test('four rail sets fork and merge continuously; busy rails and canyon crossings block changes', () => {
  for (const split of SPLITS) {
    assert.equal(splitAt(split.start), 0);
    assert.equal(splitAt(split.end), 0);
    assert.ok(splitAt(split.start + 29) > 6);
    assert.ok(Math.abs(trackX(split.end - 0.1, 0.5) - trackX(split.end, 0.5)) < 0.15);
  }
  const occupiedCart = new Cart(155);
  for (const p of occupiedCart.people) p.speed = TOP;
  const prior = occupiedCart.people.map((p) => p.lane);
  ticks(
    occupiedCart,
    1,
    seats.map(() => input(1)),
  );
  assert.deepEqual(
    occupiedCart.people.map((p) => p.lane),
    prior,
  );
  const s = new Cart(156, [0]);
  Object.assign(s.people[0], { lane: -0.5, turnFrom: -0.5, distance: 129, gate: 3, speed: TOP });
  ticks(s, 1, [input(1)]);
  assert.equal(s.people[0].lane, -0.5);
  ticks(s, 1, [input(-1)]);
  assert.equal(s.people[0].lane, -1.5);
});

test('boost pads, rubble, rail gaps and speed-limit brakes materially change cart performance', () => {
  function gateTest(idx: number, command: Input, offset = 10) {
    const s = new Cart(241, [0]),
      p = s.people[0];
    const g = s.gates[idx];
    const lane = [-1.5, -0.5, 0.5, 1.5].find((k) => occupied(g, k))!;
    Object.assign(p, {
      speed: TOP,
      gate: idx,
      lane,
      turnFrom: lane,
      distance: g.d - offset,
      x: trackX(g.d - offset, lane),
    });
    ticks(s, 33, [command]);
    return s;
  }
  const faster = gateTest(0, idle).people[0];
  assert.ok(faster.tokens === 1 && faster.boost > 0 && faster.boost <= BOOST && faster.speed > TOP);
  for (const idx of [1, 3, 5]) {
    const bad = gateTest(idx, idle);
    assert.ok(bad.people[0].stun > 0 && bad.people[0].stun <= DERAIL);
    assert.ok(bad.effects.some((e) => e.kind === 'derail'));
    assert.ok(!gateTest(idx, jump).people[0].stun);
    ticks(bad, 90);
    assert.ok(bad.effects.some((e) => e.kind === 'recover'));
  }
  assert.ok(gateTest(4, idle).people[0].stun);
  const safe = gateTest(4, defend).people[0];
  assert.ok(!safe.stun && safe.scrape && safe.speed <= LIMIT / 3.6);
  const precise = gateTest(4, defend, 8.3).people[0];
  assert.ok(precise.scrape && precise.boost > 0);
  const slow = gateTest(4, defend, 11.4).people[0];
  assert.ok(slow.scrape && !slow.boost && !slow.stun);
});

test('four carts cannot pass through one another, including during jumps and derail recovery', () => {
  for (let k = 1; k <= 6; k++) {
    const s = new Cart(k);
    while (!s.done) {
      s.tick([], k % 4);
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 4; j++) {
          const a = s.people[i],
            b = s.people[j];
          if (a.finished || b.finished) continue;
          assert.ok(Math.hypot(a.x - b.x, a.distance - b.distance) > 1.83);
        }
    }
  }
});
