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
  return face;
}
function strip(c, texture, x, y, w, h, pos, emblem, i) {
  c.save();
  const step = Math.PI / 3.37,
    R = h / (2 * Math.sin(step / 2));
  box(c, x, y, w, h, Math.min(6, h * 0.11), ink);
  c.clip();
  const base = Math.floor(pos);
  for (let n = base - 2; n <= base + 2; n++) {
    const a = (pos - n) * step;
    if (Math.abs(a) >= step) continue;
    const t = y + h / 2 + R * Math.sin(a - step / 2),
      b = y + h / 2 + R * Math.sin(a + step / 2);
    if (t >= y + h || b <= y) continue;
    // The icon in the ready state is the very first physical face to roll away.
    const symbol = n === emblem ? -i - 1 : (((n % 20) + 20) % 20) + 1;
    c.drawImage(texture(symbol), x, t, w, b - t + 1);
    line(c, x, b, x + w, b, '#1710368c', 1.3);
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
function lamps(c, x, y, w, h, i, boosted, { labels, symbols, colors }) {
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
function gauge(c, x, y, w, h, v, i, ranked, { colors }) {
  const rank = rankFor(v),
    hue = rankColors[rank],
    mid = y + h * 0.36;
  const fs = Math.min(20, w * 0.165, h * 0.57);
  const left = x + w * 0.058,
    right = x + w * 0.932;
  c.font = '900 ' + fs + 'px ' + typeface;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = ranked ? '#ffdf77' : '#fff8ee';
  c.fillText(String(v), left, mid);
  const bw = fs * 1.57;
  box(
    c,
    right - bw,
    mid - fs * 0.465,
    bw,
    fs * 0.93,
    fs * 0.27,
    ranked ? '#ffe487' : '#090f36',
    hue,
    ranked ? 1.5 : 0.8,
  );
  c.fillStyle = ranked ? ink : hue;
  c.font = '900 ' + fs * 0.81 + 'px Arial';
  c.textAlign = 'center';
  c.fillText(rank, right - bw / 2, mid + 0.6);
  const y2 = y + h * 0.733,
    weight = Math.max(2, h * 0.13),
    full = right - left;
  box(c, left, y2, full, weight, weight * 0.5, '#090e34');
  if (v > 0) {
    const v0 = Math.max(...[0, 20, 40, 60, 80, 110, 150].filter((n) => v >= n)),
      goal = [20, 40, 60, 80, 110, 150].find((n) => n > v);
    const fill = goal ? Math.min(1, (v - v0) / (goal - v0)) : 1;
    const span = Math.max(Math.min(full, fs * 0.28), full * fill);
    box(c, left, y2, span, weight, weight * 0.5, linear(c, left, y2, right, y2, colors[i], cream));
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
  const hits = Array(6).fill(-1e5);
  let emblems = null;
  function engage(origins) {
    emblems = origins.map((n) => Math.round(n));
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
    const key = [canvas.width, canvas.height, view.d].join('/');
    if (lastView !== key) {
      lastView = key;
      atlas = null;
    }
    for (const s of slots) s.view = fit(s.canvas);
    draw();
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
    c.clearRect(0, 0, W, H);
    const rim = vertical(c, 0, h, '#ffedaa', '#e9a738', '#703821', '#da9248', '#ffdc73');
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) * (w + gap),
        y = Math.floor(i / 3) * (h + split);
      const focus = i === spot,
        hit = locked[i],
        n = hit ? pending?.[i] || 0 : 0,
        tier = grade(n);
      const flash = !reduced && hit ? clamp01(1 - (now - hits[i]) / 218) : 0;
      c.save();
      c.translate(x, y);
      // Short spring after the detent. The strip always settles exactly on its integer.
      const bump = Math.sin((1 - flash) * Math.PI * 2) * flash * (tier >= 3 ? 0.035 : 0.02);
      if (bump) {
        c.translate(w / 2, h / 2);
        c.scale(1 - bump, 1 + bump);
        c.translate(-w / 2, -h / 2);
      }
      const border =
        tier === 4 ? linear(c, 0, 0, w, h, ...spectrum) : tier === 3 ? '#ffdc56' : focus ? '#fffef3' : rim;
      box(
        c,
        1.5,
        1.5,
        w - 3,
        h - 3,
        bevel,
        vertical(c, 0, h, boosted[i] ? '#72401a' : '#2e3d84', '#101339', rankUps[i] ? '#4a2b57' : '#1f2858'),
        border,
        tier >= 3 ? 3 : 1.7,
      );
      lamps(c, 0, 1, w, labelH, i, boosted[i], skin);
      if (phase === 'ready' || (phase === 'spin' && reduced && !hit)) {
        c.save();
        box(c, edge, labelH + 1, slotW, slotH, 6, ink);
        c.clip();
        c.drawImage(atlas(-i - 1), edge, labelH + 1, slotW, slotH);
        c.restore();
      } else strip(c, atlas, edge, labelH + 1, slotW, slotH, positions[i], hit ? null : emblems?.[i], i);
      const s = labelH + slotH / 2;
      path(c, 'M0 ' + (s - 5) + 'l7 5-7 5Z', cream, '#84411b', 1);
      path(c, 'M' + w + ' ' + (s - 5) + 'l-7 5 7 5Z', cream, '#84411b', 1);
      gauge(c, 0, h - gaugeH - 1, w, gaugeH, stats[i], i, rankUps[i], skin);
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
    settle = hits[i] + 230;
    if (!pulse) pulse = clock.requestAnimationFrame(redraw);
  }
  function redraw(now) {
    pulse = 0;
    const { phase } = state();
    if (phase === 'result') draw();
    if (phase === 'result' && now < settle) pulse = clock.requestAnimationFrame(redraw);
  }
  function reset() {
    emblems = null;
    hits.fill(-1e5);
    clock.cancelAnimationFrame(pulse);
    pulse = 0;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(rail);
  return { draw, resize, stop, reset, engage, paintFever, setFeverSlot, feverDrums: positions };
}
