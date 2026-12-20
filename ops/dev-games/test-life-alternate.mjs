// Exhaustive percentile bins and deterministic education changes, including
// an original path on which neither of the exams was played.
import assert from 'node:assert/strict';
import { STAGES, JOBS, ACTIVITIES, CONTESTS, EXAM_CONFIG, weights, feverWeights } from './life-jackpot/catalog.js';
import { statDraw } from './life-jackpot/spins.js';
import { growthTable, educationFork, targetAt } from './life-jackpot/routes.js';
import { canCompare, capture, follow, differences } from './life-jackpot/alternate.js';

let bins = 0;
for (const fever of [false, true])
  for (const path of [false, true])
    for (const extra of [false, true]) {
      const table = growthTable(fever, path, extra);
      if (!path && !extra) assert.deepEqual(table, fever ? feverWeights : weights);
      assert.equal(
        table.reduce((x, y) => x + y),
        1000,
      );
      const counts = Array(20).fill(0);
      for (let n = 0; n < 1000; n++) {
        counts[statDraw(n, table) - 1]++;
        const restricted = statDraw(n, table, true);
        assert(restricted >= 10 && restricted <= 20);
        assert(n === 0 || restricted >= statDraw(n - 1, table, true));
        bins += 2;
      }
      assert.deepEqual(counts, table);
    }
const optional = [9, 14, 18, 19];
const at = (age) => STAGES.findIndex((s) => s[0] === age);
const contests = Object.fromEntries(optional.map((age) => [age, CONTESTS.find((c) => c.age === age)]));
const offers = { 3: [0, 1, 2], 16: [3, 4, 5], 19: [1, 2, 4] };
const forks = Object.fromEntries(
  Object.entries(offers).map(([age, ids]) => [age, { dealt: ids.map((k) => ACTIVITIES[k]) }]),
);
const name = (age, edu, index, level = 0) => ({ name: educationFork(age, edu).options[index][0], level });
function origin(roll, draw) {
  const log = STAGES.map(([age]) => ({
    route: age === 12 ? name(12, '', 1).name : offers[age] ? ACTIVITIES[offers[age][0]][0] : null,
    digits: Array(6).fill(roll),
    fever: false,
    freeze: false,
    ...(optional.includes(age) ? { battle: { target: targetAt(at(age), 613), bonus: 9 } } : {}),
  }));
  let n = 0;
  const parallel = capture(log, draw, forks, contests, () => {
    n++;
    return roll;
  });
  assert.equal(n, 14);
  const first = follow({ log, parallel });
  const row = { ...first, parallel, log: first.log.map((e, i) => ({ ...e, digits: log[i].digits })) };
  assert(canCompare(row));
  assert.equal(row.edu, 'p');
  return row;
}
const edit = { 12: name(12, '', 0) };
const edu = { ...edit, 15: name(15, 'm', 0) };
const advanced = origin(999, 999999);
assert.equal(follow(advanced, edit).ask.age, 15);
assert.equal(follow(advanced, { ...edit, 15: { name: edu[15].name } }).ask.school, 'h');
assert.equal(follow(advanced, edu).ask.age, 18);
assert.equal(follow(advanced, { ...edu, 18: name(18, 'h', 1) }).ask.age, 20);
assert.equal(follow(origin(0, 0), edu).edu, 'm');
assert.equal(follow(advanced, { ...edu, 18: name(18, 'h', 0) }).edu, 'h');
let transitions = 0;
const courses = new Set(['p']);
for (const n of [0, 134, 231, 611, 765, 899, 915, 976, 999])
  for (const draw of [0, 57, 211437, 559611, 918415, 999999]) {
    const row = origin(n, draw),
      before = JSON.stringify(row);
    for (const [school, code] of ['u', 'v', 'l'].entries())
      for (const level of [0, 1, 2])
        for (const outcome of [0, 1]) {
          const edits = { ...edu, 18: name(18, 'h', school + 1, level), 20: name(20, code, outcome) };
          const run = follow(row, edits);
          assert.deepEqual(run, follow(row, edits));
          const { log, stats } = run;
          assert.equal(log.length, 12);
          const exam = log[at(18)].exam;
          if (exam) {
            assert.equal(exam.line, EXAM_CONFIG[code].schools[level][1]);
            assert.equal(exam.pass, exam.total >= exam.line);
            assert.equal(exam.scores.length, code === 'v' ? 3 : 5);
            assert(!log[at(18)].battle);
          } else assert(log[at(18)].battle);
          assert.equal(log.at(-1).age, run.edu === 'l' ? 24 : 22);
          for (const [k, v] of stats.entries())
            assert.equal(
              log.reduce((s, e) => s + e.v[k], 0),
              v,
            );
          const delta = differences(row, run);
          assert.deepEqual(delta.at(-1).right, stats);
          assert(delta[at(12)].changed && !delta.slice(0, at(12)).some((e) => e.moved));
          const job = JOBS[run.jobId - 1];
          assert(job.edu === '*' || job.edu.includes(run.edu));
          courses.add(run.edu);
          transitions++;
        }
    assert.equal(JSON.stringify(row), before);
  }
assert.deepEqual([...courses].sort(), ['d', 'h', 'l', 'm', 'p', 's', 'u', 'v']);
for (const modify of [
  (row) => delete row.parallel,
  (row) => delete row.log[4].digits,
  (row) => (row.parallel.draw = 1e6),
  (row) => row.log[0].v[2]--,
  (row) => (row.parallel.events[14][1] = -8),
  (row) => row.parallel.exams[15].pop(),
  (row) => (row.parallel.offers[3] = [1, 1, 1]),
  (row) => row.stats[3]--,
  (row) => (row.jobId = 0),
]) {
  const bad = structuredClone(advanced);
  modify(bad);
  assert(!canCompare(bad));
}
console.log(
  `PASS ${bins} ticket bins · ${transitions} school changes · all ${courses.size} education outcomes · legacy and damaged cards excluded`,
);
