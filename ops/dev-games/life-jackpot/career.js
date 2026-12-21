// Mechanical career drum. Input p is the original strip position, in stops.
// Only three faces can intersect the glass at once. Keep those bitmaps in a
// ring instead of pre-rendering all the options or re-measuring their names.
import { JOBS } from './catalog.js';
import { wardrobes } from './stars.js';
import { gemStar, glint, line, linear, orb, path, stamp, vertical } from './paint.js';

const { sin, asin, PI, max, min } = Math;
const metal = ['#8b4515', '#e6942a', '#ffffa9', '#fffcee', '#feb543', '#b55618', '#ffd877'];
const prism = ['#ff92c3', '#ffe870', '#8cffe7', '#78cfff', '#c3a1ff', '#ff84ea'];
const themes = [
  ['#22245e', '#869fdc', '#f8f6ff'],
  ['#25316c', '#9da5cb', '#fffded'],
  ['#08443d', '#50c7a3', '#f6ffbe'],
  ['#073674', '#66bbff', '#f6ffff'],
  ['#68200b', '#fc9f30', '#fffed6'],
  ['#4b1670', '#cc93fe', '#fffbf5'],
  ['#5e163d', '#ee87d4', '#fffff5'],
];
const props = new Map(JOBS.map((job) => [job.name, wardrobes[job.id - 1].split(' ')[1]]));
const step = PI / 3.55;
const radius = 0.411 / sin(step / 2);
export function rowsAt(p, n) {
  const center = Math.round(p),
    rows = [];
  for (let k = center - 1; k <= center + 1; k++) {
    const a = (p - k) * step;
    const top = 0.5 + radius * sin(a - step * 0.5),
      bottom = 0.5 + radius * sin(a + step * 0.5);
    if (top >= 1 || bottom <= 0) continue;
    rows.push({ slot: ((k % n) + n) % n, k, a, top, bottom });
  }
  return rows;
}

function badge(g, cx, cy, r, prop, color, light) {
  const brass = vertical(g, cy - r, 2 * r, ...metal);
  orb(g, cx, cy + r * 0.045, r + 1, '#5d3267');
  orb(g, cx, cy, r, brass, '#442441', r * 0.037);
  orb(g, cx, cy, 0.862 * r, vertical(g, cy - r, 2 * r, light, color, '#151638'), color, r * 0.046);
  orb(g, cx, cy, 0.743 * r, null, '#ffe8a1', r * 0.038);
  stamp(g, cx, cy + 1, 1.24 * r, prop, '#1b102b', 3.6);
  stamp(g, cx, cy, 1.24 * r, prop, '#fff7cc', 2.38);
  glint(g, cx - r * 0.6, cy - r * 0.65, 0.25 * r);
}
function print(g, w, h, label, tier) {
  const [ink, tint, white] = themes[tier + 1];
  const rim = tier >= 4 ? linear(g, 0, 0, w, 0, ...prism) : tint;
  const edge = h * 0.063;
  g.fillStyle = vertical(g, 0, h, ink, tint, white, white, tint, ink);
  g.fillRect(0, 0, w, h);
  // Tapered chevrons and a thin inset border let the eye track the rolls.
  g.save();
  g.translate(0, h / 2);
  for (const s of [-1, 1]) {
    g.save();
    if (s === 1) {
      g.translate(w, 0);
      g.scale(-1, 1);
    }
    g.scale(h / 140, h / 140);
    path(g, 'M0 -70H24L45 0L24 70H0Z', ink + '24');
    path(g, 'M0 -70H8L30 0L8 70H0Z', white + '9a');
    g.restore();
  }
  g.restore();
  for (const y of [edge * 0.5, h - edge * 0.5]) {
    line(g, 0, y, w, y, ink, edge);
    line(g, 0, y, w, y, rim, edge * 0.54);
  }
  const pad = min(w * 0.09, h * 0.195);
  const r = min(h * 0.315, w * 0.086);
  const useBadge = w / Math.max(label.length, 1) > h * 0.144 || label.length < 6;
  const left = useBadge ? pad + r * 2.29 : pad;
  const width = w - left - pad;
  if (useBadge) badge(g, pad + r, h * 0.5, r, props.get(label) ?? 'star', ink, tint);
  const family = 'system-ui, "Noto Sans JP", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.font = '950 100px ' + family;
  const layout = g.measureText(label);
  const fs = min(h * 0.48, (width * 99) / max(1, layout.width + 10));
  g.font = '950 ' + fs + 'px ' + family;
  const m = g.measureText(label);
  const x = left + width * 0.5,
    y = h * 0.5 + ((m.actualBoundingBoxAscent || fs * 0.8) - (m.actualBoundingBoxDescent || fs * 0.1)) * 0.5;
  g.fillStyle = ink + '70';
  g.fillText(label, x, y + fs * 0.09, width);
  g.lineWidth = max(1, fs * 0.107);
  g.strokeStyle = '#fffef2';
  g.strokeText(label, x, y, width);
  g.fillStyle = ink;
  g.fillText(label, x, y, width);
}

function glass(g, w, h, tier) {
  g.fillStyle = vertical(
    g,
    0,
    h,
    '#08072ae8',
    [0.135, '#17124153'],
    [0.32, '#ffffff19'],
    [0.345, '#ffffff3c'],
    [0.391, '#ffffff00'],
    [0.64, '#ffffff00'],
    [0.85, '#29173848'],
    '#070413e9',
  );
  g.fillRect(0, 0, w, h);
  g.fillStyle = linear(
    g,
    0,
    0,
    w,
    0,
    '#130212ab',
    [0.05, '#0000'],
    [0.114, '#ffffff0f'],
    [0.154, '#fff0'],
    [0.935, '#0000'],
    '#130212a8',
  );
  g.fillRect(0, 0, w, h);
  const scale = min(w * 0.065, h * 0.239) / 33;
  const gold = vertical(g, h * 0.5 - scale * 17, 34 * scale, ...metal);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side === 1 ? w : 0, h / 2);
    g.scale(-side * scale, scale);
    path(g, 'M-3 -21L18 0L-3 21Z', gold, '#491529', 1.8);
    path(g, 'M-2 -11L9 0L-2 11Z', '#e43148');
    g.restore();
  }
  if (tier >= 0) {
    glint(g, w * 0.93, h * 0.15, min(w, h) * 0.097);
    if (tier >= 3) gemStar(g, w * 0.937, h * 0.76, min(w, h) * 0.059);
  }
}

export function careerDrum(canvas) {
  const panels = Array.from({ length: 3 }, () => ({ plate: document.createElement('canvas') }));
  const g = canvas.getContext('2d', { alpha: false });
  const lookup = (i, w, h, label, tier) => {
    const m = panels[i],
      c = m.plate;
    if (c.width !== w || c.height !== h || m.label !== label || m.tier !== tier) {
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      print(c.getContext('2d', { alpha: false }), w, h, label, tier);
      m.label = label;
      m.tier = tier;
    }
    return c;
  };
  let last = null;
  function draw(strip, p, tier = -1) {
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight;
    if (!cw || !ch) return;
    const d = min(devicePixelRatio || 1, 2.35, Math.sqrt(342000 / (cw * ch)));
    const w = Math.round(cw * d),
      h = Math.round(ch * d),
      ph = Math.ceil(h * step * radius);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    last = { strip, p, tier };
    g.fillStyle = '#1a132f';
    g.fillRect(0, 0, w, h);
    for (const { slot, k, a, top, bottom } of rowsAt(p, strip.length)) {
      const won = k === Math.round(p) && tier >= 0;
      const panel = lookup(((k % 3) + 3) % 3, w, ph, strip[slot], won ? tier : -1);
      // Inverse cylindrical map. Shared, rounded scanline boundaries avoid
      // bright seams even with fractional DPR and a reversal near a stop.
      const y0 = max(0, Math.round(top * h)),
        y1 = min(Math.round(bottom * h), h);
      const at = (y) => min(ph, max(0, ph * ((asin((y / h - 0.5) / radius) - a) / step + 0.5)));
      const band = max(5, Math.round(h / 18));
      for (let y = y0; y < y1; y += band) {
        const lastY = min(y1, y + band),
          from = at(y),
          to = at(lastY);
        if (to > from) g.drawImage(panel, 0, from, w, to - from, 0, y, w, lastY - y);
      }
    }
    glass(g, w, h, tier);
  }
  const observer = new ResizeObserver(() => {
    if (last) draw(last.strip, last.p, last.tier);
  });
  function bind(strip, p, tier) {
    if (!last) observer.observe(canvas);
    draw(strip, p, tier);
  }
  function rest() {
    if (!last) return;
    observer.disconnect();
    last = null;
    for (const m of panels) m.plate.width = m.plate.height = 1;
  }
  return { draw: bind, rest };
}
