// Distances are unwrapped symbol pitches, velocities pitches/ms. No randomness
// or win logic. The three tapes run at slightly different mechanical speeds.
import { ids } from './atlas.js';
const tapes = [
  'red7 cherry blue7 heart bar melon diamond life cash replay trophy heart bell',
  'life bell star melon red7 card replay diamond book blue7 crown cherry heart',
  'red7 bar heart trophy cash melon blue7 star cherry replay diamond bell book',
].map((list) => list.split(' ').map((id) => ids.indexOf(id)));

const cycle = (n, length) => ((n % length) + length) % length;
const brakeTime = 190;
export const restTime = brakeTime + 150;
export const visible = 5;
export const tilt = 1.086;
export const radius = 1 / Math.sin(tilt);
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
export function pitchFor(w, h) {
  return clamp((w / h) * 0.384, 0.66, 0.91);
}

export function motion() {
  const drums = tapes.map((tape, i) => ({
    tape,
    pos: 0,
    velocity: 0,
    mode: 'rest',
    start: 0,
    target: 0,
    replacements: new Map(),
    direction: 1,
    rate: [0.0145, 0.016, 0.0154][i],
    mark: tape[0],
  }));
  const cells = new Float32Array(visible * drums.length);
  const shift = new Float32Array(3),
    smear = new Float32Array(3),
    impact = new Float32Array(3).fill(1);
  let subtle = false;

  function evaluate(d, t) {
    const elapsed = Math.max(0, t - d.start);
    if (d.mode === 'spin') {
      const speed = d.rate * d.direction;
      const slip = d.initial - speed;
      const decay = Math.exp(-elapsed / 75);
      d.pos = d.origin + speed * elapsed + 75 * slip * (1 - decay);
      d.velocity = speed + slip * decay;
    }
    if (d.mode === 'brake') {
      const x = Math.min(1, elapsed / brakeTime);
      const span = d.target - d.origin;
      // Hermite join at the current angular velocity, then latch at dead center.
      d.pos = d.origin + span * x * x * (3 - 2 * x) + brakeTime * d.initial * x * (1 - x) * (1 - x);
      d.velocity = (span * 6 * x * (1 - x)) / brakeTime + d.initial * (1 - x) * (1 - 3 * x);
      if (x >= 1) {
        const tail = elapsed - brakeTime;
        if (!subtle) d.pos += d.direction * 0.063 * Math.exp(-tail / 49) * Math.sin(tail * 0.082);
        if (elapsed >= restTime || subtle) {
          d.pos = d.target;
          d.mode = 'rest';
        }
      }
    }
  }

  function stage(d, t, mode) {
    evaluate(d, t);
    d.origin = d.pos;
    d.start = t;
    d.initial = d.velocity;
    d.mode = mode;
  }
  function spin(i, direction, t) {
    const d = drums[i];
    stage(d, t, direction ? 'spin' : 'hold');
    if (direction) d.direction = clamp(direction, -2, 2);
    else d.velocity = 0;
  }
  function stop(i, id, instant, t) {
    const d = drums[i];
    stage(d, t, instant ? 'rest' : 'brake');
    d.direction = Math.sign(d.direction);
    // Never substitute a visible face. Slots beyond 2.28 pitches are hidden
    // by the top/bottom cowling, even at the longest supported aspect ratio.
    d.target = instant ? Math.round(d.pos) : d.direction * Math.ceil(d.pos * d.direction + 2.29);
    d.mark = ids.includes(id) ? ids.indexOf(id) : ids.indexOf('blank');
    // Retain the just-shown symbol when a quick restart interrupts a brake.
    // Choose a landing with distinct neighbours, never altering the result.
    for (const n of d.replacements.keys()) if (Math.abs(n - d.pos) > 2.25) d.replacements.delete(n);
    const face = (n) => d.replacements.get(n) ?? d.tape[cycle(n, d.tape.length)];
    if (!instant && face(d.target - d.direction) === d.mark) d.target += d.direction;
    d.replacements.set(d.target, d.mark);
    for (const side of [-1, 1]) {
      const n = d.target + side;
      if (face(n) === d.mark) {
        const substitute = d.tape.find((v) => v !== d.mark && v !== face(n + side) && v !== face(d.target - side));
        d.replacements.set(n, substitute);
      }
    }
    if (instant) {
      d.pos = d.target;
      d.velocity = 0;
    }
  }
  function frame(t) {
    let active = false;
    for (let i = 0; i < drums.length; i++) {
      const d = drums[i];
      evaluate(d, t);
      const base = Math.round(d.pos),
        len = d.tape.length;
      shift[i] = d.pos - base;
      smear[i] = Math.min(1, Math.abs(d.velocity) * 67);
      impact[i] = !subtle && d.mode === 'brake' ? clamp((t - d.start - brakeTime) / 150, 0, 1) : 1;
      for (let j = -2; j <= 2; j++) {
        const n = base - j;
        cells[i * visible + 2 + j] = d.replacements.get(n) ?? d.tape[cycle(n, len)];
      }
      active ||= d.mode === 'brake' || d.mode === 'spin';
    }
    return active;
  }
  return {
    drums,
    cells,
    shift,
    smear,
    impact,
    frame,
    spin,
    stop,
    setSubtle: (b) => {
      subtle = b;
    },
  };
}
