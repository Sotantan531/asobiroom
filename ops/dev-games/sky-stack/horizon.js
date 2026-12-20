import {
  bloom,
  line,
  glint,
  path,
  box,
  orb,
  linear,
  vertical,
  dice,
  TAU,
  fitText,
  gemStar,
} from '../life-jackpot/paint.js';
import { clamp, ease } from './floors.js';
const day = [
  ['#398adf', '#6dd3fa', '#ffedc5', '#76c2e4', '#5389c8'],
  ['#6446ae', '#ef7e9f', '#ffce83', '#bb6792', '#784580'],
  ['#29256f', '#8053ba', '#ff9a97', '#624c9b', '#362b73'],
  ['#091847', '#2b53a5', '#7cbdf6', '#333e8b', '#161e51'],
  ['#090d2c', '#14236b', '#704599', '#303654', '#142449'],
];
const sea = '#15365d',
  cream = '#fff8db';
function cloud(c, x, y, s, base, light) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  path(
    c,
    'M-135 0Q-132 -14 -108 -15Q-114 -46 -75 -40C-64 -99 20 -96 16 -39Q55 -50 68 -21Q106 -33 115 -4Q138 -6 147 5Q50 21 -135 0Z',
    vertical(c, -80, 104, light, light, base),
  );
  path(
    c,
    'M-116 -5Q-61 -1 -63 -36Q-36 -31 -11 -62C13 -46 -37 -21 38 -28Q71 -16 43 -3Q79 -14 112 4L89 9L-54 9Z',
    base + '65',
  );
  path(c, 'M-39 -76Q-4 -79 10 -51Q-14 -73 -39 -69Z', '#ffffffbf');
  box(c, -110, 13, 94, 3, 1.5, light + '72');
  box(c, 34, 18, 66, 2, 1, light + '61');
  c.restore();
}
function spire(c, x, y, s, hue, bright, seed) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const r = dice(seed),
    w = 17 + 22 * r(),
    h = 98 + 100 * r();
  box(c, -w, 0, w * 2, h + 207, 1, vertical(c, 0, h + 26, hue, '#d4edfe'));
  box(c, -w, 0, w, h + 98, 1, '#9fcce896');
  box(c, -w * 0.74, -15, w * 1.48, 15, 1, hue);
  line(c, 0, -14, 0, -47, hue, 2);
  if (r() > 0.32) orb(c, 0, -46, 2.4, '#ff9f81');
  for (let i = 0; i < h / 11; i++)
    for (let j = 0; j < 4; j++)
      if (r() > 0.41) box(c, -w + ((j + 0.3) * w) / 2, 9 + i * 11, w * 0.25, 5, 1, bright);
  c.restore();
}
function mountains(c, w, h, k, z, r) {
  const tone = day[z];
  const horizon = h * 0.739;
  c.save();
  c.globalAlpha = 0.53;
  for (let i = 0; i < 16; i++) {
    const x = i * (w / 12) - 66 + 30 * r(),
      y = horizon - 100 * k * r(),
      u = 94 * k * (1 + r());
    path(
      c,
      `M${x - u} ${horizon + 106 * k}L${x} ${y}L${x + u * 1.44} ${horizon + 106 * k}Z`,
      linear(c, x - u, y, x + u, y, tone[4], tone[3], tone[4]),
    );
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    path(c, 'M0 0L-29 34L-2 19L9 33L4 20L50 39Z', tone[2]);
    c.restore();
  }
  c.restore();
}
function planet(c, x, y, r, col, lit, ring) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.286);
  bloom(c, 0, 0, r * 1.56, col, 0.28);
  if (ring) {
    c.save();
    c.scale(1, 0.225);
    orb(c, 0, 0, r * 1.53, null, lit + 'ad', r * 0.42);
    orb(c, 0, 0, r * 1.85, null, '#ffffff9f', r * 0.08);
    c.restore();
  }
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  box(c, -r, -r, r * 2, r * 2, 0, linear(c, r * 0.61, r, -r, -r, col, '#6855c6', lit));
  for (let i = 0; i < 11; i++) {
    const q = (i * 0.17 - 0.9) * r;
    c.beginPath();
    c.moveTo(-r, q);
    c.quadraticCurveTo(0, q + r * 0.32, r, q);
    c.strokeStyle = i % 3 ? '#fff7f61a' : '#ffe4b849';
    c.lineWidth = r * (i % 3 ? 0.037 : 0.09);
    c.stroke();
  }
  const shade = c.createRadialGradient(-r * 0.61, -r * 0.47, 0, 0, 0, r);
  shade.addColorStop(0, '#ffffff5a');
  shade.addColorStop(0.93, '#455ca514');
  shade.addColorStop(1, '#bbebffb0');
  orb(c, 0, 0, r, shade);
  c.restore();
  if (ring) {
    c.save();
    c.scale(1, 0.225);
    c.beginPath();
    c.arc(0, 0, r * 1.53, 0, Math.PI);
    c.strokeStyle = lit + 'f2';
    c.lineWidth = 0.42 * r;
    c.stroke();
    c.restore();
  }
  c.restore();
}
function background(view, z) {
  const { w, h, d } = view;
  const surface = document.createElement('canvas');
  surface.width = Math.ceil(w * d);
  surface.height = Math.ceil(h * d);
  const c = surface.getContext('2d');
  c.scale(d, d);
  const [top, mid, haze, ridge, bottom] = day[z],
    r = dice(869 + z);
  const k = clamp(Math.min(w / 530, h / 697), 0.52, 1.48);
  box(c, 0, 0, w, h, 0, vertical(c, 0, h, top, [0.48, mid], [0.776, haze], ridge, bottom));
  const x = w * (z === 1 ? 0.22 : 0.79),
    y = h * (z === 1 ? 0.43 : 0.23);
  if (z < 3) {
    bloom(c, x, y, 246 * k, '#fff6c2', 0.66);
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(x, y);
      c.rotate(0.55 + i * 0.15);
      c.globalAlpha = 0.11;
      path(c, `M0 0L${-44 * k} ${462 * k}L${0} ${502 * k}Z`, vertical(c, 0, 490 * k, '#fffdee', '#fff8db00'));
      c.restore();
    }
    orb(c, x, y, (z === 1 ? 69 : 49) * k, '#fffbd7');
    orb(c, x, y, 56 * k, null, '#fff7cb48', 2);
  }
  if (z >= 2) {
    for (let i = 0; i < Math.min(420, (w * h) / 2114); i++) {
      const px = r() * w,
        py = r() * h * (z === 2 ? 0.46 : 0.89);
      if (i % 13 === 0) glint(c, px, py, (3 + 6 * r()) * k, '#fff7dcaa');
      else orb(c, px, py, 0.3 + r() * 1.45, '#ffffffa8');
    }
  }
  if (z <= 2) {
    mountains(c, w, h, k, z, r);
    const count = Math.ceil(w / (31 * k));
    for (let i = 0; i < count; i++) {
      const px = i * (w / count) + r() * 8;
      const py = h * (0.687 + r() * 0.154);
      c.save();
      c.globalAlpha = 0.42 + 0.19 * r();
      spire(c, px, py, k * (r() * 0.43 + 0.65), bottom, haze, i + 77);
      c.restore();
    }
    for (let i = 0; i < 15; i++)
      cloud(c, r() * w, h * (0.83 + r() * 0.26), k * (0.73 + r() * 1.18), ridge, z === 0 ? '#effcff' : haze);
    for (let i = 0; i < 10; i++) {
      c.save();
      c.globalAlpha = 0.29 + r() * 0.43;
      const u = i < 3 ? r() * 0.23 : 0.63 + r() * 0.47;
      cloud(c, u * w, h * (r() * 0.58 + 0.1), k * (0.3 + r() * 0.76), ridge, z === 0 ? '#effcff' : haze);
      c.restore();
    }
  } else {
    planet(c, w * (z === 3 ? 0.8 : 0.223), h * 0.222, k * (z === 3 ? 56 : 84), mid, haze, z === 4);
    if (z === 4) planet(c, w * 0.824, h * 0.63, k * 34, '#3b246d', '#b5e8ed', false);
    // Curved rim of the earth far below.
    const rr = Math.max(w * 0.86, h * 1.55);
    const q = c.createRadialGradient(w / 2, h * 0.865 + rr, rr * 0.64, w / 2, h * 0.865 + rr, rr);
    q.addColorStop(0, '#0d1549');
    q.addColorStop(0.79, '#1f478c');
    q.addColorStop(0.966, '#3c92cd');
    q.addColorStop(1, '#cef4f6');
    orb(c, w * 0.5, h * 0.865 + rr, rr, q, '#a7d8ff4e', 10 * k);
    for (let i = 0; i < 80; i++) {
      const u = r() * w,
        dh = rr - Math.sqrt(rr * rr - (u - w * 0.5) ** 2);
      box(c, u, h * (0.893 + r() * 0.11) + dh, (12 + r() * 65) * k, (2 + r() * 4) * k, 4, '#8cdae538');
    }
  }
  return surface;
}
function balloon(c, x, y, k, flip) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (let j = -1; j <= 1; j++) line(c, 13 * j, 14, 9 * j, 44, '#4f6193', 2);
  box(c, -9, 37, 18, 16, 4, '#905146', sea, 1);
  box(c, -12, 36, 24, 5, 2, '#ffc760');
  const p = 'M-13 25Q-59 -14 -34 -50Q-2 -80 33 -51Q61 -16 13 25Z';
  path(
    c,
    p,
    linear(
      c,
      -39,
      0,
      40,
      0,
      flip ? '#584ed5' : '#f9685e',
      flip ? '#b095f4' : '#ffab5d',
      flip ? '#535fba' : '#df4267',
    ),
    '#fffcea80',
    2,
  );
  path(c, 'M-10 24C-38 -28 -21 -58 -3 -63C-19 -28 -12 -14 -6 24ZM8 25Q34 -23 10 -61Q23 -19 2 23Z', '#fff9d9cd');
  box(c, -13, 20, 26, 7, 3, '#bd384c');
  glint(c, -23, -35, 6, cream);
  c.restore();
}
export function panorama() {
  let last = '',
    cached,
    from;
  return (view, z, elapsed, t, reduced) => {
    const { c, w, h, d } = view;
    const key = [w, h, d, z].join('/');
    if (last !== key) {
      from = elapsed < 1.9 && last && +last.split('/').at(-1) === z - 1 ? cached : null;
      cached = background(view, z);
      last = key;
    }
    const k = clamp(Math.min(w / 540, h / 700), 0.52, 1.52);
    if (from) {
      c.drawImage(from, 0, 0, w, h);
      c.globalAlpha = ease(elapsed / 1.76);
      if (elapsed >= 1.78) from = null;
    }
    c.drawImage(cached, 0, 0, w, h);
    c.globalAlpha = 1;
    const time = reduced ? 0 : t;
    if (z < 3) {
      const float = (x, phase) => h * x + Math.sin(time * 0.84 + phase) * 13 * k;
      balloon(c, w * 0.119 + Math.sin(time * 0.19) * 14 * k, float(0.302, 4), 0.6 * k, false);
      balloon(c, w * 0.889, float(0.674, 1), 0.42 * k, true);
      c.save();
      c.globalAlpha = 0.71;
      cloud(
        c,
        w * 0.036 + Math.sin(time * 0.18) * 44 * k,
        float(0.43, 6),
        0.63 * k,
        day[z][3],
        z === 0 ? '#ffffff' : '#ffdbce',
      );
      cloud(
        c,
        w * 0.95 + Math.cos(time * 0.124) * 55 * k,
        float(0.193, 3),
        0.74 * k,
        day[z][3],
        z === 0 ? '#fbffff' : '#ffe3ba',
      );
      c.restore();
    } else {
      for (let i = 0; i < 4; i++) {
        const u = (time * 0.18 + i * 0.251) % 1;
        const px = w * (1 - u),
          py = h * (0.021 + i * 0.206 + u * 0.26);
        line(
          c,
          px,
          py,
          px + 66 * k,
          py - 24 * k,
          linear(c, px, py, px + 66 * k, py - 24 * k, '#e7fefeab', '#c7effa00'),
          2 * k,
        );
        glint(c, px, py, 5 * k);
      }
    }
  };
}

export function mast(canvas) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 800, 480);
  c.save();
  c.translate(400, 215);
  c.rotate(-0.061);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const label = (word, y, size, max, top, bottom) => {
    c.font = '1000 ' + size + 'px "Arial Black","Noto Sans CJK JP",sans-serif';
    c.save();
    c.transform(1, 0, -0.06, 1, 0, 0);
    c.shadowColor = '#12357186';
    c.shadowBlur = 29;
    c.shadowOffsetY = 20;
    fitText(c, word, 0, y + 31, max, '#113e7f', '#0b326f', 35);
    c.shadowColor = 'transparent';
    for (let d = 27; d >= 0; d -= 4) {
      fitText(c, word, 0, y + d, max, '#519fed', '#1864ab', 21);
    }
    fitText(c, word, 0, y, max, vertical(c, y - size * 0.42, size * 0.94, top, top, bottom), '#103e7b', 26);
    fitText(c, word, 0, y - 2, max, vertical(c, y - size * 0.44, size * 0.79, top, top, bottom), cream, 5);
    c.restore();
  };
  cloud(c, -236, -15, 1.03, '#77bceb', '#fbfaff');
  cloud(c, 208, -26, 0.85, '#8ccfeb', '#f9fdfe');
  label('SKY', -112, 225, 523, '#ffffff', '#a6eeff');
  label('STACK', 67, 216, 703, '#fff594', '#ffac34');
  gemStar(c, 298, -128, 44, cream, '#ffd358', '#ee672e', 0.19);
  gemStar(c, -278, -112, 31, cream, '#ff9898', '#dd4569', -0.27);
  glint(c, -153, -182, 18);
  glint(c, 171, -34, 28);
  glint(c, -317, 56, 23);
  c.restore();
}
