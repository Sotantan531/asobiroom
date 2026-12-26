import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply, landOnCurrent } from '../src/game/engine';
import { available, gameInfo, featureIds, chooseGame } from '../src/mini/catalog';
import { similar } from '../src/mini/variety';
import type { Mode } from '../src/game/state';

const match = (mode: Mode, seed: number) =>
  createMatch({ mode, humans: 1, level: 1, game: 9, heroes: [0, 1, 2, 3] }, seed);

test('all 70 games have a symmetric comparison group independent of genre', () => {
  for (const a of available) {
    assert(
      available.some((b) => a !== b && similar(a, b)),
      String(a),
    );
    for (const b of available) assert.equal(similar(a, b), similar(b, a));
  }
  for (const [a, b] of [
    [11, 62],
    [14, 28],
    [21, 47],
    [3, 35],
    [8, 35],
    [51, 65],
    [23, 61],
    [56, 70],
    [19, 54],
  ])
    assert(similar(a, b));
  assert.equal(chooseGame({ seed: 1 }, 0, 3, [11], [62, 32]), 32);
  assert.equal(chooseGame({ seed: 1 }, 0, 3, [21], [47, 41]), 41);
  // The only available option is still legal on a constrained deck.
  assert.equal(chooseGame({ seed: 1 }, 0, 2, [11], [62]), 62);
});

for (const mode of ['five', 'ten', 'king', 'survival'] as const)
  test(mode + ' mixes decisions and covers all regions and all possible games across different seeds', () => {
    const ids = new Set<number>();
    for (let seed = 0; seed < 640; seed++) {
      const s = match(mode, seed);
      while (s.stage.type !== 'finish') {
        assert(s.round <= 10);
        if (s.stage.type === 'play') {
          const order = [0, 1, 2, 3].sort((a, b) => s.players[b].lives - s.players[a].lives || a - b);
          assert(
            apply(s, { kind: 'played', result: { order, scores: order.map((_, i) => 4 - order.indexOf(i)) } }),
          );
        } else assert(apply(s, { kind: 'next' }));
      }
      const h = s.gameHistory.map(gameInfo);
      assert.equal(h.length, s.round);
      assert.equal(new Set(h).size, s.round);
      assert.equal(new Set(h.map((g) => g.area)).size, 3);
      const visits = [0, 0, 0];
      for (const [i, g] of h.entries()) {
        ids.add(g.id);
        if (i > 0) {
          assert(!similar(g.id, h[i - 1].id), mode + ' ' + seed + ' ' + s.gameHistory);
          assert.notEqual(g.genre, h[i - 1].genre, mode + ' ' + seed + ' ' + s.gameHistory);
        }
        if ((i + 1) % 5 === 0) assert(g.special);
        if (mode === 'king') {
          assert.equal(featureIds.includes(g.id), i === 6);
          if (i < 6) assert.equal(g.area, Math.floor(i / 2));
        } else {
          visits[g.area]++;
          assert(Math.max(...visits) - Math.min(...visits) <= 1);
          if (i > 0) assert.notEqual(h[i - 1].area, g.area);
        }
      }
    }
    assert.equal(ids.size, available.length);
  });
test('bonus duels enter the same history as regular draws without changing movement order', () => {
  const s = match('adventure', 91);
  assert(apply(s, { kind: 'next' }));
  const first = s.challenge.id;
  for (const [i, n] of [12, 12, 35, 50, 65, 73].entries()) {
    s.stage = { type: 'turn' };
    s.players[s.active].pos = n;
    landOnCurrent(s);
    assert.equal(s.challenge.duel, true);
    assert.equal(s.gameHistory.length, i + 2);
    assert.equal(s.gameHistory.at(-1), s.challenge.id);
    assert.equal(s.gameHistory[0], first);
    assert.equal(new Set(s.gameHistory).size, s.gameHistory.length);
    assert.deepEqual(s.order, [0, 1, 2, 3]);
  }
});
