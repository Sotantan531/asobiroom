// Cabinet enamel, marquee and title animation. All metalwork is drawn in logical coordinates.
import { TAU, box, fit, vertical, linear, path, orb, bloom, glint, gemStar, fitText, ramp } from './paint.js';
const font = '"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const goldStops = ['#fffada', '#ffed84', '#f9a121', '#ab4a17', '#ffba28', '#fff5ad', '#a33912'];
const black = '#150d36';
const metal = (c, y, h) => vertical(c, y, h, ...goldStops);
function type(c, t, x, y, m, color, stroke, weight) {
  c.strokeStyle = stroke;
  c.lineWidth = weight;
  c.fillStyle = color;
  c.strokeText(t, x, y, m);
  c.fillText(t, x, y, m);
}
export function paintLogo(c, width, height) {
  c.save();
  c.scale(width / 820, height / 240);
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.translate(410, 0);
  const word = '人生スロット';
  // Separate kana kerning keeps the silhouette intact across Japanese system fonts.
  const letters = [...word].map((t, i) => ({
    t,
    x: [-300, -161, -30, 91, 197, 299][i],
    y: [112, 103, 102, 103, 112, 114][i],
    size: [144, 144, 134, 134, 126, 133][i],
    a: [-0.092, -0.05, 0.006, 0.01, 0.07, 0.118][i],
  }));
  function emboss(y, body, stroke, weight) {
    letters.forEach((v, i) => {
      c.save();
      c.translate(v.x, v.y + y);
      c.rotate(v.a);
      c.transform(1, 0, -0.105, 1, 0, 0);
      c.font = '1000 ' + v.size + 'px ' + font;
      type(c, v.t, 0, -5, v.size * 0.97, typeof body === 'function' ? body(i) : body, stroke, weight);
      c.restore();
    });
  }
  emboss(18, '#1f1044', '#1e0e3b', 39);
  emboss(15, '#a93d15', '#a13c0e', 34);
  emboss(10, '#ffdb60', '#ffc952', 33);
  emboss(8, black, '#210e3f', 29);
  emboss(0, black, '#271054', 27);
  emboss(9, '#ce394d', '#671841', 19);
  emboss(6, '#f34437', '#ca2644', 16);
  emboss(2, '#fff8e4', '#ff894e', 11);
  emboss(
    0,
    (i) =>
      i < 2
        ? vertical(c, -64, 128, '#ffffdc', '#ffed65', '#ffb323', '#ffda50')
        : vertical(c, -62, 124, '#fff', '#fffdeb', '#ffe7a6', '#fff6cb'),
    '#fff8bd',
    6,
  );
  for (const [x, y, r] of [
    [-366, 62, 28],
    [47, 52, 16],
    [259, 168, 19],
    [369, 116, 30],
    [-196, 159, 10],
  ]) {
    bloom(c, x, y, r * 1.4, '#ffff99', 0.71);
    glint(c, x, y, r, '#fff');
  }
  for (const v of [-1, 1]) {
    c.save();
    c.scale(v, 1);
    path(c, 'M192 206L342 207L300 214L190 214Z', metal(c, 204, 12), black, 3);
    path(c, 'M193 219L280 218L254 225L193 224Z', '#ffe388');
    gemStar(c, 175, 216, 9);
    c.restore();
  }
  c.fillStyle = '#fff4ad';
  c.font = 'italic 900 24px ui-sans-serif,Arial,sans-serif';
  for (const [i, t] of [...'LIFE JACKPOT'].entries())
    fitText(c, t, -139 + i * 25, 216, 23, '#fff2ae', '#35153c', 6);
  c.restore();
}
function bulb(c, x, y, r, lit = true) {
  orb(c, x, y, r + 1.2, '#71391d');
  orb(c, x, y, r, lit ? '#ffbf38' : '#b86120');
  if (lit) {
    bloom(c, x, y, r * 2.6, '#ffb533', 0.43);
    orb(c, x - 0.6, y - 1, r * 0.69, '#fffbc4');
    orb(c, x - 1, y - 2, r * 0.34, '#fff');
  }
}
export function crown(c, x, y, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  const shape = 'M-51 8L-67 -48L-28 -25L0 -68L28 -25L67 -48L51 8Z';
  path(c, shape, metal(c, -68, 76), black, 8);
  path(c, shape, vertical(c, -72, 80, '#fffbaf', '#ffc735', '#d75d0d', '#ffde66'), '#fff6ae', 3);
  path(c, 'M0 -66L-15 -16L-26 -24L0 -62L25 -25L14 -16Z', '#fff59b');
  path(c, 'M-61 -40L-50 -7L-36 -12ZM61 -40L50 -7L36 -12Z', '#fff7b9');
  for (const v of [-1, 1]) {
    orb(c, 68 * v, -49, 9, metal(c, -57, 17), black, 3);
    path(c, 'M' + 32 * v + ' -18l8 6 -8 6 -8 -6Z', '#39e7e8', '#7c2115', 2);
  }
  orb(c, 0, -70, 11, metal(c, -81, 22), black, 3);
  path(c, 'M0 -40L15 -23L0 -7L-15 -23Z', '#ed2351', '#fff4a4', 3);
  path(c, 'M0 -37L12 -23H0L-12 -23Z', '#ff857f');
  box(c, -55, 0, 110, 14, 6, metal(c, 0, 16), '#773216', 2);
  glint(c, 1, -69, 12);
  glint(c, 41, 3, 7);
  c.restore();
}
function cabinet(c) {
  const base = vertical(c, 99, 379, '#7089f7', '#233476', '#142458', '#0c1544', '#2f3770');
  c.save();
  c.lineJoin = 'round';
  // Counterweight, lever and right handle.
  box(c, 495, 285, 54, 87, 17, metal(c, 285, 87), black, 5);
  box(c, 529, 298, 29, 62, 12, metal(c, 298, 62), '#572352', 3);
  box(c, 537, 307, 26, 41, 9, vertical(c, 307, 42, '#a2c4ef', '#262a66', '#4863a1'), black, 3);
  c.translate(550, 330);
  c.rotate(0.207);
  box(
    c,
    -10,
    -147,
    20,
    146,
    9,
    linear(c, -10, 0, 11, 0, '#503656', '#ffe694', '#fff', '#d67a23', '#381d40'),
    black,
    3,
  );
  box(c, -16, -136, 32, 25, 6, metal(c, -136, 25), black, 2);
  orb(
    c,
    0,
    -150,
    37,
    ramp(c.createRadialGradient(-12, -163, 1, 0, -148, 39), [
      '#ffe4c2',
      '#ff6072',
      '#ef1645',
      '#900734',
      '#ff3936',
    ]),
    black,
    5,
  );
  c.beginPath();
  c.ellipse(-11, -167, 13, 6, -0.54, 0, TAU);
  c.fillStyle = '#fff7df';
  c.fill();
  glint(c, -14, -165, 14);
  c.restore();
  c.save();
  c.shadowColor = '#0b072cb0';
  c.shadowBlur = 26;
  c.shadowOffsetY = 18;
  box(c, 66, 121, 444, 369, 46, base, black, 9);
  c.restore();
  box(c, 71, 129, 434, 354, 39, base, metal(c, 129, 356), 9);
  box(c, 82, 144, 412, 306, 32, vertical(c, 144, 294, '#3b294d', '#950c47', '#ed2b42', '#75133c'), black, 4);
  box(
    c,
    103,
    170,
    370,
    254,
    24,
    vertical(c, 170, 254, '#080f2e', '#39286c', '#162657', '#41619b'),
    metal(c, 170, 254),
    7,
  );
  box(c, 113, 202, 349, 189, 20, '#1d103a', '#ffeaa3', 2);
  for (const x of [94, 482]) {
    for (let i = 0; i < 8; i++) bulb(c, x, 209 + i * 29, 6.8);
  }
  // The enamel arch reflects a band of sky.
  const d = 'M66 182L71 133Q95 110 178 88Q288 52 398 88Q481 110 505 133L510 182Q288 227 66 182Z';
  path(c, d, vertical(c, 67, 135, '#cf2053', '#fc4a45', '#b31248', '#6f123e'), black, 19);
  path(c, d, null, metal(c, 68, 138), 11);
  const head = 'M86 169L90 142Q126 116 187 103Q288 74 389 103Q450 116 486 142L490 169Q288 208 86 169Z';
  path(c, head, vertical(c, 89, 103, '#535ddd', '#242a74', '#341856'), '#ffcb5f', 3);
  path(c, 'M105 146Q220 75 419 118Q313 101 120 165Z', '#d9e2ff22');
  for (let i = -7; i <= 7; i++) bulb(c, 288 + i * 28, 199 - 15 * (i / 7) ** 2, 4.6);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = 288 + i * 54,
      y = 96 + i ** 2 * 2.9;
    glint(c, x, y, Math.abs(i) === 3 ? 10 : 6, '#fff6bb');
  }
  crown(c, 288, 93, 1.02);
  c.font = 'italic 1000 54px Arial,sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  const t = 'JACKPOT';
  for (let i = 0; i < t.length; i++) {
    c.save();
    c.translate(288 + (i - 3) * 49, 143 + (i - 3) ** 2 * 1.17);
    c.rotate((i - 3) * 0.045);
    type(c, t[i], 0, 5, 49, '#661b32', '#180d36', 9);
    type(c, t[i], 0, 2, 49, '#dd5c24', '#be431b', 3);
    type(c, t[i], 0, -1, 49, vertical(c, -24, 47, '#fffde7', '#fff4af', '#ffbf32', '#fff5a3'), '#fff39c', 1.8);
    c.restore();
  }
  box(c, 52, 439, 471, 53, 21, metal(c, 439, 54), black, 6);
  box(c, 61, 445, 453, 30, 11, vertical(c, 445, 31, '#fb6d6d', '#ee3444', '#831036'), black, 3);
  box(c, 170, 409, 235, 53, 21, metal(c, 409, 53), black, 5);
  box(c, 178, 416, 219, 35, 13, vertical(c, 416, 35, '#553960', '#110d2c'), '#fff0a1', 2.2);
  for (const dir of [-1, 1]) for (let j = 0; j < 4; j++) bulb(c, 288 + dir * (136 + j * 23), 459, 5.3);
  c.font = 'italic 900 20px Arial,sans-serif';
  fitText(c, 'L I F E   ★   S L O T', 287, 435, 180, '#ffde72');
  for (const [x, y, r] of [
    [128, 104, 22],
    [122, 389, 18],
    [484, 221, 18],
    [79, 445, 13],
    [402, 461, 20],
  ]) {
    glint(c, x, y, r);
    bloom(c, x, y, r * 1.6, '#fff9ad', 0.44);
  }
}

// The three enamel symbols are repeated on one continuous curved strip.
function mark(c, i) {
  c.lineJoin = 'round';
  if (i === 0) {
    const heart = 'M0 36C-80 -10 -27 -55 0 -25C27 -55 80 -10 0 36Z';
    path(c, heart, vertical(c, -37, 74, '#ffa4a6', '#f63d60', '#d00432', '#fb313c'), '#90133c', 5);
    path(c, heart, null, '#ffe08c', 2);
    path(c, 'M-35 -9Q-31 -34 -13 -25Q-27 -19 -35 -9', '#ffede3');
    glint(c, -23, -23, 8);
  } else if (i === 1) {
    gemStar(c, 0, 0, 44);
    glint(c, -4, -26, 11);
  } else {
    const d = 'M-40 -11L-23 -31H23L40 -11L0 33Z';
    path(c, d, '#00bce5', '#134990', 6);
    path(c, 'M-37 -11L-22 -30H22L37 -11Z', '#aaffff');
    path(c, 'M-38 -10L0 31L-13 -10ZM-13 -10L0 -29L14 -10Z', '#35e5fc');
    path(c, 'M14 -10L0 31L38 -10Z', '#4568e8');
    path(c, 'M15 -10L22 -30L36 -10Z', '#70dbff');
    path(c, d, null, '#eefbff', 2);
    glint(c, -17, -13, 14);
  }
}
function panel(c, i, t, savedStar = null, time = 0) {
  const x = 123 + i * 112,
    w = 106,
    y = 214,
    h = 165,
    s = Math.floor(t);
  c.save();
  box(
    c,
    x,
    y,
    w,
    h,
    12,
    vertical(c, y, h, '#45375b', '#e7c8b6', '#fffef0', '#fff8e8', '#efcca6', '#4a3351'),
    '#885232',
    2.4,
  );
  c.clip();
  for (let n = s - 1; n <= s + 2; n++) {
    const a = (t - n) * 1.14;
    if (Math.abs(a) > Math.PI * 0.5) continue;
    const Y = y + h / 2 + Math.sin(a) * 93,
      sc = Math.cos(a);
    c.save();
    c.translate(x + w / 2, Y);
    c.scale(1, sc);
    const symbol = (n + i + 6) % 3;
    if (savedStar && i === 1 && symbol === 1) {
      c.drawImage(savedStar, -53, -53 - 2.7 * Math.sin(time * 3.14), 106, 106);
      glint(c, 33, -41, 6 + 3 * Math.cos(time * 2.7), '#ffb42a');
    } else mark(c, symbol);
    c.restore();
  }
  c.fillStyle = vertical(c, y, h, '#26124cba', '#ab86a300', '#ffe78808', '#ba9fc600', '#523163ab');
  c.fillRect(x, y, w, h);
  path(c, 'M' + x + ' 238l112 -24v30l-112 25Z', '#ffffff69');
  c.restore();
  box(c, x, y, w, h, 12, null, '#fff6b1', 2);
}
export function token(c, x, y, r, angle = 0, tilt = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 30, r / 30);
  const thin = Math.abs(tilt);
  c.save();
  c.translate(-3, 2);
  c.scale(Math.max(0.12, thin), 1);
  orb(c, 0, 0, 30, metal(c, -30, 60), '#9d3915', 2.5);
  c.restore();
  c.scale(Math.max(0.065, thin), 1);
  orb(
    c,
    0,
    0,
    29,
    linear(c, -14, -30, 13, 30, '#ffad26', '#ffed84', '#ffc527', '#c75c02', '#ffdc74'),
    '#ffed99',
    2,
  );
  orb(c, 0, 0, 23, linear(c, -5, -28, 7, 30, '#b95109', '#f29b08', '#ffea79'), '#fff49d', 1);
  gemStar(c, 0, 0, 18);
  c.restore();
}
export function attract(clock, reduced, paintLights) {
  let memory = null;
  const fill = document.getElementById('demoMachine'),
    title = document.getElementById('wordmark');
  const stencil = document.createElement('canvas'),
    b = stencil.getContext('2d');
  let pending = 0,
    dirty = true,
    active = false,
    last = -1,
    t0 = 0;
  function draw(now) {
    pending = 0;
    if (!active) return;
    if (!reduced) pending = clock.requestAnimationFrame(draw);
    if (!dirty && now - last < 33) return;
    if (!t0) t0 = now;
    last = now;
    const scene = fit(fill, 2, 980000),
      word = dirty ? fit(title, 2, 630000) : null;
    if (!scene) return;
    if (word) {
      word.c.clearRect(0, 0, word.w, word.h);
      paintLogo(word.c, word.w, word.h);
    }
    const { c, w, h } = scene;
    if (dirty) {
      stencil.width = fill.width;
      stencil.height = fill.height;
      b.setTransform(stencil.width / 640, 0, 0, stencil.height / 540, 0, 0);
      cabinet(b);
      dirty = false;
    }
    c.clearRect(0, 0, w, h);
    c.save();
    c.scale(w / 640, h / 540);
    const t = reduced ? 0 : (now - t0) / 1000;
    c.drawImage(stencil, 0, 0, 640, 540);
    for (let i = 0; i < 3; i++) {
      const u = Math.min(1, Math.max(0, (((t + 1) % 7) - 5) / (1.05 + 0.28 * i)));
      const revolutions = u >= 1 ? 0 : 3 * (1 - (1 - u) ** 2.09);
      panel(c, i, revolutions, memory?.tile, t);
    }
    if (memory) paintLights(c, memory.lights, t);
    const chase = Math.floor((t * 10) % 15) - 7;
    bulb(c, 288 + chase * 28, 199 - 15 * (chase / 7) ** 2, 5.8);
    for (const [i, [x, y, r, a]] of [
      [44, 312, 39, -0.34],
      [533, 435, 49, 0.41],
      [546, 86, 28, -0.42],
      [102, 54, 20, -0.29],
      [125, 478, 34, 0.4],
      [454, 42, 18, 0.11],
    ].entries()) {
      const time = t * 1.61 + i * 1.36;
      token(
        c,
        x + Math.cos(time) * 3,
        y + Math.sin(time) * 8,
        r,
        a + Math.sin(time) * 0.2,
        0.83 + 0.16 * Math.cos(time),
      );
      glint(c, x - r * 0.57, y - r * 0.75 + Math.sin(time) * 8, 8 + Math.cos(time) * 4);
    }
    for (const [i, [x, y]] of [
      [88, 92],
      [489, 374],
      [249, 78],
      [610, 195],
      [149, 410],
      [339, 256],
    ].entries()) {
      const p = Math.sin(t * 3.35 + (i * 6.28) / 6);
      if (p > 0.12) {
        glint(c, x, y, 20 * p);
        bloom(c, x, y, 29 * p, '#fff698', 0.55);
      }
    }
    c.restore();
  }
  function refresh() {
    dirty = true;
    if (active && !pending) pending = clock.requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(fill);
  resize.observe(title);
  document.fonts.ready.then(refresh);
  function display(show) {
    active = show;
    if (show) refresh();
    else {
      clock.cancelAnimationFrame(pending);
      pending = 0;
    }
  }
  display.resume = (value) => {
    memory = value;
    last = -Infinity;
    if (active && !pending) pending = clock.requestAnimationFrame(draw);
  };
  return display;
}

export { cabinet as drawCabinet, panel as drawSymbol };
