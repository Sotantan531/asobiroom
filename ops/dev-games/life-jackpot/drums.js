// All angles are unwrapped symbol positions. Random draws and the stop
// schedule are supplied by the game and never influenced by this module.
import { clamp01, easeInOut, easeOut } from './rules.js';

// Small, fixed differences in inertia, independent of what is going to land.
// The integral of a first-order rise starts from rest and joins the approach
// at full speed. The first six drums must not show six identical near-wins.
const rowsPerSecond = [14.2, 18.8, 16.2, 19.95, 15.4, 17.55];
const riseMS = [72, 88, 110, 68, 94, 83];
function wind(plan, t) {
  return plan.origin + plan.speed * (t - plan.rise * (1 - Math.exp(-t / plan.rise)));
}

// Choose the nearest whole turn which leaves room for the braking ramp.
// A long bonus can carry the drum past the desired symbol several times.
function face(from, value, dir, desired, minimum) {
  const d = ((((value - 1 - from) * dir) % 20) + 20) % 20;
  const laps = Math.max(0, Math.round((desired - d) / 20), Math.ceil((minimum - d) / 20));
  return Math.round(from + dir * (d + 20 * laps));
}

// Cubic Hermite interpolation. The two slopes are signed distances over
// the entire segment. Keeping their sum below 3 spans prevents reversals.
export function segment(from, to, p, start, end = 0) {
  return from + (to - from) * easeInOut(p) + p * (1 - p) * (start * (1 - p) - end * p);
}

export function spinPlan(i, origin, value, style, steps, start, stop, rate, fast) {
  const dir = style === 'reverse' ? -1 : 1;
  const plan = {
    origin,
    style,
    steps,
    dir,
    start,
    stop,
    rise: riseMS[i] * rate,
    speed: (dir * rowsPerSecond[i]) / (1000 * rate),
  };
  const revival = style === 'revival';
  const feature = !fast && (revival || style === 'cutin');
  const duration = stop - start;
  // Preserve the four-frame approach, apparent stop, and exact number of
  // revival steps of the original effect, including its 30% / 53% marks.
  const tail = feature ? Math.min(0.88 * duration, revival ? 2700 + (steps - 1) * 280 : 2000) : 0;
  const extra = feature ? 4 + (revival ? steps : 0) : 0;
  const run = duration - tail;
  const a = plan.speed * (1 - Math.exp(-start / plan.rise)) * run;
  const b = tail ? (4 * 2.2 * run) / (tail * (revival ? 0.3 : 1)) : 0;
  const from = wind(plan, start);
  const minimum = Math.max(0.35, (Math.abs(a) + b) / 2.6);
  const target = face(from, value, dir, extra + Math.max(7, Math.abs(a)), extra + minimum);
  return { ...plan, a, b, from, run, tail, target, edge: target - extra };
}

export function drumAt(plan, t) {
  if (t <= plan.start) return wind(plan, t);
  if (t >= plan.stop) return plan.target;
  const elapsed = t - plan.start;
  if (elapsed <= plan.run) return segment(plan.from, plan.edge, elapsed / plan.run, plan.a, plan.b);
  const u = clamp01((elapsed - plan.run) / plan.tail);
  if (plan.style !== 'revival') return plan.edge + 4 * easeOut(u);
  const first = plan.target - plan.steps;
  if (u < 0.3) return plan.edge + 4 * easeOut(u / 0.3);
  if (u < 0.53) return first;
  const frame = ((u - 0.53) / 0.47) * plan.steps;
  const step = Math.min(plan.steps - 1, Math.floor(frame));
  return first + step + easeInOut(Math.min(1, (frame - step) / 0.76));
}

// A brake can move only the remaining animation. Never reuse a wrapped
// destination in place of the visible angle the user actually touched.
export function brakePlan(from, value, dir, speed, duration, desired) {
  const to = face(from, value, dir, desired, 0.14);
  const slope = dir * Math.min(Math.abs(speed) * duration, Math.abs(to - from) * 2.55);
  return { from, to, slope };
}
