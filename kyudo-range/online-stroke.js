// The local predictor and room referee run the exact practice gesture kernel.
// Times are milliseconds on the synchronized monotonic match clock. Each
// packet contains bounded changes to the pointer or keyboard, never a pose,
// release quality or a hit. Keyboard durations are evaluated at event edges.
import { startDraw, tickDraw, dragDraw, drawForm } from './draw-control.js?v=kyudo20261229';

const codes = ['', 'ArrowUp', 'ArrowLeft', 'ArrowDown'];
const buttons = codes.map(code => new Set(code ? [code] : []));
export const keyIndex = code => Math.max(0, codes.indexOf(code));
export const validTime = (stamp, now) => Number.isFinite(stamp) && stamp >= now - 1000 && stamp <= now + 120;
export function beginStroke(t, now, keyboard, side, ratio, focusEnabled) {
  if (typeof keyboard !== 'boolean' || ![-1,1].includes(side) ||
      !(Number.isFinite(ratio) && ratio >= .09 && ratio <= 1)) return false;
  const g = startDraw(600, 600, 400, 400, keyboard);
  Object.assign(g, { side, span: 100, lift: ratio * 100, key: 0, stamp: now });
  t.stroke = g;
  t.began = t.movedAt = now;
  t.focus = focusEnabled ? 1 - Math.abs(Math.cos((now - t.readyAt) * Math.PI / 1300)) : 1;
  return true;
}

export function advanceStroke(t, now) {
  const g = t.stroke;
  if (!g || t.kaiAt != null || now <= g.stamp || g.fault != null) return;
  const dt = (now - g.stamp) / 1000;
  const pose = tickDraw(g, dt, buttons[g.key]);
  g.stamp = now;
  if (pose.state === 'kai') {
    t.kaiAt = t.movedAt = now;
    t.focus = .6 * t.focus + .4 * (1 - g.penalty);
    t.drawForm = drawForm(g);
    t.speed = 0;
  }
}

export function strokeBatch(t, events, at) {
  if (!t.stroke || !Array.isArray(events) || events.length > 48 || at < t.stroke.stamp) return false;
  // Validate the complete packet before applying anything. A rejected packet
  // cannot make a partial change to a live in-memory room.
  let prev = t.stroke.stamp;
  for (const e of events) {
    if (!Array.isArray(e) || e.length !== 3 || !e.every(Number.isFinite)) return false;
    const [time, x, y] = e;
    if (time < prev || time > at || (t.stroke.keyboard
      ? !(Number.isInteger(x) && x >= 0 && x <= 3 && y === 0)
      : Math.max(Math.abs(x), Math.abs(y)) > 10000)) return false;
    prev = time;
  }
  for (const [time, x, y] of events) {
    advanceStroke(t, time);
    if (t.kaiAt != null || t.stroke.fault != null) break;
    if (t.stroke.keyboard) t.stroke.key = x;
    else dragDraw(t.stroke, x, y);
  }
  advanceStroke(t, at);
  return true;
}
