import { createJungle } from '../../src/mini/jungle/sim';
import { seats } from '../../src/game/random';
import assert from 'node:assert/strict';
const n = Number(process.argv[2]) || 16;
const games =
  process.argv.length > 3
    ? process.argv.slice(3).map(Number)
    : [...Array.from({ length: 16 }, (_, k) => 19 + k), 58, 59, 60, 61, 62, 63, 64];
const commands = seats.map(() => null);
for (const id of games) {
  const line: string[] = [];
  for (let level = 0; level < 4; level++) {
    let points = 0,
      success = 0,
      seconds = 0,
      spread = 0;
    for (let k = 0; k < n; k++) {
      const sim = createJungle(id, Math.imul(0x7c229859, k + 1));
      for (let frame = 0; frame <= sim.duration * 60 && !sim.done; frame++) sim.tick(commands, level);
      assert(sim.done && sim.scores.every(Number.isSafeInteger));
      assert.equal(new Set(sim.order).size, 4);
      assert.deepEqual(
        sim.order.map((i) => sim.scores[i]),
        [...sim.scores].sort((a, b) => b - a),
      );
      seconds += sim.time;
      points += sim.scores.reduce((a, b) => a + b, 0);
      spread += Math.max(...sim.scores) - Math.min(...sim.scores);
      const actors = (sim as any).people;
      for (const p of actors) if (p.finished || p.out || p.correct) success++;
    }
    const fixed = (v: number) => v.toFixed(1);
    line.push(
      [fixed(points / n / 4), fixed(spread / n), fixed(seconds / n), fixed((25 * success) / n)].join('/'),
    );
  }
  console.log(id, line.join('   '));
}
