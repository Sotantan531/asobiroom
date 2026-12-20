// Numerical rules from the original prototype, independent of the game clock and renderer.
import { cueLevels, CONTESTS, EXAM_BOOSTS, SUBJECTS, JOBS, RARITIES, STAGES } from './catalog.js';
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const CUE_TIMES = [900, 1100, 1350, 1650, 2050, 2450];
export function sampleUnique(arr, count) {
  const p = arr.slice(),
    out = [];
  while (p.length && out.length < count) out.push(p.splice(Math.floor((random1000() / 1000) * p.length), 1)[0]);
  return out;
}

export function boostedTable(base, on) {
  if (!on) return base;
  const raw = base.map((w, i) => w * (i >= 14 ? 2.2 : i >= 9 ? 1.75 : 1));
  const sum = raw.reduce((a, b) => a + b, 0),
    exact = raw.map((w) => (w * 1000) / sum),
    out = exact.map(Math.floor),
    order = exact.map((w, i) => i).sort((a, b) => exact[b] - out[b] - (exact[a] - out[a]));
  let left = 1000 - out.reduce((a, b) => a + b, 0);
  for (let i = 0; i < left; i++) out[order[i]]++;
  return out;
}

export function cueFor(values) {
  const max = Math.max(...values);
  return cueLevels.filter((c) => max >= c.floor).at(-1);
}
// Selection is cosmetic only: never predict a higher floor than the already selected result.
export function makeCuePlan(values, choose, upgrade) {
  const ceiling = cueLevels.indexOf(cueFor(values));
  const finish = choose < 660 ? ceiling : Math.floor(((choose - 660) * (ceiling + 1)) / 340);
  const top = Math.min(ceiling, finish),
    first = top > 0 && upgrade < 240 ? Math.max(0, top - (upgrade < 65 ? 2 : 1)) : top;
  return { first, top, lead: first < top ? 1050 : 0, duration: (first < top ? 1050 : 0) + CUE_TIMES[top] };
}
export function cueFrame(plan, t) {
  if (!plan || t < 0 || t >= plan.duration) return null;
  const lead = plan.lead > 0 && t < plan.lead,
    level = lead ? plan.first : plan.top,
    duration = lead ? plan.lead : CUE_TIMES[level];
  return { level, p: clamp01((t - (lead ? 0 : plan.lead)) / duration), upgraded: !lead && plan.lead > 0 };
}

export function fxPlan(v, n) {
  if (v < 10) return 'normal';
  return n < (v >= 15 ? 360 : 260) ? 'reverse' : n < (v >= 15 ? 630 : 480) ? 'revival' : 'cutin';
}

export function easeOut(t) {
  return 1 - (1 - t) ** 2.2;
}
export function easeInOut(t) {
  return t * t * (3 - 2 * t);
}
// The apparent stop and subsequent downward steps are presentation only.
export function revivalSteps(n) {
  return n < 450 ? 1 : n < 750 ? 2 : n < 920 ? 3 : 4;
}
export function reelOffset(origin, target, elapsed, duration, style, fast, steps = 1) {
  const p = Math.max(0, Math.min(1, elapsed / duration)),
    delta = target - origin;
  if (p === 1) return target;
  if (fast || style === 'normal' || style === 'reverse' || style === 'global') return origin + delta * easeOut(p);
  const tail = style === 'cutin' ? 2000 : 2700 + Math.max(0, steps - 1) * 280,
    cut = Math.max(0.12, 1 - tail / duration),
    edge = target - (style === 'revival' ? steps + 4 : 4);
  if (p <= cut) return origin + ((edge - origin) * p) / cut;
  const u = (p - cut) / (1 - cut);
  if (style === 'revival') {
    const first = target - steps;
    if (u < 0.3) return edge + 4 * easeOut(u / 0.3);
    if (u < 0.53) return first;
    const t = ((u - 0.53) / 0.47) * steps,
      j = Math.min(steps - 1, Math.floor(t)),
      f = Math.min(1, t - j);
    return first + j + easeInOut(Math.min(1, f / 0.76));
  }
  return target - 4 * (1 - easeOut(u));
}
// Spotlight is deliberately identical for all unrevealed outcomes.
export function reelFrameKind(focus, locked, value) {
  return locked && value >= 15 ? 'rainbow' : locked && value >= 10 ? 'gold' : focus ? 'neutral' : 'normal';
}

export function random1000() {
  if (window.crypto?.getRandomValues) {
    const a = new Uint32Array(1);
    do {
      crypto.getRandomValues(a);
    } while (a[0] >= 4294967000);
    return a[0] % 1000;
  }
  return Math.floor(Math.random() * 1000);
}

export function boostChance(values, rounds) {
  return Math.min(150, 80 + Math.max(0, Math.round((values[5] / rounds) * 3.5)));
}
export function selectExamBoost(values, rounds, roll, tier) {
  return EXAM_BOOSTS[roll >= boostChance(values, rounds) ? 0 : tier < 750 ? 1 : tier < 970 ? 2 : 3];
}
export function examPoints(subject, values, rounds, roll, boost = EXAM_BOOSTS[0]) {
  const a = SUBJECTS[subject],
    avg = a.reduce((s, w, i) => s + w * values[i], 0) / rounds,
    luck = values[5] / rounds;
  const base = 25 + avg * 5.1;
  const lucky = Math.min(15, luck * 1.15);
  const spread = Math.max(12, 25 - luck * 0.45);
  return Math.max(
    0,
    Math.min(100, Math.round(base + lucky + boost.add + ((roll / 999) * 2 - 1) * spread * boost.spread)),
  );
}

export function chooseContest(age) {
  const p = CONTESTS.filter((x) => x.age === age);
  return p[Math.floor((random1000() / 1000) * p.length)];
}

export function eligibleJobs(edu, values, log) {
  const wins = log.filter((e) => e.battle?.win).length;
  return JOBS.filter((j) => j.edu === '*' || j.edu.includes(edu))
    .map((j) => {
      const t = RARITIES.indexOf(j.rarity),
        apt = j.ids.reduce((s, i) => s + values[i], 0) / (j.ids.length * STAGES.length);
      if (apt < [0, 2.8, 4.3, 6, 7.8, 0][t]) return null;
      let weight = [72, 35, 14, 4, 1, 0.1][t] * (0.5 + Math.min(2.5, apt / 5)) * (1 + wins * 0.1 * t);
      if (t === 5) {
        if (apt < (j.id === 99 ? 6 : 8)) return null;
        weight *= Math.min(3, 1 + values[5] / 80);
      }
      if (/ニート|警備員|就活中|浪人生|模索中|充電中/.test(j.name)) weight *= apt < 4 ? 2 : 0.45;
      return { job: j, weight };
    })
    .filter(Boolean);
}
function selectJob(pool, total, n) {
  let x = n * total;
  for (let i = 0; i < pool.length; i++) {
    x -= pool[i].weight;
    if (x < 0) return i;
  }
  return pool.length - 1;
}
export function drawJob(edu, values, n, log) {
  const pool = eligibleJobs(edu, values, log),
    total = pool.reduce((s, x) => s + x.weight, 0);
  return pool[selectJob(pool, total, n)].job;
}
// Two independent 0..999 rolls define a finite set of one million possible draws.
// Find the same boundaries as the game, including ties in floating point arithmetic.
export function jobChances(pool) {
  const w = pool.reduce((n, x) => n + x.weight, 0);
  let first = 0;
  return pool.map(({ job }, index) => {
    let lo = first,
      hi = 1000000;
    while (lo < hi) {
      const m = Math.floor((lo + hi) / 2);
      if (selectJob(pool, w, m / 1000000) > index) hi = m;
      else lo = m + 1;
    }
    const count = lo - first;
    first = lo;
    return { job, count };
  });
}

export function jobVisualPlan(job, visuals, roll) {
  const tier = RARITIES.indexOf(job.rarity),
    pool = visuals.filter((n) => n !== job.name),
    fake = pool[roll % Math.max(1, pool.length)] || '？？？',
    revival = tier >= 3 && roll < 320 ? 1 + (roll % 3) : 0;
  const strip = Array.from({ length: 24 }, (_, i) => (pool.length ? pool[(roll + i * 7) % pool.length] : '？？？'));
  strip[23] = job.name;
  if (revival) strip[23 - revival] = fake;
  return { tier, strip, revival, tease: tier >= 3 ? roll < 650 : tier === 2 && roll < 180 };
}

export function eventTier(s, stats, index) {
  const map = { wealth: [4, 1, 5], skill: [1, 2, 5], bond: [0, 3, 5], joy: [2, 3, 5] },
    group = map[s[2]],
    mean = group.reduce((a, k) => a + stats[k], 0) / (group.length * (index + 1));
  return mean >= 9.5 ? 4 : mean >= 7.5 ? 3 : mean >= 5 ? 2 : mean >= 3 ? 1 : 0;
}
