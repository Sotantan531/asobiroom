import assert from 'node:assert/strict';
import {
  initial,
  legal,
  apply,
  idx,
  types,
  signIndex,
  signature,
  inCheck,
  cpuChoose,
  cpuProfiles,
  repetition,
  forced,
} from './rules.js';
import { square, describe } from './notation.js';
function empty(turn = 1) {
  const pos = initial();
  pos.b.fill(null);
  pos.turn = turn;
  pos.b[idx(8, 4)] = { s: 1, t: 'K' };
  pos.b[idx(0, 4)] = { s: -1, t: 'K' };
  return pos;
}
function move(st, from, to, promote = false) {
  const m = legal(st).find((x) => x.from === from && x.to === to && x.promote === promote);
  assert(m, `expected move ${from} -> ${to} (promotion ${promote})`);
  return apply(st, m);
}
function nodes(st, depth) {
  const moves = legal(st);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + nodes(apply(st, m), depth - 1), 0);
}
const first = initial();
assert.equal(nodes(first, 1), 30);
assert.equal(nodes(first, 2), 900);
assert.equal(nodes(first, 3), 25470);
assert.equal(square(0), '９一');
assert.equal(square(80), '１九');
assert.equal(describe(first, { from: 56, to: 47 }).code, '▲７六歩');
for (let s of [1, -1]) {
  const st = empty(s);
  const last = s === 1 ? 0 : 8,
    line = s === 1 ? 1 : 7;
  for (const t of types) st.h[signIndex(s)][t] = 1;
  st.b[idx(4, 2)] = { t: 'P', s };
  st.b[idx(4, 3)] = { t: '+P', s };
  const drops = legal(st).filter((m) => m.drop);
  assert(!drops.some((m) => m.drop === 'P' && m.to % 9 === 2), 'nifu');
  assert(
    drops.some((m) => m.drop === 'P' && m.to % 9 === 3),
    'tokin is not a second pawn',
  );
  for (const t of ['N', 'L', 'P']) {
    assert(!drops.some((m) => m.drop === t && Math.floor(m.to / 9) === last));
    assert.equal(
      drops.some((m) => m.drop === t && Math.floor(m.to / 9) === line),
      t !== 'N',
    );
  }
  for (const d of drops) {
    assert(!forced(d.drop, Math.floor(d.to / 9), s));
    assert(!inCheck(apply(st, d).b, s));
  }
  const must = empty(s);
  must.b[idx(line, 2)] = { t: 'P', s };
  const promotion = legal(must).filter((m) => m.from === idx(line, 2));
  assert.deepEqual(promotion, [{ from: idx(line, 2), to: idx(last, 2), promote: true }]);
  const choice = empty(s),
    r = s === 1 ? 3 : 5;
  choice.b[idx(r, 3)] = { t: 'S', s };
  const options = legal(choice).filter((m) => m.from === idx(r, 3) && m.to === idx(r - s, 3));
  assert.equal(options.length, 2);
  const pin = empty(s);
  pin.b[idx(4, 4)] = { s, t: 'G' };
  pin.b[idx(4 - 2 * s, 4)] = { s: -s, t: 'R' };
  assert(!legal(pin).some((m) => m.from === idx(4, 4) && m.to === idx(4, 5)));
}
// A pawn directly below the enemy king is defended by gold. With all
// flight squares sealed, dropping that pawn is forbidden. Dropping gold wins.
const mate = empty();
mate.h[0].P = mate.h[0].G = 1;
mate.b[idx(2, 4)] = { t: 'G', s: 1 };
for (const x of [3, 5]) mate.b[idx(0, x)] = { t: 'L', s: -1 };
const block = idx(1, 4);
assert(legal(mate, false).some((m) => m.drop === 'P' && m.to === block));
assert(!legal(mate).some((m) => m.drop === 'P' && m.to === block));
const gold = legal(mate).find((m) => m.drop === 'G' && m.to === block);
assert(gold);
assert(inCheck(apply(mate, gold).b, -1));
assert.equal(legal(apply(mate, gold)).length, 0);
mate.b[idx(0, 3)] = null;
assert(legal(mate).some((m) => m.drop === 'P' && m.to === block));
const take = empty();
take.b[40] = { t: 'G', s: 1 };
take.b[31] = { t: '+R', s: -1 };
const after = move(take, 40, 31);
assert.equal(after.h[0].R, 1);
assert.equal(take.h[0].R, 0);
assert.notEqual(signature(after), signature(take));
// King shuffle and a real continuous checking line. Count full positions,
// including side to move and captured hands.
function cycle(st, line) {
  const log = [{ st, mover: 0, check: false }];
  for (let i = 0; i < 3; i++)
    for (const [from, to] of line) {
      assert(!repetition(log));
      st = move(st, from, to);
      log.push({ st, mover: -st.turn, check: inCheck(st.b, st.turn) });
    }
  return repetition(log);
}
assert.deepEqual(
  cycle(empty(), [
    [76, 75],
    [4, 3],
    [75, 76],
    [3, 4],
  ]),
  { winner: 0, reason: '千日手（同一局面4回）' },
);
const checking = empty();
checking.b[21] = { t: 'R', s: 1 };
assert.deepEqual(
  cycle(checking, [
    [21, 22],
    [4, 3],
    [22, 21],
    [3, 4],
  ]),
  { winner: -1, reason: '連続王手の千日手' },
);
for (const p of cpuProfiles) {
  const candidate = cpuChoose(first, p.n);
  assert(
    legal(first).some(
      (m) => m.from === candidate.from && m.to === candidate.to && m.promote === candidate.promote,
    ),
  );
}
console.log(
  'Shogi: 30 / 900 / 25470, 20 levels, both sides, drops, pawn mate, promotions, checks and repetitions OK',
);

import { point, row, outline, taper, thickness } from './craft.js';
import { camera, plan, pieceAt } from './movement.js';

const line = [
  [56, 47, false, '▲７六歩'],
  [24, 33, false, '△３四歩'],
  [64, 16, true, '▲２二角成'],
  [5, 13, false, '△５二金'],
  ['B', 14, false, '▲４二角打'],
  [4, 5, false, '△４一玉'],
  [16, 6, false, '▲３一馬'],
];
let st = initial();
for (const [from, to, promote, desc] of line) {
  const m = legal(st).find((m) => (m.from ?? m.drop) === from && m.to === to && m.promote === promote);
  assert.equal(describe(st, m).code, desc);
  const after = apply(st, m);
  const item = after.b[to];
  const anim = plan(st, m, inCheck(after.b, after.turn), false);
  const pose = pieceAt(item, to, anim, anim.contact);
  const settled = pieceAt(item, to, null, 0);
  for (const k of Object.keys(pose)) assert(Math.abs(pose[k] - settled[k]) < 1e-10, 'settled ' + k);
  // The sloped underside of either face must sit on the board.
  for (const [x, z] of outline) {
    const y = (thickness + taper * z) * Math.cos(pose.tilt) + Math.sin(pose.tilt) * z;
    assert(Math.abs(pose.y - y * pose.size) < 1e-8, 'toe and heel flush to board');
    for (let t = 0; t < anim.contact; t += 4) {
      const p = pieceAt(item, to, anim, t);
      for (const sign of [-1, 1]) {
        const v = x * Math.sin(p.roll) + sign * (thickness + taper * z) * Math.cos(p.roll);
        const gap = p.y + p.size * (v * Math.cos(p.tilt) - z * Math.sin(p.tilt));
        assert(gap >= -1e-7, 'rotating corners must clear the board');
      }
    }
  }
  st = after;
}
assert(!legal(st).length && inCheck(st.b, st.turn));
assert.equal(st.h[0].B, 0);
assert.equal(st.h[0].S, 1);
assert.deepEqual(
  cycle(initial(), [
    [76, 67],
    [4, 13],
    [67, 76],
    [13, 4],
  ]),
  { winner: 0, reason: '千日手（同一局面4回）' },
);
let points = 0;
for (const [w, h] of [
  [310, 241],
  [380, 463],
  [408, 375],
  [866, 685],
]) {
  for (const angle of [1.048, 1.296, Math.PI / 2]) {
    for (const yaw of [-0.091, 0, Math.PI])
      for (const flat of [false, true]) {
        const v = camera(w, h, angle, yaw, 0, flat);
        for (let i = 0; i < 81; i++) {
          const [x, y] = point(i);
          for (const [dx, dy, height] of [
            [0, 0, 0.17],
            [-0.48, -0.48, 0],
            [0.48, 0.48, 0],
          ]) {
            const [u, r] = v.xy(x + dx, y + dy * row, height);
            assert(u >= 0 && u <= w && r >= 0 && r <= h);
            assert.equal(v.hit(u, r), i);
            points++;
          }
        }
      }
  }
}
console.log('7-ply mate, clearances, repeated opening and ' + points + ' projected positions OK');

// Compare the backup view with the actual YXZ transform of a moving piece.
// A horizontal mirror would show a backwards 馬 on promotion.
import { wedge } from './table.js';
import { Object3D, Vector3 } from '../billiards/vendor/three.module.min.js';
let checks = 0;
const mesh = new Object3D(),
  v3 = new Vector3();
for (const s of [-1, 1]) {
  const m = { from: 64, to: 16, promote: true };
  const flight = plan({ turn: s, b: initial().b }, m, false, false);
  for (const pitch of [1.048, 1.296, Math.PI / 2]) {
    const view = camera(390, 425, pitch, s === 1 ? -0.091 : Math.PI);
    for (let t = 0; t <= 100; t++) {
      const p = pieceAt({ t: '+B', s }, 16, flight, (t / 100) * flight.contact);
      const shape = wedge(view, p);
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.set(p.tilt, s === 1 ? 0 : Math.PI, p.roll, 'YXZ');
      mesh.scale.setScalar(p.size);
      mesh.updateMatrix();
      for (const sign of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const [x, z] = outline[i];
          v3.set(x, sign * (thickness + taper * z), z).applyMatrix4(mesh.matrix);
          const [u, v] = view.xy(v3.x, v3.z, v3.y);
          const [px, py] = (sign === 1 ? shape.up : shape.down)[i];
          assert(Math.hypot(u - px, v - py) < 1e-8);
          checks++;
        }
      if (t === 0 || t === 100) {
        const [xx, xy, yx, yy] = shape.transform;
        assert(xx * yy - xy * yx > 0);
        assert.equal(shape.flip, t === 100);
      }
    }
  }
}
console.log('PASS ' + checks + ' projected wedge corners during promotion, upright face/back');
