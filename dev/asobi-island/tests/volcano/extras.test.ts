import test from 'node:test';
import assert from 'node:assert/strict';
import { axis, action, idle } from '../../src/mini/volcano/sim/base';
import { Smith } from '../../src/mini/volcano/sim/smith';
import { Train, W } from '../../src/mini/volcano/sim/train';
import { Hoses, FLIGHT } from '../../src/mini/volcano/sim/hoses';
import { Crystal } from '../../src/mini/volcano/sim/crystal';
import { Sorting } from '../../src/mini/volcano/sim/sorting';
import { Puck, boards, atX, atZ, RAIL_Y, BORDER } from '../../src/mini/volcano/sim/puck';

test('65 bellows raise heat, timing at impact matters and an overheated billet locks the hammer', () => {
  const s = new Smith(4, [0, 1]),
    p = s.people[0],
    q = s.people[1];
  const feed = action(false, true);
  while (p.heat < s.goal + 0.021) s.tick([feed, feed], 2);
  s.tick([action(), feed], 2);
  for (let j = 0; j < 7; j++) s.tick([idle, feed], 2);
  assert.equal(p.hit, 0);
  s.tick([idle, feed], 2);
  assert.equal(p.hit, 1);
  assert.ok(p.score > 85);
  assert.ok(p.heat < s.goal);
  while (!q.cool && s.frame < 180) s.tick([idle, feed], 2);
  assert.ok(q.cool);
  assert.equal(q.burn, 1);
  s.tick([idle, action()], 2);
  assert.equal(q.at, -111);
});

test('66 turbo takes a cart, reverse is ignored and intersecting trains collide simultaneously', () => {
  const s = new Train(572, [0, 2]),
    p = s.people[0],
    q = s.people[2];
  const before = 5 * W + 3;
  p.head = before;
  p.dir = p.turn = 1;
  p.ticks = 1;
  q.head = 5 * W + 11;
  q.ticks = 26;
  s.carts.clear();
  s.carts.add(before + 1);
  s.tick([axis(-1, 0, true), idle, idle], 2);
  assert.equal(p.head, before + 1);
  assert.deepEqual(p.tail, [before]);
  assert.equal(p.period, 8);
  assert.equal(p.best, 1);
  p.head = 5 * W + 6;
  q.head = 5 * W + 8;
  p.dir = p.turn = 1;
  q.dir = q.turn = -1;
  p.ticks = q.ticks = 1;
  s.tick([idle, idle, idle], 2);
  assert.ok(p.back > 0);
  assert.equal(p.back, q.back);
  assert.equal(p.tail.length, 0);
  assert.equal(p.best, 1);
  for (let n = 0; n < 59; n++) s.tick([idle, idle, idle], 2);
  assert.equal(p.back, 0);
  assert.ok(p.head !== q.head);
});

test('66 sharp turns, walls, fresh lava and the player’s own tail use the same grid', () => {
  for (const which of ['edge', 'heat', 'own']) {
    const s = new Train(13, [1, 3]),
      p = s.people[1];
    p.head = which === 'edge' ? 6 : 5 * W + 6;
    p.dir = p.turn = 1;
    p.ticks = 1;
    if (which === 'heat') s.hot.set(p.head - W, { at: 1, until: 150 });
    if (which === 'own') p.tail = [p.head - 1, p.head - 1 - W, p.head - W];
    s.tick([idle, axis(0, -1), idle, idle], 2);
    assert.ok(p.back, which);
    assert.equal(p.crash, 1);
  }
});

test('66 a returning train cannot spawn in a tile being entered on that tick', () => {
  const s = new Train(11, [0, 1]);
  const p = s.people[s.active[0]],
    q = s.people[s.active[1]];
  const dest = 5 * W + 6;
  p.head = dest - 1;
  p.dir = p.turn = p.ticks = 1;
  q.back = 1;
  s.carts.clear();
  Object.defineProperty(s, 'random', { value: () => (dest + 0.5) / (W * 11) });
  s.tick([idle, idle], 1);
  assert.equal(p.head, dest);
  assert.equal(q.back, 0);
  assert.notEqual(q.head, dest);
});

test('67 projectiles extinguish only after flight, consume finite water and recharge on release', () => {
  const s = new Hoses(53, [0, 1]),
    p = s.people[0],
    q = s.people[1];
  s.events.splice(0, s.events.length, { tick: 1, slot: 1, hp: 4 });
  for (let n = 0; n < FLIGHT + 2; n++) s.tick([action(), axis(1, 0, true)], 2);
  assert.equal(p.fires[1].hp, 4);
  assert.ok(p.projectiles.length > 0);
  for (let n = 0; n < 14; n++) s.tick([action(), axis(1, 0, true)], 2);
  assert.equal(p.saved, 1);
  assert.equal(p.fires[1].hp, 0);
  assert.equal(q.saved, 0);
  while (!p.low && s.frame < 130) s.tick([action(), idle], 2);
  assert.ok(p.low);
  assert.equal(p.water, 0);
  for (let j = 0; j < 70; j++) s.tick([idle, idle], 2);
  assert.equal(p.water, 1);
  assert.equal(p.low, false);
});

test('68 thrust changes vertical velocity, central crystals score and wall hits reset chains', () => {
  const s = new Crystal(35, [0, 3]),
    p = s.people[0],
    q = s.people[3];
  s.gates[0] = { cross: 2, y: p.y, half: 1 };
  q.y = 0.631;
  s.tick([action(), idle, idle, idle], 1);
  assert.ok(p.vy > 0 && q.vy < 0);
  s.tick([action(), idle, idle, idle], 1);
  assert.equal(p.collect, 1);
  assert.ok(p.score > 100);
  assert.equal(q.damage, 1);
  for (let i = 0; i < 55; i++) s.tick([action(), idle, idle, idle], 1);
  assert.ok(p.damage > 0);
  assert.equal(p.combo, 0);
});

test('69 branch decisions are latched as the cart passes each switch', () => {
  const s = new Sorting(43, [0, 3]),
    p = s.people[0];
  const w = s.job;
  w.target = 0;
  s.tick([axis(-1, 0, true), idle, idle, idle], 2);
  assert.equal(p.switches[0], -1);
  const advance = (frame: number) => {
    while (s.frame < frame) s.tick([idle, idle, idle, idle], 2);
  };
  advance(w.fork);
  assert.equal(p.first, 0);
  s.tick([axis(1, 0, true), idle, idle, idle], 2);
  assert.equal(p.switches[1], 1);
  advance(w.split);
  assert.equal(p.destination, 0);
  advance(w.end);
  assert.ok(p.reward > 0);
  assert.equal(p.saved, 1);
  assert.equal(s.people[3].saved, 0);
});

test('70 the same puck reflects on a closed side, accelerates on smash and scores only at active goals', () => {
  const s = new Puck(84, [1, 3]),
    p = s.people[1],
    q = s.people[3],
    b = s.puck;
  const place = (corner: number, h: number, lateral: number) => {
    const normal = boards[corner];
    b.x = atX(normal, h, lateral);
    b.z = atZ(normal, h, lateral);
    b.vx = normal.x * 7.36;
    b.vz = normal.z * 7.36;
  };
  s.start = 0;
  place(2, BORDER - 0.3, 0);
  s.tick([idle, idle, idle, idle], 2);
  assert.ok(!s.waiting);
  assert.ok(b.vx < 0);
  place(p.corner, RAIL_Y - 0.8, 0);
  s.tick([idle, action(), idle, idle], 2);
  assert.equal(p.saved, 1);
  assert.equal(p.smashes, 1);
  assert.ok(Math.hypot(b.vx, b.vz) > 9.8);
  place(q.corner, BORDER - 0.296, 1.66);
  s.tick([idle, idle, idle, idle], 2);
  assert.equal(s.winner, 1);
  assert.equal(q.conceded, 1);
  assert.equal(p.goals, 1);
  assert.ok(s.waiting);
});
