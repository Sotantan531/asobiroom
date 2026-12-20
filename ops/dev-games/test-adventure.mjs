import assert from 'node:assert/strict';
import * as m from './dungeon-jackpot/adventure.js';
globalThis.window = globalThis;
const route = (k) => m.ROUTES.find((o) => o.kind === k);
const randomList = (values) => () => {
  assert.ok(values.length);
  return values.shift();
};
const spot = (kind, index = 0) => {
  const s = m.newRun();
  s.index = index;
  s.phase = 'result';
  s.choice = kind === 'boss' ? m.chooseRoutes(s)[0] : route(kind);
  s.log.push({ turns: [] });
  return s;
};
for (let index = 0; index < 12; index++) {
  for (let n = 0; n < 1000; n++) {
    const choices = m.chooseRoutes({ index, fever: n % 2 === 0, stats: [0, 0, 0, 0, 0, n % 203] }, () => n);
    if (index % 4 === 3) {
      assert.deepEqual(
        choices.map((c) => c.ids),
        [
          [1, 2],
          [0, 3],
        ],
      );
      assert.equal(choices[0].kind, 'boss');
    } else assert.equal(new Set(choices.map((o) => o.kind)).size, 3);
  }
}
const run = (kind, numbers, config = {}) => {
  const s = Object.assign(spot(kind), config);
  m.advance(s, randomList(numbers));
  s.duel = structuredClone(s.duel);
  m.settle(s);
  const snapshot = structuredClone(s);
  m.settle(s);
  assert.deepEqual(snapshot, s);
  return s;
};
assert.equal(run('merchant', []).potions, 3);
assert.equal(run('merchant', [], { gold: 30 }).gold, 0);
assert.equal(run('merchant', [], { gold: 30 }).potions, 4);
assert.equal(run('shrine', []).potions, 3);
assert.equal(run('rest', [], { hp: 1 }).hp, 22);
assert.equal(run('rest', [], { hp: 42 }).hp, 45);
assert.equal(run('trap', [349]).gold, 55);
assert.equal(run('trap', [350]).hp, 36);
assert.equal(run('trap', [900], { hp: 9 }).hp, 0);
assert.equal(run('treasure', [999, 999]).equipment[0].v, 10);
const life = run('treasure', [0, 0]);
assert.equal(life.hp, 49);
assert.equal(m.maxHP(life), 49);
assert.equal(life.gold, 45);
assert.equal(m.critical({ stats: [0, 0, 0, 0, 0, 319], equipment: [] }), 300);
assert.equal(m.evade({ stats: [0, 0, 0, 0, 240, 240], equipment: [] }), 350);
let calls = 0;
for (let index = 0; index < 12; index++) {
  const kinds = (index + 1) % 4 === 0 ? ['boss'] : ['elite', 'fight'];
  for (const kind of kinds) {
    const base = spot(kind, index);
    m.advance(base, () => 853);
    const f = index + 1;
    const coeff = kind === 'boss' ? 1.7 : kind === 'elite' ? 1.35 : 1;
    const e = base.duel.e;
    assert.equal(e.max, Math.round((24 + f * 9) * coeff));
    assert.equal(e.atk, Math.round((7 + f * 3.1) * coeff));
    assert.equal(e.def, Math.round((2 + f * 1.5) * coeff));
    for (const act of ['strike', 'guard', 'magic', 'potion']) {
      for (let n = 1; n <= 20; n++)
        for (const guard of [true, false])
          for (const crit of [true, false])
            for (const dodge of [true, false]) {
              const s = structuredClone(base);
              s.stats = [14, 18, 9, 32, 3, 27];
              s.hp = 21;
              s.duel.guarded = guard;
              const raw = act === 'magic' ? 32 * 0.94 + n + 5 - e.def * 0.44 : 18 * 0.98 + n + 4 - e.def * 0.72;
              const dealt =
                act === 'potion'
                  ? 0
                  : Math.max(
                      2,
                      Math.round(raw * (act === 'guard' ? 0.45 : 1) * (crit ? 1.6 : 1) * (guard ? 1.18 : 1)),
                    );
              const enemyHP = Math.max(0, e.max - dealt);
              const loss =
                dodge || !enemyHP
                  ? 0
                  : Math.max(1, Math.round((e.atk + n * 0.16 - 9 * 0.42) * (act === 'guard' ? 0.35 : 1)));
              m.swing(s, act, randomList([(n - 1) * 50, crit ? 0 : 999, dodge ? 0 : 999, 999, 999]));
              const d = s.duel.move;
              assert.equal(d.damage, dealt);
              assert.equal(d.enemy, enemyHP);
              assert.equal(d.received, loss);
              assert.equal(d.hp, Math.max(0, 21 + (act === 'potion' ? 33 : 0) - loss));
              const reconstructed = JSON.parse(JSON.stringify(s));
              m.settle(s);
              m.settle(reconstructed);
              assert.deepEqual(s, reconstructed);
              assert.equal(s.duel.guarded, act === 'potion' ? guard : act === 'guard');
              assert.equal(s.potions, 2 + Number(e.boss && enemyHP === 0) - Number(act === 'potion'));
              if (enemyHP === 0) {
                assert.equal(s.gold, 20 + 15 + 3 * f + (e.boss ? 30 : e.elite ? 18 : 0));
                assert.equal(s.equipment.length, Number(e.elite || e.boss));
              }
              calls++;
            }
    }
  }
}
const no = spot('fight');
no.potions = 0;
m.advance(no);
const copy = structuredClone(no);
m.swing(no, 'potion', randomList([]));
m.swing(no, 'fake', randomList([]));
assert.deepEqual(no, copy);
for (const high of [true, false]) {
  let s = m.newRun();
  for (let i = 0; i < 12; i++) {
    s.choice = i % 4 === 3 ? m.chooseRoutes(s)[0] : route('fight');
    s.phase = 'spin';
    s.draw = { pending: Array(6).fill(high ? 20 : 1), feverNext: false, feverActive: false };
    m.apply(s);
    m.advance(s, () => 0);
    while (s.phase === 'duel') {
      m.swing(s, 'strike', () => (high ? 0 : 999));
      m.settle(s);
    }
    assert.equal(s.phase, 'verdict');
    m.advance(s);
    if (s.phase === 'ending') break;
  }
  assert.equal(s.phase, 'ending');
  assert.equal(s.won, high);
  if (high) {
    assert.equal(s.log.length, 12);
    assert.equal(s.defeated, 12);
  } else assert.equal(s.hp, 0);
}
console.log('PASS 12000 route sets, 7 room types, 3 guardians, ' + calls + ' command outcomes, two endings');
