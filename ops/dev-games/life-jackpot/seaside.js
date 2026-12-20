// The map and the saved panoramic print share the same painted world.
// The water, roads, terraces and district lights are static between visits.
import { glint, orb, box, line, bloom, dice, vertical, gemStar, linear } from './paint.js';
import { ink, poly, oval, mix } from './foundry.js';
import { landmark } from './landmarks.js';
import { width, height } from './districts.js';
const center = width / 2;
const horizon = 181;
export function water(c) {
  const rand = dice(5022),
    sea = horizon;
  const back = vertical(c, -180, 365, '#080e3a', '#141853', [0.705, '#4f4ca4'], [0.89, '#c678b4'], '#fca89f');
  c.fillStyle = back;
  c.fillRect(-713, -553, 2546, sea + 554);
  bloom(c, 875, 125, 244, '#ffbc9a', 0.49);
  for (let i = 0; i < 470; i++) {
    const x = rand() * 2420 - 663,
      y = rand() * 515 - 393;
    if (i % 17) orb(c, x, y, rand() * 1.53 + 0.58, '#efecffaa');
    else glint(c, x, y, 3.8 + rand() * 4.4);
  }
  for (const [x, y] of [
    [235, 42],
    [452, -22],
    [81, 147],
    [684, 106],
    [-100, 45],
    [1148, 8],
  ]) {
    line(c, x, y, x + 119, y - 58, linear(c, x, y, x + 119, y - 58, '#fff6d4', '#d5eeff00'), 1.73);
    glint(c, x, y, 5.3);
  }
  bloom(c, 865, 70, 130, '#ffe6b9', 0.55);
  c.save();
  c.translate(865, 70);
  c.rotate(-0.46);
  c.beginPath();
  c.arc(0, 0, 39, 0.44, 4.54);
  c.bezierCurveTo(-12, -6, 10, 19, 35.3, 16.6);
  c.fillStyle = '#ffebbd';
  c.fill();
  glint(c, 20, -13, 9);
  glint(c, 34, -31, 5);
  c.restore();
  for (let j = 0; j < 3; j++) {
    const points = [[-716, sea]];
    for (let x = -721; x < 1930; x += 41)
      points.push([x, sea - 27 - rand() * 37 + 22 * j + 18 * Math.sin(0.009 * x + j)]);
    points.push([1910, sea + 12], [-720, sea + 12]);
    poly(c, points, ['#785ba2', '#4e4286', '#35367e'][j]);
  }
  c.fillStyle = vertical(
    c,
    sea,
    895,
    '#a26dbb',
    [0.082, '#4855a8'],
    [0.3, '#184f9b'],
    [0.75, '#0b4f8d'],
    '#0f306f',
  );
  c.fillRect(-715, sea, 2548, 1760);
  for (let i = 0; i < 244; i++) {
    const x = -680 + i * 10.3,
      y = sea + rand() * 7,
      h = rand() * 34 + 9,
      w = rand() * 13 + 7;
    const color = i % 3 ? '#2f3174' : '#243066';
    c.fillStyle = color;
    c.fillRect(x, y - h, w, h);
    for (let j = 0; j < h / 4 - 1; j++)
      for (let k = 0; k < 2; k++) {
        if (rand() > 0.44) continue;
        c.fillStyle = i % 3 ? '#ffca888f' : '#bcffff93';
        c.fillRect(x + 2 + k * 4, y - h + 4 * j + 2, 2, 1.5);
      }
    line(c, x, y, x + 8, y, '#ffc0a8b2', 1.6);
    for (let j = 0; j < 9; j++) {
      c.fillStyle = '#f1bbdd50';
      c.fillRect(x + (rand() - 0.5) * 24, y + rand() * h * 1.66, 3 + rand() * 9, rand() * 1.8 + 0.6);
    }
  }
  for (let i = 0; i < 3024; i++) {
    const x = rand() * 2350 - 623,
      y = sea + rand() * 1301,
      w = rand() * 23 + 4;
    c.fillStyle = i % 3 === 0 ? '#80edff35' : i % 7 === 0 ? '#fba0d84b' : '#040d3d37';
    c.fillRect(x, y, w, 1 + rand() * 2.66);
    if (i % 88 === 0) glint(c, x, y, rand() * 4 + 3, '#a9f6ff');
  }
  // Long, broken moon path.
  for (let j = 0; j < 270; j++) {
    const u = rand();
    c.fillStyle = '#ffc7965e';
    c.fillRect(868 + (rand() - 0.5) * (41 + 142 * u), 183 + u * 432, rand() * 34, rand() * 2.65);
  }
}
// Approximate the promenade with a shallow arc, with a permanent individual
// spot for every profession, including the 15 careers at the studio.
export function bulb(p, index) {
  const r = (index - (p.jobs.length - 1) / 2) * Math.min(24, 147 / Math.max(1, p.jobs.length - 1));
  return [p.x + r, p.y + 53 - 0.00242 * r * r];
}
function island(c, p) {
  const { x, y, tint, n, full } = p;
  c.save();
  c.translate(x, y);
  const rng = dice(31 + 121 * p.index);
  const deck =
    'M-100 2 Q-104 -14 -74 -29 L-36 -45 Q-1 -59 39 -44 L78 -27 Q116 -8 95 14 Q71 44 15 51 Q-53 55 -90 23 Q-100 14 -100 2Z';
  const d = new Path2D(deck);
  oval(c, 1, 15, 111, 55, '#0614436e');
  for (let i = 0; i < 54; i++) {
    const sx = (rng() - 0.5) * 166,
      sy = rng() * 69 + 53 - 0.002 * sx * sx;
    c.fillStyle = n && i % 2 ? '#ffac7160' : '#6cc6fd3d';
    c.fillRect(sx - 6, sy, 4 + rng() * 14, 1 + rng() * 2);
  }
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(0, [17, 11, 5, -2][i]);
    c.fillStyle = ['#62cee797', '#101846', '#304087', n ? mix(tint, '#314682', 0.59) : '#42599c'][i];
    c.fill(d);
    c.strokeStyle = ['#85effe9e', '#080f39', '#141e59', n ? tint : '#7692e2'][i];
    c.lineWidth = 2.8;
    c.stroke(d);
    c.restore();
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (66 + j * 11),
        y = 51 - 0.0035 * x * x;
      line(c, x, y + 6, x, y + 15, ink, 3);
    }
  }
  if (full) {
    c.strokeStyle = '#ffc769';
    c.lineWidth = 4;
    c.stroke(d);
    c.strokeStyle = '#fffdc5';
    c.lineWidth = 1.5;
    c.stroke(d);
  }
  for (let k = 0; k < 17; k++) {
    const d = ((194 + k * 9.5) * Math.PI) / 180;
    line(c, Math.cos(d) * 89, Math.sin(d) * 41, Math.cos(d) * 86, Math.sin(d) * 38, '#aaaaf2b3', 1.22);
  }
  c.restore();
}
const routes = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 4],
  [0, 5],
  [1, 5],
  [1, 6],
  [2, 7],
  [3, 8],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [4, 9],
  [5, 9],
  [5, 10],
  [6, 10],
  [6, 11],
  [7, 11],
  [8, 12],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [9, 14],
  [10, 14],
  [10, 15],
  [11, 16],
  [12, 16],
  [12, 17],
  [13, 14],
  [14, 15],
  [15, 16],
  [16, 17],
  [13, 18],
  [14, 18],
  [17, 20],
];
function bridges(c, places) {
  for (const [a, b] of routes) {
    const l = places[a],
      r = places[b];
    const x = (l.x + r.x) / 2,
      y = (l.y + r.y) / 2,
      wide = !!l.n && !!r.n;
    line(c, x, y, x, y + 31, '#081944', 14);
    line(c, x, y + 7, x, y + 28, '#39497b', 8);
    for (const [v, w, k] of [
      ['#121641', 22, 10],
      [wide ? '#71838e' : '#5a60a1', 20, 6],
      ['#101437', 20, 2],
      [wide ? '#daa974' : '#8a82b4', 17, 0],
      ['#2a3164', 12, 0],
    ]) {
      line(c, l.x, l.y + k, r.x, r.y + k, v, w);
    }
    c.save();
    c.setLineDash([5, 9]);
    line(c, l.x, l.y, r.x, r.y, wide ? '#ffdc7f' : '#a9cdf1', 1.62);
    c.restore();
    for (const f of [0.39, 0.61]) {
      const dx = l.x + (r.x - l.x) * f,
        dy = l.y + (r.y - l.y) * f;
      line(c, dx, dy, dx, dy - 13, ink, 3);
      if (l.n || r.n) bloom(c, dx, dy - 14, 13, '#ffcd55', 0.7);
      orb(c, dx, dy - 14, 2.69, l.n || r.n ? '#ffde8c' : '#75aad9', ink, 1);
    }
  }
}
export function metropolis(c, places, skip = 0) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  bridges(c, places);
  for (const place of places) island(c, place);
  for (const p of places) {
    landmark(c, p);
    for (const [i, j] of p.jobs.entries()) {
      const [x, y] = bulb(p, i),
        lit = p.lit[i] && j.id !== skip;
      const r = p.jobs.length > 10 ? 4.34 : p.jobs.length > 6 ? 5.64 : 6.46;
      orb(c, x, y, r + 1.2, '#172653', ink, 1.5);
      if (lit) {
        bloom(c, x, y, 23, '#ff891b', 0.79);
        orb(c, x, y, r, '#ffc549', '#ffeba4', 1.6);
        glint(c, x, y, r + 3, '#fffece');
        for (let k = 0; k < 3; k++)
          line(c, x - 5 + k, y + 17 + 5 * k, x + 6 - k, y + 17 + 5 * k, k ? '#ffba5959' : '#ffb859a1', 2.24);
      } else orb(c, x, y, r * 0.59, '#657bc4');
    }
    if (p.full && !p.jobs.some((job) => job.id === skip)) gemStar(c, p.x + 68, p.y - 31, 14);
  }
  c.restore();
}
export function picture(c, blocks, save = false) {
  water(c);
  metropolis(c, blocks);
  if (save) {
    c.fillStyle = vertical(c, -85, 193, '#080b4277', '#04082900');
    c.fillRect(0, -85, width, 193);
    const total = blocks.reduce((v, p) => v + p.n, 0);
    c.save();
    c.translate(center, 2);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.textBaseline = 'middle';
    c.font = '1000 55px "Hiragino Sans","Noto Sans JP",sans-serif';
    c.strokeStyle = '#1c174a';
    c.lineWidth = 11;
    c.strokeText('星あかりの港', 0, 10);
    c.fillStyle = vertical(c, -24, 65, '#ffffe8', '#fff1b2', '#ffa75c');
    c.fillText('星あかりの港', 0, 10);
    for (const i of [-1, 1]) {
      gemStar(c, 202 * i, 6, 20);
      glint(c, i * 236, 4, 10);
    }
    box(c, -184, 55, 368, 47, 23, '#130f43de', '#ffd67e', 2.33);
    c.font = '800 23px system-ui';
    c.fillStyle = '#fff2c6';
    c.fillText('職業図鑑　' + total + ' / 100', 0, 79);
    c.font = '800 21px system-ui';
    c.fillStyle = '#eef0ff';
    c.fillText('人生スロット　 ✦　 ASOBIROOM', 0, height + 6);
    c.restore();
  }
}
