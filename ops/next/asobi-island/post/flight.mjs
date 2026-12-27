// Mechanics in a moving frame around the island's three flight paths. The
// renderer follows the frame in world space. A fixed tick keeps the controls,
// weather and ring crossings independent of refresh rate and quality settings.
export const hz = 60;
export const modes = Object.freeze(['shore', 'gust', 'today', 'pair']);
export const envelope = Object.freeze({ left: -4.1, right: 4.1, low: -2.83, high: 2.83 });
import { jst } from './stamps.mjs';
export { jst };
export const clamp = (x, lower, upper) => Math.max(lower, Math.min(upper, x));
const lerp = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2;
export function sequence(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x9e3779b9) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  };
}

// The first line follows the training pennants. Gust and pair keep one
// learnable chart per area and change only the split of the controls. The
// daily chart is drawn once at takeoff and does not change at midnight.
export function chart(area, mode = 'shore', day = jst()) {
  if (
    !Number.isInteger(area) ||
    area < 0 ||
    area > 2 ||
    !modes.includes(mode) ||
    !Number.isSafeInteger(day) ||
    day < 0 ||
    day > 1_000_000
  ) {
    throw RangeError('Unknown post route');
  }
  const easy = mode === 'shore';
  const current = mode === 'today' ? day : 0;
  const seed =
    (0x62719adc ^ Math.imul(area + 7, 0x12d773) ^ Math.imul(current, 0x3651fb) ^ (easy ? 0x473894 : 0)) >>> 0;
  const roll = sequence(seed);
  const n = easy ? 8 : 11;
  const span = easy ? 18.4 : 16.6;
  const length = (n + 0.72) * span;
  const speed = easy ? 5.95 : 6.72;
  const phase = roll() * tau;
  // Keep reachable lateral and vertical gaps. Give the player time to read
  // a bend rather than hiding another ring right behind the one in front.
  const gates = [];
  let side = roll() < 0.5 ? -1 : 1;
  let rise = roll() < 0.5 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    if (i && (i % 3 !== 2 || roll() < 0.51)) side *= -1;
    if (i && (i % 3 === 2 || roll() < 0.52)) rise *= -1;
    const x = side * (easy ? 1.68 + roll() * 1.08 : 1.24 + roll() * 1.7);
    const y = easy ? Math.sin(i * 1.67 + phase) * 0.76 : rise * (0.57 + roll() * 1.22);
    gates.push({
      i,
      at: span * (i + 1),
      x,
      y,
      radius: easy ? 1.6 : mode === 'pair' ? 1.48 : 1.36,
      phase: roll() * tau,
      sway: !easy && i % 3 === 2 ? 0.38 : 0,
    });
  }
  return Object.freeze({
    area,
    mode,
    seed,
    day: current,
    easy,
    speed,
    phase,
    gates,
    length,
    needed: easy ? 4 : 6,
  });
}

export function centre(gate, seconds) {
  const p = gate.phase + 1.67 * seconds;
  return { x: gate.x + gate.sway * Math.sin(p), y: gate.y + gate.sway * 0.76 * Math.cos(p) };
}

// Wind is a function of position, never Date.now. Beach crosswind blows at
// sea level, jungle downdraught alternates with clearings, the caldera lifts.
export function weather(route, at) {
  const t = route.phase + at * 0.092;
  if (route.easy) return { x: 0.24 * Math.sin(t), y: 0 };
  if (route.area === 0) return { x: 0.85 * Math.sin(t) + 0.29 * Math.cos(t * 2.7), y: 0.14 * Math.cos(t) };
  if (route.area === 1) return { x: 0.56 * Math.sin(t * 2.14), y: 0.66 * Math.cos(t * 1.47) - 0.22 };
  return { x: 0.37 * Math.cos(t), y: 0.13 + 1.21 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.81), 3) };
}

export function flight(route) {
  return {
    route,
    tick: 0,
    at: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: route.speed,
    lift: 0.75,
    bank: 0,
    pitch: 0,
    boost: false,
    brake: false,
    depleted: false,
    done: false,
    gate: 0,
    hits: 0,
    perfect: 0,
    chain: 0,
    bestChain: 0,
    points: 0,
    last: null,
    trace: [0, 0, 0],
    pilot: false,
    navigator: false,
  };
}
export function target(s) {
  const gate = s.route.gates[s.gate];
  if (!gate) return null;
  const eta = clamp((gate.at - s.at) / s.speed, 0, 4);
  return { ...centre(gate, s.tick / hz + eta), eta, distance: gate.at - s.at, radius: gate.radius };
}

function within(s, key, velocity, limits, v0) {
  const x = clamp(s[key] + s[velocity] / hz, limits[0], limits[1]);
  if (x === limits[0] || x === limits[1]) s[velocity] = 0;
  s[key] = x;
  return x - v0;
}

function record(s) {
  // Normalise -0 so the in-memory and JSON round-tripped paths are identical.
  s.trace.push(Math.round(s.at * 30), Math.round(s.x * 100) || 0, Math.round(s.y * 100) || 0);
}
const axis = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
export function tick(s, input = {}, partner = {}) {
  if (s.done) return;
  const { route } = s;
  const mate = route.mode === 'pair' ? partner : input;
  const prevX = s.x,
    prevY = s.y,
    prevD = s.at;
  const lateral = axis(input.x);
  let vertical = -axis(mate.y);
  if (lateral) s.pilot = true;
  if (vertical) s.navigator = true;
  const next = route.gates[s.gate];
  if (route.easy) vertical = clamp(((next?.y || 0) - s.y) * 1.36 - s.vy * 0.18, -0.85, 0.85);
  s.tick++;
  const air = weather(route, prevD);
  s.brake = !!mate.b;
  if (s.lift >= (input.a ? 0.42 : 0.095)) s.depleted = false;
  s.boost = !!input.a && !s.brake && !s.depleted;
  const thrust = s.brake ? 0.66 : s.boost ? 1.47 : 1;
  s.speed += (route.speed * thrust - s.speed) * 0.068;
  s.lift = clamp(s.lift + (s.boost ? -0.28 : s.brake ? 0.16 : 0.075) / hz, 0, 1);
  if (s.lift <= 0) s.depleted = true;
  const glide = s.brake ? 0.32 : 1;
  s.vx += (lateral * 4.66 + air.x * glide - s.vx) * 0.126;
  s.vy += (vertical * 3.97 + air.y * glide - s.vy) * 0.122;
  s.bank += (clamp(-s.vx * 0.118, -0.64, 0.64) - s.bank) * 0.135;
  s.pitch += (clamp(s.vy * 0.07 + (s.brake ? 0.13 : s.boost ? -0.069 : 0), -0.35, 0.35) - s.pitch) * 0.14;
  const dx = within(s, 'x', 'vx', [envelope.left, envelope.right], prevX);
  const dy = within(s, 'y', 'vy', [envelope.low, envelope.high], prevY);
  s.at = Math.min(route.length, prevD + s.speed / hz);
  // Test the interpolated crossing, including fast dives and last-frame taps.
  if (next && s.at >= next.at) {
    const u = (next.at - prevD) / (s.at - prevD);
    const aim = centre(next, (s.tick - 1 + u) / hz);
    const d = Math.hypot(prevX + dx * u - aim.x, prevY + dy * u - aim.y);
    const hit = d <= next.radius,
      exact = d <= next.radius * 0.46;
    const value = hit ? (exact ? 'seal' : 'ring') : 'miss';
    s.chain = hit ? s.chain + 1 : 0;
    const add = hit ? (exact ? 150 : 100) + 10 * Math.min(6, s.chain - 1) : 0;
    s.hits += Number(hit);
    s.perfect += Number(exact);
    s.bestChain = Math.max(s.chain, s.bestChain);
    s.lift = Math.min(1, s.lift + (exact ? 0.21 : hit ? 0.094 : 0));
    s.points += add;
    s.last = { id: s.gate, value, add, tick: s.tick, at: next.at };
    s.gate++;
  }
  s.done = s.at >= route.length;
  if (s.tick % 8 === 0 || s.done) record(s);
}

export function grade(s) {
  const n = s.route.gates.length;
  const clear = s.done && s.hits >= s.route.needed && s.pilot && (s.route.mode !== 'pair' || s.navigator);
  const stars = !clear
    ? 0
    : s.hits === n && s.perfect >= Math.ceil(n / 2)
      ? 3
      : s.hits >= Math.ceil(n * 0.8)
        ? 2
        : 1;
  const bonus = clear ? Math.max(0, Math.floor((s.route.length / s.route.speed - s.tick / hz) * 24)) : 0;
  return { clear, stars, bonus, score: s.points + bonus };
}

// At most 8 samples per second; no input history, URL or player identity.
export function shadow(trace, tick, finish = (trace.length / 3 - 1) * 8) {
  const frame = clamp(tick, 0, finish);
  const i = Math.min(Math.floor(frame / 8) * 3, trace.length - 3);
  const next = Math.min(trace.length - 3, i + 3);
  // The final frame is recorded even when the trip ends between samples.
  const span = Math.max(1, Math.min(8, finish - (i / 3) * 8));
  const sample = (j, factor) => lerp(trace[i + j], trace[next + j], (frame % 8) / span) / factor;
  return { at: sample(0, 30), x: sample(1, 100), y: sample(2, 100) };
}
