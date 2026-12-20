// Preview the chance of winning a scheduled matchup before training.
// No random number is consumed. Account for all 1,000 draw boundaries of
// a restricted reel, then fold four independent stats, the target and the
// final 20-way draw into one figure. Round only for display.
import { odds, MATCHES } from './league.js';
function chances(table, restricted) {
  if (!restricted) return table;
  const t = table.slice(9);
  const total = t.reduce((a, b) => a + b);
  const count = Array(20).fill(0);
  for (let n = 0; n < 1000; n++) {
    let x = (n * total) / 1000;
    for (let j = 0; j < t.length; j++) {
      x -= t[j];
      if (x < 0) {
        count[j + 9]++;
        break;
      }
    }
  }
  return count;
}
function estimate(state, mult, values, active, frozen) {
  const [a, b, c, d] = [0, 1, 2, 5].map((i) => chances(odds(state, active, i), frozen));
  const [x, y, z, , , w] = state.stats;
  const start = frozen ? 9 : 0;
  let total = 0;
  for (let i = start; i < 20; i++) {
    const meet = (x + i + 1) * 0.38;
    for (let j = start; j < 20; j++) {
      const bat = meet + (y + j + 1) * 0.32,
        ab = a[i] * b[j];
      for (let k = start; k < 20; k++) {
        const batSpeed = bat + (z + k + 1) * 0.1;
        let chance = 0;
        for (let l = start; l < 20; l++) {
          const base = Math.round((batSpeed + (w + l + 1) * 0.2) * mult);
          chance += d[l] * values[base];
        }
        total += ab * c[k] * chance;
      }
    }
  }
  return total / 1e12;
}
export function expectedWin(s, choice) {
  const match = MATCHES[s.index];
  if (!match) return null;
  const [, mult, min] = match;
  const state = { ...s, choice };
  const values = new Float64Array(342);
  for (let i = 0; i < values.length; i++) {
    for (let j = 0; j < 10; j++) values[i] += Math.max(0, Math.min(20, 21 + i - min - j)) * 0.5;
  }
  const chance = s.fever ? 1 : 0.45 ** 5;
  const group = (active) =>
    estimate(state, mult, values, active, false) * 0.995 + estimate(state, mult, values, active, true) * 0.005;
  return chance === 1 ? group(true) : group(false) * (1 - chance) + group(true) * chance;
}
export function preview(s, choice) {
  const p = expectedWin(s, choice);
  if (p === null) return '';
  if (p > 0 && p < 0.1) return '予想勝率 0.1%未満';
  return '予想勝率 ' + (p > 99.9 && p < 99.999999 ? '99.9%超' : p.toFixed(1) + '%');
}
