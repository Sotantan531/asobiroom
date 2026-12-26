/** Join contiguous, complete blocks generated with ISLAND_BLOCKS=1 in seed order.
 * Each block starts with level zero, so sizes must be a multiple of four.
 * node tools/combine-runs.mjs output.json block-1.json block-2.json ...
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const [output, ...inputs] = process.argv.slice(2);
assert.ok(output && inputs.length >= 2);
const blocks = inputs.map((path) => JSON.parse(readFileSync(path, 'utf8'))).sort((a, b) => a.seed - b.seed);
const seed = blocks[0].seed;
const deck = blocks[0].deck;
let total = 0;
for (const b of blocks) {
  assert.equal(b.seed, seed + total);
  assert.deepEqual(b.deck, deck);
  assert.ok(b.counts && b.total > 0 && b.total % 4 === 0);
  assert.equal(
    b.bySeat.reduce((a, n) => a + n, 0),
    b.total,
  );
  total += b.total;
}
const sum = (read) => blocks.reduce((s, b) => s + read(b), 0);
const vec = (read, keys) => keys.map((i) => sum((b) => read(b)[i]));
const prop = (key) => vec((b) => b[key], Object.keys(blocks[0][key]));
const count = (key) => sum((b) => b.counts[key]);
const rounds = count('rounds'),
  t = count('t'),
  uses = sum((b) => b.uses);
const result = {
  deck,
  total,
  seed,
  avgRounds: rounds / total,
  maxRounds: Math.max(...blocks.map((b) => b.maxRounds)),
  seconds: t / total,
  secondsWithOneHuman: (t + count('humanDelay')) / total,
  leadChanges: count('swaps') / total,
  comebackFromLastRound: count('back') / total,
  comebackFrom10Tiles: count('reversal') / total,
  firstToTemple: count('firstGoal') / total,
  bySeat: prop('bySeat'),
  byOpeningRollOrder: prop('byOpeningRollOrder'),
  byFinalRollOrder: prop('byFinalRollOrder'),
  byMiniWinsRank: prop('byMiniWinsRank'),
  winnerRankCounts: prop('winnerRankCounts'),
  avgMiniRankBySeat: vec((b) => b.counts.mini, [0, 1, 2, 3]).map((n) => n / rounds),
  uses,
  items: sum((b) => b.items),
  usesPerMatch: uses / total,
  usesPerTurn: uses / count('turns'),
  itemUses: prop('itemUses'),
  gateAttempts: [0, 1].map((i) => sum((b) => b.counts.attempts[i]) / sum((b) => b.counts.gate[i])),
  branch: Object.fromEntries(Object.keys(blocks[0].branch).map((k) => [k, vec((b) => b.branch[k], [0, 1])])),
  gameCount: Object.fromEntries(
    deck.map((id) => [id, sum((b) => b.gameCount[id] ?? 0)]).filter((pair) => pair[1]),
  ),
};
assert.equal(
  result.itemUses.reduce((s, k) => s + k, 0),
  uses,
);
assert.equal(
  result.winnerRankCounts.reduce((s, k) => s + k, 0),
  rounds,
);
writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(
  total,
  'matches,',
  rounds,
  'rounds,',
  Object.values(result.gameCount).reduce((s, n) => s + n, 0),
  'games',
);
