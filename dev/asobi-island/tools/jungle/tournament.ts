/** Put one of each CPU at the same table. Rotate seats, preserving the course seed. */
import { createJungle } from '../../src/mini/jungle/sim';
import { seats } from '../../src/game/random';
import type { Jungle } from '../../src/mini/jungle/rules/base';
import assert from 'node:assert/strict';
const sets = Number(process.argv[2]) || 20;
const games =
  process.argv.length > 3
    ? process.argv.slice(3).map(Number)
    : [...Array.from({ length: 16 }, (_, k) => 19 + k), 58, 59, 60, 61, 62, 63, 64];
const input = seats.map(() => null);
for (const id of games) {
  const totals = seats.map(() => ({ rank: 0, score: 0, wins: 0 }));
  for (let k = 0; k < sets; k++)
    for (const shift of seats) {
      const sim = createJungle(id, Math.imul(0x33b17fad, k + 371)) as Jungle;
      const difficulty = seats.map((i) => (i + shift) % 4);
      // Supply the same CPU commands as in a normal round, at per-seat levels.
      const next = sim['think'].bind(sim);
      sim['think'] = (i: number) => next(i, difficulty[i]);
      while (sim.frame <= sim.duration * 60 && !sim.done) sim.tick(input, 0);
      assert(sim.done && sim.scores.every(Number.isSafeInteger));
      for (const i of seats) {
        const t = totals[difficulty[i]],
          place = 1 + sim.order.indexOf(i);
        t.rank += place;
        t.score += sim.scores[i];
        if (place === 1) t.wins++;
      }
    }
  console.log(
    id,
    totals
      .map((t) => [t.rank, t.score, t.wins * 100].map((n) => (n / (4 * sets)).toFixed(2)).join('/'))
      .join('   '),
  );
}
