// A music-box variation on the harbor theme. One bar per recorded spin.
// The six possible leading traits choose six different chord tones.
// The second strongest trait answers. Exam/contest scenes add two beats.
// Playback, scrubbing and the sound engine all read this same time map.
export const tempo = 93;
export const stepSeconds = 15 / tempo;
export const span = (e) => (e.exam || e.battle || e.freeze || e.route ? 24 : 16);
export const progression = [
  [36, 55, 59, 62, 64],
  [47, 55, 59, 62, 67],
  [45, 55, 60, 64, 69],
  [43, 58, 60, 64, 67],
  [41, 57, 60, 64, 69],
  [40, 55, 59, 62, 67],
  [38, 57, 60, 64, 65],
  [43, 55, 59, 62, 65],
  [41, 57, 60, 64, 69],
  [40, 55, 59, 62, 67],
  [38, 57, 60, 64, 65],
  [43, 55, 59, 64, 65],
  [36, 55, 60, 64, 69],
  [43, 55, 59, 62, 65],
];
// The six keys on the cabinet and the six possible opening notes of
// the matching bar on the keepsake are one and the same instrument.
export function keysFor(index) {
  const [, a, b, c, d] = progression[index];
  return [a + 12, b + 12, c + 12, d + 12, a + 24, b + 24];
}
const shapes = [
  [0, 4, 7, 10, 14],
  [0, 3, 6, 10, 12],
  [0, 6, 9, 12, 14],
  [0, 4, 6, 8, 13],
];
export function lifeScore(log) {
  if (!Array.isArray(log) || !log.length || log.length > 12) return null;
  const ticks = [],
    starts = [];
  // An in-progress screening uses the exact same first bars as the full print.
  for (let i = 0; i < log.length + 2; i++) {
    const e = log[i],
      barIndex = e ? i : 12 + i - log.length,
      length = e ? span(e) : 16;
    starts.push(ticks.length);
    const bar = Array.from({ length }, (_, pos) => ({ bar: barIndex, pos }));
    if (e) {
      const order = [0, 1, 2, 3, 4, 5].sort((a, b) => e.v[b] - e.v[a]);
      const pool = keysFor(i);
      const root = order[0],
        reply = order[1];
      const near = (from, to) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), 2);
      const up = e.battle?.win || e.exam?.pass || e.fever || e.freeze;
      const turn = (root + reply + i) % 2 ? 1 : -1;
      const step = Math.min(5, Math.max(0, root + turn));
      const answer = near(root, reply);
      const pattern = shapes[(e.v[root] + i) % shapes.length];
      const notes = [root, step, answer, near(answer, order[2]), up ? Math.min(5, answer + 1) : root];
      for (let k = 0; k < pattern.length; k++) {
        const hit = pattern[k];
        bar[hit].pitch = pool[notes[k]];
        bar[hit].length = (pattern[k + 1] ?? 16) - hit + 2;
        bar[hit].bright = up || e.v[root] >= 15;
      }
      if (length > 16) {
        for (const [p, n] of [
          [16, answer],
          [19, root],
          [22, up ? 5 : 1],
        ]) {
          bar[p].pitch = pool[n];
          bar[p].length = 4;
          bar[p].bright = up;
        }
      }
    } else {
      const phrase = barIndex === 12 ? [84, 79, 76, 72] : [74, 71, 67, 71];
      phrase.forEach((pitch, j) => Object.assign(bar[4 * j], { pitch, length: 8, bright: i === 12 }));
    }
    ticks.push(...bar);
  }
  return { ticks, starts };
}
