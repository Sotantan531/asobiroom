import { fit, vertical, linear, path, box, glint, line, fitText, stamp, symbols } from './paint.js';
import { rankFor, colors, labels, letters } from './catalog.js';
import { clamp01 } from './rules.js';

const ink = '#13113b';
const cream = '#fff1bd';
const spectrum = ['#fc6358', '#ffe057', '#8dff8c', '#65eefd', '#c099ff', '#ff8dca'];
const jackets = [
  ['#eed9b4', '#fffbed', '#ebd4cc', '#222358', '#505496', '#f4f6ff'],
  ['#b1eed2', '#f3ffdb', '#d1f8be', '#094d50', '#019574', '#c5ffc2'],
  ['#94ccff', '#e6faff', '#b6cbfa', '#112476', '#2457d6', '#c2ffff'],
  ['#e28d1c', '#ffeda1', '#ffcd4b', '#702227', '#c13a11', '#ffe9ab'],
  ['#d392e9', '#ffe8ff', '#94d9ff', '#43217e', '#8c24a1', '#fff3fe'],
];
const grade = (n) => (n >= 15 ? 4 : n >= 10 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0);
const typeface = 'Arial,"Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif';
const rankColors = {
  F: '#d6dafc',
  E: '#b7d8ff',
  D: '#7ef2d6',
  C: '#77f69d',
  B: '#94edff',
  A: '#f6b0ff',
  S: '#ffe37d',
};
function symbolSheet(w, h, d, { symbols, colors }) {
  const sheets = new Map();
  // Each face is rasterized once at device resolution. A resize retires the whole atlas.
  function face(v) {
    if (sheets.has(v)) return sheets.get(v);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * d);
    canvas.height = Math.ceil(h * d);
    const g = canvas.getContext('2d');
    g.scale(canvas.width / w, canvas.height / h);
    if (v < 0) {
      const i = -v - 1,
        f = Math.min(w * 0.68, h * 0.74),
        x = w / 2,
        y = h / 2;
      g.fillStyle = vertical(g, 0, h, '#998eac', '#fff5d7', '#fffbed', '#efdcbe', '#998795');
      g.fillRect(0, 0, w, h);
      const tint = ['#eb395d', '#2e60d2', '#ee4a29', '#903bd4', '#dc8510', '#019d74'][i];
      const deep = ['#952752', '#193c94', '#ad2e26', '#4c2589', '#a04f12', '#096847'][i];
      g.save();
      g.translate(x, y);
      g.rotate(-0.094);
      stamp(g, 0, f * 0.046, f, symbols[i], deep, 4.7);
      stamp(g, 0, 0, f, symbols[i], '#fffeda', 4.2);
      stamp(g, 0, -0.6, f, symbols[i], vertical(g, -f * 0.5, f, colors[i], tint, tint, deep), 3.2);
      for (let j = 0; j < 2; j++)
        glint(g, (1 - j * 2) * w * 0.345, (2 * j - 1) * h * 0.24, f * (j ? 0.115 : 0.16), colors[i]);
      g.restore();
      sheets.set(v, canvas);
      return canvas;
    }
    const t = grade(v),
      [lo, hi, low, deep, mid, lit] = jackets[t];
    g.fillStyle = vertical(g, 0, h, lo, hi, hi, low);
    g.fillRect(0, 0, w, h);
    if (t === 4) {
      g.globalAlpha = 0.49;
      g.fillStyle = linear(g, 0, 0, w, h, ...spectrum);
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    for (const s of [-1, 1]) {
      g.save();
      g.translate(w / 2, h / 2);
      g.scale(s, 1);
      for (let k = 0; k < 3; k++) {
        const x = w * (0.31 + 0.069 * k);
        g.fillStyle = t >= 3 ? '#ffffff47' : '#ffffff37';
        g.beginPath();
        g.moveTo(w * 0.17, 0);
        g.lineTo(x, -h * 0.56);
        g.lineTo(x + w * 0.04, -h * 0.56);
        g.fill();
      }
      if (t >= 3) {
        glint(g, w * 0.401, -h * 0.26, h * 0.094);
        glint(g, w * 0.39, h * 0.27, h * 0.057);
      }
      g.restore();
    }
    const value = '+' + v;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.font = '1000 100px ' + typeface;
    const m = g.measureText(value),
      total = (m.actualBoundingBoxAscent || 74) + (m.actualBoundingBoxDescent || 3);
    const fs = Math.min((h * 69) / total, (w * (v >= 10 ? 87 : 76)) / m.width);
    g.translate(
      w / 2,
      h * 0.485 + (fs * ((m.actualBoundingBoxAscent || 74) - (m.actualBoundingBoxDescent || 3))) / 200,
    );
    g.transform(1, 0, -0.075, 1, 0, 0);
    g.font = '1000 ' + fs + 'px ' + typeface;
    fitText(g, value, -fs * 0.021, fs * 0.049, w * 0.88, deep, deep, fs * 0.12);
    fitText(g, value, -fs * 0.021, fs * 0.014, w * 0.88, mid, lit, fs * 0.105);
    const pigment =
      t === 4
        ? linear(g, -w * 0.36, -0.7 * fs, w * 0.41, 0.1 * fs, '#a62174', '#4332aa', '#1347b8', '#802199', '#d61952')
        : vertical(g, -fs * 0.72, fs * 0.77, mid, deep, deep);
    fitText(g, value, -fs * 0.021, 0, w * 0.88, pigment, pigment, fs * 0.026);
    g.restore();
    sheets.set(v, canvas);
    return canvas;
  }
  // The shutter texture is a small vertical convolution of each painted
  // face. At most 26 * 192 * 24 pixels in the cache, reused across drums.
  // Filtering the strip itself avoids discrete copies of a fast number.
  const soft = new Map();
  face.spun = (v) => {
    if (soft.has(v)) return soft.get(v);
    const src = face(v),
      image = document.createElement('canvas');
    const width = (image.width = Math.min(192, src.width)),
      height = (image.height = 24);
    const g = image.getContext('2d');
    g.drawImage(src, 0, 0, width, height);
    let sum = 12;
    for (let j = 1; j <= 4; j++) {
      const intensity = [0, 11, 8, 5, 2][j];
      for (let shift = -j; shift <= j; shift += 2 * j) {
        sum += intensity;
        g.globalAlpha = intensity / sum;
        g.drawImage(src, 0, shift, width, height);
      }
    }
    soft.set(v, image);
    return image;
  };
  return face;
}
// Integrate a short exposure over the real path since the previous
// paint. Never sample future faces. A stopped drum has a crisp single
// image, independent of display refresh or the preceding direction.
export function shutter(distance, ms) {
  if (ms < 2 || ms > 90 || !Number.isFinite(distance)) return 0;
  const travel = Math.abs(distance);
  const strip = Math.min(travel, 0.27, Math.max(0, travel / ms - 0.004) * 10.4);
  return strip < 0.032 ? 0 : strip * Math.sign(distance);
}
function strip(c, texture, x, y, w, h, pos, emblem, i, blur = 0) {
  c.save();
  const step = Math.PI / 3.37,
    R = h / (2 * Math.sin(step / 2));
  box(c, x, y, w, h, Math.min(6, h * 0.11), ink);
  c.clip();
  const at = pos - blur * 0.22,
    base = Math.floor(at);
  const shutterMix = Math.min(0.93, Math.abs(blur) * 4.25);
  for (let n = base; n <= base + 1; n++) {
    const a = (at - n) * step;
    if (Math.abs(a) >= step) continue;
    const t = y + h / 2 + R * Math.sin(a - step / 2),
      b = y + h / 2 + R * Math.sin(a + step / 2);
    if (t >= y + h || b <= y) continue;
    const symbol = n === emblem ? -i - 1 : (((n % 20) + 20) % 20) + 1;
    c.drawImage(texture(symbol), x, t, w, b - t + 1);
    if (shutterMix) {
      c.globalAlpha = shutterMix;
      c.drawImage(texture.spun(symbol), x, t, w, b - t + 1);
      c.globalAlpha = 1 - shutterMix;
    }
    line(c, x, b, x + w, b, '#1710368c', 1.3);
    c.globalAlpha = 1;
  }
  c.fillStyle = vertical(
    c,
    y,
    h,
    '#170f429f',
    [0.14, '#17143720'],
    [0.28, '#fff5dc0b'],
    [0.68, '#fff7f400'],
    [0.88, '#29205225'],
    '#19133a9a',
  );
  c.fillRect(x, y, w, h);
  c.fillStyle = linear(c, x, 0, x + w, 0, '#1e0d405e', [0.08, '#180b2d00'], [0.93, '#180b2d00'], '#1d0e4066');
  c.fillRect(x, y, w, h);
  c.restore();
}
// A chevron for the chosen path, one for a temporary award. The small
// lights count down only on growth spins, never on a contest or exam.
function powered(c, w, h, i, lane) {
  const fs = Math.min(w / (labels[i].length + 3.55), Math.max(10, Math.min(18, h * 0.66)));
  c.font = '850 ' + fs + 'px ' + typeface;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  const title = labels[i],
    width = Math.min(c.measureText(title).width, w - fs * 3.27);
  const left = (w - width - fs * 2.75) / 2;
  const cy = 1 + h / 2;
  stamp(c, left + fs * 0.51, cy, fs * 1.01, symbols[i], colors[i], 2.25);
  c.fillStyle = lane.level === 2 ? '#fffaec' : '#ffe885';
  c.fillText(title, left + fs * 1.2, cy + 0.2, width + 0.8);
  c.save();
  c.translate(left + fs * 2.02 + width, cy);
  c.scale(fs, fs);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const amber = '#ffd25e',
    mint = '#88ffea';
  function arrow(y, ink) {
    c.beginPath();
    c.moveTo(-0.34, y + 0.16);
    c.lineTo(0, y - 0.1);
    c.lineTo(0.34, y + 0.16);
    c.strokeStyle = '#442345';
    c.lineWidth = 0.3;
    c.stroke();
    c.strokeStyle = ink;
    c.lineWidth = 0.19;
    c.stroke();
  }
  if (lane.level === 2) {
    arrow(0.01, amber);
    arrow(-0.33, mint);
  } else arrow(lane.left ? -0.2 : -0.03, lane.left ? mint : amber);
  if (lane.left)
    for (let j = -1; j <= 1; j++) {
      box(c, j * 0.35 - 0.13, 0.34, 0.26, 0.19, 0.08, j + 1 < lane.left ? mint : '#34294a');
    }
  c.restore();
}
function lamps(c, x, y, w, h, i, boosted, { labels, symbols, colors }) {
  if (boosted?.level) return powered(c, w, h, i, boosted);
  const fs = Math.min(w / (labels[i].length + (boosted ? 3.5 : 1.69)), Math.max(10, Math.min(18, h * 0.688)));
  const mid = y + h * 0.5;
  c.font = '850 ' + fs + 'px ' + typeface;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const text = labels[i] + (boosted ? ' ↑' : ''),
    width = Math.min(c.measureText(text).width, w - fs * 1.6);
  const cx = x + w * 0.5 + fs * 0.59;
  stamp(c, cx - width * 0.5 - fs * 0.75, mid, fs * 1.01, symbols[i], colors[i], 2.25);
  c.fillStyle = boosted ? '#ffe36f' : '#fff7eb';
  c.fillText(text, cx, mid + 0.2, width + 0.8);
}
// The long bar on the dashboard is cumulative. On the machine, crossing
// a grade first fills the old bar, then lights just the surplus. The actual
// awarded total and final grade stay visible for this entire transition.
const boundaries = [0, 20, 40, 60, 80, 110, 150];
export function rankFill(score) {
  if (score >= 150) return 1;
  for (let j = 1; j < boundaries.length; j++) {
    const to = boundaries[j],
      from = boundaries[j - 1];
    if (score < to) return clamp01((score - from) / (to - from));
  }
  return 0;
}
export function meterFrame(value, delta, elapsed) {
  const start = Math.max(0, value - delta);
  const a = rankFill(start),
    b = rankFill(value);
  if (elapsed >= 410 || delta <= 0) return b;
  const ease = (p) => 1 - (1 - clamp01(p)) ** 3;
  if (rankFor(start) === rankFor(value)) return a + (b - a) * ease(elapsed / 255);
  if (value >= 150 || elapsed < 194) return a + (1 - a) * ease(elapsed / 162);
  return b * ease((elapsed - 194) / 216);
}
function gauge(c, x, y, w, h, v, i, ranked, { colors }, delta, elapsed) {
  const rank = rankFor(v),
    before = rankFor(Math.max(0, v - delta)),
    hue = rankColors[rank],
    mid = y + h * 0.36;
  const upgraded = ranked && delta > 0 && before !== rank;
  const fs = Math.min(20, w * 0.165, h * 0.57);
  const left = x + w * 0.058,
    right = x + w * 0.932;
  c.font = '900 ' + fs + 'px ' + typeface;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = ranked ? '#ffdf77' : '#fff8ee';
  const text = String(v);
  c.fillText(text, left, mid);
  const earned = left + c.measureText(text).width;
  const width = fs * (upgraded ? 2.63 : 1.57);
  const x0 = right - width;
  const pulse = upgraded ? Math.sin(Math.PI * clamp01(elapsed / 448)) : 0;
  box(
    c,
    x0,
    mid - fs * 0.47,
    width,
    fs * 0.94,
    fs * 0.27,
    ranked ? vertical(c, y, fs, '#fff9bb', '#ffda68', '#ffbd46') : '#090f36',
    ranked ? '#fff1b2' : hue,
    ranked ? 1.45 : 0.83,
  );
  c.textAlign = 'center';
  if (upgraded) {
    c.fillStyle = '#693837';
    c.font = '800 ' + fs * 0.68 + 'px Arial';
    c.fillText(before, x0 + fs * 0.47, mid + 0.4);
    const x1 = x0 + fs * 1.15,
      dy = fs * 0.06;
    line(c, x1 - 1 * dy, mid + 3 * dy, x1 + 3 * dy, mid - 2 * dy, '#813520', Math.max(1, fs * 0.084));
    line(c, x1 - 1 * dy, mid - 2 * dy, x1 + 3 * dy, mid - 2 * dy, '#813520', Math.max(1, fs * 0.084));
    line(c, x1 + 3 * dy, mid - 2 * dy, x1 + 3 * dy, mid + 2 * dy, '#813520', Math.max(1, fs * 0.084));
    glint(c, right, mid - fs * 0.28, pulse * fs * 0.85);
  }
  c.fillStyle = ranked ? ink : hue;
  c.font = '900 ' + fs * (0.81 + pulse * 0.095) + 'px Arial';
  c.fillText(rank, right - (upgraded ? fs * 0.56 : width / 2), mid + 0.5);
  if (!upgraded && delta >= 10) {
    const gap = x0 - earned - 4;
    if (gap >= 19) {
      const rainbow = delta >= 15;
      const latinSize = Math.min(14, gap / (rainbow ? 5.2 : 3.1), fs * 0.72);
      const brief = latinSize < 10;
      c.font = '900 ' + (brief ? Math.min(13, fs * 0.83) : latinSize) + 'px ' + typeface;
      c.fillStyle = rainbow
        ? linear(c, earned, mid, x0, mid, '#ffacde', '#ffd8a3', '#93f7ff', '#ffc5fb')
        : '#ffe47b';
      c.fillText(brief ? (rainbow ? '虹' : '金') : rainbow ? 'RAINBOW' : 'GOLD', (earned + x0) / 2, mid + 0.5, gap);
    }
  }
  const y2 = y + h * 0.733,
    weight = Math.max(2, h * 0.13),
    full = right - left;
  box(c, left, y2, full, weight, weight * 0.5, '#090e34');
  if (v <= 0) return;
  const span = full * meterFrame(v, delta, elapsed);
  if (span > 0.01) {
    box(c, left, y2, span, weight, Math.min(span, weight) * 0.5, linear(c, left, y2, right, y2, colors[i], cream));
    if (elapsed < 425)
      glint(c, left + span, y2 + weight * 0.5, (1 - elapsed / 425) * Math.min(fs * 0.58, weight * 2.4));
  }
  if (pulse > 0) {
    c.globalAlpha = pulse * 0.42;
    box(c, left, y2, full, weight, weight * 0.5, cream);
    c.globalAlpha = 1;
  }
}
function paintLetter(c, i, p, w, h, hit, rolling, { letters }) {
  const f = Math.min(h * 0.84, w * 0.69);
  c.clearRect(0, 0, w, h);
  c.fillStyle = hit
    ? vertical(c, 0, h, '#d87616', '#ffdb61', '#fff4a4', '#ee951e')
    : vertical(c, 0, h, '#110e33', '#303566', '#414382', '#1f2455', '#130e3f');
  c.fillRect(0, 0, w, h);
  c.font = 'italic 1000 ' + f + 'px Arial,sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const base = Math.floor(p);
  for (let k = base - 1; k <= base + 1; k++) {
    const a = (p - k) * 1.39;
    if (Math.abs(a) > Math.PI / 2) continue;
    const y = h * 0.53 + Math.sin(a) * h * 0.95;
    c.save();
    c.translate(w * 0.475, y);
    c.scale(1, Math.cos(a));
    if (k % 2 !== 0) {
      fitText(c, letters[i], 0, 1, w * 0.8, '#992042', '#871343', f * 0.095);
      fitText(c, letters[i], 0, -0.6, w * 0.8, '#d61748', '#fffbc2', f * 0.044);
    } else {
      // An unlit window must never read as a hit.
      stamp(c, 0, 0, f * 0.65, 'star', rolling ? '#6876aa' : '#798cc7', 2.1);
    }
    c.restore();
  }
  c.fillStyle = vertical(c, 0, h, '#08052262', '#19234100', '#fff6b20b', '#fff4b800', '#1015385c');
  c.fillRect(0, 0, w, h);
}
// A shared reference point for every reel face, keyboard hint and shooting star.
export function reelGeometry(W, H) {
  const gap = Math.max(4, Math.min(W * 0.017, 12)),
    split = Math.max(4, H * 0.022);
  const w = (W - gap * 2) / 3,
    h = (H - split) / 2,
    edge = Math.max(2.3, w * 0.028),
    bevel = Math.min(14, w * 0.084);
  const gaugeH = Math.max(17, Math.min(h * 0.224, 42)),
    labelH = Math.max(15, Math.min(h * 0.188, 35));

  const badgeR = Math.max(5, Math.min(11.6, h * 0.067, w * 0.082));
  return {
    gap,
    split,
    w,
    h,
    edge,
    bevel,
    gaugeH,
    labelH,
    badgeR,
    badgeX: w - badgeR * 0.87 - edge,
    badgeY: labelH + badgeR * 0.26,
  };
}
const lifeSkin = { symbols, colors, labels, letters };
export function createReels({ canvas, rail, clock, state, reduced, hints = false, skin = lifeSkin }) {
  const { letters } = skin;
  let view = null,
    atlas = null,
    pulse = 0,
    lastView = '',
    settle = 0;
  const frames = Array(6).fill(null);
  const previous = new Float64Array(6);
  let lastPaint = -Infinity;
  const hits = Array(6).fill(-1e5);
  let emblems = null;
  // A small amount of slack in the spring before the clutch engages.
  // Keep it visual so it can never alter the integer target or draw.
  let load = 0,
    released = 0,
    winding = 0;
  function wind(fraction) {
    if (reduced || load === fraction) return;
    load = fraction;
    released = 0;
    if (!winding)
      winding = clock.requestAnimationFrame(() => {
        winding = 0;
        if (state().phase === 'ready') draw();
      });
  }
  function engage(origins) {
    emblems = origins.map((n) => Math.round(n));
    if (load) released = clock.performance.now();
  }
  const positions = Array(5).fill(0),
    slots = letters.map((letter) => {
      const t = document.createElement('span'),
        canvas = document.createElement('canvas');
      t.className = 'fslot';
      t.setAttribute('aria-label', letter + ' リール');
      t.append(canvas);
      rail.append(t);
      return { t, canvas, hit: false, rolling: false };
    });
  function paintFever(i) {
    const s = slots[i];
    if (!s.view) return;
    const { w, h, c } = s.view;
    paintLetter(c, i, positions[i], w, h, s.hit, s.rolling, skin);
  }
  function setFeverSlot(i, value, rolling = false) {
    const { t } = slots[i];
    if (!rolling) positions[i] = value ? 1 : 0;
    slots[i].hit = !!value && !rolling;
    slots[i].rolling = rolling;
    t.classList.toggle('hit', slots[i].hit);
    t.classList.toggle('rolling', rolling);
    t.setAttribute('aria-label', letters[i] + ' ' + (rolling ? '回転中' : value ? '点灯' : '消灯'));
    paintFever(i);
  }
  function resize() {
    view = fit(canvas);
    if (!view) return;
    view.geometry = reelGeometry(view.w, view.h);
    const key = [canvas.width, canvas.height, view.d, view.w, view.h].join('/');
    if (lastView !== key) {
      lastView = key;
      frames.fill(null);
      atlas = null;
    }
    for (const s of slots) s.view = fit(s.canvas);
    draw();
    if (!pulse && state().phase === 'result' && clock.performance.now() < settle)
      pulse = clock.requestAnimationFrame(redraw);
    for (let i = 0; i < 5; i++) paintFever(i);
  }
  function draw() {
    if (!view) return;
    const { c, w: W, h: H, d } = view;
    const { gap, split, w, h, edge, bevel, gaugeH, labelH, badgeR, badgeX, badgeY } = view.geometry;
    const slotH = h - gaugeH - labelH - edge,
      slotW = w - 2 * edge;
    if (slotH < 4 || slotW < 12) return;
    atlas ||= symbolSheet(slotW, slotH, d, skin);
    const { stats, pending, locked, positions, spot, boosted, rankUps, phase } = state(),
      now = clock.performance.now();
    const tension =
      load && phase === 'spin' ? load * clamp01(1 - (now - released) / 142) ** 2 : phase === 'ready' ? load : 0;
    const ms = now - lastPaint;
    lastPaint = phase === 'spin' ? now : -Infinity;
    c.clearRect(0, 0, W, H);
    function surround(c, i, tier, focus, n, age) {
      const rim = vertical(c, 0, h, '#ffedaa', '#e9a738', '#703821', '#da9248', '#ffdc73');
      const border =
        tier === 4 ? linear(c, 0, 0, w, h, ...spectrum) : tier === 3 ? '#ffdc56' : focus ? '#fffef3' : rim;
      box(
        c,
        1.5,
        1.5,
        w - 3,
        h - 3,
        bevel,
        vertical(
          c,
          0,
          h,
          boosted[i]?.level === 2 ? '#853751' : boosted[i] ? '#72401a' : '#2e3d84',
          '#101339',
          rankUps[i] ? '#4a2b57' : '#1f2858',
        ),
        border,
        tier >= 3 ? 3 : 1.7,
      );
      lamps(c, 0, 1, w, labelH, i, boosted[i], skin);
      gauge(c, 0, h - gaugeH - 1, w, gaugeH, stats[i], i, rankUps[i], skin, n, age);
    }
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) * (w + gap),
        y = Math.floor(i / 3) * (h + split);
      const focus = i === spot,
        hit = locked[i],
        n = hit ? pending?.[i] || 0 : 0,
        tier = grade(n);
      const age = !reduced && hit ? Math.max(0, now - hits[i]) : Infinity;
      const flash = clamp01(1 - age / 218);
      c.save();
      c.translate(x, y);
      // Short spring after the detent. The strip always settles exactly on its integer.
      const bump = Math.sin((1 - flash) * Math.PI * 2) * flash * (tier >= 3 ? 0.035 : 0.02);
      if (bump) {
        c.translate(w / 2, h / 2);
        c.scale(1 - bump, 1 + bump);
        c.translate(-w / 2, -h / 2);
      }
      if (!hit && phase === 'spin' && !focus) {
        // While a drum is running its label, rim and growth meter never
        // change. Discard the cache as soon as the committed total lands.
        let body = frames[i];
        if (!body) {
          body = frames[i] = document.createElement('canvas');
          body.width = Math.ceil(w * d);
          body.height = Math.ceil(h * d);
          const plate = body.getContext('2d');
          plate.scale(body.width / w, body.height / h);
          surround(plate, i, tier, focus, n, age);
        }
        c.drawImage(body, 0, 0, w, h);
      } else {
        frames[i] = null;
        surround(c, i, tier, focus, n, age);
      }
      const travel = tension * (0.163 - 0.006 * i);
      if (phase === 'ready' && travel) {
        strip(c, () => atlas(-i - 1), edge, labelH + 1, slotW, slotH, -travel, 0, i);
      } else if (phase === 'ready' || (phase === 'spin' && reduced && !hit)) {
        c.save();
        box(c, edge, labelH + 1, slotW, slotH, 6, ink);
        c.clip();
        c.drawImage(atlas(-i - 1), edge, labelH + 1, slotW, slotH);
        c.restore();
      } else
        strip(
          c,
          atlas,
          edge,
          labelH + 1,
          slotW,
          slotH,
          positions[i] - (hit ? 0 : travel),
          hit ? null : emblems?.[i],
          i,
          hit || reduced ? 0 : shutter(positions[i] - previous[i], ms),
        );
      previous[i] = positions[i];
      const s = labelH + slotH / 2;
      path(c, 'M0 ' + (s - 5) + 'l7 5-7 5Z', cream, '#84411b', 1);
      path(c, 'M' + w + ' ' + (s - 5) + 'l-7 5 7 5Z', cream, '#84411b', 1);
      if (hints && phase === 'spin' && !hit && badgeR >= 6.2) {
        c.save();
        box(
          c,
          badgeX - badgeR,
          badgeY - badgeR,
          badgeR * 2,
          badgeR * 2,
          badgeR * 0.52,
          '#181c4a',
          skin.colors[i],
          1.1,
        );
        c.font = '900 ' + Math.min(15, badgeR * 1.52) + 'px Arial';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#fffad8';
        c.fillText(String(i + 1), badgeX, badgeY + 0.5);
        c.restore();
      }
      if (spot >= 0 && !focus) box(c, 0, 0, w, h, bevel, '#0a08295e');
      if (flash) {
        c.globalAlpha = flash * 0.42;
        box(c, 0.5, 0.5, w - 1, h - 1, bevel, tier >= 3 ? '#ffed88' : '#fdf9ef');
      }
      if (tier >= 3) glint(c, w - 8, 9, 7 + flash * 8);
      c.restore();
    }
  }
  function stop(i) {
    hits[i] = clock.performance.now();
    if (reduced) return;
    settle = hits[i] + 460;
  }
  function redraw(now) {
    pulse = 0;
    const { phase } = state();
    if (phase === 'result') draw();
    if (phase === 'result' && now < settle) pulse = clock.requestAnimationFrame(redraw);
  }
  function reset() {
    emblems = null;
    lastPaint = -Infinity;
    clock.cancelAnimationFrame(winding);
    winding = load = released = settle = 0;
    hits.fill(-1e5);
    frames.fill(null);
    clock.cancelAnimationFrame(pulse);
    pulse = 0;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(rail);
  return { draw, resize, stop, reset, engage, wind, paintFever, setFeverSlot, feverDrums: positions };
}
