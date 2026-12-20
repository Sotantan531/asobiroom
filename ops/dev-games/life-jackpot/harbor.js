// 港の一日。成長に沿って色温度が移る。建物は全て同じ街で、画面と章が変わった時だけ描き直す。
import { TAU, fit, dice, linear, vertical, path, orb, line, box, bloom, glint } from './paint.js';

const day = [
  ['#102966', '#8c73ca', '#ffad98', '#ffddb0', '#685ba4', '#263270', '#111f4d'],
  ['#0e3c87', '#398ed2', '#90e1ef', '#ffeabd', '#539cbe', '#244983', '#13285d'],
  ['#104d91', '#1b93c6', '#83dcbc', '#ffeda1', '#3b95a2', '#226087', '#142c64'],
  ['#1b408f', '#5a80d5', '#ff9db2', '#ffbb75', '#815593', '#3a3d85', '#141c55'],
  ['#101958', '#473eab', '#d55db7', '#ffac70', '#6f4c9f', '#252978', '#101845'],
  ['#060e35', '#253395', '#9259cc', '#ff86a6', '#52369a', '#1d2369', '#0c1138'],
  ['#030d28', '#122865', '#2461a7', '#48c6dc', '#215b8e', '#172568', '#090e33'],
];
function blend(a, b, t) {
  return (
    '#' +
    a
      .slice(1)
      .match(/../g)
      .map((v, i) =>
        Math.round((1 - t) * parseInt(v, 16) + t * parseInt(b.slice(i * 2 + 1, i * 2 + 3), 16))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function palette(k) {
  const num = k < 0 ? 4.48 : k / 2;
  const a = Math.min(5, Math.floor(num));
  return day[a].map((v, i) => blend(v, day[a + 1][i], Math.min(1, num - a)));
}
function sky(c, w, h, rng, k, p, portrait) {
  const horizon = h * 0.76;
  c.fillStyle = vertical(c, 0, horizon, p[0], [0.4, p[1]], [0.77, p[2]], p[3]);
  c.fillRect(0, 0, w, horizon + 2);
  const x = w * (portrait ? 0.855 : 0.868),
    y = h * (k > 0 && k < 9 ? 0.28 : 0.188);
  bloom(c, x, y, h * 0.39, k < 0 || k >= 9 ? '#70a4ff' : '#ffe5b4', 0.48);
  // The colored haze and thin, broken clouds join the skyline to the sky.
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let j = 0; j < 5; j++) {
    c.save();
    c.translate(w * rng(), horizon * (0.3 + rng() * 0.6));
    c.rotate(-0.14);
    c.scale(((0.7 + rng() * 0.6) * w) / h, 0.12 + rng() * 0.17);
    bloom(c, 0, 0, h * 0.65, j % 2 ? '#ff89a2' : '#755bdf', 0.28);
    c.restore();
  }
  c.restore();
  const predawn = k < 0 || k > 6 || k === 0,
    points = Math.floor(((w * h) / 1700) * (predawn ? 1 : 0.18));
  for (let i = 0; i < points; i++) {
    const sx = rng() * w,
      sy = rng() * horizon * 0.91,
      lum = rng();
    c.globalAlpha = 0.26 + lum * 0.67;
    if (lum > 0.95) {
      glint(c, sx, sy, 3 + 3 * rng());
      bloom(c, sx, sy, 11, '#bebaff', 0.7);
    } else orb(c, sx, sy, 0.3 + lum * 0.95, i % 3 ? '#ffefd7' : '#a4deff');
  }
  c.globalAlpha = 1;
  // A crescent at dusk. Use a closed path so the windows of the sky remain visible.
  const moon = k < 0 || k > 8,
    rad = h * (portrait ? 0.036 : 0.05);
  bloom(c, x, y, rad * 2.6, '#ffe7a8', moon ? 0.43 : 0.59);
  c.save();
  c.translate(x, y);
  c.scale(rad, rad);
  c.rotate(-0.32);
  if (moon) {
    c.beginPath();
    c.arc(0, 0, 1, 0.25, Math.PI * 1.48);
    c.bezierCurveTo(-0.65, -0.17, 0.16, 0.58, Math.cos(0.25), Math.sin(0.25));
    c.closePath();
    c.fillStyle = vertical(c, -1, 2, '#fffff1', '#ffe7a4');
    c.fill();
    glint(c, 0.61, -0.56, 0.24);
    glint(c, 1.12, -1, 0.11);
  } else {
    orb(c, 0, 0, 1, vertical(c, -1, 2, '#fffef4', '#fff0ac'));
    orb(c, 0, 0, 1.16, null, '#ffeebb79', 0.024);
  }
  c.restore();
  if (predawn) {
    for (const [a, b, d] of [
      [0.082, 0.29, 0.165],
      [0.608, 0.144, 0.111],
      [0.745, 0.412, 0.1],
      [0.375, 0.29, 0.047],
    ]) {
      const ax = w * a,
        ay = h * b,
        dist = Math.min(h * 0.35, w * d);
      const ray = linear(c, ax, ay, ax + dist, ay - dist * 0.45, '#fffee3', '#eedaff75', '#ffecff00');
      line(c, ax, ay, ax + dist, ay - dist * 0.45, ray, 1.35);
      glint(c, ax, ay, 5);
      bloom(c, ax, ay, 10, '#eef7ff', 0.85);
    }
  }
  for (let a = 0; a < 44; a++) {
    c.save();
    c.translate(rng() * w, horizon * (0.38 + rng() * 0.56));
    c.rotate(-0.062);
    const len = h * (0.018 + 0.29 * rng()),
      q = len * (0.02 + rng() * 0.052);
    c.globalAlpha = 0.05 + 0.17 * rng();
    c.beginPath();
    c.moveTo(-len, 0);
    c.quadraticCurveTo(-0.63 * len, -q * 0.25, -len * 0.46, -q * 0.39);
    c.bezierCurveTo(-0.28 * len, -1.4 * q, 0.31 * len, -q, 0.48 * len, -q * 0.16);
    c.lineTo(len, 0);
    c.fillStyle = vertical(c, -q, q, '#fffbdc', p[2]);
    c.fill();
    line(c, -len * 0.38, 3, len * 0.63, 3, '#fff4ef', 1);
    c.restore();
  }
  // Distant hills with a single snow line.
  for (let layer = 0; layer < 2; layer++) {
    c.beginPath();
    c.moveTo(0, horizon);
    for (let j = 0; j <= 70; j++) {
      const hx = (w * j) / 70,
        hy = horizon - h * (0.085 + Math.sin(j * 0.34 + layer * 3) * 0.025 + rng() * 0.025 - layer * 0.028);
      c.lineTo(hx, hy);
    }
    c.lineTo(w, horizon);
    c.fillStyle = blend(p[4], p[3], 0.52 - layer * 0.25);
    c.fill();
  }
}
function houses(c, w, h, rng, p, layer, lights) {
  const foot = h * 0.766;
  const deep = layer === 2;
  const colors = [blend(p[4], p[3], 0.21), p[4], p[5]];
  const base = colors[layer];
  let x = -5;
  for (let i = 0; x < w; i++) {
    const width = (0.018 + rng() * 0.045) * h * (0.55 + 0.42 * layer),
      n = Math.max(2, Math.floor(width / (2.8 + layer * 1.25)));
    const exposed = (Math.cos((x / w) * TAU * 1.45 + 1.42) + 1) * 0.5;
    const height = h * (0.032 + 0.018 * layer + Math.pow(rng(), 2) * (0.05 + 0.063 * layer) + exposed * 0.072),
      y = foot - height,
      side = width * (0.18 + 0.15 * rng());
    const front = blend(base, p[6], rng() * 0.52),
      rim = blend(base, p[2], 0.35);
    c.fillStyle = vertical(c, y, height, front, deep ? p[6] : base);
    c.fillRect(x, y, width, height + 2);
    c.fillStyle = rim;
    c.fillRect(x + width - side, y, side, height);
    c.fillStyle = front;
    if (rng() > 0.4) {
      c.fillRect(x + width * 0.24, y - height * 0.046, width * 0.48, height * 0.06);
      c.fillRect(x + width * 0.31, y - height * 0.126, 1, height * 0.12);
    }
    const accent = rng() > 0.58 ? '#82fbff' : rng() > 0.6 ? '#ffbbb3' : '#ffe3a1';
    if (layer) {
      line(c, x, y, x + width, y, accent, deep ? 1 : 0.55);
      if (rng() > 0.63) {
        line(c, x + width * 0.04, y, x + width * 0.04, y + height * 0.72, accent, deep ? 1.55 : 0.8);
        if (deep) orb(c, x + width * 0.24, y - height * 0.13, 1.16, '#ff7651');
      }
      const ww = (width - side * 0.7) / n;
      const step = (2.45 + layer * 1.34) * (height > h * 0.22 ? 0.95 : 1.1);
      for (let j = 0; j < n; j++) {
        for (let row = 0; row < height / step - 1; row++) {
          if (rng() > (deep ? 0.53 : 0.37)) continue;
          c.globalAlpha = (0.18 + 0.82 * rng()) * lights;
          c.fillStyle = rng() > 0.78 ? '#ffe5bd' : accent;
          c.fillRect(x + ww * (j + 0.24), y + step * (row + 0.57), ww * 0.51, step * 0.48);
        }
      }
      c.globalAlpha = 1;
      if (layer === 2 && i % 6 === 0) {
        c.fillStyle = accent;
        c.fillRect(x + width * 0.2, y + height * 0.2, width * 0.48, 1.4);
        if (lights > 0.8) bloom(c, x + width * 0.5, y + height * 0.2, width * 0.72, accent, 0.19);
      }
    }
    x += width * (0.71 + rng() * 0.42);
  }
}
function tower(c, x, base, s) {
  c.save();
  c.translate(x, base);
  c.scale(s, s);
  c.lineJoin = 'round';
  const gold = vertical(c, -220, 215, '#ffd670', '#ff7852', '#ffb053', '#ff3c55');
  const body = 'M-43 0Q-9 -64 -6 -177L-3 -215H3L6 -177Q9 -64 43 0L27 0Q0 -47 -27 0Z';
  bloom(c, 0, -130, 68, '#ff5a45', 0.3);
  path(c, body, '#772751', gold, 2.4);
  for (let i = 0; i < 11; i++) {
    const y = -176 + i * 15,
      t = (y + 176) / 165,
      w = 5 + 33 * t ** 2,
      u = 5 + 33 * (t + 0.09) ** 2;
    line(c, -w, y, u, y + 15, '#ffc462', 1.3);
    line(c, w, y, -u, y + 15, '#ff8161', 1.35);
    line(c, w, y, -w, y, '#ff8a53', 1.5);
  }
  line(c, 0, -272, 0, -194, '#ffe9c0', 2.3);
  line(c, 0, -246, 0, -193, '#ee435f', 5);
  for (let i = 0; i < 4; i++) box(c, -2.65, -246 + i * 14, 5.3, 6, 0.3, '#ffe69c');
  for (const [y, w] of [
    [-192, 8],
    [-147, 13],
    [-89, 25],
    [-74, 21],
  ]) {
    box(c, -w, y, w * 2, 8, 1, '#432668', '#ffb94c', 2);
    for (let j = -w + 2; j < w; j += 4) box(c, j, y + 2, 2.5, 3, 0, '#fff4c1');
  }
  line(c, -24, -66, -42, 0, '#ffc777', 2);
  line(c, 24, -66, 42, 0, '#ffe9af', 2);
  glint(c, 0, -270, 8.5);
  bloom(c, 0, -270, 16, '#ff795c', 0.63);
  c.restore();
}
function wheel(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r / 60, r / 60);
  const rim = linear(c, -51, -56, 54, 47, '#4ffdfa', '#ffe88b', '#ff75ab');
  for (const a of [-1, 1]) {
    line(c, 0, 0, a * 25, 73, '#302067', 5);
    line(c, 0, 0, a * 25, 73, '#ffede578', 2);
  }
  orb(c, 0, 0, 54, null, rim, 2.2);
  orb(c, 0, 0, 45, null, '#affbff', 1.25);
  for (let j = 0; j < 24; j++) {
    c.rotate(TAU / 24);
    line(c, 0, 0, 0, 54, rim, 0.85);
    line(c, 0, 54, 12, 43, '#fbc7db', 0.85);
    orb(c, 0, 55, 3.25, ['#faf5b3', '#ffc4eb', '#78fffe'][j % 3], '#524397', 0.77);
  }
  orb(c, 0, 0, 6, rim, '#fff1d1', 1.5);
  c.restore();
}

function harbor(c, w, h, rng, k, p) {
  const y = h * 0.766;
  c.fillStyle = vertical(c, y, h - y, blend(p[1], p[2], 0.56), p[5], p[6]);
  c.fillRect(0, y, w, h - y + 1);
  for (let i = 0; i < w / 3; i++) {
    const x = rng() * w,
      y2 = y + h * (0.17 + 0.06 * rng());
    const hue = ['#9ae4ff', '#ffda85', '#dbbcff', '#ff8799'][i % 4];
    line(c, x, y, x, y2, vertical(c, y, y2 - y, hue + '98', hue + '1a', hue + '00'), 2 + rng() * 5);
  }
  c.fillStyle = '#171952';
  c.fillRect(0, y, w, 3);
  for (let a = 0; a < w * 0.88; a++) {
    const x = rng() * w,
      u = rng(),
      z = y + (h - y) * u * u;
    c.globalAlpha = (1 - u) * (0.12 + rng() * 0.79);
    c.fillStyle = ['#ffe1b0', '#ff7571', '#5cfbff', '#fffceb'][a % 4];
    c.fillRect(x, z, 1 + 11 * rng(), 0.86 + rng());
  }
  c.globalAlpha = 1;
  // Elevated train and suspension bridge.
  const level = h * 0.86;
  for (let i = 0; i < 3; i++) {
    const x = (i * 0.49 - 0.23) * w;
    c.beginPath();
    c.moveTo(x, level - h * 0.16);
    c.quadraticCurveTo(x + w * 0.245, level + h * 0.088, x + w * 0.49, level - h * 0.16);
    c.lineWidth = 2.4;
    c.strokeStyle = '#171550';
    c.stroke();
    c.lineWidth = 0.92;
    c.strokeStyle = '#ffc185';
    c.stroke();
    for (let j = 0; j <= 24; j++) {
      const t = j / 24,
        v = level - h * (0.16 - 0.496 * t * (1 - t)),
        u = x + w * 0.49 * t;
      line(c, u, v, u, level, '#37265f', 1.65);
      orb(c, u, v, 1.54, j % 3 ? '#ffc46e' : '#fff3d0');
    }
    box(c, x - 4, level - 0.181 * h, 8, 0.4 * h, 2, '#181543');
    line(c, x + 3, level - 0.178 * h, x + 3, level, '#ffac74', 1.42);
    orb(c, x, level - 0.18 * h, 2.7, '#ff5358');
  }
  c.fillStyle = '#13143e';
  c.fillRect(0, level, w, 9);
  line(c, 0, level, w, level, '#ffbf72', 1.4);
  c.save();
  c.translate(w * (k < 0 ? 0.1 : (k - 2) * 0.07), level - 0.021 * h);
  c.scale(h / 700, h / 700);
  for (let j = 0; j < 4; j++) {
    const x = j * 65;
    box(c, x, 0, 63, 14, [2, j === 3 ? 12 : 2, 1, 1], '#efdadf');
    c.fillStyle = '#ef597d';
    c.fillRect(x, 9, 62, 2);
    for (let a = 0; a < 7; a++) box(c, x + 3 + a * 8, 2, 6, 6, 1, a % 3 ? '#fbad73' : '#665494');
  }
  bloom(c, 260, 8, 12, '#ffe2ab', 0.84);
  c.restore();
  c.fillStyle = vertical(c, level, h - level, '#0a103500', '#060b2fe6');
  c.fillRect(0, level, w, h - level);
}
// Can also paint the background of a keepsake. Use logical pixels for a bounded draw count.
export function paintCity(c, w, h, k = -1) {
  c.save();
  const portrait = w / h < 0.86,
    scale = h / 720,
    W = w / scale;
  c.scale(scale, scale);
  const rng = dice(497913),
    p = palette(k);
  sky(c, W, 720, dice(388), k, p, portrait);
  const lights = k >= 1 && k < 6 ? 0.46 : 1;
  houses(c, W, 720, rng, p, 0, lights);
  houses(c, W, 720, rng, p, 1, lights);
  const big = portrait ? 0.74 : 1;
  tower(c, W * (portrait ? 0.104 : 0.092), 720 * 0.764, big * (portrait ? 0.86 : 1.13));
  wheel(c, W * (portrait ? 0.89 : 0.905), 461, big * (portrait ? 62 : 79));
  houses(c, W, 720, rng, p, 2, lights);
  harbor(c, W, 720, rng, k, p);
  c.restore();
}
export function skyline(canvas, clock) {
  let last = '',
    frame = 0,
    step = -1;
  function paint() {
    frame = 0;
    const view = fit(canvas, 1.56, 2100000);
    if (!view) return;
    const { c, w, h } = view,
      key = [canvas.width, canvas.height, step].join('/');
    if (last === key) return;
    if (last && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      canvas.animate?.([{ opacity: 0.75 }, { opacity: 1 }], { duration: 440, easing: 'ease-out' });
    last = key;
    paintCity(c, w, h, step);
  }
  const request = () => {
    if (!frame) frame = clock.requestAnimationFrame(paint);
  };
  new ResizeObserver(request).observe(canvas);
  paint();
  return (k) => {
    step = k;
    request();
  };
}
