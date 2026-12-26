import test from 'node:test';
import assert from 'node:assert/strict';
import { action, idle } from '../../src/mini/volcano/sim/base';
import { Smith, CHARGE } from '../../src/mini/volcano/sim/smith';
import { Train, W, LOOSE_TIME } from '../../src/mini/volcano/sim/train';
import { Hoses } from '../../src/mini/volcano/sim/hoses';
import { Crystal } from '../../src/mini/volcano/sim/crystal';
import { Sorting, PAIR_REWARD } from '../../src/mini/volcano/sim/sorting';
import { Puck, boards, atX, atZ, RAIL_Y, BORDER, RALLY, GOAL_SCORE } from '../../src/mini/volcano/sim/puck';
const still = [idle, idle, idle, idle];

test('65 a charged release in the core defeats ordinary taps. Holding forever or striking cold does not work', () => {
  const s = new Smith(4);
  const [a, b, c, d] = s.people;
  for (const p of [a, b, c]) p.heat = s.goal + 0.119;
  for (let t = 0; t < CHARGE; t++) s.tick([action(), action(t === 0), action(), action()], 1);
  assert.equal(a.hit, 0);
  assert.equal(b.hit, 1);
  for (let t = 0; t < 8; t++) s.tick([idle, idle, action(), idle], 1);
  assert.equal(a.heavy, 1);
  assert.equal(b.heavy, 0);
  assert.ok(a.score > b.score + 100);
  assert.ok(a.heat < b.heat);
  assert.equal(c.hit, 0);
  assert.equal(d.hit, 0);
  assert.equal(d.strong, true);
});

test('66 a crash sheds a finite trail. A rival can collect it, without earning a duplicate ordinary cart credit', () => {
  const s = new Train(41, [1, 3]),
    p = s.people[1],
    q = s.people[3];
  const edge = 6 * W - 1;
  p.head = edge;
  p.dir = p.turn = 1;
  p.ticks = 1;
  p.tail = [1, 2, 3, 4, 5].map((k) => edge - k);
  q.head = edge - 6;
  q.dir = q.turn = 1;
  q.ticks = 2;
  s.carts.clear();
  s.hot.set(edge - 3, { at: 1, until: 290 });
  s.tick(still, 1);
  assert.deepEqual([...s.loose.keys()], [edge - 2, edge - 4, edge - 5]);
  assert.ok(!s.loose.has(edge - 1) && !s.loose.has(edge - 3));
  assert.equal(s.carts.size, 7);
  assert.ok([...s.carts].every((n) => !s.loose.has(n)));
  s.tick(still, 1);
  assert.equal(q.salvaged, 1);
  assert.equal(q.total, 0);
  assert.equal(q.tail.length, 1);
  assert.equal(q.best, 1);
  assert.ok(!s.loose.has(edge - 5));
  p.back = q.back = LOOSE_TIME + 15;
  while (s.frame <= LOOSE_TIME) s.tick(still, 1);
  assert.equal(s.loose.size, 0);
});

test('67 simultaneous splash needs the second fire. Breaking the only blue barrel early loses that opportunity', () => {
  const s = new Hoses(30, [0, 2]);
  s.events.splice(0, s.events.length, { tick: 1, slot: 2, hp: 8, tank: true }, { tick: 36, slot: 0, hp: 8 });
  for (let f = 0; f < 96; f++) {
    s.tick([action(f >= 34 && f < 46), idle, action(), idle], 0);
  }
  const a = s.people[0],
    b = s.people[2];
  assert.equal(a.doubles, 1);
  assert.equal(a.together, 2);
  assert.equal(a.saved, 2);
  assert.equal(b.saved, 1);
  assert.equal(b.together, 1);
  assert.ok(!a.tank && !b.tank);
  assert.ok(a.score > b.score + 117 && a.water > b.water);
});

test('67 a held trigger cannot refill an empty tank. Releasing it restores pressure before the next volley', () => {
  const s = new Hoses(5, [0, 2]);
  const p = s.people[0];
  for (let f = 0; f < 199; f++) s.tick([action(), idle, idle, idle], 0);
  assert.equal(p.water, 0);
  assert.ok(p.low && !p.stream && !p.projectiles.length);
  for (let f = 0; f < 19; f++) s.tick(still, 0);
  assert.ok(p.low && p.water > 0);
  s.tick([action(), idle, idle, idle], 0);
  assert.ok(!p.stream);
  for (let f = 0; f < 20; f++) s.tick(still, 0);
  s.tick([action(), idle, idle, idle], 0);
  assert.ok(!p.low && p.stream);
});

test('68 the narrow crystal route and the wide opening are both flyable. The divider and a narrow miss cost a hit', () => {
  const s = new Crystal(2);
  const [wide, gold, divider, miss] = s.people;
  s.gates[0] = { cross: 1, y: 1.19, half: 1.03, risk: 3.476 };
  wide.y = 1.19;
  gold.y = 3.476;
  divider.y = 2.48;
  miss.y = 3.11;
  s.tick(still, 1);
  assert.equal(wide.collect, 1);
  assert.equal(gold.gold, 1);
  assert.ok(gold.score > wide.score + 120);
  assert.equal(divider.damage, 1);
  assert.equal(miss.damage, 1);
  assert.ok(!divider.score && !miss.score);
});

test('69 two trains coexist. A switch after the first crossing affects only the second freight and earns the pair', () => {
  const s = new Sorting(19, [1, 3]);
  while (s.n < 2) s.tick(still, 1);
  const lead = s.job,
    second = s.jobs[3];
  assert.equal(lead.pair, 'lead');
  assert.equal(second.pair, 'follow');
  assert.ok(second.start < lead.fork && second.fork < lead.end);
  lead.target = 1;
  second.target = 3;
  const yes = s.people[1],
    early = s.people[3];
  while (s.frame < lead.fork + 1) {
    s.tick([idle, action(s.frame === lead.fork), idle, action(s.frame === lead.fork - 2)], 1);
  }
  assert.equal(yes.first, 0);
  assert.equal(yes.switches[1], 1);
  assert.equal(early.first, 2);
  while (s.frame < second.fork) s.tick(still, 1);
  assert.equal(yes.trailing.first, 2);
  assert.equal(yes.destination, 1);
  while (s.frame < second.end) s.tick(still, 1);
  assert.equal(yes.destination, 3);
  assert.equal(yes.pairs, 1);
  assert.equal(early.pairs, 0);
  assert.ok(yes.reward >= PAIR_REWARD + 144);
  assert.ok(yes.reward > early.reward);
});

test('70 wall rebounds and repeated contact by one seat do not make gold. Three alternating hits double exactly one goal', () => {
  const s = new Puck(71, [1, 3]),
    b = s.puck;
  s.start = 0;
  const send = (corner: number, h: number, side = 0) => {
    const normal = boards[corner];
    b.x = atX(normal, h, side);
    b.z = atZ(normal, h, side);
    b.vx = normal.x * 7.51;
    b.vz = normal.z * 7.51;
    s.tick(still, 1);
  };
  const a = s.people[1],
    q = s.people[3];
  send(2, BORDER - 0.296);
  assert.equal(s.rally, 0);
  send(a.corner, RAIL_Y - 0.8);
  for (let f = 0; f < 7; f++) s.tick(still, 1);
  send(a.corner, RAIL_Y - 0.8);
  assert.equal(s.rally, 1);
  send(q.corner, RAIL_Y - 0.8);
  assert.equal(s.golden, false);
  for (let f = 0; f < 7; f++) s.tick(still, 1);
  send(a.corner, RAIL_Y - 0.8);
  assert.equal(s.rally, RALLY);
  assert.equal(s.golden, true);
  const score = a.score;
  send(q.corner, BORDER - 0.296, 1.65);
  assert.equal(s.winner, 1);
  assert.equal(a.score - score, 2 * GOAL_SCORE);
  assert.equal(a.doubles, 1);
  assert.equal(s.rally, 0);
  assert.ok(s.goldGoal && !s.golden);
});
