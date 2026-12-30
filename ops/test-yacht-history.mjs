// Local, no fetch. Node 24 after npm ci in yacht/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueRolls, verifyRolls } from './yacht-replay.mjs';
import { faces } from './yacht-faces.mjs';
import { play, start } from '../yacht/test/roll-fixture.mjs';
import { levelOf, strengthAt, levels, slots } from '../yacht/src/roll-input.ts';
import { validateSports } from './sports-ranks.mjs';

const secret = crypto.randomUUID();
const owner = crypto.randomUUID();
async function fixture(n) {
  const request = start(owner);
  const ticket = await issueRolls(secret, owner, request.id);
  return play(ticket, request, n);
}

test('12, 24 and 36 real captured throws including unhold, strength edges and resumed JSON', async () => {
  for (const n of [1, 0, 3]) {
    const data = JSON.parse(JSON.stringify(await fixture(n)));
    assert.equal(data.proof.turns.flat().length, n ? 12 * n : 24);
    assert.equal(validateSports(data).score, data.score);
    await verifyRolls(secret, owner, data);
    const bytes = Buffer.byteLength(JSON.stringify({ ...data, name: '海'.repeat(16) }));
    assert(bytes < 1800);
    const begin = performance.now();
    for (let i = 0; i < 100; i++) {
      await verifyRolls(secret, owner, data);
      validateSports(data);
    }
    console.log(
      data.proof.turns.flat().length,
      'throws',
      bytes,
      'bytes',
      (performance.now() - begin) / 100,
      'ms per replay incl score (Node wall)',
    );
  }
});

test('invalid ticket, wrong owner, altered earlier roll, hold, seed, power, count and order', async () => {
  const entry = await fixture(3);
  for (const mutate of [
    (e) => delete e.proof,
    (e) => e.proof.v++,
    (e) => (e.id = crypto.randomUUID()),
    (e) => e.proof.time--,
    (e) => (e.proof.axes = 'A'.repeat(96)),
    (e) => (e.proof.draws = '!'),
    (e) => e.proof.turns.pop(),
    (e) => e.proof.turns.push([]),
    (e) => (e.proof.turns[0] = []),
    (e) => e.proof.turns[2].push(e.proof.turns[2][2]),
    (e) => e.proof.turns[0].shift(),
    (e) => e.proof.turns[1].reverse(),
    (e) => e.proof.turns.reverse(),
    (e) => (e.proof.turns[0][0][0] = 1),
    (e) => (e.proof.turns[0][1][0] = 31),
    (e) => (e.proof.turns[0][1][0] = 23),
    (e) => (e.proof.turns[0][1][1] = 17),
    (e) => (e.proof.turns[0][1][1] = 1.5),
    (e) => e.proof.turns[0][1][1]++,
    (e) => e.proof.turns[1][0][2]++,
    (e) => (e.proof.turns[1][0][2] += 2 ** 32),
    (e) => (e.proof.turns[0][0][3] ^= 1),
    (e) => (e.proof.turns[0][1][3] ^= 1),
    (e) => e.proof.turns[11][2].pop(),
    (e) => (e.hands[0][1][0] = (e.hands[0][1][0] % 6) + 1),
    (e) => (e.proof.turns[2][1][0] = '0'),
    (e) => (e.mode = 'online'),
    (e) => (e.board = 'other'),
  ]) {
    const e = structuredClone(entry);
    mutate(e);
    await assert.rejects(verifyRolls(secret, owner, e), undefined, mutate.toString());
  }
  await assert.rejects(verifyRolls(secret, crypto.randomUUID(), entry));
  await assert.rejects(verifyRolls(crypto.randomUUID(), owner, entry));
  await assert.rejects(verifyRolls('', owner, entry));
});

test('valid signature expires, future timestamps rejected', async (t) => {
  const e = await fixture(1);
  for (const offset of [-1, 86400001]) {
    const mock = t.mock.method(Date, 'now', () => e.proof.time + offset);
    await assert.rejects(verifyRolls(secret, owner, e));
    mock.mock.restore();
  }
});

test('all precomputed rows have correct arity, face range and reachable input levels', () => {
  assert.equal(faces.length, 5 * levels * slots * 2);
  assert.equal(strengthAt(levelOf(0.5)), 0.5);
  for (let p = 370; p <= 1000; p++) assert(Math.abs(strengthAt(levelOf(p / 1000)) - p / 1000) <= 0.020001);
  for (let i = 0; i < faces.length / 2; i++) {
    let word = faces.charCodeAt(2 * i) | (faces.charCodeAt(2 * i + 1) << 8);
    for (let j = 0; j <= Math.floor(i / (levels * slots)); j++) {
      assert((word & 7) >= 1 && (word & 7) <= 6);
      word >>>= 3;
    }
    assert.equal(word, 0);
  }
});

import { inBasis } from '../yacht/src/orient.ts';
import { upward } from '../yacht/src/dimensions.ts';
import { faceAt } from './yacht-replay.mjs';
test('every collision face has six equally likely visible labels; 7776 unique hands for any fixed trajectory', () => {
  const h = Math.SQRT1_2;
  const upwardPoses = [
    [0, 0, 0, 1],
    [0, 0, h, h],
    [-h, 0, 0, h],
    [h, 0, 0, h],
    [0, 0, -h, h],
    [1, 0, 0, 0],
  ];
  for (const [i, [x, y, z, w]] of upwardPoses.entries()) {
    const labels = new Set();
    for (let index = 0; index < 6; index++) {
      const q = inBasis({ x, y, z, w }, index);
      const top = upward(q);
      assert(top.dot > 0.999999);
      assert.equal(top.face, faceAt(i + 1, index));
      labels.add(top.face);
    }
    assert.equal(labels.size, 6);
  }
  const unique = new Set();
  for (let n = 0; n < 7776; n++) {
    const hand = [1, 2, 5, 6, 6].map((f, i) => faceAt(f, Math.floor(n / 6 ** i) % 6));
    unique.add(hand.join(''));
  }
  assert.equal(unique.size, 7776);
  assert(unique.has('66666'));
});
