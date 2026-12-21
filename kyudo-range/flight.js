// Units are metres, seconds, radians and kilograms. All release and scoring
// calculations use the original 28 m range. Display animation never feeds back
// into the shot, including when rendering with the compatibility renderer.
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
const BOWS = {
  glass: { name: 'グラス', speed: 1, sway: 1, bonus: 0, tone: 176 },
  carbon: { name: 'カーボン', speed: 1.055, sway: 1.16, bonus: 12, tone: 220 },
  bamboo: { name: '竹弓', speed: 1.1, sway: 1.42, bonus: 35, tone: 264 },
};
const ARROWS = {
  dural: { name: 'ジュラルミン', speed: 1, wind: 1, drag: 0.06, mass: 0.028 },
  carbon: { name: 'カーボン', speed: 1.105, wind: 1.2, drag: 0.045, mass: 0.022 },
  bamboo: { name: '竹矢', speed: 0.96, wind: 0.76, drag: 0.052, mass: 0.034 },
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
};
const STEPS = ['足踏み', '胴造り', '弓構え', '打起し', '引分け', '会', '離れ', '残心'];
const LANES = [3.75, 2.25, 0.75, -0.75, -2.25, -3.75],
  POSITIONS = ['大前', '弐的', '参的', '四的', '落前', '落'];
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
const TARGETS = {
  line: { name: '線的 / 遠近計測', radius: 0.18, bonus: 0 },
  standard: { name: '尺二寸的', radius: 0.18, bonus: 0 },
  small: { name: '八寸的', radius: 0.12, bonus: 30 },
  gold: { name: '金的', radius: 0.045, bonus: 300 },
  fan: { name: '扇的', radius: 0.32, bonus: 100 },
};
const TARGET = { x: LANES[0] + 5.1, y: 0.27, z: -28, radius: 0.18 };
function targetContains(type, x, y) {
  const dx = x - TARGET.x,
    dy = y - TARGET.y;
  if (type === 'fan') {
    const py = dy + 0.15,
      r = Math.hypot(dx, py),
      a = Math.atan2(py, dx);
    return r >= 0.035 && r <= 0.32 && a >= Math.PI / 9 && a <= (8 * Math.PI) / 9;
  }
  return Math.hypot(dx, dy) <= TARGETS[type].radius;
}
const ORIGIN = { x: LANES[0] + 5.1 - 0.015, y: 1.52, z: -0.8 };
function equipmentStats(c) {
  const weight = [10, 13, 16, 20].includes(+c.weight) ? +c.weight : 13,
    bow = BOWS[c.bow] || BOWS.glass,
    arrow = ARROWS[c.arrow] || ARROWS.dural;
  return {
    speed: { 10: 44, 13: 50, 16: 56, 20: 63 }[weight] * bow.speed * arrow.speed,
    sway: { 10: 0.7, 13: 1, 16: 1.43, 20: 1.95 }[weight] * bow.sway,
    wind: arrow.wind,
    drag: arrow.drag,
    bonus: bow.bonus,
    mass: arrow.mass,
  };
}
function flightAt(s, t) {
  const k = s.drag,
    e = Math.exp(-k * t),
    a = (1 - e) / k;
  return {
    x: s.origin.x + s.vx * a + (s.ax * (t - a)) / k,
    y: s.origin.y + s.vy * a - (9.81 * (t - a)) / k,
    z: s.origin.z + s.vz * a,
    vx: s.vx * e + (s.ax * (1 - e)) / k,
    vy: s.vy * e - (9.81 * (1 - e)) / k,
    vz: s.vz * e,
  };
}
function solveShot(
  c,
  aim,
  wind,
  draw = 1,
  charge = 100,
  sway = { x: 0, y: 0 },
  origin = ORIGIN,
  compensation = BASE_COMPENSATION,
  torque = true,
) {
  const p = equipmentStats(c),
    speed = p.speed * Math.sqrt(Math.max(0.08, draw)) * (0.78 + (0.22 * charge) / 100),
    range = Math.abs(TARGET.z - origin.z),
    dx =
      TARGET.x +
      Math.tan(
        aim.x + sway.x + (torque ? (TSUNOMI[c.tsunomi]?.drift || 0) + ((c.torque ?? 0.5) - 0.5) * 0.003 : 0),
      ) *
        range -
      origin.x,
    dy = TARGET.y + compensation + Math.tan(aim.y + sway.y) * range - origin.y,
    dz = TARGET.z - origin.z,
    l = Math.hypot(dx, dy, dz),
    s = {
      origin: { ...origin },
      vx: (dx / l) * speed,
      vy: (dy / l) * speed,
      vz: (dz / l) * speed,
      drag: p.drag,
      ax: wind * 0.55 * p.wind * Math.pow(50 / speed, 0.25),
      speed,
    };
  const r = 1 - ((TARGET.z - origin.z) * s.drag) / s.vz;
  s.time = r > 0 ? -Math.log(r) / s.drag : 6;
  s.impact = flightAt(s, s.time);
  s.error = Math.hypot(s.impact.x - TARGET.x, s.impact.y - TARGET.y);
  return s;
}

let BASE_COMPENSATION = 1.45;
for (let i = 0; i < 8; i++) {
  const a = solveShot(DEFAULTS, { x: 0, y: 0 }, 0, 1, 100, { x: 0, y: 0 }, ORIGIN, BASE_COMPENSATION);
  BASE_COMPENSATION += TARGET.y - a.impact.y;
}
function swayAt(c, time, kai, focus, mental) {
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
function chargeStep(value, seconds, aimSpeed, kai, m) {
  const stable = aimSpeed < 0.65,
    quality = clamp(1 - aimSpeed / 0.9, 0.15, 1);
  let rate = stable ? (23 + 8 * quality) * m.fill : -14;
  if (kai > 10) rate -= Math.min(8, (kai - 10) * 4);
  if (kai >= 12) rate = -16 - (kai - 12) * 6;
  return clamp(value + rate * seconds, 0, 100);
}
function shotVerdict(s, kai, charge, focus, c, early, ground, type, mental) {
  const hit = !ground && targetContains(type, s.impact.x, s.impact.y),
    ideal = !early && kai >= 3 && kai <= 9,
    perfect = ideal && charge >= 99.5,
    style = Math.round(
      (focus * 16 + (Math.min(kai, 3) / 3) * 20 + charge * 0.45 + (ideal ? 19 : 0) + equipmentStats(c).bonus) *
        (early ? 0.25 : 1),
    );
  return {
    hit,
    kai,
    charge,
    focus,
    perfect,
    error: s.error,
    points: Math.max(0, style) + (hit ? 100 + TARGETS[type].bonus : 0) + (perfect ? 30 : 0),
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
  ARROWS,
  FEATHERS,
  THREADS,
  GRIPS,
  STAGES,
  STEPS,
  LANES,
  POSITIONS,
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
  equipmentStats,
  flightAt,
  solveShot,
  swayAt,
  chargeStep,
  shotVerdict,
};
