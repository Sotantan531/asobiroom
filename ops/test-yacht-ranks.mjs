// Node 24+. Compare the independently deployed JS worker with the TypeScript game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scores, totals } from '../yacht/src/rules.ts';
import { validateSports } from './sports-ranks.mjs';

const board = 'yacht-solo-v1';
const hands = Array.from({length:12}, (_,i) => [i, [1,2,3,4,5]]);
function testScore(turns) {
  const card = [];
  for (const [i, dice] of turns) card[i] = scores(dice)[i];
  const score = totals(card).total;
  assert.equal(validateSports({board, mode:'solo', hands:turns, score}).score, score);
  return score;
}

test('all 7,776 ordered hands agree in every one of the 12 scoring slots', () => {
  for (let k = 0; k < 7776; k++) {
    const dice = Array.from({length:5}, (_,j) => 1 + Math.floor(k / 6**j) % 6);
    for (let i = 0; i < 12; i++) testScore(hands.with(i, [i,dice]));
  }
});

test('out-of-order cards, 62–64 upper points and a legal perfect 325', () => {
  const max = hands.map(([i,dice]) => [i, i===9 || i===10 ? dice : Array(5).fill(Math.min(6,i+1))]);
  assert.equal(testScore(max.reverse()), 325);
  for (const n of [2,3,4]) {
    const turns = hands.map(([i,dice]) => {
      const hits = i===0 ? n : 3;
      return [i,i<6 ? [...Array(hits).fill(i+1), ...Array(5-hits).fill(i ? 1 : 6)] : dice];
    });
    assert.equal(testScore(turns.reverse()), 60+n+(n>=3 ? 35 : 0)+60);
  }
});
