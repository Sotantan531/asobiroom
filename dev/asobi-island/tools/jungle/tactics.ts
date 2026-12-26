/**
 * Verify that the new tactical choices occur in actual 2-, 3- and 4-seat
 * play. A seat counts once per round even through resets, never per frame.
 * tsx tools/jungle/tactics.ts [seeds] [game ids ...]
 */
import assert from 'node:assert/strict';
import { createJungle } from '../../src/mini/jungle/sim';
import { Jungle, seats } from '../../src/mini/jungle/rules/base';
import { used } from './actions';

const games = [...Array.from({ length: 16 }, (_, i) => i + 19), 58, 59, 60, 61, 62, 63, 64];
const trials = Number(process.argv[2] ?? 24);
assert(Number.isSafeInteger(trials) && trials % 4 === 0 && trials > 0);
const selected = process.argv.length > 3 ? process.argv.slice(3).map(Number) : games;
const percent = (n: number, total: number) => ((n * 100) / total).toFixed(1).padStart(5) + '%';

const cpu = seats.map(() => null);
console.log('Game   Used per seat (2,3,4)     Used at least once (2,3,4)   Scores by CPU difficulty');
for (const id of selected) {
  const rates: number[] = [],
    seen: number[] = [];
  const byLevel = seats.map(() => ({ score: 0, plays: 0 }));
  for (const n of [2, 3, 4]) {
    let uses = 0,
      matches = 0;
    for (let k = 0; k < trials; k++) {
      const active = Array.from({ length: n }, (_, j) => (k + 3 * j) % 4);
      const difficulty = Math.floor(k / 4 + k) % 4;
      const s = createJungle(id, Math.imul(k + 17, 0x637751) ^ Math.imul(id, 9910021), active) as Jungle;
      const hits = new Set<number>();
      do {
        s.tick(cpu, difficulty);
        if (s.frame % 3 === 0 || s.done) for (const i of active) if (!hits.has(i) && used(s, i)) hits.add(i);
        assert(s.frame <= 60 * s.duration);
      } while (!s.done);
      for (const i of active) {
        assert(Number.isSafeInteger(s.scores[i]) && s.scores[i] >= 0);
        byLevel[difficulty].score += s.scores[i];
        byLevel[difficulty].plays++;
      }
      for (const i of seats) if (!active.includes(i)) assert.equal(s.scores[i], 0);
      assert(s.order.slice(0, n).every((i) => active.includes(i)));
      uses += hits.size;
      if (hits.size) matches++;
    }
    rates.push(uses / n);
    seen.push(matches);
  }
  console.log(
    id,
    ' ',
    ...rates.map((n) => percent(n, trials)),
    '    ',
    ...seen.map((n) => percent(n, trials)),
    '     ',
    ...byLevel.map((x) => (x.score / x.plays).toFixed(1)),
  );
}
