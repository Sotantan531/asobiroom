/** Run inside dev/asobi-island with node --import tsx tools/beach/balance.ts [seeds] [id ...] */
import { createBeach } from '../../src/mini/beach/sim';
import { pad, idle, type BeachGame } from '../../src/mini/beach/rules/base';
import { Chests } from '../../src/mini/beach/rules/chests';
import { Pirates } from '../../src/mini/beach/rules/pirates';

const rounds = Number(process.argv[2] ?? '32');
const ids =
  process.argv.length > 3
    ? process.argv.slice(3).map(Number)
    : [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 51, 52, 53, 54, 55, 56, 57];
if (!Number.isInteger(rounds) || rounds < 1) throw new RangeError('Expected a positive number of seeds');

const allCPU = [null, null, null, null];

// Four bots at the same tier confound shot avoidance and attack strength.
// A common two-seat opponent also makes memory useful in the bidding game.
function versusFixed(s: Pirates | Chests) {
  if (s instanceof Pirates) {
    const angle = 0.989 * s.time + 0.87 * (s.seed % 7);
    return pad(0.901 * Math.cos(angle), 0.706 * Math.sin(angle), s.frame % 91 < 25, s.frame % 174 === 0);
  }
  if (!s.picking || s.frame % 11 || s.crew[0].locked >= 0) return idle;
  const move = Math.sign(s.ranking[s.guarding ? 1 : 0] - s.crew[0].cursor);
  return pad(move, 0, !move);
}

function run(id: number, tier: number, headsUp: boolean) {
  let sum = 0,
    duration = 0,
    nonzero = 0,
    leads = 0,
    margin = 0,
    min = Infinity,
    max = 0;
  const n = headsUp ? rounds * 4 : rounds;
  for (let seed = 0; seed < n; seed++) {
    const s = createBeach(id, seed, headsUp ? [0, 1] : undefined) as BeachGame;
    while (!s.done && s.frame <= s.duration * 60 + 1) {
      const poll =
        headsUp && (s instanceof Pirates || s instanceof Chests) ? [versusFixed(s), null, idle, idle] : allCPU;
      s.tick(poll, tier);
    }
    if (!s.done || !s.scores.every((x) => x >= 0 && Number.isSafeInteger(x)))
      throw new Error('Invalid result ' + [id, tier, seed]);
    const avg = s.players.reduce((a, i) => a + s.scores[i], 0) / s.players.length;
    duration += s.time;
    min = Math.min(min, ...s.scores);
    max = Math.max(max, ...s.scores);
    sum += avg;
    nonzero += Number(avg > 0);
    leads += Number(s.order[0] === 1);
    margin += s.scores[1] - s.scores[0];
  }
  return {
    avg: Math.round(sum / n),
    min,
    max,
    duration: Number((duration / n).toFixed(2)),
    positiveMatches: nonzero,
    fixed: headsUp
      ? { cpuLeadPct: Number(((100 * leads) / n).toFixed(1)), margin: Number((margin / n).toFixed(2)) }
      : undefined,
  };
}

console.log('seeds ' + rounds + ' per tier. Fixed opponent trials ' + 4 * rounds + ' per tier.');
for (const id of ids) {
  const four = [0, 1, 2, 3].map((t) => run(id, t, false));
  const fixed = [6, 15].includes(id) ? [0, 1, 2, 3].map((t) => run(id, t, true).fixed) : undefined;
  console.log(
    JSON.stringify({
      id,
      avg: four.map((x) => x.avg),
      positive: four.map((x) => x.positiveMatches),
      min: Math.min(...four.map((x) => x.min)),
      max: Math.max(...four.map((x) => x.max)),
      seconds: four.map((x) => x.duration),
      fixed,
    }),
  );
}
