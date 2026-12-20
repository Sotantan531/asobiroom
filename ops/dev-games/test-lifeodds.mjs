import { eligibleJobs, drawJob, jobChances, boostedTable } from './life-jackpot/rules.js';
import { weights, feverWeights, JOBS } from './life-jackpot/catalog.js';
import assert from 'node:assert/strict';
const titles = new Set();
let checked = 0,
  ends = 0;
for (const edu of ['p', 'm', 'h', 'v', 'd', 's', 'u', 'l']) {
  for (let i = 0; i < 19; i++) {
    const values = [0, 5, 9, 4, 6, 2].map((delta, j) =>
      i === 0 ? 12 : i === 18 ? 240 : Math.min(240, 12 + i * 6 + delta + (j % 3) * 2),
    );
    for (let w = 0; w <= 4; w++) {
      const log = Array.from({ length: w }, () => ({ battle: { win: true } })),
        p = eligibleJobs(edu, values, log);
      const chances = jobChances(p);
      let start = 0;
      for (const { job, count } of chances) {
        assert(Number.isSafeInteger(count) && count > 0);
        assert.equal(drawJob(edu, values, start / 1e6, log), job);
        assert.equal(drawJob(edu, values, (start + count - 1) / 1e6, log), job);
        titles.add(job.id);
        start += count;
        ends += 2;
      }
      assert.equal(start, 1e6);
      checked++;
    }
  }
}
assert.equal(titles.size, 100);
for (const table of [weights, feverWeights]) {
  for (const boost of [true, false]) {
    for (const win of [true, false]) {
      assert.equal(
        boostedTable(boostedTable(table, boost), win).reduce((a, b) => a + b, 0),
        1000,
      );
    }
  }
}
console.log(
  'PASS',
  checked,
  'different pools;',
  ends,
  'inclusive endpoints verified with real drawJob. Reachable',
  titles.size,
  'of',
  JOBS.length,
);
