/** Exercise the human input path with matched seats, levels and public signals.
 * Usage: node --import tsx tools/beach/cannons.ts [trials] [heads] [skill] */
import { Pirates } from '../../src/mini/beach/rules/pirates';
import { pad, idle } from '../../src/mini/beach/rules/base';

const trials = Number(process.argv[2] || 64);
const heads = Number(process.argv[3] || 4);
const difficulty = Number(process.argv[4] ?? -1);
const active = [[], [], [0, 2], [0, 1, 3], [0, 1, 2, 3]][heads];
function burst(s: Pirates) {
  const f = s.frame;
  return pad(f % 118 < 59 ? 1 : -1, f % 104 < 52 ? -1 : 1, f % 54 < 27, f % 108 >= 86 && f % 108 < 100);
}
function dock(s: Pirates) {
  return pad(0, 0, s.frame % 82 < 21);
}
function gold(s: Pirates, i: number) {
  const p = s.crew[i];
  return pad(0, 0, s.afloat(i) && s.frame - p.shot >= s.reload && !s.powered(i));
}
function helm(s: Pirates, i: number, guard: boolean) {
  const p = s.crew[i];
  if (!s.afloat(i)) return idle;
  const keys = burst(s);
  // Same alternating route but ease off the helm and release on gold.
  const danger = guard && s.threat(i, 11) && s.frame - p.boost >= s.dash;
  const pull = p.charging < 0 || !s.powered(i);
  const coast = !danger && !p.riposte && s.charge(i) >= s.gold - 8;
  return pad(coast ? 0 : keys.x, coast ? 0 : keys.y, pull, !!danger);
}
function pilot(s: Pirates, i: number) {
  const p = s.crew[i];
  if (!s.afloat(i)) return idle;
  const danger = s.threat(i, 13);
  const fire = !!s.aim(i) && s.frame - p.shot >= s.reload;
  const hold = fire && (p.charging < 0 || !s.powered(i));
  const coast = p.charging >= 0 && !p.riposte && s.charge(i) >= s.gold - 8;
  if (danger && s.frame - p.boost >= s.dash) return pad(0, 0, hold, true);
  if (coast) return pad(0, 0, hold);
  const incoming = s.threat(i, 28);
  if (incoming) return pad(Math.sign(p.x - incoming.dst.x), Math.sign(p.z - incoming.dst.z), hold);
  const t = s.time * 1.64;
  return pad(Math.sign(Math.cos(t) * 2.4 - p.x), Math.sign(Math.sin(t) * 1.7 - p.z), hold);
}

for (const [label, run] of Object.entries({
  burst,
  dock,
  gold,
  coast: (s: Pirates, i: number) => helm(s, i, false),
  guard: (s: Pirates, i: number) => helm(s, i, true),
  pilot,
})) {
  let wins = 0,
    score = 0,
    opponents = 0,
    hits = 0,
    shots = 0,
    blocks = 0;
  for (let k = 0; k < trials; k++) {
    const seed = (Math.imul(0x9e3779b1, k + 1) ^ Math.imul(0x21a54b37, 6) ^ 0x69736c64) >>> 0;
    const s = new Pirates(seed, active),
      seat = active[k % heads],
      d = difficulty >= 0 ? difficulty : 1 + ((k >> 2) & 1);
    while (!s.done) {
      const controls: (null | ReturnType<typeof pad>)[] = [null, null, null, null];
      controls[seat] = run(s, seat);
      s.tick(controls, d);
      if (s.frame === s.crew[seat].shot) shots++;
    }
    if (s.order[0] === seat) wins++;
    hits += s.crew[seat].hits;
    blocks += s.crew[seat].counters;
    score += s.scores[seat];
    opponents += (s.scores.reduce((a, b) => a + b) - s.scores[seat]) / (heads - 1);
  }
  console.log(
    label,
    heads,
    difficulty,
    wins + '/' + trials,
    'score',
    Math.round(score / trials),
    'vs',
    Math.round(opponents / trials),
    'hits',
    Math.round((100 * hits) / Math.max(1, shots)) + '%',
    'blocks',
    (blocks / trials).toFixed(2),
  );
}
