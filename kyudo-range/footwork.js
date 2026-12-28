// One movement clock per line, independent of the shooting clock. +X is
// the chest direction in shai, -Z faces the target. Distances in metres.
import { smooth, clamp } from './engine.js?v=kyudo20261229';

export { entekiYaw } from './anchor.js?v=kyudo20261229';

export const LINE_TIME = 2.6;
export const SALUTE_TIME = 1.4;
export const ENTRY_TIME = SALUTE_TIME + LINE_TIME;
export const SET_FEET = 0.64;
const TURN_AT = 0.32;
const STEP = 0.26;
export const CLOSED = 0.067;
export const hipX = a => -0.182 - 0.15 * (a.build - 1) - (a.female ? 0.008 : 0);

export function lineMotion(match, clock, id) {
  if (!match || match.entered == null) return null;
  if (match.departing != null) {
    if (match.staying?.has(id)) return null;
    return { phase: 'exit', progress: clamp((clock - match.departing) / LINE_TIME, 0, 1) };
  }
  const age = clock - match.entered;
  if (age >= ENTRY_TIME || match.holding?.has(id)) return null;
  const motion = { phase: 'enter', progress: clamp(age / ENTRY_TIME, 0, 1) };
  lineProgress(motion);
  return motion;
}

// The offline line makes a shallow yu at rest before it advances. The HUD
// and all visible bodies sample the same instant, including after pauses.
function lineProgress(motion) {
  const enter = motion.phase === 'enter';
  const elapsed = motion.progress * (enter ? ENTRY_TIME : LINE_TIME);
  motion.approach = enter && elapsed < SALUTE_TIME;
  motion.salute = motion.approach
    ? smooth(Math.min(elapsed, SALUTE_TIME - elapsed) / 0.6)
    : 0;
  const u = clamp((enter ? elapsed - SALUTE_TIME : LINE_TIME - elapsed) / LINE_TIME, 0, 1);
  motion.step = clamp((u - SET_FEET) / (1 - SET_FEET), 0, 1);
  return u;
}

// Integrate a smooth velocity ramp over the first and last quarter of
// each slide. The sole travels at constant speed in between, with zero
// velocity and acceleration at the handoff to the other foot.
function glide(t) {
  const u = clamp(t, 0, 1);
  if (u >= 0.25 && u <= 0.75) return (u - 0.125) / 0.75;
  const edge = 4 * Math.min(u, 1 - u);
  const travel = edge ** 3 * (1 - edge / 2) / 3;
  return u < 0.5 ? travel : 1 - travel;
}

// Walk the final short pace to the line, pivot on the planted ankle,
// then open towards the target followed by the right foot. For departure,
// close in reverse order before turning toward the rear of the range.
// 'step' measures the opening of the feet in the range 0 to 1.
export function positionOnLine(actor, motion, x, floor, aimYaw=0) {
  const root = actor.g;
  root.position.set(x, floor, 0);
  root.rotation.y = aimYaw;
  if (!motion || !['enter', 'exit'].includes(motion.phase)) return;
  const enter = motion.phase === 'enter';
  const facing = enter ? 1 : -1;
  const u = lineProgress(motion);
  const pace = 2 * u / TURN_AT;
  const lead = glide(pace), trail = glide(pace - 1);
  // At a halt the leading foot opens to a right angle. The other
  // then closes alongside it. The hips follow the mean of both toes.
  const turn = 2 * (u - TURN_AT) / (SET_FEET - TURN_AT);
  const open = glide(turn), close = glide(turn - 1);
  const pivot = (open + close) / 2;
  motion.corner = (open - close) * Math.PI / 4;
  const yaw = facing * Math.PI / 2 * (1 - pivot);
  const px = hipX(actor) + 0.004, pz = -facing * CLOSED;
  const travel = STEP * actor.scale;
  root.rotation.y = yaw+aimYaw;
  const dx=px * (1 - Math.cos(yaw)) - pz * Math.sin(yaw);
  const dz=pz * (1 - Math.cos(yaw)) + px * Math.sin(yaw) + travel * (1 - (lead + trail) / 2);
  root.position.x += dx*Math.cos(aimYaw)+dz*Math.sin(aimYaw);
  root.position.z = dz*Math.cos(aimYaw)-dx*Math.sin(aimYaw);
  motion.stride = (lead - trail) * travel / 2;
  motion.leftLift = Math.sin(Math.PI * (enter ? lead : trail));
  motion.rightLift = Math.sin(Math.PI * (enter ? trail : lead));
  motion.pivot = facing * Math.sin(Math.PI * pivot);
  if (enter) motion.sight = smooth((pivot - 0.34) / 0.66);
}

// The network clock has a fixed preparation window. A dual field stands
// together at the first member's turn. Later pairs and izume stay put.
// In enkin each competitor actually replaces the other at a single target.
export function entersOnline(room, turn, sharedRange = false) {
  if (sharedRange) {
    const previous = room.last?.turn;
    return previous?.seat !== turn.seat || previous.lane !== turn.lane;
  }
  if (turn.kind === 'enkin') {
    const previous = room.last?.turn;
    // A tied pair swaps the shooting order, leaving the last shooter in place.
    return previous?.kind !== 'enkin' || previous.seat !== turn.seat;
  }
  if (turn.kind !== 'regular' || turn.arrow !== 1 || turn.slot !== 0) return false;
  const [a, b] = room.players.map(p => p.roster.filter(r => r.gender === turn.gender).length);
  return a !== b || turn.id % 2 === 1;
}

// Only a completed match has a post-review walk. Forfeits and disconnects
// finish immediately, and no delay is added to an opponent's live turn.
export function onlineDeparture(room, now) {
  if (room.phase !== 'ended' || !room.last || now < room.last.until ||
      !['team','regular','izume','enkin','enteki'].includes(room.reason)) return null;
  const progress = (now - room.last.until) / (LINE_TIME * 1000);
  return progress < 1 ? { phase: 'exit', progress } : null;
}
