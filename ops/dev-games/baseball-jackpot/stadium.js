import {
  box,
  orb,
  path,
  bloom,
  line,
  linear,
  vertical,
  glint,
  dice,
  fitText,
  TAU,
  gemStar,
} from '../life-jackpot/paint.js';
import { hitter, contact, hardball } from './batter.js';
import { title, avg } from './league.js';
const night = '#081735',
  ink = '#050c29',
  ivory = '#fff3d0',
  red = '#fa3647',
  gold = '#ffca5c',
  steel = '#21578c';
const font = '"Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif';
export const place = (s) => (!s ? 2 : s.index < 4 ? 0 : s.index < 9 ? 1 : s.index < 12 ? 2 : s.index < 13 ? 3 : 4);
const skybox = [
  ['#096bb6', '#48c5f4', '#f8f9d0', '#328552', '#49b175'],
  ['#13549c', '#f59178', '#ffcb86', '#1b7558', '#30946d'],
  ['#061346', '#2259a2', '#a398cf', '#15685b', '#32856b'],
  ['#301d68', '#944679', '#ffa458', '#0f735a', '#3f9b6d'],
  ['#060e35', '#214da1', '#4abecc', '#136854', '#218966'],
];
function word(c, x, y, t, size, max, fill = ivory, edge = null, w = 2, fam = font) {
  c.font = '900 ' + size + 'px ' + fam;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  fitText(c, t, x, y, max, fill, edge, w);
}
function lights(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (let j = 0; j < 2; j++) {
    box(c, -31 + j * 57, 2, 6.5, 230, 0, night);
    for (let i = 0; i < 6; i++) line(c, -28, i * 32 + 32 * j, 28, i * 32 + (1 - j) * 32, '#172e4a', 3);
  }
  box(c, -84, -27, 168, 50, 3, night, '#456683', 2);
  bloom(c, 0, 0, 174, '#8cddff', 0.84);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 11; i++) {
      const u = -72 + i * 14.4,
        v = (j - 1) * 14;
      box(c, u - 5.5, v - 5.5, 11, 11, 2, '#efffff');
    }
  bloom(c, 0, 0, 80, '#ffffde', 0.72);
  glint(c, 52, -12, 18, '#ffffff');
  c.restore();
}
function tiers(c, r, n, y, seed) {
  c.fillStyle = '#18355b';
  c.fillRect(-25, y, 1260, n * 9 + 10);
  for (let j = 0; j < n; j++) {
    c.fillStyle = j % 2 ? '#162547' : '#10325c';
    c.fillRect(-25, y + j * 9, 1260, 8);
    for (let i = -3; i < 180; i++) {
      if (i % 21 < 2 || r() < 0.07) continue;
      const a = i * 7 + r() * 3,
        b = y + j * 9 + r() * 4;
      c.fillStyle = [ivory, '#6ca9f9', '#ff556b', '#f4c064', '#a8dcff', '#5674c7', '#99a4d3'][Math.floor(r() * 7)];
      c.fillRect(a, b, 4, 3);
      c.fillStyle = '#f4bc91';
      c.fillRect(a + 0.8, b - 2.5, 2.75, 2.5);
      if (r() < 0.021) bloom(c, a, b, 11, '#e7ffff', 0.7);
    }
  }
  box(c, -10, y - 4, 1230, 9, 1, vertical(c, y - 4, 9, '#e1f3ff', '#688cbb', '#153152'));
  box(c, -10, y + n * 9 - 1, 1230, 15, 2, '#0d2241');
  for (let i = 0; i < 135; i++) box(c, i * 9, y + n * 9 + 2, 6, 3, 0, seed % 2 ? gold : '#57d6fc');
}
// Draw the grandstands, lamps, sky and ads once per venue. The ballpark can
// be panned or cropped without repainting the thousands of spectators.
function park(c, b) {
  const rand = dice(721 + b);
  const [top, mid, horizon, turf, light] = skybox[b];
  box(c, 0, 0, 1200, 700, 0, vertical(c, 0, 351, top, mid, horizon));
  if (b >= 2 && b !== 3) {
    for (let i = 0; i < 182; i++) {
      const x = rand() * 1200,
        y = rand() * 230;
      orb(c, x, y, rand() * 1.3, '#f9feff91');
    }
    orb(c, 870, 90, 22, '#fff2b1');
    bloom(c, 869, 90, 66, '#ffedaa', 0.5);
  } else {
    for (let i = 0; i < 6; i++) {
      const a = rand() * 1200,
        b = rand() * 155 + 40;
      c.save();
      c.globalAlpha = 0.22;
      c.translate(a, b);
      c.scale(3, 0.85);
      for (let j = 0; j < 8; j++) orb(c, j * 13 - 48, rand() * 8, 4 + 26 * Math.sin((j * Math.PI) / 8), '#fff9da');
      c.restore();
    }
  }
  for (let i = 0; i < 55; i++) {
    const k = 14 + rand() * 125,
      x = i * 23;
    box(c, x, 301 - k, 20 + rand() * 26, k, 2, '#1b427a82');
    for (let j = 0; j < k / 11; j++) if (rand() > 0.34) box(c, x + 6, 305 - k + j * 11, 11, 3, 0, '#ffeaad88');
  }
  for (const x of [117, 363, 837, 1083])
    lights(c, x, x === 117 || x === 1083 ? 91 : 157, x === 117 || x === 1083 ? 1 : 0.68);
  for (let i = 0; i < 17; i++) {
    const x = i * 76,
      y = 261 - Math.sin(i * 0.6) * 5;
    line(c, x, 279, x, y - 36, ivory, 2);
    path(c, `M${x} ${y - 36} l26 7 -26 10Z`, i % 2 ? red : gold);
  }
  tiers(c, rand, 7, 269, 0);
  tiers(c, rand, 6, 347, 1);
  box(c, 447, 177, 306, 126, 9, night, '#7390ab', 5);
  box(c, 454, 187, 292, 109, 4, '#07243b', '#266788', 2);
  word(c, 600, 212, '★   ASOBI    PARK   ★', 22, 252, gold, null, 0, 'Georgia');
  for (let i = 0; i < 12; i++) {
    const x = 474 + i * 23;
    line(c, x - 11, 232, x - 11, 289, steel, 1);
    for (let j = 0; j < 3; j++)
      word(
        c,
        x,
        242 + j * 19,
        j === 0 ? '123456789RHE'[i] : i < 9 ? String(i % 4 === j ? j : 0) : ['3', '7', '0'][i - 9],
        14,
        16,
        j === 0 ? gold : '#d3f5ff',
      );
  }
  for (let i = 0; i < 120; i++) orb(c, i * 10, 408, 2.1, '#cff2fe');
  box(c, 0, 414, 1200, 42, 0, vertical(c, 414, 42, '#12648b', '#0b3550'));
  for (let i = 0; i < 8; i++) {
    const x = i * 150;
    line(c, x, 417, x, 455, night, 2);
    word(
      c,
      x + 75,
      435,
      ['JACKPOT', '★  STARS  ★', 'ASOBI', 'HOME RUN'][i % 4],
      17,
      124,
      i % 2 ? '#bcddf2' : gold,
      null,
      0,
      'Georgia',
    );
  }
  box(c, 0, 414, 1200, 4, 0, '#ffe4a0');
  box(c, 0, 456, 1200, 250, 0, vertical(c, 456, 246, turf, light, turf));
  c.fillStyle = '#c0f8a31e';
  for (let i = -3; i < 10; i++) path(c, `M${i * 157} 456h67l116 250h-112Z`, '#ebffbb1b');
}
let cached,
  venue = -1;
function ground(b) {
  if (!cached) {
    cached = document.createElement('canvas');
    cached.width = 1800;
    cached.height = 1050;
  }
  if (b !== venue) {
    venue = b;
    const c = cached.getContext('2d');
    c.setTransform(1.5, 0, 0, 1.5, 0, 0);
    park(c, b);
  }
  return cached;
}
export function sky({ c, w, h }, s) {
  const k = Math.max(w / 1200, h / 700);
  c.drawImage(ground(place(s)), (w - 1200 * k) / 2, (h - 700 * k) / 2, 1200 * k, 700 * k);
  box(c, 0, 0, w, h, 0, vertical(c, 0, h, night + '42', '#132e580d', '#0817325a', '#01082296'));
  if (s) box(c, 0, 0, w, h, 0, '#0b194456');
}
function fireworks(c, x, y, k, t, seed) {
  if (t <= 0 || t >= 1) return;
  const r = dice(seed);
  c.save();
  c.translate(x, y);
  const col = seed % 2 ? '#ffbf59' : '#94eaff';
  bloom(c, 0, 0, k * (0.22 + t), col, 0.48 * (1 - t));
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * TAU,
      rt = (0.48 + r() * 0.6) * k;
    const pos = (p) => [
      Math.cos(a) * rt * (1 - (1 - p) ** 2),
      Math.sin(a) * rt * (1 - (1 - p) ** 2) + p * p * k * 0.62,
    ];
    const p = pos(t),
      q = pos(Math.max(0, t - 0.14));
    c.globalAlpha = 1 - t ** 1.65;
    line(c, ...q, ...p, i % 5 ? col : ivory, 2);
    orb(c, ...p, 2.4, ivory);
  }
  c.restore();
}
function arch(c, txt, y, size, w, fill, stroke, l) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `1000 ${size}px Georgia,serif`;
  for (let i = 0; i < txt.length; i++) {
    const x = i - (txt.length - 1) / 2,
      t = x / ((txt.length - 1) / 2);
    c.save();
    c.translate((w * x) / txt.length, y + 27 * t * t);
    c.rotate(t * 0.135);
    fitText(c, txt[i], 0, 0, w / txt.length - 3, fill, stroke, l);
    c.restore();
  }
}
export function logo(canvas) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 1040, 596);
  c.save();
  c.translate(520, 11);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.shadowColor = '#04091f99';
  c.shadowBlur = 27;
  c.shadowOffsetY = 20;
  const crest = 'M-454 147Q0 34 454 147L434 302Q258 534 0 568Q-258 534 -434 302Z';
  path(c, crest, night, night, 31);
  c.shadowColor = 'transparent';
  path(c, crest, vertical(c, 79, 498, '#3060a3', '#0c2144', ink), gold, 14);
  path(c, crest, null, ivory, 6);
  path(c, 'M-344 344Q-188 508 0 539Q188 508 344 344Z', red, ivory, 4);
  path(c, 'M-251 374Q-114 493 0 518Q114 493 251 374Z', night);
  for (let j = 0; j < 2; j++) {
    c.save();
    c.scale(j ? -1 : 1, 1);
    path(c, 'M-89 94Q-236 76 -373 99L-301 118L-140 138Z', red, night, 8);
    path(c, 'M-89 94Q-236 76 -373 99L-301 118L-140 138Z', red, ivory, 4);
    path(c, 'M-360 332L-495 308L-455 396L-493 456L-285 449L-285 387Z', '#a31134', night, 14);
    path(c, 'M-360 332L-495 308L-455 396L-493 456L-285 449L-285 387Z', null, gold, 5);
    c.restore();
  }
  hardball(c, 0, 121, 107, -0.44);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) gemStar(c, (j ? 1 : -1) * (164 + 65 * i), 82 + i * 8, 36 - i * 8);
  path(
    c,
    'M-397 311Q0 258 397 311L380 428Q0 395 -380 428Z',
    vertical(c, 292, 136, '#ff6d4c', red, '#b7122d'),
    night,
    20,
  );
  path(c, 'M-397 311Q0 258 397 311L380 428Q0 395 -380 428Z', null, gold, 6);
  for (const [dy, col, w] of [
    [12, night, 28],
    [6, red, 17],
    [0, night, 14],
    [0, ivory, 3],
  ])
    arch(c, 'BASEBALL', 229 + dy, 159, 875, dy === 0 ? ivory : col, col, w);
  c.save();
  c.transform(1, 0, -0.125, 1, 40, 0);
  word(c, 0, 366, 'J A C K P O T', 95, 678, night, night, 9, 'Georgia');
  word(c, 0, 359, 'J A C K P O T', 95, 678, ivory, gold, 2, 'Georgia');
  c.restore();
  gemStar(c, 0, 473, 38);
  for (let j = 0; j < 2; j++) gemStar(c, j ? -79 : 79, 466, 20);
  glint(c, -370, 182, 34);
  glint(c, 327, 315, 43);
  glint(c, -200, 416, 26);
  c.restore();
}
export function vista(canvas, s) {
  const c = canvas.getContext('2d');
  c.drawImage(ground(place(s)), 0, 0, 1800, 1020, 0, -100, 880, 520);
  fireworks(c, 622, 123, 83, 0.6, 303);
  fireworks(c, 751, 145, 62, 0.47, 224);
  mound(c, 381, 313, 1.6);
  hitter(c, 366, 216, 0.77, 0.345);
}
function mound(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k * 0.255);
  orb(c, 0, 0, 194, '#c47843', '#f5c179', 5);
  path(c, 'M-101 -50H16V50H-101Z', null, '#fff7e0', 4);
  path(c, 'M34 -26L80 -26L80 26L34 26L17 0Z', '#f8ebd7', night, 1);
  c.restore();
}

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => t * t * (3 - 2 * t);
const impact = 0.48,
  release = 0.535;
function wedge(c, x1, y1, x2, y2, s, fill) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const w = Math.sin(a) * s,
    h = Math.cos(a) * s;
  const wedge = new Path2D();
  wedge.moveTo(x1, y1);
  wedge.lineTo(x2 - w, y2 + h);
  wedge.lineTo(x2 + w, y2 - h);
  wedge.closePath();
  path(c, wedge, fill);
}
// The batted ball moves on a concave-down parabola under gravity. The grounder
// hits the dirt once, with reduced vertical speed after the bounce.
export function flight(t, result, hit, edge, base) {
  const q = clamp(t),
    dx = edge - hit.x;
  const x = hit.x + dx * q;
  const drive = result === 'HR' ? 1 : result === 'HIT' ? 0.48 : 0.06;
  const y = hit.y + (base - hit.y) * q - 4 * drive * 170 * q * (1 - q);
  if (result !== 'OUT') return { x, y };
  const bounce = 0.67;
  if (q <= bounce) {
    const p = q / bounce;
    return { x, y: hit.y + (base - hit.y + 16) * p - 57 * p * (1 - p) };
  }
  const p = (q - bounce) / (1 - bounce);
  return { x, y: base + 16 - 16 * p - 68 * p * (1 - p) };
}
function flash(c, x, y, r, p) {
  c.save();
  c.translate(x, y);
  bloom(c, 0, 0, r, '#ff9c50', 0.8);
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18;
    const end = r * (0.29 + p * 0.76) * (i % 2 ? 0.59 : 1);
    wedge(c, Math.cos(a) * end, Math.sin(a) * end, 0, 0, r * 0.091, i % 3 ? ivory : gold);
  }
  c.restore();
}
function scoreDrum(c, p, n, x, y, small) {
  const value = n || 1;
  const spin = clamp(p / impact);
  const v = (60 + value - 1) * (spin + 0.44 * spin * (1 - spin));
  c.save();
  c.translate(x, y);
  if (small) c.scale(0.82, 0.82);
  box(c, -66, -41, 132, 82, 12, night, gold, 4);
  c.save();
  c.beginPath();
  c.rect(-59, -35, 118, 70);
  c.clip();
  box(c, -59, -35, 118, 70, 4, vertical(c, -35, 70, '#db9758', '#fffde9', '#ffe28c'));
  if (!p) word(c, 0, 2, '+ ?', 58, 105, '#b31c30');
  else
    for (let j = Math.floor(v) - 1; j <= Math.ceil(v) + 1; j++) {
      word(c, 0, (j - v) * 74, '+' + ((j % 20) + 1), 53, 105, '#ad1634', null, 0, 'Georgia');
    }
  c.restore();
  c.restore();
}
function take(c, w, h, s, p) {
  const { bonus, outcome } = s.duel;
  const ratio = h / w;
  const sx = ratio < 0.41 ? 0.27 : 0.28,
    scale = Math.min(h / 430, 1.76);
  const x = sx * w,
    y = h * 0.53;
  const tip = contact(),
    px = x + scale * tip.x,
    py = y + scale * tip.y;
  const t = clamp((p - 0.1) / 0.38);
  const move = t < 0.55 ? ease(t / 0.55) * 0.56 : 0.56 + 0.44 * ease((t - 0.55) / 0.45);
  const pose = p < impact ? move : p < release ? 1 : 1 + ease(clamp((p - release) / 0.16));
  const zoom = 1 + 0.12 * ease(clamp((p - 0.18) / 0.29)) + 0.028 * clamp((p - impact) / 0.09);
  c.save();
  c.translate(px, py);
  c.scale(zoom, zoom);
  c.translate(-px, -py);
  mound(c, x, y + scale * 143, scale * 1.21);
  if (p > 0.39 && p < 0.59) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const alpha = clamp((0.59 - p) / 0.08);
    c.globalAlpha = alpha;
    path(
      c,
      'M-170 -85 Q-280 34 -103 57Q90 81 194 -42Q68 53 -99 36Q-272 16 -170 -85Z',
      linear(c, -200, -15, 183, -42, '#ffed8300', '#ffed8394', '#fff9d3'),
    );
    c.restore();
  }
  hitter(c, x, y, scale, pose);
  if (p >= 0.26) {
    const u = clamp((p - 0.26) / 0.22),
      q = clamp((p - release) / 0.168);
    let bx = w * 1.06 * (1 - u) + px * u,
      by = py - 85 * (1 - u) - 66 * u * (1 - u);
    if (q) {
      bx += q * w * 0.61;
      by += q * (outcome === 'HR' ? -h * 0.51 : outcome === 'HIT' ? -h * 0.14 : h * 0.3) - 34 * q * (1 - q);
    }
    const r = Math.max(6, (6 + 8 * u) * scale);
    if (p >= impact && p < 0.615) {
      const cut = clamp((p - impact) / 0.135);
      c.save();
      c.globalAlpha = 1 - cut;
      flash(c, px, py, 128 * scale, 0.37 + 0.87 * cut);
      c.restore();
    }
    if (q || u < 1)
      wedge(
        c,
        bx + (q ? -161 : 154),
        by + (q ? (outcome === 'HR' ? 67 : -12) : -33),
        bx,
        by,
        r,
        linear(c, bx, by, bx + (q ? -155 : 148), by, '#fffceba8', '#ffe47600'),
      );
    bloom(c, bx, by, r * 2.6, '#ffe591', 0.47);
    hardball(c, bx, by, r, u * 21 + q * 13);
  }
  c.restore();
  if (p < 0.62) scoreDrum(c, p, bonus, w - 98, 60, h < 354);
}
function catchBall(c, x, y, k, time, out) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const stride = Math.sin(time * 12) * (1 - time);
  const dip = (1 - ease(clamp(time * 1.18))) * 12;
  const reach = out ? Math.sin(Math.PI * clamp((time - 0.85) / 0.15)) : 0;
  c.save();
  c.translate(28, 24);
  c.scale(1, 0.22);
  orb(c, 0, 0, 39, '#090d2366');
  c.restore();
  // The feet plant before the ball reaches the pocket.
  for (const f of [-1, 1]) {
    const fx = 32 + f * (23 - 19 * stride),
      fy = 19 - Math.max(0, -stride * f) * 19;
    const kx = 23 + f * (13 - 6 * stride);
    for (const [col, l] of [
      [night, 14],
      [ivory, 9],
    ]) {
      line(c, 31, -10 - dip, kx, 1 - dip * 0.4, col, l);
      line(c, kx, 1 - dip * 0.4, fx, fy - 1, col, l - 1);
    }
    line(c, fx, fy - 4, fx - 6, fy + 1, night, 8);
    line(c, fx - 4, fy - 6, fx + 2, fy - 6, red, 3);
  }
  c.translate(0, -dip);
  line(c, 35, -27, 52, -19, night, 11);
  line(c, 35, -27, 52, -19, ivory, 7);
  line(c, 52, -19, 59, -31, '#e9ad7d', 6);
  path(c, 'M11 -8L15 -28Q19 -39 37 -32L41 -9L34 -3Z', red, night, 3);
  line(c, 13, -13, 39, -10, '#a1183c', 4);
  line(c, 27, -28, 30, -18, ivory, 3);
  const mx = dip * 0.5 + reach * 2,
    my = -dip * 0.7;
  line(c, 19, -24, mx, my, night, 13);
  line(c, 19, -24, mx, my, ivory, 9);
  path(c, 'M20 -42Q8 -42 11 -30Q18 -23 25 -31L28 -38Z', '#f5b06f', night, 2);
  orb(c, 20, -44, 12, '#f7b579', night, 3);
  orb(c, 14, -42, 1.8, night);
  path(c, 'M8 -46Q7 -59 21 -59Q36 -58 34 -43L27 -42L23 -47Z', red, night, 3);
  line(c, 2, -46, 23, -46, night, 4);
  c.translate(mx, my);
  path(c, 'M4 10Q-10 11 -9 1L-11 -4L-6 -10Q0 -11 3 -7L7 -12L11 -9L10 3Z', '#c07336', night, 2);
  path(c, 'M-6 -5Q-3 4 5 3Q-1 9 -6 4Z', '#814023');
  c.restore();
}
function landing(c, w, h, s, p) {
  const { outcome } = s.duel;
  const big = outcome === 'HR',
    out = outcome === 'OUT';
  const start = { x: w * 0.07, y: h * 0.9 },
    end = out ? w * 0.68 : w * 0.76,
    base = h * (big ? 0.43 : out ? 0.788 : 0.743);
  const rt = clamp((p - 0.596) / 0.257);
  const point = (t) => flight(t, outcome, start, end, base);
  const k = Math.min(h / 400, 1.92);
  const { x, y } = point(rt);
  c.save();
  c.translate(w * 0.59, h * 0.48);
  const zoom = 1 + 0.22 * ease(rt);
  c.scale(zoom, zoom);
  c.translate(-w * 0.59 - (end - w * 0.59) * 0.3 * ease(rt), -h * 0.48);
  const fx = out ? end : w * (0.65 - 0.098 * rt);
  if (outcome !== 'HR') catchBall(c, fx + 61 * (1 - ease(rt)), base, k, rt, out);
  if (!big) {
    c.save();
    c.translate(x, h * 0.93 + (base + 20 * k - h * 0.93) * rt);
    c.scale(1, 0.23);
    orb(c, 0, 0, 13 - rt * 6, '#07183788');
    c.restore();
  }
  for (let j = 0; j < 32; j++) {
    const a = point(Math.max(0, rt - 0.46 + (0.46 * j) / 32)),
      b = point(Math.max(0, rt - 0.46 + (0.46 * (j + 1)) / 32));
    c.globalAlpha = (j / 32) ** 1.3 * clamp(1 - (p - 0.84) * 7);
    line(c, a.x, a.y, b.x, b.y, big ? gold : ivory, (j + 1) * 0.36);
  }
  c.globalAlpha = 1;
  if (p < 0.88 || big) {
    bloom(c, x, y, 30, '#fff1b8', 0.88);
    hardball(c, x, y, 16 - rt * 9, rt * 9);
  }
  if (p > 0.84 && p < 0.95) {
    c.globalAlpha = clamp(1 - (p - 0.84) * 9);
    flash(c, end, base, 66 * clamp((p - 0.837) * 15), 0.92);
  }
  c.restore();
}
export function field({ c, w: width, h: height }, s, p, reduced) {
  const { outcome } = s.duel;
  if (reduced) p = p < 1 ? 0 : 1;
  const w = 900,
    h = (w * height) / width;
  c.save();
  c.scale(width / w, height / h);
  const bg = ground(place(s));
  // Keep the outfield wall in frame. A brief whip-pan is cut on the
  // outbound ball, where both cameras are moving in the same direction.
  const k = Math.max(w / 1200, h / 700);
  const offX = (w - 1200 * k) * 0.5,
    offY = (h - 700 * k) * 0.73;
  c.drawImage(bg, offX, offY, 1200 * k, 700 * k);
  box(c, 0, 0, w, h, 0, '#07163737');
  if (p < 0.61) take(c, w, h, s, p);
  else landing(c, w, h, s, p);
  if (Math.abs(p - 0.61) < 0.045) {
    c.globalAlpha = (1 - Math.abs(p - 0.61) / 0.045) * 0.86;
    box(c, 0, 0, w, h, 0, '#fff4c3');
    c.globalAlpha = 1;
  }
  if (p > 0.812) {
    const u = clamp((p - 0.812) / 0.16);
    if (outcome !== 'OUT') {
      fireworks(c, w * 0.18, h * 0.32, 136, u * 0.72, 1341);
      fireworks(c, w * 0.87, h * 0.28, 166, Math.max(0, u - 0.21) * 0.9, 6754);
    }
    if (p > 0.85) {
      const f = clamp((p - 0.85) / 0.11);
      c.save();
      c.translate(w * 0.5, h * 0.44);
      c.rotate(-0.059);
      const z = 0.42 + 0.58 * ease(f) + 0.19 * Math.sin(Math.PI * f);
      c.scale(z, z);
      c.globalAlpha = clamp(3 * f);
      const col = outcome === 'OUT' ? steel : '#c31735';
      const title = outcome === 'HR' ? 'HOME RUN!' : outcome === 'HIT' ? 'HIT!' : 'OUT';
      const ww = outcome === 'HR' ? 695 : 400;
      path(c, `M${-ww / 2} -44H${ww / 2}l-30 58 30 48 H${-ww / 2}l26 -59Z`, col, ivory, 4);
      word(c, 0, 5, title, 122, ww - 65, night, night, 17, 'Georgia');
      word(c, 0, -2, title, 122, ww - 65, ivory, gold, 4, 'Georgia');
      c.restore();
    }
  }
  c.restore();
}

// Printable scouting card. The line is the player's recorded season average.
export function card(canvas, s) {
  const { career: c, log } = s;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.clearRect(0, 0, 880, 1080);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const border = linear(ctx, 0, 0, 780, 1090, '#ffedb2', '#b57d41', '#ffefa9', '#efb45a', '#fffab9');
  box(ctx, 6, 6, 868, 1068, 43, ivory, night, 10);
  box(ctx, 21, 21, 838, 1038, 32, night, border, 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(41, 41, 798, 457, 21);
  ctx.clip();
  ctx.drawImage(ground(place(s)), 41, 41, 798, 457);
  box(ctx, 41, 41, 798, 457, 0, linear(ctx, 287, 0, 743, 0, '#09173522', night + 'e8'));
  fireworks(ctx, 294, 182, 133, 0.58, 4385);
  hitter(ctx, 242, 336, 1, 0.44);
  word(ctx, 604, 121, 'S E A S O N   1 6', 26, 332, gold, null, 0, 'Georgia');
  word(ctx, 604, 211, title(c), 59, 399, ivory, ink, 8);
  word(ctx, 604, 275, c.club, 31, 379);
  hardball(ctx, 604, 374, 52, 0.46);
  ctx.restore();
  path(ctx, 'M45 476 Q440 435 835 476L819 561H60Z', red, border, 7);
  word(ctx, 440, 515, 'BASEBALL  JACKPOT', 58, 704, ivory, night, 5, 'Georgia');
  ['通算打率', '安打', '本塁打', '盗塁'].forEach((t, i) => {
    const x = 148 + i * 192;
    word(ctx, x, 617, t, 28, 162, '#b9d8f4');
    word(ctx, x, 682, String([avg(c), c.hits, c.hr, c.sb][i]), 61, 174, ivory, null, 0, 'Georgia');
    if (i) line(ctx, x - 96, 610, x - 96, 693, '#c9d2f04f', 3);
  });
  box(ctx, 57, 746, 766, 139, 12, '#162d56');
  word(ctx, 131, 777, '打率', 25, 120, ivory);
  const records = log.filter((e) => e.rec);
  const pts = records.map((e, j) => [194 + j * 53, 865 - (+e.rec.avg - 0.16) * 426]);
  for (let j = 0; j < pts.length; j++) {
    if (j) line(ctx, ...pts[j - 1], ...pts[j], gold, 5);
    orb(ctx, ...pts[j], 7, ivory, gold, 3);
  }
  word(ctx, 118, 851, '19歳', 24, 90);
  word(ctx, 775, 857, '30', 20, 33);
  const duels = log.filter((e) => e.duel);
  word(ctx, 145, 954, `勝負 ${c.wins}勝`, 28, 150, gold);
  duels.forEach(({ duel: d }, j) => {
    const x = 265 + j * 62;
    const hue = d.outcome === 'HR' ? red : d.outcome === 'HIT' ? steel : '#192e52';
    orb(ctx, x, 953, 27, hue, ivory, 2);
    word(ctx, x, 953, d.outcome === 'HR' ? 'HR' : d.outcome === 'HIT' ? '安' : '失', 20, 43, ivory);
  });
  word(ctx, 440, 1023, '★   ASOBIROOM    •    HALL OF FAME   ★', 19, 695, gold, null, 0, 'Georgia');
  ctx.restore();
}
