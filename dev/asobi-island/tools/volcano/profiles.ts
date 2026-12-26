// Compare all four decision policies at the same table, and measure
// synthetic input exploits against three ordinary level-one opponents.
// No CPU is given a different simulation, collision or scoring path.
import { createVolcano } from '../../src/mini/volcano/sim';
import { action, axis, idle, seats } from '../../src/mini/volcano/sim/base';
import type { Input } from '../../src/contracts';
import assert from 'node:assert/strict';

const count = Number(process.argv[2] || 16);
const flags = process.argv.slice(3);
const policyOnly = flags.includes('--cpu');
const ids = flags.filter((x) => x !== '--cpu').map(Number);
if (!ids.length) ids.push(35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 65, 66, 67, 68, 69, 70);
const baseline = [
  (_t: number) => idle,
  (_t: number) => action(true),
  (_t: number) => action(false, true),
  (t: number) => action(t % 10 < 5, t % 18 < 9),
  (t: number) => axis(t % 56 < 28 ? 1 : -1, t % 180 < 90 ? -1 : 1, t % 15 < 6, t % 50 >= 31),
];
const percent = (n: number) => Math.round((n / count) * 1000) / 10;
type Decision = (seat: number, level: number, r: () => number) => Input;
for (const id of ids) {
  const byLevel = [0, 0, 0, 0],
    ranked = [0, 0, 0, 0];
  const controls = policyOnly ? [] : baseline;
  const habits = controls.map(() => ({ wins: 0, best: 0, topHalf: 0, points: 0, ordinary: 0 }));
  for (let i = 0; i < count; i++) {
    const seed = (i * 0x23499 + 0xf3a5) | 0;
    const sim = createVolcano(id, seed);
    const agent = sim as unknown as { cpu: Decision };
    const cpu = agent.cpu.bind(sim);
    const difficulty = (seat: number) => (i + seat) % 4;
    agent.cpu = (seat, _level, r) => cpu(seat, difficulty(seat), r);
    while (!sim.done) sim.tick([], 1);
    byLevel[difficulty(sim.order[0])]++;
    for (let rank = 0; rank < 4; rank++) ranked[difficulty(sim.order[rank])] += rank + 1;
    const human = i % 4;
    for (const [j, command] of controls.entries()) {
      const a = createVolcano(id, seed),
        h = habits[j];
      let t = 0;
      const inputs = seats.map((): Input | null => null);
      while (!a.done) {
        inputs[human] = command(t++);
        a.tick(inputs, 1);
        assert.ok(t <= 60 * a.duration + 2);
      }
      const place = a.order.indexOf(human);
      h.wins += Number(!place);
      h.topHalf += Number(place < 2);
      h.best = Math.max(h.best, a.scores[human]);
      h.points += a.scores[human];
      h.ordinary += a.scores.filter((_, n) => n !== human).reduce((a, b) => a + b, 0) / 3;
    }
  }
  console.log(
    JSON.stringify({
      id,
      count,
      levels: byLevel.map(percent),
      rank: ranked.map((n) => +(n / count).toFixed(3)),
      inputs: habits.map((h) => [
        percent(h.wins),
        percent(h.topHalf),
        Math.round(h.points / count),
        Math.round(h.ordinary / count),
      ]),
    }),
  );
}
