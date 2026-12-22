import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { questions } from '../guides/reversi/practice.js';
import { initial, legal, move, counts } from '../reversi/rules.js';
import { coord } from '../reversi/motion.js';

// Confirm both diagrams can be played from the initial position, and the
// highlighted line ends at the first white disc or gap as described.
const guide = readFileSync(new URL('../guides/reversi/index.html', import.meta.url), 'utf8');
function play(board, square, side) {
  const turn = legal(board, side).find(({ i }) => coord(i) === square);
  assert(turn, 'Expected legal move ' + square);
  return { ...turn, side, board: move(board, turn, side) };
}

const [first, second] = questions;
assert.equal(questions.length, 2);
assert.deepEqual(first.path, ['D3', 'C3', 'C4', 'E3', 'D2', 'C2']);
assert(guide.includes(first.path.join(' → ')));
assert.deepEqual(second.path, [...first.path, 'F5', 'C1']);
assert.deepEqual(play(first.choices[1].black.board, 'C1', -1), second.start);
for (const q of questions) {
  const opening = q.path.reduce((turn, s, i) => play(turn.board, s, i % 2 ? -1 : 1), { board: initial() });
  assert.deepEqual(q.start, opening);
  assert.equal(q.choices.length, 2);
  for (const { black, white, end } of q.choices) {
    assert.deepEqual(black, play(opening.board, coord(black.i), 1));
    const replies = legal(black.board, -1);
    assert.equal(replies.some(({ i }) => i === 0), Boolean(white));
    if (white) assert.deepEqual(white, play(black.board, 'A1', -1));

    const step = end % 9 === 0 ? 9 : 1;
    let i = step;
    while (black.board[i] === 1) i += step;
    assert.equal(end, i);
    assert.equal(black.board[end], white ? -1 : 0);
  }
}

const [b2, f5] = first.choices;
assert.deepEqual(b2.black.f.map(coord), ['C2', 'C3']);
assert.deepEqual(b2.white.f.map(coord), ['B2', 'C3', 'D4']);
assert.deepEqual(counts(b2.white.board), [4, 8]);
assert.deepEqual(f5.black.f.map(coord), ['E5']);
assert.equal(f5.white, null);
assert.deepEqual(second.start.f.map(coord), ['D2']);
const [b1, laterB2] = second.choices;
assert.deepEqual(b1.black.f.map(coord), ['C2', 'D3', 'E4']);
assert.deepEqual(b1.white.f.map(coord), ['B1']);
assert.deepEqual(laterB2.black.f.map(coord), ['C3']);
assert.equal(laterB2.white, null);
assert.equal(coord(laterB2.end), 'F6');
console.log('PASS Reversi guide: both legal positions, four choices, corner replies and endpoints');
