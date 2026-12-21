// The exam desk has three visually distinct states: sealed, rolling and graded.
// Rate changes affect only the clock, never the exam digits or the grade bands.
import { box, orb, line, linear, vertical, glint, gemStar, TAU } from './paint.js';

const { min, max, abs, round, sin, cos, PI } = Math;
const clamp = (t) => min(1, max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);
const dark = '#100f34';
const brass = '#ffe085';
const gradeColors = [
  ['#3d3989', '#7666c5', '#d5cdff'],
  ['#126046', '#1ca87e', '#a6ffe1'],
  ['#12437f', '#2e8be6', '#adedff'],
  ['#873311', '#ea872c', '#ffec82'],
  ['#762c95', '#db68bc', '#fff4ad'],
];
export function examFrameGrade(done, v) {
  return !done ? 0 : v >= 95 ? 4 : v >= 85 ? 3 : v >= 70 ? 2 : v >= 50 ? 1 : 0;
}
// All three displays depend exclusively on the marks already released.
export function standing(line, sum, left) {
  const gap = line - sum;
  if (!left) return { text: '合否判定中…', gap, tense: false };
  if (gap <= 0) return { text: '合格ライン到達！', gap, tense: false };
  const tense = left === 1 && gap <= 100;
  return { text: tense ? 'あと ' + gap + ' 点で合格' : '残り ' + left + ' 科目', gap, tense };
}
export function verdict(line, sum) {
  const diff = sum - line;
  return diff === 0
    ? 'ぴったり合格！'
    : diff > 0
      ? '合格！'
      : diff >= -15
        ? 'あと' + -diff + '点 · 不合格'
        : '不合格';
}

// Decelerate over the last part of each reel. Everything before the brake is
// the same for every possible score, including a score of zero or a full mark.
export function markFrame(now, due, value, column, still = false, length = 101) {
  const remaining = due - now;
  if (remaining <= 0) {
    const age = -remaining;
    return {
      kind: 'done',
      value,
      position: length * 2 + value,
      blur: 0,
      rush: 0,
      hit: still ? 0 : 1 - clamp(age / 475),
    };
  }
  if (still) return null;
  const brake = min(665, due * 0.76);
  const u = clamp(remaining / brake);
  const blur = smooth(clamp((u - 0.15) / 0.68));
  const distance = 7.7 * u * u + 0.67 * u;
  const rush = now * 0.00382 + column * 0.151;
  return { kind: 'moving', position: blur >= 1 ? null : length * 2 + value - distance, blur, rush, hit: 0 };
}
function bitmap(w, h, paint) {
  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  paint(b.getContext('2d'), w, h);
  return b;
}
const glyphs = new Map();
function glyph(digit) {
  if (!glyphs.has(digit))
    glyphs.set(
      digit,
      bitmap(126, 155, (c, w, h) => {
        c.font = 'italic 800 143px Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.lineJoin = 'round';
        const m = c.measureText(digit);
        const x = w / 2 + ((m.actualBoundingBoxLeft || 0) - (m.actualBoundingBoxRight || 0)) / 2;
        const y = h / 2 + ((m.actualBoundingBoxAscent || 103) - (m.actualBoundingBoxDescent || 0)) / 2;
        c.lineWidth = 17;
        c.strokeStyle = dark;
        c.strokeText(digit, x, y + 5);
        c.strokeText(digit, x, y);
        c.lineWidth = digit === '?' ? 5 : 3;
        c.strokeStyle = '#ffffff';
        c.strokeText(digit, x, y);
        c.fillStyle = vertical(c, 20, 118, '#fffdea', '#ffda73', '#f89132');
        if (digit !== '?') c.fillStyle = vertical(c, 20, 118, '#fffdf5', '#fffde6', '#cae8ff', '#ffffff');
        c.fillText(digit, x, y);
      }),
    );
  return glyphs.get(digit);
}
function number(c, value, x, y, w, h) {
  const letters = String(value),
    advance = 95;
  const s = min(w / (126 + (letters.length - 1) * advance), h / 155);
  for (let i = 0; i < letters.length; i++) {
    const mid = x + (i - (letters.length - 1) / 2) * s * advance;
    c.drawImage(glyph(letters[i]), mid - s * 63, y - s * 77.5, 126 * s, 155 * s);
  }
}
function sleeve(c, w, h) {
  // Soft highlights of passing numerals, in a small looping vertical texture.
  c.fillStyle = linear(c, 0, 0, w, 0, '#182557', '#3373a9', '#75bdda', '#2a659e', '#132256');
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 17; i++) {
    const x = w * (0.07 + 0.86 * ((i * 0.618) % 1)),
      wide = w * (0.03 + 0.052 * (i % 4));
    const cy = h * ((i * 0.278) % 1),
      r = h * (0.074 + (i % 3) * 0.087);
    for (let j = -1; j <= 1; j++) {
      const y = cy - r + j * h;
      c.fillStyle = vertical(c, y, r * 2, '#ffedb900', i % 4 ? '#e0fbff64' : '#ffe18750', '#ffedb900');
      c.fillRect(x - wide * 0.5, y, wide, r * 2);
    }
  }
}
let blurTexture;
function stillFace(c, w, h) {
  const s = min(w, h),
    r = s * 0.406;
  c.fillStyle = vertical(c, 0, h, '#1d275a', '#485699', '#2e367c', '#4a4b92', '#141739');
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w * 0.5, h * 0.5);
  for (let i = 0; i < 24; i++) {
    c.rotate(TAU / 24);
    line(c, 0, r * 0.9, 0, max(w, h), i % 2 ? '#f7ecfe11' : '#1d173419', r * 0.143);
  }
  orb(c, 0, 0, r, vertical(c, -r, 2 * r, '#fff8b6', '#bd7f49', '#ffde79'), dark, r * 0.078);
  orb(c, 0, 0, r * 0.897, vertical(c, -r, 2 * r, '#393871', '#182053', '#4f56a1'), dark, r * 0.057);
  orb(c, 0, 0, r * 0.785, null, '#96ccff6b', r * 0.036);
  number(c, '?', 0, 0, r * 1.2, r * 1.69);
  glint(c, -0.7 * r, -0.66 * r, 0.25 * r);
  glint(c, 0.78 * r, 0.59 * r, 0.19 * r);
  if (w > h * 1.73)
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const x = side * (w * 0.24 + s * 0.08 * Math.abs(i));
        if (i) glint(c, x, i * s * 0.21, s * 0.067, brass);
        else gemStar(c, x, 0, s * 0.118);
      }
    }
  if (h > w * 1.58)
    for (const side of [-1, 1]) {
      gemStar(c, 0, side * h * 0.31, s * 0.092, '#fff8e3', '#ffd768', '#ac521c');
      for (const d of [-1, 1]) orb(c, s * 0.185 * d, side * h * 0.31, s * 0.026, '#ffe598');
    }
  c.restore();
}

function band(c, w, h, kind, index, award) {
  const [deep, body, edge] = award ? gradeColors[kind] : ['#1e376c', '#6689b8', '#ace8ff'];
  const ink = vertical(c, 0, h, deep, body, deep);
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  if (award) {
    if (kind === 4) {
      c.fillStyle = linear(
        c,
        0,
        0,
        w * 0.69,
        h,
        '#ff9ac4af',
        '#ffdf58aa',
        '#65ffc4aa',
        '#9ddcffaa',
        '#815eeaaa',
        '#ffc1c3bb',
      );
      c.fillRect(0, 0, w, h);
    }
    const s = min(w, h);
    c.save();
    c.translate(w * 0.5, h * 0.5);
    for (let i = 0; i < 18; i++) {
      c.rotate(TAU / 18);
      c.beginPath();
      c.moveTo(-s * 0.015, 0);
      c.lineTo(-s * 0.13, h + w);
      c.lineTo(s * 0.13, h + w);
      c.lineTo(s * 0.015, 0);
      c.fillStyle = '#ffffff12';
      c.fill();
    }
    if (h > w * 1.5) {
      for (let side of [-1, 1]) {
        const y = side * h * 0.287;
        for (let i = -1; i <= 1; i++) {
          const sz = s * (i ? 0.065 : 0.104);
          const x = s * i * 0.233;
          if (!i || kind >= 2 || index === 100) gemStar(c, x, y, sz, '#fffde4', kind > 1 ? brass : edge, deep);
          else glint(c, x, y, sz, edge);
        }
      }
    }
    c.restore();
  }
  c.fillStyle = linear(c, 0, 0, w, 0, '#04072876', '#effdff19', '#effdff00', '#eeffff07', '#14072880');
  c.fillRect(0, 0, w, h);
  line(c, 0, 0, w, 0, edge, max(h * 0.017, 1.5));
  line(c, 0, h, w, h, dark, max(h * 0.019, 2));
}
function rim(c, w, h) {
  const s = min(w, h);
  const o = max(1.5, s * 0.036);
  c.fillStyle = vertical(c, 0, h, '#020220cb', '#080a3443', '#ffffff05', '#ffffff00', '#06052547', '#030224d0');
  c.fillRect(0, 0, w, h);
  c.fillStyle = linear(
    c,
    0,
    0,
    w,
    h,
    '#ffffff00',
    [0.29, '#ffffff00'],
    [0.31, '#fff7dd18'],
    [0.446, '#ffffff06'],
    [0.46, '#ffffff00'],
    '#ffffff00',
  );
  c.fillRect(0, 0, w, h);
  const metal = vertical(c, 0, h, '#fff1bd', '#d78d4f', '#724028', '#ffd59c', '#b46735', '#6f3f1e', '#ffd477');
  box(c, o * 1.35, o * 1.35, w - o * 2.7, h - o * 2.7, s * 0.079, null, dark, o * 1.22);
  box(c, o * 0.39, o * 0.39, w - o * 0.78, h - o * 0.78, s * 0.11, null, metal, o * 1.18);
  for (const x of [0, w]) {
    c.save();
    c.translate(x, h * 0.5);
    if (x) c.scale(-1, 1);
    c.beginPath();
    c.moveTo(0, -s * 0.084);
    c.lineTo(s * 0.085, 0);
    c.lineTo(0, s * 0.084);
    c.lineWidth = s * 0.021;
    c.strokeStyle = dark;
    c.stroke();
    c.fillStyle = brass;
    c.fill();
    c.restore();
  }
}
const schoolDial = {
  length: 101,
  face: (n) => n,
  grade: (n) => examFrameGrade(true, n),
};
function rotate(c, w, h, frame, dial) {
  const { kind, position: p, rush, blur, value } = frame;
  const awarded = kind === 'done';
  if (blur === 1) c.fillStyle = '#223868';
  else c.fillStyle = dark;
  c.fillRect(0, 0, w, h);
  if (p !== null) {
    const theta = PI / 3.34,
      r = h / (2 * sin(theta * 0.5));
    for (let i = Math.floor(p) - 1; i <= Math.ceil(p) + 1; i++) {
      const a = (p - i) * theta;
      if (abs(a) > theta + 0.0001) continue;
      const y = h * 0.5 + r * sin(a - theta * 0.5),
        end = h * 0.5 + r * sin(a + theta * 0.5),
        height = end - y;
      if (end <= 0.01 || y >= h - 0.01 || height <= 0) continue;
      const digit = ((i % dial.length) + dial.length) % dial.length;
      c.save();
      c.beginPath();
      c.rect(0, y, w, height + 0.55);
      c.clip();
      c.save();
      c.translate(0, y);
      band(c, w, height, awarded ? dial.grade(value) : 0, digit, awarded);
      c.restore();
      const cy = h * 0.5 + r * sin(a),
        squish = max(0.1, cos(a));
      c.translate(w * 0.5, cy);
      c.scale(1, squish);
      number(c, dial.face(digit), 0, 0, w * 0.95, h * 0.784);
      c.restore();
    }
  }
  if (blur > 0) {
    const texture = (blurTexture ??= bitmap(96, 176, sleeve));
    const t = (rush % 1) * h;
    c.globalAlpha = blur;
    c.drawImage(texture, 0, t - h - 0.5, w, h + 1);
    c.drawImage(texture, 0, t, w, h + 1);
    c.globalAlpha = 1;
  }
}
function impact(c, w, h, frame, dial) {
  const t = 1 - frame.hit,
    s = min(w, h);
  const tier = dial.grade(frame.value),
    edge = gradeColors[tier][2];
  const y = h * (0.19 + 0.69 * t);
  c.save();
  c.globalAlpha = frame.hit * (tier >= 2 ? 0.83 : 0.45);
  c.fillStyle = linear(c, 0, y - s * 0.37, s * 0.167, y + s * 0.37, '#fff9d300', edge + '9f', '#fff9d300');
  c.fillRect(0, 0, w, h);
  if (tier >= 2) {
    for (let i = 0; i < 7; i++) {
      const theta = TAU * (i / 7 + 0.04);
      const x = w * 0.5 + s * (0.27 + t * 0.34) * cos(theta);
      const dy = h * 0.5 + h * (0.11 + t * 0.36) * sin(theta);
      glint(c, x, dy, s * (0.094 + 0.036 * sin(t * PI + i)), i % 2 ? brass : '#fff');
    }
  }
  c.restore();
}
// Each dial owns its bevel only while its exam is on screen. The shared
// cache contains ten digits, a plus and a question mark at a fixed size.
export function markingDial(canvas, dial = schoolDial) {
  const c = canvas.getContext('2d', { alpha: false });
  let coating = null,
    frame = null;
  function draw(next) {
    frame = next;
    if (!coating) return;
    const { width: w, height: h } = coating;
    if (!frame) stillFace(c, w, h);
    else {
      rotate(c, w, h, frame, dial);
      if (frame.hit) impact(c, w, h, frame, dial);
    }
    c.drawImage(coating, 0, 0);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const d = min(devicePixelRatio || 1, 2, Math.sqrt(229000 / (w * h)));
    const W = round(w * d),
      H = round(h * d);
    if (coating && W === canvas.width && H === canvas.height) return;
    canvas.width = W;
    canvas.height = H;
    coating = bitmap(W, H, rim);
    draw(frame);
  }
  return { resize, draw };
}
