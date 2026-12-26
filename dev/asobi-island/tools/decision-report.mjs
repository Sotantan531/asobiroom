/** Join paired rules and sequence trials with the same test settings.
 * node tools/decision-report.mjs before.json after.json draw-before.json draw-after.json output.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const [beforePath, afterPath, firstDraw, nextDraw, out] = process.argv.slice(2);
assert.ok(out);
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const [before, after, first, next] = [beforePath, afterPath, firstDraw, nextDraw].map(read);
assert.deepEqual(before.variants, after.variants);
assert.equal(before.trials, after.trials);
assert.equal(after.results.length, 67);
assert.deepEqual(
  first.map((d) => [d.mode, d.trials]),
  next.map((d) => [d.mode, d.trials]),
);
const scripts = after.variants.slice(1);
const fields = ['halfBack', 'lateBack', 'topTies', 'halfSplit', 'noPoints', ...scripts];
const row = (r) => {
  assert.equal(
    r.seatWins.reduce((a, b) => a + b),
    after.trials,
  );
  return fields.map((key) => (scripts.includes(key) ? r.bots[key].wins : r[key]));
};
const games = after.results.map((current, i) => {
  const old = before.results[i];
  assert.equal(current.id, old.id);
  return { id: current.id, title: current.title, before: row(old), after: row(current) };
});
const totals = (label, sets, draws) => {
  const simulated = Object.fromEntries(
    fields.map((key, j) => [key, games.reduce((s, g) => s + g[label][j], 0)]),
  );
  const seats = [0, 1, 2, 3].map((j) => sets.results.reduce((s, r) => s + r.seatWins[j], 0));
  const sequences = Object.fromEntries(
    ['trials', 'draws', 'adjacent', 'repeats', 'similar', 'sameGenre', 'missingRegion'].map((key) => [
      key,
      draws.reduce((s, d) => s + d[key], 0),
    ]),
  );
  return { simulated, seats, withHalfComeback: games.filter((g) => g[label][0] > 0).length, sequences };
};
const result = {
  baseline: '798288e3dac1ca45520628cf3a3413257d6f0cad',
  perGamePerVariant: after.trials,
  trialsPerVariant: after.trials * games.length,
  variants: after.variants,
  before: totals('before', before, first),
  after: totals('after', after, next),
  draws: { before: first, after: next },
  columns: fields,
};
// Keep the paired observations together and leave the report readable in git.
const header = JSON.stringify(result, null, 2).slice(0, -2);
writeFileSync(
  out,
  header + ',\n  "games": [\n' + games.map((g) => '    ' + JSON.stringify(g)).join(',\n') + '\n  ]\n}\n',
);
console.log(JSON.stringify([result.before, result.after]));
