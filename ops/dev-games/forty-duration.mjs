import { paperLength } from './life-jackpot/forty/school.js';
import { pace, stopsAt, suspense } from './life-jackpot/forty/pace.js';
// Nominal timeline in ms at 1x. Excludes download/decode, CPU delays and manual input.
// Selects the same milestones, flashes and stop delays as main.js and cinema.js.
export function spinTime(s, p, visual) {
  const { h, cue, fin, cut, seal, m, bonus } = visual,
    f = h.freeze;
  let t = pace.read + 260;
  if (p.choices.length) t += pace.choice + pace.ready;
  else if (p.timing || h.age === 0) t += pace.ready;
  if (h.exam) {
    if (h.age === 18) t += pace.choice;
    if (h.age === 19) t += pace.ready;
    for (const page of h.exam.papers) t += pace.spin + paperLength(page.subjects.length);
    if (h.exam.papers.length > 1) t += 2900;
  } else if (f) {
    if (f < 4) t += 900;
    else if (f < 7) t += 2890;
    else {
      const past = s.history.slice(0, -1);
      const memories = new Set(
        [
          past[0],
          past.find((e) => e.age === 5),
          past.find((e) => e.age === 13),
          past.find((e) => (f === 8 ? e.person === 'friend' : e.choice)),
          past.at(-1),
        ].filter(Boolean),
      );
      const adversity = past.filter((e) => e.choice || !e.success).length;
      t +=
        1890 +
        1530 +
        (f === 10 ? 2350 + 1010 * Math.min(5, adversity || past.length) + 900 + 1300 : 2050 + 1160 * memories.size);
    }
    t += f >= 7 ? 2640 : 800;
  } else {
    if (cue.includes('count')) t += 990;
    if (['delay', 'night', 'pulse'].some((k) => cue.includes(k))) t += 480;
  }
  if (!h.exam && f < 7)
    t +=
      (cue.length ? 718 : 246) +
      (cue.includes('brake') ? 650 : 0) +
      (fin[1] === 'all'
        ? 0
        : pace.spin +
          stopsAt.at(-1) +
          suspense(Math.max(...h.gains)) +
          (Math.max(...h.gains) >= 15 ? pace.jackpot : pace.hit));
  if (!h.success || h.revival) t += pace.loss;
  if (!h.success) return t;
  if (h.revival) t += pace.hush + 1100 + 900 + 430 + 390 + 960 + 1660;
  const normal = !h.exam && !h.revival;
  if (normal && h.memory >= 0 && h.quote && cut >= 24) t += 1030;
  if (normal && (cut >= 24 || (h.level >= 2 && seal < 0))) t += pace.cut;
  if (seal >= 0) t += 3070 + ([5, 6].includes(seal) ? pace.impact : 0);
  if (h.promotion) t += 1675;
  if (m >= 0) t += h.phase === '突入' ? 1330 : 870;
  if (normal && bonus) t += 1950;
  return t;
}
export function movieTime(s) {
  return (
    4450 +
    pace.memory *
      s.history.filter((h) => [0, 5, 15, 22, 34].includes(h.age) || (h.age >= 26 && (h.revival || h.choice))).length
  );
}
