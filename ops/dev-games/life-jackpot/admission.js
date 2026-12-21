// Prospective odds only. Never consult the saved draw or change the outcome.
// The same boost applies to every subject. Convolve the scores for each
// possible boost first, and combine those four distributions at the end.
import { EXAM_BOOSTS } from './catalog.js';
import { boostChance, examPoints, selectExamBoost } from './rules.js';

export function scoreCounts(subjects, stats, rounds, boost) {
  let sums = Float64Array.of(1);
  for (const subject of subjects) {
    const points = new Uint16Array(101);
    for (let digit = 0; digit < 1000; digit++) points[examPoints(subject, stats, rounds, digit, boost)]++;
    const next = new Float64Array(sums.length + 100);
    for (let k = 0; k < points.length; k++)
      if (points[k]) {
        for (let i = 0; i < sums.length; i++) next[i + k] += points[k] * sums[i];
      }
    sums = next;
  }
  return sums;
}
export function rateLabel(passed, total) {
  if (passed === 0n) return '0%';
  if (passed === total) return '100%';
  // Rounding a very small chance to zero would misrepresent a possible route.
  const tenths = Number((1000n * passed + total / 2n) / total);
  if (!tenths) return '0.1%未満';
  if (tenths === 1000) return '99.9%超';
  return tenths / 10 + '%';
}
export function admission(cfg, stats, rounds) {
  const bonus = boostChance(stats, rounds);
  const weights = new Map([[EXAM_BOOSTS[0], (1000 - bonus) * 1000]]);
  // Use the original selector to include the actual tier boundaries.
  if (bonus)
    for (let tier = 0; tier < 1000; tier++) {
      const level = selectExamBoost(stats, rounds, 0, tier);
      weights.set(level, (weights.get(level) ?? 0) + bonus);
    }
  // Up to five subjects: each histogram has at most 10^15 integral outcomes.
  // The two bonus rolls push the combined denominator past MAX_SAFE_INTEGER.
  const total = 1000n ** BigInt(cfg.subjects.length + 2);
  const wins = cfg.schools.map(() => 0n);
  for (const [level, weight] of weights) {
    const sums = scoreCounts(cfg.subjects, stats, rounds, level);
    cfg.schools.forEach(([, line], i) => {
      let count = 0;
      for (let score = line; score < sums.length; score++) count += sums[score];
      wins[i] += BigInt(count) * BigInt(weight);
    });
  }
  return wins.map((passed) => ({
    passed,
    total,
    label: rateLabel(passed, total),
    fraction: Number(passed) / Number(total),
  }));
}
