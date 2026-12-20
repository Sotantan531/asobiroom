// Run with Node 22+. No browser, scores or service calls.
import assert from 'node:assert/strict';
import * as m from './baseball-jackpot/league.js';
import { expectedWin } from './baseball-jackpot/preview.js';
import { flight } from './baseball-jackpot/stadium.js';
import { weights, feverWeights } from './life-jackpot/catalog.js';
globalThis.window = globalThis;

assert.deepEqual(Object.keys(m.MATCHES).map(Number), [2, 3, 6, 9, 10, 11, 12, 13, 15]);
assert.equal(m.STAGES.length, 16);
for (let n = 0; n < 1000; n++) assert.equal(new Set(m.drills(() => n)).size, 3);
for (const value of [1, 20]) {
  const high = value === 20,
    rng = () => (high ? 999 : 0);
  let s = m.newRun();
  for (let i = 0; i < 16; i++) {
    assert.equal(s.index, i);
    assert.equal(s.phase, 'choose');
    s.phase = 'ready';
    s.choice = s.choices[0];
    m.commit(s, { pending: Array(6).fill(value), feverActive: true, feverNext: false }, rng);
    // Reload every step. Finalization is idempotent.
    s = JSON.parse(JSON.stringify(s));
    m.apply(s);
    m.apply(s);
    assert.equal(s.stats[0], value * (i + 1));
    assert.equal(s.log.length, i + 1);
    const rec = s.log.at(-1).rec;
    if (i >= 4) {
      assert.equal(rec.ab, high ? 420 : 280);
      assert.equal(rec.hits, high ? 162 : 45);
      assert.equal(rec.hr, high ? 63 : 0);
      assert.equal(rec.sb, high ? 64 : 0);
    } else assert.equal(rec, null);
    if (m.MATCHES[i]) {
      m.atBat(s, rng);
      m.swing(s, null, rng);
      assert.equal(s.duel.bonus, value);
      s = structuredClone(s);
      m.settle(s);
      const done = structuredClone(s);
      m.settle(s);
      assert.deepEqual(s, done);
      if (i === 3) assert.match(s.career.club, high ? /^プロ/ : /^独立/);
      if (i === 12) assert.match(s.career.club, high ? /^海外/ : /^独立/);
    }
    m.advance(s);
  }
  assert.equal(s.phase, 'ending');
  assert.equal(s.career.wins, high ? 9 : 0);
  assert.equal(s.career.ab, high ? 5040 : 3360);
  assert.equal(m.title(s.career), high ? '球界の伝説' : '努力の野球人生');
  assert.ok(m.summary(s).includes('30歳'));
}
assert.equal(m.title({ wins: 4, hr: 219 }), '球団のスター');
assert.equal(m.title({ wins: 0, hr: 220 }), '本塁打の名手');
let checks = 0;
for (let base = 0; base <= 320; base++) {
  for (let target = 19; target <= 117; target++) {
    const d = m.forecast(base, target);
    let h = 0,
      r = 0;
    for (let j = 1; j <= 20; j++) {
      const o = m.classify(base, target, j);
      if (o !== 'OUT') h += 5;
      if (o === 'HR') r += 5;
      assert.equal(o, j + base < target ? 'OUT' : j + base >= target + 15 ? 'HR' : 'HIT');
      checks++;
    }
    assert.equal(d.hit, h);
    assert.equal(d.hr, r);
  }
}
for (let index = 2; index <= 6; index++) {
  const s = { stats: Array(6).fill(10), index, choice: 0, until: 5 };
  assert.equal(m.boost(s, 0), index <= 5 ? 2 : 1);
  assert.equal(m.boost(s, 2), 0);
  for (const [hot, base] of [
    [false, weights],
    [true, feverWeights],
  ]) {
    const t = m.odds(s, hot, 0);
    assert.equal(
      t.reduce((a, b) => a + b),
      1000,
    );
    assert.ok(t.slice(9).reduce((a, b) => a + b) > base.slice(9).reduce((a, b) => a + b));
    assert.deepEqual(m.odds(s, hot, 3), base);
  }
}
for (const i of Object.keys(m.MATCHES).map(Number)) {
  const s = { index: i, until: -1, stats: Array(6).fill(Math.floor(m.MATCHES[i][2] * 0.89)) };
  const plain = expectedWin(s, 3),
    drill = expectedWin(s, 0);
  assert.ok(plain >= 0 && plain <= drill + 1e-8 && drill <= 100 + 1e-8);
  const bonus = expectedWin({ ...s, until: i + 1 }, 0);
  assert.ok(bonus >= drill - 1e-8 && bonus <= 100 + 1e-8);
  const hot = expectedWin({ ...s, fever: true }, 0);
  assert.ok(hot >= drill - 1e-8 && hot <= 100 + 1e-8);
}
for (const o of ['HR', 'HIT', 'OUT']) {
  let last = { x: 0, y: 700 };
  for (let i = 1; i <= 1000; i++) {
    const current = flight(i / 1000, o, { x: 0, y: 700 }, 720, 510);
    assert.ok(current.x > last.x && Math.hypot(current.x - last.x, current.y - last.y) < 1.7);
    last = current;
  }
  assert.deepEqual(last, { x: 720, y: 510 });
}
console.log(
  'PASS 16 seasons, 9 matchups, both career paths, ' + checks + ' batting checks, 3 training boosts, 3 flights',
);
