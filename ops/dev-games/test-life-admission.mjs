// Node only. The reference calculation splits each exam in two and counts
// successful pairs with BigInt. Check all boost draws independently from the UI.
import assert from 'node:assert/strict';
import { markFrame, examFrameGrade, verdict, standing } from './life-jackpot/marking.js';
import { studying } from './life-jackpot/story.js';
import { admission, rateLabel, scoreCounts } from './life-jackpot/admission.js';
import { EXAM_BOOSTS, EXAM_CONFIG } from './life-jackpot/catalog.js';
import { examPoints, selectExamBoost, boostChance } from './life-jackpot/rules.js';

let paints = 0;
for (const due of [180, 270, 540, 1350, 1860, 2370, 2880, 3390, 4090]) {
  const early = markFrame(0, due, 0, 0);
  for (let value = 0; value <= 100; value++) {
    assert.deepEqual(markFrame(0, due, value, 0), early);
    assert.equal(markFrame(due - 1, due, value, 0, true), null);
    assert.equal(examFrameGrade(false, value), 0);
    assert.equal(examFrameGrade(true, value), [50, 70, 85, 95].filter((s) => value >= s).length);
    for (const interval of [1000 / 30, 1000 / 60, 1000 / 120, 139]) {
      let previous = -1,
        blur = 1,
        impact = 1;
      for (let t = 0; t <= due + 630; t += interval) {
        const frame = markFrame(t, due, value, 0);
        assert(frame.blur <= blur && frame.blur >= 0);
        blur = frame.blur;
        if (frame.position !== null) {
          assert(frame.position >= previous && frame.position <= 202 + value);
          previous = frame.position;
        }
        if (t < due) assert.equal(frame.value, undefined);
        else {
          assert.equal(frame.value, value);
          assert.equal(frame.position, 202 + value);
          assert(frame.hit <= impact);
          impact = frame.hit;
        }
        paints++;
      }
      assert.equal(impact, 0);
    }
  }
}
let totals = 0;
for (const config of Object.values(EXAM_CONFIG)) {
  for (const [, line] of config.schools)
    for (let sum = 0; sum <= config.subjects.length * 100; sum++) {
      for (let left = 0; left <= config.subjects.length; left++) {
        const state = standing(line, sum, left);
        assert.equal(state.tense, left === 1 && sum < line && line - sum <= 100);
        if (state.tense) assert(state.text.includes(String(line - sum)));
        totals++;
      }
      assert.equal(verdict(line, sum).includes('不合格'), sum < line);
      assert.equal(verdict(line, sum).startsWith('ぴったり'), sum === line);
    }
}
for (const [route, age, atSchool, after] of [
  ['m', 15, '中学生', '中卒'],
  ['h', 18, '高校生', '高卒'],
  ['u', 22, '大学生', '大卒'],
  ['v', 22, '専門学校生', '専門卒'],
  ['l', 24, '専門資格課程', '専門資格課程修了'],
]) {
  assert.equal(studying(age - 1, route), atSchool);
  assert.equal(studying(age, route), after);
}
console.log('PASS', paints, 'exam dial frames,', totals, 'subtotal states, 5 school transitions');
for (const [won, label] of [
  [0n, '0%'],
  [1n, '0.1%未満'],
  [50n, '0.1%'],
  [50000n, '50%'],
  [99549n, '99.5%'],
  [99949n, '99.9%'],
  [99950n, '99.9%超'],
  [99999n, '99.9%超'],
  [100000n, '100%'],
])
  assert.equal(rateLabel(won, 100000n), label);
const states = [
  [7, 12, 8, 7, 10, 7],
  [37, 63, 18, 36, 51, 48],
  [44, 35, 63, 68, 56, 58],
  [34, 78, 49, 52, 48, 72],
  [86, 55, 75, 27, 44, 91],
  [140, 140, 140, 140, 140, 140],
];
function weights(stats, n) {
  const count = EXAM_BOOSTS.map(() => 0);
  for (let roll = 0; roll < 1000; roll++)
    for (let tier = 0; tier < 1000; tier++) {
      const boost = selectExamBoost(stats, n, roll, tier);
      count[EXAM_BOOSTS.indexOf(boost)]++;
    }
  assert.equal(count[0], (1000 - boostChance(stats, n)) * 1000);
  return count.map(BigInt);
}
function table(names, stats, n, boost) {
  const classes = names.map((name) => {
    const d = new Map();
    for (let i = 0; i < 1000; i++) {
      const s = examPoints(name, stats, n, i, boost);
      d.set(s, 1n + (d.get(s) || 0n));
    }
    return [...d];
  });
  const byScore = new Map();
  function enumerate(k, total, mass) {
    if (k === classes.length) byScore.set(total, mass + (byScore.get(total) || 0n));
    else for (const [s, w] of classes[k]) enumerate(k + 1, total + s, mass * w);
  }
  enumerate(0, 0, 1n);
  return byScore;
}
let comparisons = 0;
for (const n of [7, 9])
  for (const stats of states) {
    const lottery = weights(stats, n);
    for (const [type, cfg] of Object.entries(EXAM_CONFIG)) {
      if ((type === 'h') !== (n === 7)) continue;
      const expected = cfg.schools.map(() => 0n);
      for (const [k, level] of EXAM_BOOSTS.entries()) {
        const left = table(cfg.subjects.slice(0, 2), stats, n, level);
        const right = table(cfg.subjects.slice(2), stats, n, level);
        for (const [a, u] of left)
          for (const [b, v] of right) {
            for (const [i, [, line]] of cfg.schools.entries()) if (a + b >= line) expected[i] += u * v * lottery[k];
          }
      }
      const result = admission(cfg, stats, n);
      assert.deepEqual(
        result.map((x) => x.passed),
        expected,
        type + ' ' + stats,
      );
      comparisons += expected.length;
    }
  }
let distributions = 0,
  labels = 0;
for (const [type, cfg] of Object.entries(EXAM_CONFIG)) {
  const n = type === 'h' ? 7 : 9;
  let last = null;
  for (let rank = 1; rank <= 20; rank++)
    for (let mode = 0; mode < 3; mode++) {
      const stats = Object.freeze(
        Array.from({ length: 6 }, (_, j) => n * (mode ? 1 + ((rank * (j + 1) + mode + 6 * j) % 20) : rank)),
      );
      const plan = admission(cfg, stats, n);
      for (const level of EXAM_BOOSTS) {
        const d = scoreCounts(cfg.subjects, stats, n, level);
        assert(d.every((x) => Number.isSafeInteger(x) && x >= 0));
        assert.equal(
          d.reduce((a, b) => a + b),
          1000 ** cfg.subjects.length,
        );
        distributions++;
      }
      for (const [i, item] of plan.entries()) {
        const { passed, total, label, fraction } = item;
        assert.equal(total, 1000n ** BigInt(cfg.subjects.length + 2));
        assert(0n <= passed && passed <= total && fraction >= 0 && fraction <= 1);
        assert.equal(label === '0%', passed === 0n);
        assert.equal(label === '100%', passed === total);
        if (i) assert(passed <= plan[i - 1].passed);
        if (mode === 0 && last) assert(passed >= last[i].passed);
        labels++;
      }
      if (mode === 0) last = plan;
    }
}
console.log(
  'PASS',
  comparisons,
  'exact school counts across 12M independent boost cases,',
  distributions,
  'score distributions,',
  labels,
  'school projections and boundary labels',
);
