import assert from 'node:assert/strict';
import { initial, flips, legal, move, counts, choose, profile } from './rules.js';
import { sequence, pose, spot, half, projection } from './motion.js';

const b = initial(),
  first = legal(b, 1);
assert.deepEqual(
  first.map((m) => m.i),
  [19, 26, 37, 44],
);
assert.deepEqual(counts(move(b, first[0], 1)), [4, 1]);
assert.deepEqual(counts(b), [2, 2]);
for (let level = 1; level <= 20; level++) {
  assert.equal(profile(level).level, level);
  const choice = choose(b, 1, level);
  assert(first.some((m) => m.i === choice.i));
}

function walk(board, side, depth) {
  if (!depth) return 1;
  const moves = legal(board, side);
  if (!moves.length) return legal(board, -side).length ? walk(board, -side, depth - 1) : 1;
  return moves.reduce((total, m) => total + walk(move(board, m, side), -side, depth - 1), 0);
}
assert.equal(walk(b, 1, 6), 8200);
const cross = Array(64).fill(0);
for (const d of [-9, -8, -7, -1, 1, 7, 8, 9]) {
  cross[27 + d] = -1;
  cross[27 + d * 2] = 1;
}
const captured = flips(cross, 27, 1);
assert.equal(captured.length, 8);
const chain = sequence(27, 1, captured);
assert.equal(chain.landings.length, 1);
for (const index of captured) {
  for (let t = 0; t <= chain.duration; t++) {
    const { tilt, y } = pose(index, 1, chain, t);
    const extent = half * Math.abs(Math.cos(tilt)) + 0.41 * Math.abs(Math.sin(tilt));
    assert(y + 1e-8 >= extent, 'disc intersects felt at ' + t);
  }
  assert.equal(pose(index, 1, chain, chain.duration).face, 1);
  assert.equal(pose(index, 1, chain, 0).face, -1);
}
for (const pitch of [0.88, 1.25, Math.PI / 2])
  for (const yaw of [0, 0.22])
    for (const [w, h] of [
      [310, 358],
      [350, 260],
      [700, 690],
    ]) {
      const view = projection(w, h, pitch, yaw);
      for (let i = 0; i < 64; i++) {
        const [x, y] = view.xy(...spot(i));
        assert(x > 0 && x < w && y > 0 && y < h);
        assert.equal(view.hit(x, y), i);
      }
    }

// Recorded games exercise a pass at a full board boundary and an early
// elimination. No forced finish when there are still places to play.
function replay(text, score, passCount) {
  let board = initial(),
    side = 1,
    passes = 0;
  for (const cell of text.trim().split(/\s+/)) {
    if (!legal(board, side).length) {
      side = -side;
      passes++;
    }
    const i = cell.charCodeAt(0) - 65 + (Number(cell[1]) - 1) * 8;
    const f = flips(board, i, side);
    assert(f.length > 0, cell);
    const copy = board.slice();
    board = move(board, { i, f }, side);
    assert.equal(board.filter(Boolean).length, copy.filter(Boolean).length + 1);
    assert.equal(
      f.every((j) => copy[j] === -side && board[j] === side),
      true,
    );
    side = -side;
  }
  assert.deepEqual(counts(board), score);
  assert.equal(passes, passCount);
  for (const s of [1, -1]) assert.equal(legal(board, s).length, 0);
}
replay('D3 C3 F5 F4 F3 D2 D1 E3 B3', [13, 0], 0);
replay(
  `E6 F6 D3 E3 F3 C3 C4 C5 B6 D6 B2 C6 G6 A1 B3 E7 D8 A6 B1 C2
  A7 E2 F2 A4 E1 G7 A3 B5 C1 G2 G8 H6 F4 H8 B4 G3 H3 D7 G4 F8
  A5 H2 H1 D2 G5 E8 C7 C8 H4 F1 F7 G1 D1 A2 H5 A8 F5 B7 H7 B8`,
  [32, 32],
  1,
);
console.log('Reversi: 20 levels, 8200 depth-6 positions, eight rays, disc clearance, 1152 picks and 2 matches OK');

// An arbitrary point on the circular rim of the 3D piece has to project
// onto the corresponding two-dimensional ellipse at every tilt.
import { discAxis, section } from './lens.js';
let checked = 0;
for (const [pitch, yaw] of [
  [1.224, 0],
  [Math.PI / 2, 0],
  [0.836, -0.217],
]) {
  const view = projection(390, 455, pitch, yaw);
  for (const i of [0, 7, 27, 56, 63]) {
    const [x, z] = spot(i);
    for (let ray = 0; ray < 8; ray++) {
      const dx = Math.cos((ray * Math.PI) / 4),
        dz = Math.sin((ray * Math.PI) / 4);
      for (const tilt of [0, 0.24, Math.PI / 2, 2.12, Math.PI]) {
        const y = 0.19 + 0.54 * Math.sin(tilt);
        const axis = discAxis(view, x, z, y, dx, dz, tilt);
        if (tilt === 0 || tilt === Math.PI) assert.equal(axis.front, tilt === 0 ? 1 : -1);
        for (const h of [0, 0.077, -0.077]) {
          const r = h === 0 ? 0.41 : 0.396;
          const rim = section(view, axis, h, r);
          const a = Math.cos(rim.angle),
            b = Math.sin(rim.angle);
          assert(Number.isFinite(rim.major) && rim.minor >= 0 && rim.major >= rim.minor);
          for (let j = 0; j < 20; j++) {
            const theta = (j * Math.PI) / 10;
            const normal = h * Math.sin(tilt) + r * Math.cos(theta) * Math.cos(tilt);
            const cross = r * Math.sin(theta);
            const [px, py] = view.xy(
              x + normal * dx - cross * dz,
              z + normal * dz + cross * dx,
              y + h * Math.cos(tilt) - r * Math.cos(theta) * Math.sin(tilt),
            );
            const u = px - rim.x,
              v = py - rim.y;
            const along = a * u + b * v,
              across = -b * u + a * v;
            if (rim.minor < 0.00001) assert(Math.abs(across) < 0.00001 && Math.abs(along) <= rim.major + 0.00001);
            else assert(Math.abs((along / rim.major) ** 2 + (across / rim.minor) ** 2 - 1) < 1e-6);
            checked++;
          }
        }
      }
    }
  }
}
console.log('PASS ' + checked + ' lacquer rim positions, 8 axes and 3 camera views');
