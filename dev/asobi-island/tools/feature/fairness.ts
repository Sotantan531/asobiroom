import { createFeature } from '../../src/mini/feature/sim';
import { seats } from '../../src/mini/feature/sim/base';
const start = performance.now(),
  runs = Number(process.argv[2] || 1000);
for (const id of [9, 18, 36]) {
  const wins = [0, 0, 0, 0],
    places = [0, 0, 0, 0];
  let tied = 0,
    max = 0,
    all = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const s = createFeature(id, seed);
    while (!s.done) s.tick([], seed % 4);
    const order = s.order,
      scores = s.scores;
    wins[order[0]]++;
    for (const i of seats) places[i] += order.indexOf(i) + 1;
    if (scores[order[0]] === scores[order[1]]) tied++;
    if (order.some((k, i) => i > 0 && scores[k] > scores[order[i - 1]])) max++;
    if (scores.every((s) => s === scores[0])) all++;
  }
  console.log({
    id,
    runs,
    wins,
    places: places.map((n) => n / runs),
    tied,
    max,
    all,
    seconds: (performance.now() - start) / 1000,
  });
}
