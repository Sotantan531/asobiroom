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
const steel = ['#242132', '#aaa3ac', '#4a4655', '#e3dfe4', '#9b95a7', '#272333', '#9893a8'];
const chrome = ['#373441', '#b8b3bc', '#ece6e4', '#756d84', '#221d31', '#9993a6'];
function grain(g, random, r, n) {
  for (let i = 0; i < n; i++) {
    const a = random() * TAU,
      d = r * Math.sqrt(random());
    g.fillStyle = random() < 0.7 ? '#0b08112e' : '#e0dcf02d';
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
  dot(r + 0.83, '#0e0b14');
  dot(r, metal(g, r, steel, 1.2));
  dot(r * 0.76, metal(g, r, chrome, 2.1));
  if (slot) {
    g.fillStyle = '#17121d';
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
  stroke(0, 32, '#100e17');
  stroke(0, 29, metal(g, 79, chrome, 1.21));
  for (let i = -13; i <= 13; i++) {
    const a = Math.min(1, Math.max(0.1, 0.43 + 0.31 * Math.cos((i - 4) / 3.3) + 0.17 * Math.sin(i * 0.59)));
    stroke(i, 1.33, 'rgba(11,9,16,' + a + ')');
  }
  stroke(10, 1.1, '#f0edf5');
  stroke(7, 1.2, '#888392');
  stroke(-10, 1.4, '#1c1a23');
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const x = s * 66,
        y = j * 11 + 18;
      g.fillStyle = '#1a1721';
      g.fillRect(x - 15, y, 30, 5);
      g.fillStyle = '#817a84';
      g.fillRect(x - 15, y + 0.12, 30, 1);
    }
}

function dial(canvas) {
  const g = surface(canvas, 300, 300),
    random = rng(6592);
  const rim = metal(g, 154, steel);
  function plate(width, height, radius, tint) {
    const x = width / 2,
      y = height / 2;
    g.fillStyle = tint;
    g.beginPath();
    g.moveTo(radius - x, -y);
    g.arcTo(x, -y, x, y, radius);
    g.arcTo(x, y, -x, y, radius);
    g.arcTo(-x, y, -x, -y, radius);
    g.arcTo(-x, -y, x, -y, radius);
    g.closePath();
    g.fill();
  }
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
  // A square, blued steel padlock. The keyway and track have the
  // same centre as the needle. The metal shackle opens independently.
  g.save();
  g.translate(0, 6);
  plate(296, 287, 30, '#0b0911');
  plate(294, 284, 29, metal(g, 133, ['#231e29', '#514957', '#302d36', '#14111e']));
  g.restore();
  plate(296, 281, 28, rim);
  plate(293, 278, 26, '#25202c');
  plate(291, 276, 24, metal(g, 147, ['#302936', '#504654', '#332f3e', '#191722', '#3c3446']));
  g.fillStyle = '#0d0a1454';
  for (let i = 0; i < 1380; i++) {
    const x = random() * 259 - 131,
      y = random() * 266 - 133;
    g.fillStyle = random() < 0.73 ? '#0e0b1329' : '#e6ddff19';
    g.fillRect(x, y, random() * Math.min(53, 133 - x), 0.13 + random() * 0.5);
  }
  for (const side of [-1, 1])
    for (const top of [-1, 1]) {
      g.save();
      g.translate(side * 124, top * 116);
      g.rotate(0.14 + random() * 2);
      stud(g, 6.2, true);
      g.restore();
    }
  disc(131, '#15111d');
  disc(128, rim);
  disc(124, '#13101d');
  disc(122, metal(g, 120, ['#4f445b', '#18131f', '#464051', '#2a2134', '#1a1824']));
  disc(108, '#0a0911');
  circle(108.4, '#9a8cae', 1.25);
  repeat(96, (j) => {
    const big = j % 8 === 0,
      medium = j % 4 === 0;
    const n = big ? 2.4 : 1;
    g.fillStyle = big ? '#d8cbeb' : medium ? '#a59aaf' : '#71697f';
    g.fillRect(-n / 2, -119.5, n, big ? 10 : medium ? 7 : 4);
  });
  circle(85.4, '#8d7ba7', 1.5);
  circle(82.8, '#302838', 2);
  const face = g.createRadialGradient(-19, -31, 0, 0, 0, 82);
  face.addColorStop(0, '#413947');
  face.addColorStop(0.74, '#27222f');
  face.addColorStop(1, '#15111e');
  disc(81, face);
  circle(70.9, '#51475e', 1.14);
  circle(68.5, '#181320');
  circle(52, '#201929', 1.4);
  disc(47, '#181220');
  disc(45, metal(g, 51, steel, 1.09));
  disc(43.2, '#201b26');
  disc(41.8, metal(g, 34, ['#332c40', '#5f5668', '#454050', '#282231']));
  grain(g, random, 144, 12600);
  const hole = new Path2D('M-6 -3 A14 14 0 1 1 6 -3 L12 24 Q0 28 -12 24Z');
  g.save();
  g.translate(0, 2);
  g.strokeStyle = '#b5a7bc';
  g.lineWidth = 2.65;
  g.stroke(hole);
  g.restore();
  g.strokeStyle = '#120e18';
  g.lineWidth = 2;
  g.stroke(hole);
  g.fillStyle = '#08070f';
  g.fill(hole);
}
export function engrave() {
  dial(document.getElementById('brass'));
  hook(document.getElementById('shackle'));
}
