// Static engraved dial and separate shackle. Painted once at twice design
// size. The rotating hand and exact angular windows live on top in SVG.
import { TAU, rng } from './forms.js?v=20261220';

function surface(canvas, w, h) {
  const scale = 2;
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, w, h);
  return g;
}
function metal(g, extent, tints, angle = -0.61) {
  const x = Math.cos(angle) * extent,
    y = Math.sin(angle) * extent;
  const d = g.createLinearGradient(-x, -y, x, y);
  tints.forEach((color, i) => d.addColorStop(i / (tints.length - 1), color));
  return d;
}
const gilt = ['#443025', '#ecc98b', '#7a4c25', '#ffffbc', '#a87944', '#57311b', '#ca9456'];
const gold = ['#604128', '#ffdea2', '#fee2ac', '#945e31', '#3f2720', '#be8951'];
const iron = ['#1c1420', '#80685a', '#271f28', '#7b6b63', '#2f1c24'];
function grain(g, random, r, n) {
  for (let i = 0; i < n; i++) {
    const a = random() * TAU,
      d = r * Math.sqrt(random());
    g.fillStyle = random() < 0.7 ? '#1c0c0822' : '#ffe8bd29';
    g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 0.26 + random() * 2, 0.16 + random() * 0.92);
  }
}
function stud(g, r, slot) {
  function dot(radius, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, radius, 0, TAU);
    g.fill();
  }
  dot(r + 0.83, '#220e0b');
  dot(r, metal(g, r, gilt, 1.2));
  dot(r * 0.76, metal(g, r, gold, 2.1));
  if (slot) {
    g.fillStyle = '#281521';
    g.fillRect(-r * 0.61, -0.69, r * 1.22, 1.38);
  }
}

function hook(canvas) {
  const g = surface(canvas, 220, 154);
  function stroke(dx, w, color) {
    g.beginPath();
    g.moveTo(-66 - dx, 76);
    g.lineTo(-66 - dx, 6);
    g.arc(0, 6, 66 + dx, Math.PI, TAU);
    g.lineTo(66 + dx, 76);
    g.lineWidth = w;
    g.strokeStyle = color;
    g.stroke();
  }
  stroke(0, 32, '#1b0e0d');
  stroke(0, 29, metal(g, 79, gold, 1.21));
  for (let i = -13; i <= 13; i++) {
    const a = Math.min(1, Math.max(0.1, 0.43 + 0.31 * Math.cos((i - 4) / 3.3) + 0.17 * Math.sin(i * 0.59)));
    stroke(i, 1.33, 'rgba(21,10,15,' + a + ')');
  }
  stroke(10, 1.1, '#fee5a5');
  stroke(7, 1.2, '#935629');
  stroke(-10, 1.4, '#301915');
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const x = s * 66,
        y = j * 11 + 18;
      g.fillStyle = '#231515';
      g.fillRect(x - 15, y, 30, 5);
      g.fillStyle = '#86664b';
      g.fillRect(x - 15, y + 0.12, 30, 1);
    }
}

function dial(canvas) {
  const g = surface(canvas, 300, 300),
    random = rng(6592);
  const brass = metal(g, 134, gilt),
    bronze = metal(g, 121, gold, 1.297);
  function disc(r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
  }
  function circle(r, color, w = 1) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  }
  function repeat(n, paint, a = 0) {
    for (let j = 0; j < n; j++) {
      g.save();
      g.rotate(a + (j * TAU) / n);
      paint(j);
      g.restore();
    }
  }
  disc(148, '#170f18');
  disc(146.6, brass);
  disc(144, '#38231e');
  repeat(128, (j) => {
    g.fillStyle = j % 4 ? '#8c6038' : '#bf8951';
    g.fillRect(-1.44, -143.9, 2.88, 6);
    g.fillStyle = '#ffda89';
    g.fillRect(-1.44, -143.9, 0.48, 6);
  });
  disc(139.47, bronze);
  disc(137, '#25151a');
  disc(135.5, metal(g, 127, iron, 0.88));
  disc(134, metal(g, 131, ['#4c2c1e', '#94714f', '#57392e', '#795639', '#331c1a']));
  circle(124, '#271720', 1.9);
  circle(122.5, brass, 2);
  repeat(12, (j) => {
    if (j % 3 === 0) {
      g.translate(0, -129.5);
      g.rotate(0.47 + j * 0.97);
      stud(g, 4.35, true);
      return;
    }
    g.strokeStyle = '#d9aa62';
    g.lineWidth = 0.83;
    for (let s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -129);
      g.bezierCurveTo(5 * s, -124, 13 * s, -135, 20 * s, -129);
      g.bezierCurveTo(14 * s, -132, 13 * s, -126, 16 * s, -127.4);
      g.stroke();
    }
    g.fillStyle = brass;
    g.beginPath();
    g.moveTo(-3.6, -129);
    g.lineTo(0, -132.5);
    g.lineTo(3.6, -129);
    g.lineTo(0, -125.5);
    g.fill();
  });
  const enamel = g.createRadialGradient(-10, -45, 2, 0, 0, 120);
  enamel.addColorStop(0, '#302232');
  enamel.addColorStop(0.629, '#211f2c');
  enamel.addColorStop(0.869, '#10121f');
  enamel.addColorStop(1, '#030810');
  disc(121.6, enamel);
  repeat(120, (j) => {
    const major = j % 5 === 0,
      mid = j % 2 === 0;
    g.fillStyle = major ? '#ffdf99' : mid ? '#ac926f' : '#726153';
    const n = major ? 1.7 : 0.68;
    g.fillRect(-n / 2, -119, n, major ? 10 : mid ? 6 : 4);
  });
  circle(107.2, '#997049', 0.83);
  circle(86.5, '#bf9257', 1.2);
  circle(85.3, '#1c1218', 1.1);
  circle(84.6, brass, 0.77);
  repeat(12, (j) => {
    g.fillStyle = j % 3 ? '#947452' : '#eed7a4';
    g.beginPath();
    g.moveTo(0, -80.2);
    g.lineTo(-2.7, -74.7);
    g.lineTo(0, -71.3);
    g.lineTo(2.7, -74.7);
    g.fill();
    g.strokeStyle = '#8e7450';
    g.lineWidth = 0.93;
    g.beginPath();
    g.arc(0, 0, 75.7, Math.PI * 1.5 + 0.088, Math.PI * 1.5 + 0.429);
    g.stroke();
  });
  const damask = g.createRadialGradient(0, -3, 3, 0, 0, 72);
  damask.addColorStop(0, '#714939');
  damask.addColorStop(0.6, '#583832');
  damask.addColorStop(1, '#2b1820');
  disc(68.7, damask);
  circle(68.9, brass, 1.65);
  circle(66.2, '#866340');
  repeat(16, () => {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -61);
      g.bezierCurveTo(s * 24, -43, s * 2, -24, 0, -23);
      g.bezierCurveTo(s * 23, -36, s * 2, -49, 0, -61);
      g.lineWidth = 0.92;
      g.strokeStyle = '#b38d5b';
      g.stroke();
    }
    g.fillStyle = '#f1cc84';
    g.fillRect(-0.69, -64, 1.38, 1.9);
  });
  disc(36, '#19131b');
  disc(34, metal(g, 31, gilt, 1.07));
  disc(31.5, '#1f1319');
  disc(29.9, metal(g, 30, ['#65432c', '#bd8750', '#f3cb84', '#956334', '#724226'], 1.07));
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 21, 0);
    g.rotate(s * 0.48);
    stud(g, 2.87, true);
    g.restore();
  }
  grain(g, random, 145, 11300);
  const hole = new Path2D('M-4 -1 A9.1 9.1 0 1 1 4 -1 L8 15 Q0 18 -8 15Z');
  g.save();
  g.translate(0, 2);
  g.strokeStyle = '#fed78c';
  g.lineWidth = 2.3;
  g.stroke(hole);
  g.restore();
  g.strokeStyle = '#402022';
  g.lineWidth = 1.8;
  g.stroke(hole);
  g.fillStyle = '#0e0b13';
  g.fill(hole);
}
export function engrave() {
  dial(document.getElementById('brass'));
  hook(document.getElementById('shackle'));
}
