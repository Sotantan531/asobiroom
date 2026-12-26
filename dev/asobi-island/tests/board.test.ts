import test from 'node:test';
import assert from 'node:assert/strict';
import { tiles, zone } from '../src/game/board';
import { decide } from '../src/game/cpu';
import { diceFor, roll, faces } from '../src/game/dice';
import { apply, createMatch, landOnCurrent } from '../src/game/engine';
import { itemReason, move, rivals, useItem } from '../src/game/interactions';
import { items } from '../src/game/items';
import { seats, shuffle } from '../src/game/random';
import { current, modes, standings, type Match, type Mode } from '../src/game/state';
import { neutral, rules, TrialRun } from '../src/game/trials';
import { createFeature } from '../src/mini/feature/sim';
import { chooseGame, gameInfo, games } from '../src/mini/catalog';

function setup(mode: Mode = 'adventure', seed = 9001) {
  return createMatch({ mode, humans: 1, level: 1, game: 9, heroes: [0, 1, 2, 3] }, seed);
}
function at(n: number, seed = 102) {
  const s = setup('adventure', seed);
  s.stage = { type: 'turn' };
  for (const p of s.players) {
    p.pos = n;
    p.gate = [25, 55].filter((v) => v < n);
  }
  return s;
}
const ids = [0, 1, 2, 3],
  played = { order: ids, scores: [10, 9, 8, 7] };
const next = (s: Match) => assert.ok(apply(s, { kind: 'next' }), s.stage.type);
function state(s: Match) {
  return s.stage;
}
function allCPU(s: Match) {
  const st = s.stage;
  if (st.type === 'trial') {
    const run = new TrialRun(st.trial);
    for (let j = 0; !run.done && j < 1000; j++) run.tick([], s.config.level);
    assert.ok(run.done);
    assert.ok(apply(s, { kind: 'resolved', results: run.results }));
  } else if (st.type === 'play') {
    const sim = createFeature(s.challenge.id, s.challenge.seed, s.challenge.players);
    for (let j = 0; !sim.done && j < 4800; j++) sim.tick([null, null, null, null], s.config.level);
    assert.ok(sim.done);
    assert.ok(apply(s, { kind: 'played', result: { order: sim.order, scores: sim.scores } }));
  } else assert.ok(apply(s, decide(s)), JSON.stringify([st, decide(s), current(s)]));
}
test('all 81 unique stops and effect handlers return control', () => {
  assert.equal(tiles.length, 81);
  assert.equal(new Set(tiles.map((t) => t.x + ',' + t.y)).size, 81);
  for (let i = 0; i <= 80; i++) {
    assert.equal(tiles[i].n, i);
    assert.equal(zone(i), i <= 25 ? 0 : i <= 55 ? 1 : 2);
    const s = at(i);
    landOnCurrent(s);
    let n = 0;
    while (s.active === 0 && !['treasure', 'finish'].includes(s.stage.type) && n++ < 35) allCPU(s);
    assert.ok(n < 35, 'tile ' + i);
    for (const p of s.players) assert.ok(p.pos >= 0 && p.pos <= 80 && p.coins >= 0);
  }
});
test('bonus faces, max four base dice, 6-6 gives two more once', () => {
  const rng = { seed: 101 };
  for (let r = 1; r <= 5; r += 4)
    for (let place = 0; place < 4; place++)
      for (let i = 0; i < 1000; i++) {
        const t = roll(rng, place, r, { item: i % 3 ? null : 1 });
        assert.ok(t.dice.length <= 4 + t.extra && t.extra <= 2);
        assert.equal(
          t.total,
          t.dice.reduce((v, d) => v + d.value, 0),
        );
        for (const d of t.dice) assert.ok((faces[d.metal] as readonly number[]).includes(d.value));
      }
  assert.deepEqual(diceFor(1, 1, null, false), ['white', 'silver']);
  assert.deepEqual(diceFor(0, 5, null, false), ['white', 'gold', 'gold']);
  const bonus = roll(rng, 0, 5, { item: 1, forced: [6, 6, 6, 6, 6, 6] });
  assert.equal(bonus.total, 36);
  assert.equal(bonus.extra, 2);
  assert.equal(roll(rng, 3, 2, { item: 1, forced: [2, 2, 2] }).extra, 0);
  assert.equal(roll(rng, 1, 1, { forced: [2, 2, 2] }).extra, 1);
  assert.equal(roll(rng, 2, 1, { forced: [2, 0] }).total, 2);
});
test('first round and bonus duels cannot reorder awarded dice', () => {
  const s = setup();
  next(s);
  assert.equal(s.stage.type, 'draw');
  next(s);
  next(s);
  assert.ok(apply(s, { kind: 'played', result: played }));
  next(s);
  assert.equal(current(s).coins, 16);
  for (const n of [12, 35, 50, 65, 73]) {
    s.active = 0;
    s.orderIndex = 0;
    current(s).pos = n;
    landOnCurrent(s);
    next(s);
    assert.ok(apply(s, { kind: 'played', result: { order: [3, 2, 1, 0], scores: [1, 2, 3, 4] } }));
    next(s);
    assert.deepEqual(s.order, ids);
    assert.equal(s.active, 1);
  }
});
test('passing all branches and shops resumes residual steps', () => {
  for (const n of [8, 10, 30, 32, 48, 57, 61]) {
    const s = at(n - 1);
    s.mods = { item: 2, exact: 2 };
    assert.ok(apply(s, { kind: 'roll' }));
    next(s);
    next(s);
    assert.equal(current(s).pos, n);
    assert.equal(s.remaining, 1);
    assert.ok(apply(s, { kind: 'pass' }));
    assert.equal(current(s).pos, n + 1);
  }
  const s = at(8);
  landOnCurrent(s);
  current(s).coins = 7;
  assert.equal(apply(s, { kind: 'choose', index: 0 }), false);
  current(s).coins = 8;
  assert.ok(apply(s, { kind: 'choose', index: 0 }));
  assert.equal(current(s).pos, 17);
  assert.equal(current(s).coins, 0);
  next(s);
  assert.equal(s.active, 1);
});
test('portal shuffles and each grade of vine and mine shortcut goes to the specified tile', () => {
  const places = new Set();
  for (let i = 0; i < 100; i++) {
    const s = at(32, i);
    landOnCurrent(s);
    apply(s, { kind: 'choose', index: 0 });
    apply(s, { kind: 'choose', index: 1 });
    places.add(current(s).pos);
    assert.equal(current(s).coins, current(s).pos === 35 ? 30 : 10);
  }
  assert.deepEqual([...places].sort(), [28, 35, 42]);
  for (const n of [48, 61])
    for (let g = 0; g < 4; g++) {
      const s = at(n);
      landOnCurrent(s);
      apply(s, { kind: 'choose', index: 0 });
      assert.ok(apply(s, { kind: 'resolved', results: [g, 0, 0, 0] }));
      assert.equal(current(s).pos, (n === 48 ? [44, 51, 53, 55] : [57, 67, 71, 71])[g]);
      next(s);
      next(s);
      if (n === 48 && g === 3) assert.equal(current(s).pendingGate, 55);
    }
});
test('both gates stop overshoot, get easier and guarantee success on third attempt', () => {
  for (const n of [25, 55]) {
    const s = at(n - 2);
    const p = current(s);
    assert.equal(move(s, 0, n + 10, 'fly').to, n);
    for (let i = 1; i <= 3; i++) {
      landOnCurrent(s);
      assert.ok(apply(s, { kind: 'resolved', results: [0, 0, 0, 0] }));
      assert.equal(p.pendingGate, i === 3 ? 0 : n);
    }
    assert.ok(p.gate.includes(n));
    assert.equal(move(s, 0, n + 10, 'step').to, n + 10);
  }
});
test('bridge breaks for all three adjacent stops and repairs at next round', () => {
  const s = at(45);
  s.players[1].pos = 44;
  s.players[2].pos = 46;
  s.players[3].pos = 43;
  for (let i = 0; i < 3; i++) landOnCurrent(s);
  assert.deepEqual(
    s.players.map((p) => p.pos),
    [38, 38, 38, 43],
  );
  assert.equal(s.bridge, 0);
  s.orderIndex = 3;
  next(s);
  next(s);
  assert.equal(s.round, 2);
  assert.equal(s.bridge, 3);
});
test('locks exclude misses, first place removes another, no fourth try', () => {
  for (let seed = 0; seed < 300; seed++) {
    const s = at(79, seed);
    s.order = shuffle(s, ids);
    s.active = 0;
    move(s, 0, 88, 'step');
    const p = current(s);
    for (let i = 0; i < 3; i++) {
      landOnCurrent(s);
      assert.equal(state(s).type, 'lock');
      if (!i) assert.equal(p.misses.length, s.order[0] === 0 ? 1 : 0);
      for (const n of p.misses) assert.ok(!apply(s, { kind: 'choose', index: n }));
      assert.ok(apply(s, decide(s)));
      if (s.winner >= 0) break;
    }
    assert.equal(s.winner, 0);
    assert.equal(p.pos, 80);
  }
});
test('all 18 tools are usable and consume one slot per turn', () => {
  assert.equal(items.length, 18);
  for (const [id, it] of items.entries()) {
    const s = at(13),
      p = current(s);
    s.players[1].pos = 22;
    p.bag = [id, 1, 2];
    assert.equal(itemReason(s, id), '');
    const target = it.target === 'number' ? 6 : it.target === 'rival' ? rivals(s, id)[0] : -1;
    assert.ok(useItem(s, 0, target), it.name);
    assert.ok(p.bag.length <= 3);
    assert.equal(p.uses, 1);
    assert.ok(!useItem(s, 1));
    assert.ok(s.players.every((x) => x.coins >= 0));
  }
  const s = at(15);
  current(s).bag = [5];
  s.players[1].shield = 8;
  useItem(s, 0, 1);
  assert.equal(current(s).pos, 11);
  assert.equal(s.players[1].pos, 15);
});
test('all timing challenges react to input, CPU is frame deterministic', () => {
  for (const n of Object.keys(rules).map(Number)) {
    const a = new TrialRun({ n, attempt: 1, targets: ids, seed: 72 });
    const b = new TrialRun({ ...a.data }),
      c = new TrialRun({ ...a.data });
    while (!a.done) {
      a.tick([], 3);
      b.tick([], 3);
    }
    assert.deepEqual(a, b);
    assert.ok(
      a.results.some((n) => n > 0),
      'high level ' + n,
    );
    while (!c.done) c.tick(seats.map(neutral), 0);
    assert.deepEqual(c.results, [0, 0, 0, 0], 'no input ' + n);
  }
});
test('deck observes zone weights, genre limits and no repeat while fresh options exist', () => {
  const all = games.map((g) => g.id);
  for (const lead of [0, 30, 70]) {
    const rng = { seed: 71 };
    const counts = [0, 0, 0];
    for (let i = 0; i < 15000; i++) counts[gameInfo(chooseGame(rng, lead, 1, [], all)).area]++;
    const expected = [
      [0.7, 0.2, 0.1],
      [0.2, 0.6, 0.2],
      [0.1, 0.2, 0.7],
    ][zone(lead)];
    counts.forEach((c, i) => assert.ok(Math.abs(c / 15000 - expected[i]) < 0.015));
    const history: number[] = [];
    for (let i = 1; i <= 20; i++) {
      const id = chooseGame(rng, lead, i, history, all),
        g = gameInfo(id);
      if (i % 5 === 0) assert.ok(g.special);
      if (history.length >= 2) assert.ok(!history.slice(-2).every((n) => gameInfo(n).genre === g.genre));
      if (g.genre === 'luck' && history.length) assert.notEqual(gameInfo(history.at(-1)!).genre, 'luck');
      history.push(id);
    }
  }
});
test('seven modes reach a real final ranking using simulated actions', () => {
  for (const mode of Object.keys(modes) as Mode[]) {
    const s = setup(mode);
    let i = 0;
    while (s.stage.type !== 'finish' && i++ < 1500) allCPU(s);
    assert.ok(i < 1500, mode);
    assert.equal(standings(s)[0], s.winner);
    assert.ok(s.winner >= 0);
  }
});
