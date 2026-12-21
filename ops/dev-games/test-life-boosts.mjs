// Compare the explanatory UI to the production weighted table and every ticket.
// The tests do not replace the generator or edit saved draws.
import assert from 'node:assert/strict';
import { labels, STAGES } from './life-jackpot/catalog.js';
import { growthTable } from './life-jackpot/routes.js';
import { statDraw } from './life-jackpot/spins.js';
import { boostsAt, boostDetails, labelFor, chances } from './life-jackpot/boosts.js';

let tickets = 0,
  checks = 0;
for (const fever of [false, true])
  for (const path of [false, true])
    for (const temporary of [false, true]) {
      const rows = growthTable(fever, path, temporary);
      const actual = rows.map(() => 0);
      let gold = 0,
        high = 0;
      for (let n = 0; n < 1000; n++) {
        const spin = statDraw(n, rows, false);
        actual[spin - 1]++;
        if (spin >= 15) high++;
        else if (spin >= 10) gold++;
        const frozen = statDraw(n, rows, true);
        assert(frozen >= 10 && frozen <= 20);
        tickets += 2;
      }
      assert.deepEqual(actual, rows);
      assert.deepEqual(chances(rows), { gold, high, all: gold + high });
      const expected = fever ? [710, 828, 906] : [140, 230, 355];
      assert.equal(gold + high, expected[Number(path) + Number(temporary)]);
    }
const flags = (m) => labels.map((_, i) => !!(m & (1 << i)));
const ids = (m) => labels.flatMap((_, i) => (m & (1 << i) ? [i] : []));
const flagsByMask = Array.from({ length: 64 }, (_, k) => Object.freeze(flags(k)));
for (let i = 0; i < STAGES.length; i++)
  for (const route of flagsByMask)
    for (const [m, eligible] of flagsByMask.entries()) {
      for (const remain of [0, 1, 2, 3]) {
        const awards = Object.freeze([Object.freeze({ ids: Object.freeze(ids(m)), until: i + remain - 1 })]);
        const lanes = boostsAt(i, route, awards, []);
        for (const [j, lane] of lanes.entries()) {
          const active = remain > 0 && eligible[j];
          assert.equal(lane.level, Number(route[j]) + Number(active));
          assert.equal(lane.id, j);
          assert.equal(lane.left, active ? Math.min(12 - i, remain) : 0);
          assert.equal(lane.fresh, active && remain === 3);
          assert.equal(lane.prizes.length, Number(active));
          checks++;
        }
      }
    }
const route = flags(2),
  grants = [
    { ids: [1, 5], until: 9 },
    { ids: [1, 5], until: 11 },
  ];
const log = Array.from({ length: 9 }, (_, i) => ({ age: STAGES[i][0] }));
log[6].exam = { pass: true, title: '高校入試' };
log[8].battle = { win: true, title: '大会' };
const before = JSON.stringify([route, grants, log]);
const lane = boostsAt(9, route, grants, log)[1];
assert.equal(lane.level, 2);
assert.equal(lane.left, 3);
assert.deepEqual(
  lane.prizes.map((p) => [p.kind, p.age, p.turns]),
  [
    ['合格', 15, 1],
    ['大会', 18, 3],
  ],
);
assert.match(labelFor(lane), /知力.*2段階.*進路＋大会.*3回/);
assert.deepEqual(
  boostDetails(lane, '進学').map((t) => t.source),
  ['進路　進学', '15歳 高校入試', '18歳 大会'],
);
assert.deepEqual(
  boostDetails(lane, null).map((t) => t.turns),
  [1, 3],
);
assert.equal(boostsAt(10, flags(0), grants, log)[1].level, 1);
assert.equal(boostsAt(11, flags(2), grants, log)[5].left, 1);
assert.equal(JSON.stringify([route, grants, log]), before);
console.log('PASS', tickets, 'draws,', checks, 'skill/route/prize combinations, overlap, final bonus and expiry');
