// The original six tracks are a separate, permanent record of reel gains.
// Keep a dedicated RNG stream so the reveal order cannot affect a later draw.
export const abilities = ['容姿', '知力', '体力', 'コミュ力', '経済力', '運'];
const tracks = [
  ['魅力', '知名度'],
  ['知力', '創造'],
  ['体力', '健康', '努力'],
  ['会話', '人脈', '幸福度'],
  ['信用', '資産', '年収', '経験'],
  ['運', '精神'],
];
const regular = [145, 140, 125, 110, 95, 80, 65, 55, 45, 35, 30, 25, 15, 10, 8, 6, 4, 3, 2, 2];
const fever = [20, 20, 25, 25, 30, 35, 40, 45, 50, 60, 65, 70, 75, 75, 75, 70, 65, 55, 50, 50];
function table(weights, boost = false) {
  const row = weights.map((w, i) => w * (boost ? (i >= 14 ? 2.2 : i >= 9 ? 1.75 : 1) : 1));
  let sum = 0;
  const steps = row.map((w) => (sum += w));
  return steps.map((n) => n / sum);
}
const tables = [table(regular), table(regular, true), table(fever), table(fever, true)];
const focusFor = (stat) => tracks.findIndex((names) => names.includes(stat));
export const totals = (s) => s?.talents ?? [0, 0, 0, 0, 0, 0];
export function growth(s, stat, r) {
  const focus = focusFor(stat);
  const previous = s.history.at(-1)?.fever || 0;
  const letters = Array.from({ length: 5 }, () => r() < 0.45);
  const chain = previous && previous < 3 && r() < 0.68;
  const count = chain ? previous + 1 : letters.every(Boolean) ? 1 : 0;
  if (count) letters.fill(true);
  const gains = abilities.map((_, i) => {
    const ticket = r();
    return 1 + tables[(count ? 2 : 0) + Number(i === focus)].findIndex((end) => ticket < end);
  });
  const prior = totals(s);
  const talents = gains.map((v, i) => v + prior[i]);
  const draws = (s.growthTurns ?? 0) + 1;
  // The focus and luck affect the current event. Recent rolls still matter in adulthood.
  const power = (i) => (0.6 * talents[i]) / draws + 0.4 * gains[i];
  const bonus = Math.min(0.13, Math.max(-0.045, (power(focus) - 5.8) * 0.012 + (power(5) - 5.5) * 0.005));
  return { talents, draws, bonus, roll: { gains, focus, fever: count, letters: letters.map(Number).join('') } };
}
export function percentages(boost = false, hot = false) {
  const arr = tables[(hot ? 2 : 0) + Number(boost)];
  return [8, 13].map((i) => ((1 - arr[i]) * 100).toFixed(1));
}

// Absolute totals, shared by the cabinet, detail screen and the ending.
export const tiers = [
  ['F', 0],
  ['E', 15],
  ['D', 35],
  ['C', 60],
  ['B', 85],
  ['A', 105],
  ['S', 125],
  ['SS', 145],
  ['SSS', 170],
  ['EX', 200],
];
export function rating(n) {
  const next = tiers.findIndex(([, min]) => n < min);
  const index = next < 0 ? tiers.length - 1 : Math.max(0, next - 1);
  return { rank: tiers[index][0], index, left: next < 0 ? 0 : tiers[next][1] - n, goal: tiers[next]?.[0] };
}
