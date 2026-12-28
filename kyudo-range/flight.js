// Units are metres, seconds, radians and kilograms. The 28 m and 60 m
// ranges use the same equations. Display animation never feeds back into
// the shot, including when rendering with the compatibility renderer.
import { BOWS, MODELS, bowFor, kgFor, GRAVITY, launchStats } from './bows.js?v=kyudo20261229';
import { ENTEKI, entekiPoints } from './enteki.js?v=kyudo20261229';
import {
  TARGETS,
  TARGET,
  containsOffset,
  targetPoint,
  targetOffset,
  targetContains,
  survey,
} from './targets.js?v=kyudo20261229';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// CORE_BEGIN — deterministic game physics, independent of rendering.
const DEFAULTS = {
  weight: 13,
  bow: 'glass',
  finish: 'urushi',
  arrow: 'dural',
  feather: 'white',
  thread: 'red',
  grip: 'brown',
  mode: 'school',
  quality: 'auto',
  arrows: 4,
  battle: 'individual',
  control: 'solo',
  position: 1,
  format: 'normal',
  target: 'standard',
  strength: 'club',
  tsunomi: 'normal',
  field: 'dual',
  izumeSmallAt: 5,
  college: 'A',
  customUniform: false,
  uniformTop: '#f0eee5',
  uniformHakama: '#171c23',
  uniformInner: '#20252b',
  torque: 0.5,
  patchOverrides: {},
  allyMean: null,
  opponentMean: null,
  strongCollege: false,
  coach: false,
};
const ARROWS = {
  dural: { name: 'ジュラルミン', wind: 1, drag: 0.06, mass: 0.028 },
  carbon: { name: 'カーボン', wind: 1.2, drag: 0.045, mass: 0.022 },
  bamboo: { name: '竹矢', wind: 0.76, drag: 0.052, mass: 0.034 },
};
const FEATHERS = {
  white: { name: '白', color: '#f0eee1' },
  eagle: { name: '黒鷲', color: '#4d493f' },
  hawk: { name: '鷹羽模様', color: '#ad9063' },
  red: { name: '赤', color: '#ae3b34' },
  blue: { name: '青', color: '#416787' },
  purple: { name: '紫', color: '#715777' },
};
const THREADS = {
  red: { name: '赤', color: '#af4535' },
  white: { name: '白', color: '#efe8d1' },
  purple: { name: '紫', color: '#79566e' },
  gold: { name: '金', color: '#bc9652' },
  black: { name: '黒', color: '#343b37' },
  green: { name: '緑', color: '#4c7755' },
};
const GRIPS = {
  brown: { name: '茶', color: '#78543d' },
  white: { name: '白', color: '#e7e0cd' },
  black: { name: '黒', color: '#303732' },
  navy: { name: '紺', color: '#293d51' },
  wine: { name: '臙脂', color: '#743f42' },
  ochre: { name: '金茶', color: '#ac7c38' },
};
const STAGES = {
  school: { name: '学校の弓道場', mode: '練習', wind: 0.7, stress: 1 },
  shrine: { name: '神苑の大弓道場', mode: '試合', wind: 2.8, stress: 1.12 },
  arena: { name: '大学選手権アリーナ', mode: '試合', wind: 0.22, stress: 1.2 },
  enteki: { name: '遠的射場', mode: '60m', wind: 1.7, stress: 1.12 },
};
const STEPS = ['足踏み', '胴造り', '弓構え', '打起し', '引分け', '会', '離れ', '残心'];
const STRENGTHS = {
  beginner: { name: '初心者', rate: 0.35 },
  club: { name: '中堅', rate: 0.55 },
  strong: { name: '強豪', rate: 0.75 },
  national: { name: '全国常連', rate: 0.85 },
};
const COLLEGE_PRESETS = {
  N: { top: '#16191e', hakama: '#101319', inner: '#16191e', patch: '#b39545', skin: true },
  T: { top: '#75bedb', hakama: '#121820', inner: '#f6f3e8', patch: '#4cb6dd', band: true },
  O: { top: '#202f51', hakama: '#111721', inner: '#eeeade', patch: '#34466d' },
  H: { top: '#f0ede3', hakama: '#111720', inner: '#df7b30', patch: '#e37a2b' },
  M: { top: '#f2eee5', hakama: '#151923', inner: '#f8f5eb', patch: '#77529c', band: true },
  W: { top: '#f3efe6', hakama: '#181922', inner: '#823846', patch: '#863c4b' },
  G: { top: '#f2eee5', hakama: '#21324b', inner: '#20252b', patch: '#357b6c' },
  K: { top: '#969c9e', hakama: '#151922', inner: '#313f51', patch: '#536c8d' },
  R: { top: '#171a20', hakama: '#11151b', inner: '#171a20', patch: '#ac3f44' },
};
const COLLEGES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const TSUNOMI = {
  weak: { name: '弱', drift: 0.004, turn: 0.28 },
  normal: { name: '標準', drift: 0, turn: 1 },
  strong: { name: '強', drift: -0.0035, turn: 1.12 },
};
const TEMPO = { prep: 1.65, uchi: 1.4, hiki: 2.6, daisan: 0.85 };
const ORIGIN = { x: TARGET.x - 0.015, y: 1.52, z: -0.8 };
function equipmentStats(c = DEFAULTS, draw = 1) {
  const arrow = Object.hasOwn(ARROWS, c.arrow) ? ARROWS[c.arrow] : ARROWS.dural;
  return launchStats(c, arrow, draw);
}

// Analytic integration with linear drag and a constant crosswind load for the
// duration of a shot. The same equation runs on the referee and the renderer.
// expm1 preserves precision at the first few milliseconds after release.
function flightAt(s, t) {
  const k = s.drag;
  const a = -Math.expm1(-k * t) / k;
  const b = (t - a) / k;
  const e = 1 - a * k;
  return {
    x: s.origin.x + s.vx * a + s.ax * b,
    y: s.origin.y + s.vy * a - GRAVITY * b,
    z: s.origin.z + s.vz * a,
    vx: s.vx * e + s.ax * a,
    vy: s.vy * e - GRAVITY * a,
    vz: s.vz * e,
  };
}

// Inverse of the above for the low, direct arc. Iterate travel time using the
// *length* of the required launch vector, keeping launch speed constant.
// The (ax=0) case calibrates elevation for the nominal fully drawn bow only.
// Never compensate a player's wind, tremor, grip error or incomplete draw.
function driftTime(speed, drag, dx, dy, dz, ax = 0) {
  let b = 0;
  // The weakest bow needs a few more iterations at 60 m. Keep the
  // original 28 m evaluation identical on existing online referees.
  const limit = Math.abs(dz) > 30 ? 14 : 8;
  for (let i = 0; i < limit; i++) {
    const a = Math.hypot(dx - ax * b, dy + GRAVITY * b, dz) / speed;
    const next = (-Math.log1p(-drag * a) / drag - a) / drag;
    if (Math.abs(next - b) < 1e-13) return next;
    b = next;
  }
  return b;
}
function elevationFor(p, origin, target) {
  return GRAVITY * driftTime(p.speed, p.drag, target.x - origin.x, target.y - origin.y, target.z - origin.z);
}
const BASE_COMPENSATION = elevationFor(equipmentStats(), ORIGIN, TARGET);

function timeAtDepth(s, depth) {
  return -Math.log1p(-((depth - s.origin.z) * s.drag) / s.vz) / s.drag;
}
const longFace = (type) => TARGETS[type]?.range === ENTEKI.range;

// First intersection of the continuous trajectory with the *tilted* paper,
// including its extension for enkin. For a shot towards -Z this signed distance
// decreases monotonically. A 40 kg shot can move over 80 cm per simulation
// tick, so a discrete overlap test is not appropriate even at 120 Hz.
function paperTime(s, target, type) {
  const tilt = Math.tan(TARGETS[type].tilt);
  if (!tilt) return timeAtDepth(s, target.z);
  // A premature release can have a limiting forward range (|vz|/drag)
  // shorter than 60 m. Seed Newton from the drag-free intersection with
  // the inclined plane, which is finite even then. The actual ground
  // contact is located separately before the extended-plane crossing.
  let t;
  if (longFace(type)) {
    const d = s.origin.z - target.z + tilt * (s.origin.y - target.y);
    const v = -s.vz - tilt * s.vy;
    t = (2 * d) / (v + Math.sqrt(v * v + 2 * tilt * GRAVITY * d));
  } else t = timeAtDepth(s, target.z);
  for (let i = 0; i < 9; i++) {
    const p = flightAt(s, t);
    const gap = p.z - target.z + tilt * (p.y - target.y);
    if (Math.abs(gap) < 1e-11) break;
    t -= gap / (p.vz + tilt * p.vy);
  }
  return t;
}
function groundTime(s, y, end) {
  let low = 0;
  let high = end;
  for (let i = 0; i < 36; i++) {
    const t = (low + high) / 2;
    const a = -Math.expm1(-s.drag * t) / s.drag;
    const height = s.origin.y + s.vy * a - (GRAVITY * (t - a)) / s.drag;
    if (height < y) high = t;
    else low = t;
  }
  return high;
}
function trajectory(c, p, origin, target, direction, speed, ax) {
  const type = Object.hasOwn(TARGETS, target.type)
    ? target.type
    : Object.hasOwn(TARGETS, c.target)
      ? c.target
      : 'standard';
  const scale = speed / Math.hypot(direction.x, direction.y, direction.z);
  const s = {
    origin: { ...origin },
    vx: direction.x * scale,
    vy: direction.y * scale,
    vz: direction.z * scale,
    drag: p.drag,
    ax,
    speed,
    kinetic: 0.5 * p.mass * speed * speed,
    target: { x: target.x, y: target.y, z: target.z },
  };
  s.time = paperTime(s, target, type);
  s.impact = flightAt(s, s.time);
  s.offset = targetOffset(s.impact, type, target);
  s.error = s.offset.distance;
  // Very low arrows may hit the shooting platform before they reach the lawn.
  // Keep the extended-plane result separate from the first physical contact.
  const { deck, ground, edge: apron } = survey(longFace(type) ? 'enteki' : c.mode);
  s.contactTime = s.time;
  if (s.impact.y < deck) {
    const edge = Math.min(s.time, timeAtDepth(s, apron));
    if (flightAt(s, edge).y <= deck) s.contactTime = groundTime(s, deck, edge);
    else if (s.impact.y < ground) s.contactTime = groundTime(s, ground, s.time);
  }
  s.ground = s.contactTime < s.time;
  s.contact = s.ground ? flightAt(s, s.contactTime) : s.impact;
  return s;
}

function windLoad(wind, p, speed) {
  return wind * 0.55 * p.wind * Math.pow(50 / speed, 0.25);
}

// Anchor, local release and CPU shots must resolve the same range without
// mutating the saved 28 m choice or a target shared by another shooter.
function shotTarget(c, target) {
  const type = target.type ?? c.target;
  if (c.mode !== 'enteki' && !longFace(type)) return target;
  return { x: target.x, y: ENTEKI.height, z: -ENTEKI.range, type: longFace(type) ? type : 'enteki' };
}

function solveShot(
  c,
  aim,
  wind,
  draw = 1,
  charge = 100,
  sway = { x: 0, y: 0 },
  origin = ORIGIN,
  compensation,
  torque = true,
  target = TARGET,
) {
  target = shotTarget(c, target);
  const full = equipmentStats(c);
  const p = draw >= 1 ? full : equipmentStats(c, Math.max(0.08, draw));
  const speed = p.speed * (0.78 + 0.22 * clamp(charge / 100, 0, 1));
  const range = Math.abs(target.z - origin.z);
  const drift = torque ? (TSUNOMI[c.tsunomi]?.drift || 0) + ((c.torque ?? 0.5) - 0.5) * 0.003 : 0;
  const aimLine = {
    x: target.x - origin.x + Math.tan(aim.x + sway.x + drift) * range,
    y:
      target.y -
      origin.y +
      (compensation ?? elevationFor(full, origin, target)) +
      Math.tan(aim.y + sway.y) * range,
    z: target.z - origin.z,
  };
  return trajectory(c, p, origin, target, aimLine, speed, windLoad(wind, p, speed));
}

// The local game supplies Math.random; the online referee supplies its
// own noise source. Neither receives a hit flag from the shooting client.
function solveRelease(c, form, aim, wind, charge, kai, sway, rng = Math.random, target = TARGET) {
  const hold = Math.min(kai, 20);
  const late = Math.max(0, hold - 10) * 0.25 + Math.max(0, hold - 12) * 0.75;
  const lax = 1 - charge / 100;
  const scatter = 0.00015 + ((c.torque ?? 0.5) - 0.55) ** 2 * 0.002;
  const jitter = () => rng() * 2 - 1;
  // Apply the stored draw to launch direction and bow energy, before
  // drag, wind and gravity. The shared referee uses the neutral draw.
  const formError = form.drawForm;
  const adjusted = {
    x: aim.x + (formError?.lateral || 0) + jitter() * scatter + jitter() * late * 0.0055,
    y: aim.y + (formError?.vertical || 0) + jitter() * scatter * 0.75 - lax * lax * 0.0045 + jitter() * late * 0.0028,
  };
  return solveShot(
    c,
    adjusted,
    wind,
    Math.max(0.08, form.stretch * (formError?.extension ?? 1)),
    charge,
    sway,
    form.origin,
    undefined,
    true,
    target,
  );
}

// The competitor model samples an intended offset, not a preselected hit.
// Reconstruct its launch vector, then intersect the actual trajectory just as
// for a human shot. This keeps a CPU miss in the bank and its measured offset
// on the extended plane, instead of bending the animation toward the bank.
function solveForOffset(c, dx, dy, wind = 0, origin = ORIGIN, target = TARGET) {
  target = shotTarget(c, target);
  const type = target.type || c.target || 'standard';
  const point = targetPoint(dx, dy, type, target);
  const p = equipmentStats(c);
  const ax = windLoad(wind, p, p.speed);
  const x = point.x - origin.x,
    y = point.y - origin.y,
    z = point.z - origin.z;
  const b = driftTime(p.speed, p.drag, x, y, z, ax);
  return trajectory(c, p, origin, target, { x: x - ax * b, y: y + GRAVITY * b, z }, p.speed, ax);
}

function swayAt(c, time, kai, focus, mental) {
  // An abandoned tab or a long hold must not drive the aim past vertical.
  kai = Math.min(20, kai);
  const m =
      equipmentStats(c).sway *
      (1.1 - focus * 0.22) *
      (1 + Math.max(0, kai - 10) * 0.18 + Math.max(0, kai - 12) * 0.42) *
      mental.sway,
    amp = 0.0021 * m;
  return {
    x: amp * (Math.sin(time * 4.1) * 0.61 + Math.sin(time * 9.3 + 0.7) * 0.29 + Math.sin(time * 1.7) * 0.36),
    y: amp * (Math.sin(time * 3.4 + 1.9) * 0.55 + Math.sin(time * 8.2) * 0.3),
  };
}
function chargeStep(value, seconds, aimSpeed, kai, m, c = DEFAULTS) {
  const stable = aimSpeed < 0.65,
    quality = clamp(1 - aimSpeed / 0.9, 0.15, 1);
  const pull = equipmentStats(c).pull;
  let rate = stable ? ((23 + 8 * quality) * m.fill) / pull : -14 * pull;
  if (kai > 10) rate -= Math.min(8, (kai - 10) * 4);
  if (kai >= 12) rate = -16 - (kai - 12) * 6;
  return clamp(value + rate * seconds, 0, 100);
}
function shotVerdict(s, kai, charge, focus, c, early, ground, type, mental) {
  const hit = !ground && !s.ground && targetContains(type, s.impact.x, s.impact.y, s.target),
    ideal = !early && kai >= 3 && kai <= 9,
    perfect = ideal && charge >= 99.5;
  let points;
  if (type === 'entekiKasumi' || type === 'entekiLine') points = Number(hit);
  else if (type === 'enteki') points = hit ? entekiPoints(s.error) : 0;
  else {
    const style = Math.round(
      (focus * 16 +
        (Math.min(kai, 3) / 3) * 20 +
        charge * 0.45 +
        (ideal ? 19 : 0) +
        equipmentStats(c).bonus) *
        (early ? 0.25 : 1),
    );
    points = Math.max(0, style) + (hit ? 100 + TARGETS[type].bonus : 0) + (perfect ? 30 : 0);
  }
  return {
    hit,
    kai,
    charge,
    focus,
    perfect,
    error: s.error,
    points,
    target: type,
    label: early
      ? '早放ち'
      : kai >= 12
        ? 'もたれ'
        : kai > 10
          ? '疲れが出始めた会'
          : charge < 60
            ? '緩み離れ'
            : perfect
              ? '会心の離れ'
              : kai < 3
                ? c.mode !== 'school' && mental.fill < 0.9
                  ? '早気の離れ'
                  : '会が短い'
                : '静かな離れ',
  };
}
// CORE_END
export {
  DEFAULTS,
  BOWS,
  MODELS,
  bowFor,
  kgFor,
  ARROWS,
  FEATHERS,
  THREADS,
  GRIPS,
  STAGES,
  STEPS,
  STRENGTHS,
  COLLEGE_PRESETS,
  COLLEGES,
  TSUNOMI,
  TEMPO,
  TARGETS,
  TARGET,
  ORIGIN,
  BASE_COMPENSATION,
  targetContains,
  targetPoint,
  targetOffset,
  containsOffset,
  equipmentStats,
  flightAt,
  solveShot,
  solveRelease,
  solveForOffset,
  swayAt,
  chargeStep,
  shotVerdict,
};
