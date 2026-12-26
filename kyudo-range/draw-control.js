// Coordinates here are physical screen gestures, not world-space fist paths.
// The authored shooting form and the arrow both sample the same virtual age.
import { TEMPO } from './flight.js?v=20261224r1';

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
    penalty: 0, drift: 0, keyboard };
}

function advance(g, amount, drift) {
  if (g.part >= 3) return;
  const i = g.part;
  g.drift += drift;
  g.progress = limit(g.progress + amount);
  g.time = breaks[i] + (breaks[i + 1] - breaks[i]) * g.progress;
  if (g.progress < 1 - 1e-7) return;
  // Judge excessive rushing, prolonged stops and off-axis travel once per
  // movement. No penalty for small corrections or for a low event rate.
  const ratio = g.elapsed / (breaks[i + 1] - breaks[i]);
  g.penalty += (limit(Math.max((0.55 - ratio) * 2, (ratio - 1.8) * 0.65)) * 0.6
    + limit(g.drift - 0.25) * 0.4) / 3;
  g.part++;
  g.time = breaks[g.part];
  g.progress = g.elapsed = g.drift = 0;
}

export function dragDraw(g, dx, dy) {
  const x = dx * g.side, y = dy;
  if (g.part === 0) advance(g, -y / g.lift, Math.abs(x) / g.span);
  else if (g.part === 1) advance(g, x / (g.span * 0.62), Math.abs(y) / g.span);
  else if (g.part === 2) {
    // Follow both arms out and down. A straight downward drag also works;
    // continuing horizontally alone cannot reach kai.
    const down = y / (g.lift * 0.69);
    const out = x / (g.span * 0.49);
    advance(g, down * 0.85 + Math.min(Math.max(0, down), Math.max(0, out)) * 0.15,
      Math.abs(out - down) * 0.5);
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
