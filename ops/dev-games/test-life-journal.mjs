import assert from 'node:assert/strict';
import { journal } from './life-jackpot/store.js';
import { STAGES, EDU } from './life-jackpot/catalog.js';
import { earned, honors, keepLimit } from './life-jackpot/milestones.js';
const memory = new Map();
let full = false;
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem(key, data) {
    if (full) throw new Error('quota');
    memory.set(key, data);
  },
  removeItem(key) {
    memory.delete(key);
  },
};
function run(i) {
  const special = i === 0;
  const n = special ? 20 : (i % 6) + 1;
  const log = STAGES.map(([age, stage], idx) => ({
    age,
    stage,
    v: Array(6).fill(n),
    fever: special,
    freeze: special && idx === 0,
    battle: special && [3, 5, 9].includes(idx) ? { win: true } : null,
    exam: special && [6, 8].includes(idx) ? { pass: true, scores: [], subjects: [] } : null,
  }));
  return {
    key: 'game-' + i,
    jobId: (i % 100) + 1,
    stats: Array(6).fill(12 * n),
    edu: Object.keys(EDU)[i % 8],
    log,
  };
}
let j = journal(false);
assert.equal(j.kept.length, 0);
assert.equal(earned(j.honors).length, 0);
for (let i = 0; i < 50; i++) {
  assert(j.record(run(i)));
  assert(j.record(run(i)), 'reloading the same completion preserves its original NEW label');
  assert.equal(j.count, i + 1);
  assert.equal(j.book[i + 1], 1);
  if (i < keepLimit) assert.equal(j.keep(j.album[0], true), 'saved');
  else assert.equal(j.keep(j.album[0], true), 'limit');
  if (i % 4 === 0) j = journal(false);
}
j = journal(false);
assert.equal(j.album.length, 24);
assert.equal(j.album.at(-1).key, 'game-26');
assert.equal(j.kept.length, 8);
assert.equal(j.honors.best.key, 'game-0');
assert.equal(j.kept.at(-1).key, 'game-0');
assert.equal(j.honors.marks.count, 50);
assert.equal(j.honors.marks.paths, 8);
assert.equal(earned(j.honors).length, honors.length);
const snapshot = JSON.stringify([...memory]);
const viewer = journal(true);
assert.equal(viewer.keep(viewer.kept[0], false), 'invalid');
viewer.record(run(86));
assert.equal(JSON.stringify([...memory]), snapshot);
full = true;
assert.equal(j.keep(j.kept[0], false), 'failed');
assert.equal(j.kept.length, 8);
assert.equal(JSON.stringify([...memory]), snapshot);
full = false;
assert.equal(j.keep(j.kept[0], false), 'removed');
assert.equal(j.keep(j.album[0], true), 'saved');
assert.equal(journal(false).kept[0].key, 'game-49');
const root = 'asobiroom.life-jackpot.';
memory.delete(root + 'honors.v1');
memory.delete(root + 'keeps.v1');
const beforeOld = JSON.stringify([...memory]);
const legacy = journal(false);
assert.equal(legacy.honors.marks.count, 50);
assert.equal(legacy.honors.marks.score, 432);
assert.equal(JSON.stringify([...memory]), beforeOld);
for (const v of [
  null,
  {},
  false,
  'broken',
  [],
  { best: {}, routes: ['invalid'], marks: { strong: 1e12 }, time: -1 },
]) {
  for (const group of ['keeps', 'honors']) memory.set(root + group + '.v1', JSON.stringify(v));
  const clean = journal(false);
  assert.equal(clean.count, 50);
  assert.equal(clean.kept.length, 0);
  assert.equal(clean.album.length, 24);
  assert.equal(clean.honors.marks.strong, 72);
}
console.log(
  'PASS 50 runs · 24 recent / 8 favorites / personal best · all 12 medals · duplicate, viewer, legacy and quota checks',
);
