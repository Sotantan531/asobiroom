/** Paired 4-seat simulations. tsx tools/playtest.ts [trials] [file.json] [ids...]
 * For before/after comparisons SIM_ROOT can point at a clean checkout of this game.
 * Never opens a room, writes a record, loads the renderer or changes player inputs.
 */
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import type { Input } from '../src/contracts';

const trials = Number(process.argv[2] || 64);
assert(
  Number.isSafeInteger(trials) && trials > 0 && trials % 8 === 0,
  'Use a multiple of 8 to rotate seats and levels',
);
const path = process.argv[3],
  ids = process.argv.slice(4).map(Number);
const mini = (name: string) =>
  import(pathToFileURL(resolve(process.env.SIM_ROOT || '.', 'src/mini', name + '.ts')).href);
const { simulate }: typeof import('../src/mini/factory') = await mini('factory');
const { games, featureIds }: typeof import('../src/mini/catalog') = await mini('catalog');
const variants = ['cpu', 'idle', 'hold', 'tap', 'sweep', 'burst'] as const;
const pick = games.filter((g) => (ids.length ? ids.includes(g.id) : !featureIds.includes(g.id)));
// Rotating the human seat avoids mistaking a favourable spawn/initiative for a successful strategy.
const means = () => ({ wins: 0, rankSum: 0, clearWins: 0, zero: 0 });
const results = pick.map(({ id, title, area, pad, primary, secondary }) => {
  const bots = { cpu: means(), idle: means(), hold: means(), tap: means(), sweep: means(), burst: means() };
  const summary = {
    id,
    title,
    area,
    seatWins: [0, 0, 0, 0],
    winnerScores: 0,
    topTies: 0,
    noPoints: 0,
    halfSplit: 0,
    halfBack: 0,
    thirdSplit: 0,
    thirdBack: 0,
    lateSplit: 0,
    lateBack: 0,
    totalFrames: 0,
    bots,
  };
  const unique = new Set<number>();
  for (let k = 0; k < trials; k++) {
    const seat = k % 4,
      level = 1 + ((k >> 2) & 1);
    const seed = (Math.imul(0x9e3779b1, k + 1) ^ Math.imul(0x21a54b37, id) ^ 0x69736c64) >>> 0;
    for (const variant of variants) {
      const sim = simulate(id, seed);
      const padInput = { x: 0, y: 0, a: false, b: false };
      const keys: (Input | null)[] = [null, null, null, null];
      if (variant !== 'cpu') keys[seat] = padInput;
      const sample: number[][] = [];
      let f = 0;
      for (; !sim.done; f++) {
        if (f > 10800) throw Error('game did not end ' + [id, k, variant].join('/'));
        if (variant === 'cpu' && f % 6 === 0) sample.push(sim.scores.slice());
        if (variant !== 'cpu' && variant !== 'idle') {
          padInput.a = !!primary && (variant === 'hold' || f % 10 < 4);
          if (variant === 'burst') {
            // A half-second charge and release loop, blind to both the game and rivals.
            // Especially useful for catching the same dominant rhythm in different events.
            padInput.a = !!primary && f % 54 < 27;
            padInput.b = !!secondary && f % 108 >= 86 && f % 108 < 100;
            if (pad !== 'none') padInput.x = f % 118 < 59 ? 1 : -1;
            if (pad === 'stick') padInput.y = f % 104 < 52 ? -1 : 1;
          } else if (variant === 'sweep') {
            if (pad !== 'none') padInput.x = f % 96 < 48 ? -1 : 1;
            padInput.b = !!secondary && f % 40 >= 25;
          }
        }
        sim.tick(keys, level);
      }
      const [winner, second] = sim.order;
      const top = sim.scores[winner];
      if (
        !sim.scores.every((n) => Number.isFinite(n) && n >= 0) ||
        top < Math.max(...sim.scores) ||
        new Set(sim.order).size !== 4
      )
        throw Error('bad result ' + JSON.stringify({ id, k, variant, scores: sim.scores, order: sim.order }));
      const tied = top === sim.scores[second];
      const measurement = bots[variant];
      measurement.rankSum += sim.order.indexOf(seat) + 1;
      if (seat === winner) measurement.wins++;
      if (seat === winner && !tied) measurement.clearWins++;
      if (sim.scores[seat] === 0) measurement.zero++;
      if (variant !== 'cpu') continue;
      summary.seatWins[winner]++;
      unique.add(top);
      summary.topTies += +tied;
      summary.noPoints += +(top === 0);
      summary.totalFrames += f;
      // Actual game length, not the time limit. Don't count a tie-break as a comeback.
      for (const [key, part] of [
        ['third', 1 / 3],
        ['half', 0.5],
        ['late', 0.75],
      ] as const) {
        const scores = sample[Math.floor((part * f) / 6)],
          high = Math.max(...scores);
        if (high > Math.min(...scores)) summary[`${key}Split`]++;
        if (!tied && scores[winner] < high) summary[`${key}Back`]++;
      }
    }
  }
  summary.winnerScores = unique.size;
  console.log(
    String(id).padStart(2, '0'),
    title,
    variants.slice(1).join(' / '),
    ...variants.slice(1).map((v) => bots[v].wins),
    'tie',
    summary.topTies,
    'half comeback / split',
    summary.halfBack,
    summary.halfSplit,
    'seats',
    summary.seatWins.join('/'),
  );
  return summary;
});
if (path) writeFileSync(path, JSON.stringify({ trials, variants, results }, null, 2) + '\n');
