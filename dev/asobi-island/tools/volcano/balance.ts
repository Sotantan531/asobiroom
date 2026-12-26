import assert from 'node:assert/strict';
import { createVolcano } from '../../src/mini/volcano/sim';
import { idle, seats } from '../../src/mini/volcano/sim/base';
const N = +(process.argv[2] || 40),
  ids = process.argv.slice(3).map(Number);
const f = (x: number) => Math.round(x * 100) / 100;
const active = process.env.ACTIVE?.split('').map(Number) ?? [0, 1, 2, 3];
for (const id of ids) {
  const places = [0, 0, 0, 0],
    wins = [0, 0, 0, 0];
  const results = [];
  for (let level = 0; level < 4; level++) {
    let time = 0,
      all = 0,
      max = 0,
      tie = 0,
      mean = 0,
      uninvolved = 0;
    for (let seed = 0; seed < N; seed++) {
      const s = createVolcano(id, seed, active);
      const control = createVolcano(id, seed, active);
      const silent = seats.map(() => idle);
      while (!s.done) s.tick([], level);
      while (!control.done) control.tick(silent, level);
      const { order, scores } = s;
      assert.ok(order.every((k, n) => n === 0 || scores[k] <= scores[order[n - 1]]));
      time += s.time;
      uninvolved += control.scores.reduce((a, b) => a + b, 0) / active.length;
      if (scores[order[0]] === scores[order[1]]) tie++;
      if (scores.every((x) => scores[0] === x)) all++;
      mean += scores.reduce((a, b) => a + b, 0) / active.length;
      max += scores[order[0]];
      for (const i of seats) places[i] += order.indexOf(i) + 1;
      wins[order[0]]++;
    }
    results.push({
      level,
      N,
      time: f(time / N),
      points: f(mean / N),
      first: f(max / N),
      idle: f(uninvolved / N),
      ties: tie,
      all,
    });
  }
  console.log(
    id,
    places.map((x) => f(x / (N * 4))),
    wins,
  );
  console.table(results);
}
