const TAU = Math.PI * 2;
export const fonts = '"Arial Black","DejaVu Sans","Noto Sans JP",sans-serif';
export function surface(w, h = w) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  return image.getContext('2d');
}
export function gradient(c, y, h, ...colors) {
  const style = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((s, i) => style.addColorStop(i / (colors.length - 1), s));
  return style;
}
export function disk(c, x, y, r, fill, edge, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke();
  }
}
export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.28, color + '5a');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function stroke(c, d, fill, ink, width = 2) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (ink) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke(p);
  }
}
export function gleam(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  stroke(c, 'M0 -1Q.05 -.04 .78 0Q.05 .04 0 1Q-.05 .04 -.78 0Q-.05 -.04 0 -1', '#fff8bc');
  c.restore();
}
function burst(c, x, y, r, fill, outline, rotate = 0) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 + rotate,
      d = (i % 2 ? 0.49 : 1) * r;
    p.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
  }
  p.closePath();
  c.lineJoin = 'round';
  c.lineWidth = r * 0.12;
  c.strokeStyle = outline;
  c.stroke(p);
  c.fillStyle = fill;
  c.fill(p);
}
// A cartwheel finish, double rim, two beaded rings and a stamped star.
// The center disc uses the full U range. The bottom 32 rows map around the edge.
export function coinArt(gilt = false, relief = false) {
  const c = surface(256),
    bright = relief ? '#eee' : gilt ? '#fffab9' : '#ffffff',
    dark = relief ? '#383838' : gilt ? '#944815' : '#46597b';
  const tones = relief
    ? ['#7f7f7f', '#7f7f7f']
    : gilt
      ? ['#ffd562', '#fff093', '#cf6715', '#ffc928']
      : ['#e6edf9', '#fbffff', '#99aacc', '#d6e2fb'];
  const gold = gradient(c, 0, 224, ...tones);
  c.fillStyle = gold;
  c.fillRect(0, 0, 256, 256);
  c.save();
  c.translate(128, 112);
  c.scale(1, 0.875);
  if (!relief) {
    const shine = c.createConicGradient(-1.5, 0, 0);
    for (let i = 0; i <= 16; i++)
      shine.addColorStop(i / 16, ['#ffffffa8', '#ffffff00', '#30294455', '#ffffff12'][i % 4]);
    disk(c, 0, 0, 122, shine);
  }
  for (const [r, col, w] of [
    [120, dark, 6],
    [115, bright, 4],
    [96, bright, 4],
    [90, dark, 5],
    [79, bright, 3],
  ])
    disk(c, 0, 0, r, null, col, w);
  for (let j = 0; j < 40; j++) {
    const x = Math.cos((TAU * j) / 40) * 105,
      y = Math.sin((TAU * j) / 40) * 105;
    disk(c, x, y + 1, 4.3, dark);
    disk(c, x - 1, y - 1, 3, bright);
  }
  burst(c, 0, 4, 65, dark, dark);
  burst(c, 0, -2, 65, bright, dark);
  burst(c, 0, -2, 47, gold, dark);
  c.restore();
  for (let i = 0; i < 72; i++) {
    c.fillStyle = i % 2 ? dark : bright;
    c.fillRect((i * 256) / 72, 224, 256 / 72 + 0.5, 32);
  }
  return c.canvas;
}
export function ballArt(kind) {
  const c = surface(512, 256);
  const palettes = [
    ['#fff782', '#f89217', '#b24014'],
    ['#ff878b', '#ed1c53', '#910649'],
    ['#51fcf4', '#088ee8', '#1731ab'],
  ];
  c.fillStyle = gradient(c, 0, 256, ...palettes[kind], ...palettes[kind].slice().reverse());
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = '#562847';
  c.fillRect(0, 115, 512, 26);
  c.fillStyle = '#ffcf63';
  c.fillRect(0, 118, 512, 20);
  for (let j = 0; j < 4; j++) {
    const x = j * 128 + 64;
    for (let y of [70, 186]) {
      c.save();
      c.translate(x, y);
      c.scale(1.24, 1);
      disk(c, 0, 0, 33, '#fffbe4', '#ffc659', 6);
      burst(c, 0, 0, 22, palettes[kind][1], palettes[kind][2]);
      c.restore();
    }
    for (let i = 0; i < 4; i++) disk(c, j * 128 + 16 + 32 * i, 128, 6, '#993e39', '#fffa96', 2);
  }
  return c.canvas;
}
export function beams() {
  const c = surface(512, 256);
  c.fillStyle = gradient(c, 0, 256, '#adcdf4', '#6370a7', '#271943', '#120e27', '#382649');
  c.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h, light] of [
    [18, 42, 43, 37, '#f8c7a1'],
    [67, 42, 24, 37, '#fffde5'],
    [113, 25, 92, 59, '#f1f8ff'],
    [224, 50, 14, 95, '#d2416a'],
    [240, 39, 74, 45, '#eefeff'],
    [357, 18, 80, 72, '#fff7e2'],
    [443, 18, 26, 72, '#fbffff'],
    [3, 106, 507, 6, '#bbfaff'],
    [26, 118, 70, 8, '#3ee8fe'],
    [316, 114, 54, 18, '#ffc764'],
    [326, 145, 63, 33, '#883f7a'],
    [295, 116, 6, 66, '#ecdfec'],
    [447, 138, 62, 10, '#e4865a'],
  ]) {
    c.fillStyle = light;
    c.fillRect(x, y, w, h);
  }
  return c.canvas;
}
export function contactArt() {
  const c = surface(96);
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, '#060724cb');
  g.addColorStop(0.45, '#0c0b31a0');
  g.addColorStop(0.68, '#120a3261');
  g.addColorStop(1, '#150b3000');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return c.canvas;
}
export function brushed() {
  const c = surface(512, 256);
  c.fillStyle = '#b7bfd0';
  c.fillRect(0, 0, 512, 256);
  let seed = 26;
  const v = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 2800; i++) {
    c.fillStyle = i % 2 ? 'rgba(40,36,76,.09)' : 'rgba(236,241,248,.127)';
    c.fillRect(v() * 512, v() * 256, 10 + v() * 117, 0.7);
  }
  return c.canvas;
}
export function nameplate(c, sub = true) {
  c.save();
  const k = c.canvas.width / 1000;
  c.scale(k, k);
  c.clearRect(0, 0, 1000, 530);
  const wine = '#320d34',
    gilt = '#ffd175',
    hot = '#c72848',
    blue = '#3a1742';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  glow(c, 500, 244, 237, '#db3828');
  for (const s of [-1, 1]) {
    c.save();
    c.translate(500, 0);
    c.scale(s, 1);
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(-j * 28, 27 * j);
      stroke(
        c,
        'M8 118Q197 121 411 75L383 105Q210 137 8 136Z',
        gradient(c, 80, 55, gilt, '#fffcc0', '#cf8133'),
        wine,
        5,
      );
      c.restore();
    }
    c.restore();
  }
  disk(c, 500, 108, 97, gradient(c, 0, 178, '#ffffa9', '#ffe488', '#bf551c', '#ffe383'), wine, 10);
  disk(c, 500, 108, 85, null, '#fff9b9', 5);
  disk(c, 500, 108, 76, gradient(c, 20, 142, '#e5811f', '#fcb139', '#9e331c'), '#af4b20', 4);
  for (let i = 0; i < 38; i++)
    disk(c, 500 + 81 * Math.cos((TAU * i) / 38), 108 + 81 * Math.sin((TAU * i) / 38), 3, '#fff4be');
  burst(c, 500, 102, 61, gradient(c, 56, 74, '#fffef3', gilt, '#fff39c'), '#a33d24');
  c.save();
  c.translate(500, 313);
  c.rotate(-0.058);
  c.transform(1, 0, -0.087, 1, 0, 0);
  for (const [line, y, max] of [
    ['MEDAL', -96, 718],
    ['PUSHER', 72, 907],
  ]) {
    c.font = '1000 199px ' + fonts;
    const draw = (delta, l, col) => {
      c.strokeStyle = col;
      c.lineWidth = l;
      c.strokeText(line, 0, y + delta, max);
    };
    draw(26, 45, '#160e32');
    draw(22, 35, '#74203d');
    draw(0, 42, '#160e32');
    draw(0, 32, gilt);
    draw(0, 22, blue);
    draw(0, 11, hot);
    draw(4, 5, '#86233f');
    c.fillStyle = gradient(c, y - 85, 157, '#ffffde', '#ffdc78', '#ffffbd', '#ec9c3b', '#fff7b0');
    c.fillText(line, 0, y, max);
  }
  for (const [x, y] of [
    [329, -151],
    [-287, -18],
    [-433, 84],
    [182, 142],
  ]) {
    glow(c, x, y, 36, '#fff5ce');
    gleam(c, x, y, 46);
  }
  c.restore();
  if (sub) {
    c.font = '800 37px "Noto Sans JP",sans-serif';
    c.strokeStyle = wine;
    c.lineWidth = 10;
    c.strokeText('メ ダ ル プ ッ シ ャ ー', 500, 504);
    c.fillStyle = '#fff5c6';
    c.fillText('メ ダ ル プ ッ シ ャ ー', 500, 504);
  }
  c.restore();
}
