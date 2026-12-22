/* node ops/test-crystal-practice.mjs
   Verify the teaching positions against the same engine used for regular rounds. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CrystalGame from '../crystal-pop/engine.js';
import drill from '../guides/crystal-pop/practice.js';

const { lessons, position, tryMove } = drill;
const examples = [
  {
    3: { direction: '右', ids: [0, 1, 2], points: 180 },
    6: { direction: '下', ids: [0, 1, 2, 3], points: 240, special: 'line', axis: 'h', final: 2 },
  },
  {
    1: { direction: '上', ids: [4, 5, 6, 9, 13], points: 300, special: 'big', final: 13 },
    4: { direction: '左', ids: [1, 5, 9, 13], points: 240, special: 'line', axis: 'v', final: 13 },
    6: { direction: '右', ids: [1, 5, 9, 13], points: 240, special: 'line', axis: 'v', final: 13 },
    9: { direction: '下', ids: [4, 5, 6], points: 180 },
  },
  {
    11: { direction: '上', ids: [13, 14, 15], points: 880, collected: true },
    14: { direction: '左', ids: [7, 11, 15], points: 180 },
  },
];

assert.equal(lessons.length, examples.length);
let valid = 0, invalid = 0;
for (const [index, lesson] of lessons.entries()) {
  const initial = position(CrystalGame, lesson);
  assert.equal(initial.n, 4);
  assert.equal(initial.board.length, initial.n ** 2);
  assert.equal(initial.matches().length, 0);
  assert.equal(initial.moves, 3);
  const { mark } = lesson;
  const moves = initial.near(mark).filter(i => initial.legal(mark, i)).sort((a, b) => a - b);
  assert.deepEqual(moves, Object.keys(examples[index]).map(Number));
  for (let a = 0; a < initial.board.length; a++) {
    for (const b of initial.near(a)) {
      const expected = examples[index][a === mark ? b : b === mark ? a : -1];
      const turn = await tryMove(CrystalGame, lesson, a, b);
      if (!expected) {
        assert.equal(turn, null, 'Unexpected move ' + a + ' → ' + b + ' for ' + lesson.title);
        invalid++;
        continue;
      }
      valid++;
      const { game, direction, aligned, matched, bomb, chest } = turn;
      assert.equal(direction, expected.direction);
      const swapped = initial.board.slice();
      [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
      assert.deepEqual(aligned, swapped);
      assert.deepEqual([...matched].sort((x, y) => x - y), expected.ids);
      assert.equal(game.score, expected.points);
      assert.equal(game.combo, 1);
      assert.equal(game.moves, expected.collected ? 4 : 2);
      assert.equal(game.matches().length, 0);
      assert.equal(game.events.some(event => event.type === 'shuffle'), false);
      assert.equal(bomb?.special, expected.special);
      if (bomb) {
        assert.equal(game.board.indexOf(bomb), expected.final);
        assert.equal(game.fallOrigins.get(bomb), mark);
        if (expected.axis) assert.equal(bomb.axis, expected.axis);
      }
      assert.equal(Boolean(chest), Boolean(expected.collected));
      if (chest) assert.equal(chest.at, 14);
      if (index === 2) assert.equal(game.remainingObjectives(), expected.collected ? 0 : 1);
    }
  }
  assert.deepEqual(initial.board, position(CrystalGame, lesson).board);
}

// Two disjoint triples in the same clear versus the green → blue example in #target.
function easy(seed) {
  return new CrystalGame('easy', () => (seed = seed * 16807 % 2147483647) / 2147483647);
}
const together = easy(1);
await together.play(30, 31);
assert.deepEqual(together.events.map(e => e.at), [30, 37, 44, 24, 31, 38]);
assert.deepEqual([together.combo, together.score], [1, 360]);
const chain = easy(4);
[1, 1, 2, 0, 2].forEach((c, i) => { chain.board[29 + i] = { c }; });
chain.board[24] = { c: 1 };
chain.board[39] = { c: 2 };
assert.equal(chain.matches().length, 0);
const phases = [];
await chain.play(32, 39, step => {
  if (step === 'clear') phases.push([chain.score, chain.events.slice(-3).map(e => [e.at, e.color])]);
});
assert.deepEqual(phases, [
  [180, [[31, 2], [32, 2], [33, 2]]],
  [540, [[29, 1], [30, 1], [31, 1]]],
]);
assert.equal(chain.score - together.score, 180);

const html = rel => readFileSync(new URL(rel, import.meta.url), 'utf8');
const guide = html('../guides/crystal-pop/index.html');
const game = html('../crystal-pop/index.html');
for (const asset of ['engine.js', 'art.js', 'sound.js']) {
  const src = game.split('src="').find(s => s.startsWith(asset + '?')).split('"')[0];
  assert.ok(guide.includes('src="/crystal-pop/' + src + '"'), 'Keep game and guide versions aligned for ' + asset);
}
console.log('PASS Crystal Pop practice, 3 lessons, ' + valid + ' directed swaps, ' + invalid + ' rejected swaps, two 7×7 scoring examples, game assets aligned');
