// Coordinates here are physical screen gestures, not world-space fist paths.
// The authored shooting form and the arrow both sample the same virtual age.
import { TEMPO } from './flight.js?v=kyudo20261227';

const breaks = [0, TEMPO.uchi, TEMPO.uchi + TEMPO.daisan, TEMPO.uchi + TEMPO.hiki];
const limit = n => Math.max(0, Math.min(1, n));
const keys = ['ArrowUp', 'ArrowLeft', 'ArrowDown'];

export function startDraw(w, h, x, y, keyboard) {
  const span = Math.min(126, Math.max(48, Math.min(w, h) * 0.18));
  // Open towards the centre. A left-handed start mirrors the guide only;
  // the archer always holds the bow in the left hand.
  const side = !keyboard && x < w * 0.5 ? 1 : -1;
  const lift = keyboard ? span : Math.min(span, Math.max(12, y * 0.72));
  return { side, lift, span, part: 0, progress: 0, time: 0, pose: 0, elapsed: 0,
    penalty: 0, drift: 0, keyboard, fault: null,
    offset: [0,0,0], lost: 0, motionStart: null, samples: 0 };
}

// Steering error is measured in fractions of each gesture, separately
// from its duration. It survives settling at kai. Remember the signed
// error as well as reversals, which cannot be cancelled by zig-zagging.
function advance(g, amount, drift, cross = 0) {
  if (g.part >= 3) return;
  const i = g.part;
  const used = amount > 0 ? Math.min(1, (1 - g.progress) / amount) : 1;
  g.drift += drift * used;
  g.offset[i] += cross * used;
  g.lost += Math.max(0, Math.min(g.progress, -amount));
  if (amount > 0) {
    if (g.motionStart == null) g.motionStart = g.elapsed;
    g.samples++;
  }
  g.progress = limit(g.progress + amount);
  g.time = breaks[i] + (breaks[i + 1] - breaks[i]) * g.progress;
  if (g.progress < 1 - 1e-7) return;
  // Judge excessive rushing, prolonged stops and off-axis travel once per
  // movement. No penalty for small corrections or for a low event rate.
  const ratio = g.elapsed / (breaks[i + 1] - breaks[i]);
  g.penalty += (limit(Math.max((0.55 - ratio) * 2, (ratio - 1.8) * 0.65)) * 0.6
    + limit(g.drift - 0.25) * 0.4) / 3;
  // An abrupt sweep can knock the arrow off the string. A single
  // coalesced event is judged from the start of the phase. With several
  // samples also catch a flick after a long stationary press.
  if (!g.keyboard && (ratio < 0.24 || (g.samples >= 4 &&
    g.elapsed - g.motionStart < 0.16 * (breaks[i+1] - breaks[i])))) g.fault ??= i;
  g.motionStart = null;
  g.samples = 0;
  g.part++;
  g.time = breaks[g.part];
  g.progress = g.elapsed = g.drift = 0;
}

export function dragDraw(g, dx, dy) {
  const x = dx * g.side, y = dy;
  if (g.part === 0) advance(g, -y / g.lift, Math.abs(x) / g.span, x / g.span);
  else if (g.part === 1) advance(g, x / (g.span * 0.62), Math.abs(y) / g.span, y / g.span);
  else if (g.part === 2) {
    // Follow both arms out and down. A straight downward drag also works;
    // continuing horizontally alone cannot reach kai.
    const down = y / (g.lift * 0.69);
    const out = x / (g.span * 0.49);
    advance(g, down * 0.85 + Math.min(Math.max(0, down), Math.max(0, out)) * 0.15,
      Math.abs(out - down) * 0.5, out - down);
  }
}

export function tickDraw(g, dt, arrows) {
  g.elapsed += dt;
  if (g.part < 3 && arrows.size === 1 && arrows.has(keys[g.part])) {
    const duration = breaks[g.part + 1] - breaks[g.part];
    advance(g, dt / duration, 0);
  }
  // Bound changes of pose after a fast/coalesced swipe. Never advance
  // beyond the user's input, even if the clock continues to run.
  g.pose += Math.max(-dt * 1.65, Math.min(dt * 1.65, g.time - g.pose));
  if (g.pose >= breaks[3] - 1e-7) return { state: 'kai', age: 0 };
  return g.pose < TEMPO.uchi ? { state: 'uchi', age: g.pose }
    : { state: 'hiki', age: g.pose - TEMPO.uchi };
}

export function drawCue(g) {
  const left = g.side < 0;
  if (g.keyboard) return ['↑ を押す', '← を押す', '↓ を押す', 'そのまま'][g.part];
  return ['↑ 上へ', left ? '← 左へ' : '右へ →', left ? '↙ 左下へ' : '右下へ ↘', 'そのまま'][g.part];
}

// Game calibration, not an empirical coaching rule. A tilted lift changes
// the lateral impulse. A sloped opening changes elevation. Pulling down
// instead of opening, or collapsing and re-pulling, reduces stored energy.
// Small deviations stay in a neutral band, including fingertip jitter.
const signed = (v, tolerance, span) => Math.sign(v) * limit((Math.abs(v)-tolerance)/span);
export function drawForm(g) {
  const tilt = signed(g.offset[0],0.065,0.34);
  const level = -signed(g.offset[1],0.055,0.26);
  const spread = signed(g.offset[2],0.18,0.82);
  const collapse = limit((g.lost-0.08)/0.65);
  const extension = 1 - 0.075 * limit(Math.max(0,-spread) + collapse);
  const lateral = -tilt * 0.0075 + Math.max(0,spread) * 0.006;
  const vertical = level * 0.0075;
  const problems = [
    [Math.abs(tilt), '打起しの横ぶれ'],
    [Math.abs(level), level>0 ? '弓手が高い' : '弓手が低い'],
    [Math.abs(spread), spread>0 ? '開き過ぎ' : '引分けの開き不足'],
    [collapse, '引き戻し'],
  ];
  const [error, cause] = problems.reduce((a,b)=>a[0]>=b[0]?a:b);
  return { lateral, vertical, extension, error, cause: error<0.1 ? '射形安定' : cause };
}

export function paceCue(g) {
  if (g.part >= 3 || g.keyboard) return '';
  const duration = breaks[g.part + 1] - breaks[g.part];
  if (g.progress > 0.15 && g.elapsed < g.progress*duration*0.5) return '速すぎます';
  return ['上へ 1.4秒','水平に 0.9秒','斜めに 1.8秒'][g.part];
}
