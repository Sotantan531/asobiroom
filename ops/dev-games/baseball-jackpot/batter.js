import { orb, line, path, box, vertical } from '../life-jackpot/paint.js';
const ink = '#071733',
  milk = '#fff8e2',
  cuff = '#213c73',
  red = '#ef374a',
  shade = '#a0b7d4';
const mix = (a, b, t) => a + (b - a) * t;
export function hardball(c, x, y, r, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 50, r / 50);
  const g = c.createRadialGradient(-18, -24, 1, -12, -16, 65);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.65, '#fff6db');
  g.addColorStop(0.94, '#a2b6d9');
  g.addColorStop(1, '#6780b8');
  orb(c, 0, 0, 50, g, ink, 1.8);
  for (let s = -1; s <= 1; s += 2) {
    c.save();
    c.scale(s, 1);
    path(c, 'M26 -42 Q-3 0 26 42', null, '#ae2636', 1.7);
    for (let j = 0; j < 12; j++) {
      const t = 0.04 + j * 0.083;
      const px = 26 - 58 * t * (1 - t),
        py = -42 + 84 * t;
      c.save();
      c.translate(px, py);
      c.rotate(-Math.atan2(58 * (2 * t - 1), 84));
      path(c, 'M-4 -2L0 1L4 -2', null, red, 2.6);
      c.restore();
    }
    c.restore();
  }
  c.restore();
}
// The barrel, incoming pitch and hit impulse use one shared contact point.
const grips = [
  [0, -42, -119, -1.13, 1, 0, 0],
  [0.48, -75, -102, -1.79, 0.94, -15, 9],
  [0.64, -72, -86, -2.15, 0.86, -11, 8],
  [0.79, -27, -67, -2.87, 0.81, 2, 4],
  [0.91, 41, -49, -0.98, 0.34, 10, 0],
  [1, 72, -50, 0.115, 1, 16, -2],
  [1.12, 80, -66, -0.18, 0.83, 18, -4],
  [1.28, 43, -98, -0.88, 0.49, 20, -4],
  [1.51, -19, -125, -2.49, 0.88, 18, -3],
  [1.78, -52, -105, -3.43, 1, 12, -1],
  [2, -54, -97, -3.51, 0.97, 10, 0],
];
function gesture(t) {
  let i = 0;
  while (i < grips.length - 2 && t > grips[i + 1][0]) i++;
  const a = grips[i],
    b = grips[i + 1],
    p = (t - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((u, k) => mix(u, b[k + 1], p));
}
export function contact() {
  const [x, y, a] = gesture(1);
  return { x: x + Math.cos(a) * 118 + 4, y: y + Math.sin(a) * 118 - 12 };
}
function leg(c, x, y, kx, ky, fx, fy, front, lift) {
  c.save();
  const pants = front ? milk : '#ccd9e9';
  function strike(color, size) {
    c.lineCap = 'round';
    line(c, x, y, kx, ky, color, size);
  }
  strike(ink, 57);
  strike(pants, 51);
  c.lineCap = 'butt';
  line(c, kx + 1, ky, fx, fy, ink, 37);
  line(c, kx + 1, ky, fx, fy, cuff, 31);
  for (let i = 0; i < 3; i++)
    line(
      c,
      mix(kx, fx, 0.27 + i * 0.095),
      mix(ky, fy, 0.27 + i * 0.095),
      mix(kx, fx, 0.33 + i * 0.095),
      mix(ky, fy, 0.33 + i * 0.095),
      [milk, red, milk][i],
      32,
    );
  c.lineCap = 'round';
  line(c, x + 3, y - 8, kx, ky + 3, pants, 49);
  line(c, x - 8, y + 6, kx - 9, ky + 8, shade, 13);
  line(c, x - 15, y, kx - 16, ky + 5, red, 3);
  line(c, kx - 13, ky, kx + 6, ky - 10, shade, 3.6);
  line(c, kx - 7, ky + 10, kx + 13, ky + 8, '#7994b5', 2.7);
  c.translate(fx, fy);
  c.rotate(lift);
  path(c, 'M-15 -12Q-1 -5 11 -10L22 1Q42 6 39 18Q22 24 -16 20Q-22 13 -15 -12Z', ink, '#061329', 3);
  path(c, 'M-16 12Q10 18 38 12L38 18Q26 23 -16 19Z', milk);
  path(c, 'M-12 0L1 4L18 0L5 10L-9 7Z', red);
  for (let i = 0; i < 3; i++) line(c, 5 + i * 4, -4 + i * 2, 13 + i * 4, -7 + i * 2, milk, 2);
  c.restore();
}
function head(c, rx, ry, a) {
  c.save();
  c.translate(rx, ry);
  c.rotate(a);
  path(
    c,
    'M-22 -2Q-36 -31 -6 -41Q23 -50 30 -26L31 -7L38 2L32 7L32 19Q28 31 14 28L3 25L0 37L-24 29L-16 13Z',
    '#f5ab6a',
    ink,
    3.4,
  );
  path(c, 'M-24 -7L-3 -8L6 16L21 26L7 25L3 35L-22 29Z', '#ad5641');
  path(c, 'M5 -12L31 -25L31 -10L23 -8L31 -3L15 -4L10 4Z', '#b05a44');
  path(c, 'M14 -6L29 -10L25 -3L19 -2Z', '#fff1cc');
  orb(c, 24, -6, 2.6, ink);
  line(c, 13, -8, 30, -12, ink, 3.2);
  line(c, 24, 13, 32, 13, '#742f31', 2.7);
  line(c, 13, 1, 25, 3, ink, 3.4);
  path(
    c,
    'M-25 11Q-47 -9 -33 -39Q-21 -64 10 -55Q32 -53 36 -26L9 -15L2 12Q-9 33 -25 11Z',
    vertical(c, -53, 79, '#416da9', '#112d63', '#07132f'),
    ink,
    4,
  );
  path(c, 'M-31 -35Q-5 -69 29 -34Q-4 -47 -31 -35Z', '#7098ca');
  path(c, 'M-10 -20Q19 -23 40 -33L56 -30Q45 -20 -4 -12Z', red, ink, 2);
  path(c, 'M13 -36L18 -46L22 -40L30 -42L25 -34L16 -30Z', milk);
  orb(c, -12, -2, 11, '#0d2751', '#3e5c87', 1.5);
  orb(c, -12, -2, 5, '#060f23', '#647798', 1.8);
  c.restore();
}
function arm(c, sx, sy, hx, hy, t, front, turn) {
  const dx = hx - sx,
    dy = hy - sy,
    d = Math.max(1, Math.hypot(dx, dy));
  // Project the elbow bend through the swing. Both wrists remain bound to
  // their handles; the lead arm straightens toward the path of the pitch.
  const bow = Math.sqrt(Math.max(2, 56 * 56 - d * d * 0.25));
  const coil = Math.max(0, Math.min(1, (t - 0.68) / 0.26)),
    end = Math.max(0, Math.min(1, (t - 1.09) / 0.51));
  const bx = front ? mix(-0.87, -0.54, coil) + 0.27 * end : mix(-0.48, 0.05, coil) + 0.79 * end;
  const by = front ? mix(0.58, 0.88, coil) - 0.24 * end : mix(0.81, 0.09, coil) - 0.36 * end;
  const ex = (sx + hx) * 0.5 + bx * bow,
    ey = (sy + hy) * 0.5 + by * bow;
  c.lineCap = 'round';
  for (const [color, w] of [
    [ink, 31],
    [front ? cuff : '#953929', 25],
  ]) {
    line(c, sx, sy, ex, ey, color, w);
    line(c, ex, ey, hx, hy, color, w - 3);
  }
  const ax = mix(sx, ex, 0.64),
    ay = mix(sy, ey, 0.64);
  line(c, sx, sy, ax, ay, ink, 42);
  line(c, sx, sy, ax, ay, front ? milk : shade, 36);
  const angle = Math.atan2(ey - sy, ex - sx);
  c.save();
  c.translate(ax, ay);
  c.rotate(angle);
  box(c, -6, -18, 8, 36, 1, red);
  box(c, 3, -17, 3, 34, 1, cuff);
  c.restore();
  line(c, ex, ey - 4, hx, hy - 5, front ? '#4266a3' : '#ffb776', 8);
  c.save();
  c.translate(hx, hy);
  c.rotate(turn);
  box(c, -11, -13, 22, 26, 7, front ? red : milk, ink, 2.8);
  for (let i = 0; i < 3; i++) line(c, -8 + i * 6, -8, -8 + i * 6, 1, front ? '#fa9888' : shade, 2);
  c.restore();
}
function bat(c, hx, hy, a, l) {
  c.save();
  c.translate(hx, hy);
  c.rotate(a);
  c.scale(l, 1);
  path(
    c,
    'M-28 -9H-21V-4L23 -4 Q66 -5 91 -10 L138 -11 Q148 -10 148 0 Q147 12 138 11L91 10 Q56 5 23 4H-21V9H-28Z',
    vertical(c, -11, 22, '#f4aa47', '#fff4b9', '#d9802d', '#ab441f'),
    ink,
    2.6,
  );
  box(c, -22, -5, 49, 10, 2, ink);
  for (let i = 0; i < 6; i++) line(c, -19 + i * 7, -4, -15 + i * 7, 4, '#df6953', 1.8);
  for (let i = 0; i < 2; i++) line(c, 83 + i * 6, -9, 83 + i * 6, 9, red, 3);
  line(c, 98, -6, 140, -6, '#fff3c8', 2);
  c.restore();
}
export function hitter(c, x, y, k, t) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const [hx, hy, a, l, dx, dy] = gesture(t);
  const step = Math.sin(Math.PI * Math.min(1, t / 0.85)) ** 3;
  const f = Math.min(1, Math.max(0, (t - 0.6) * 2));
  const follow = Math.min(1, Math.max(0, (t - 1) * 1.6));
  const turn = f * 0.21 - (1 - f) * 0.07;
  const sx = dx * 0.88;
  c.save();
  c.translate(4, 145);
  c.scale(1, 0.117);
  orb(c, 0, 0, 153, '#140d2f66');
  c.restore();
  leg(c, dx - 13, dy + 1, -58 + f * 44, 54, -81 + 40 * f, 124 - 13 * f, false, 0.47 * f);
  leg(
    c,
    dx + 15,
    dy + 4,
    60 + 6 * f - step * 28,
    34 - step * 35,
    73 + 34 * f - 32 * step,
    122 - 62 * step,
    true,
    0.41 * step,
  );
  const hands = [hx + Math.cos(a) * 11, hy + Math.sin(a) * 11];
  const far = () =>
    arm(c, sx + 29 - 36 * f + 8 * follow, dy - 88, hx - 9 * Math.cos(a), hy - 9 * Math.sin(a), t, false, a);
  if (t >= 1.46) bat(c, hx, hy, a, l);

  c.save();
  c.translate(dx, dy);
  c.rotate(turn);
  path(
    c,
    'M-42 2L-36 -40 Q-62 -98 -25 -110L8 -119Q43 -116 51 -80L39 -39L37 6Q-5 16 -42 2Z',
    vertical(c, -110, 109, milk, '#fffbe6', '#adc4dd'),
    ink,
    3,
  );
  for (let i = 0; i < 6; i++) line(c, i * 12 - 31, -86, i * 11 - 31, -5, '#91a0b598', 1.35);
  path(c, 'M-37 -52L-12 -16L24 -32L-13 -7L-37 -13Z', '#7f9db9');
  path(c, 'M-21 -109L1 -86L23 -110L19 -119L-17 -120Z', cuff, ink, 2);
  path(c, 'M-39 2L-41 -8Q1 2 39 -8V4Q0 12 -39 2Z', ink);
  box(c, 0, -6, 16, 11, 2, '#57403a', '#eeb960', 2);
  line(c, 2, -84, 8, -8, '#b67976', 2);
  c.textAlign = 'center';
  c.font = 'italic 1000 32px Georgia,serif';
  c.fillStyle = red;
  c.fillText('7', 19, -37);
  c.restore();
  head(c, dx + 9 + f * 4, -125 + dy, turn * 0.3 + 0.055 - follow * 0.36);
  if (t < 1.46) bat(c, hx, hy, a, l);
  far();
  arm(c, sx - 25 + 35 * f, dy - 84, hands[0], hands[1], t, true, a);
  c.restore();
}
