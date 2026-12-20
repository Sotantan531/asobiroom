import { orb, box, line, bloom, stamp, gemStar, TAU, vertical } from './paint.js';
import { ink, poly, oval, at, build } from './foundry.js';
const chalk = '#fcdfcc',
  pink = '#fb558d',
  sand = '#ffc261',
  mint = '#67ead8',
  sky = '#40b2ed';
const ruby = '#f34e57',
  plum = '#984ed7',
  aqua = '#3989ee';
const metal = '#b3d8ec',
  leaf = '#179b81';
function clock(c, x, y, r) {
  orb(c, x, y, r, '#fff6c3', ink, 2);
  line(c, x, y, x + r * 0.53, y + r * 0.17, ink, 1.93);
  line(c, x, y, x - 0.5, y - r * 0.66, ink, 2.2);
  orb(c, x, y, 1.7, ruby);
}
function sign(c, x, y, icon, color, k = 29) {
  const r = k * 0.64;
  orb(c, x, y, r + 2, ink);
  orb(c, x, y, r, color, '#fff2b3', 1.86);
  stamp(c, x, y, k, icon, '#fff7d5', 2.1);
}
function cliff(a) {
  const { c, lit, cylinder, spire, hut, tree, glow, add } = a;
  tree(-36, 10, 0.99, leaf, true);
  tree(-51, 5, 0.65, leaf, true);
  const foot = [-8, -3];
  for (let i = 0; i < 4; i++) cylinder(...foot, i * 18, 20 - i * 1.42, 20, i % 2 ? ruby : chalk);
  cylinder(...foot, 70, 22, 5, '#424478');
  cylinder(...foot, 74, 14, 18, glow, true);
  cylinder(...foot, 91, 17, 4, ruby);
  spire(...foot, 95, 18, 13, ruby);
  for (const side of [-1, 1]) line(c, -4 + side * 8, -82, -4 + side * 8, -97, ink, 1.9);
  add(...foot, 110, glow, 3);
  if (lit) {
    bloom(c, -4, -87, 39, '#ffdc74', 0.71);
    const beam = c.createLinearGradient(-4, -88, -102, -91);
    beam.addColorStop(0, '#fff7bdaf');
    beam.addColorStop(1, '#fff5ad00');
    poly(
      c,
      [
        [-5, -83],
        [-132, -49],
        [-132, -105],
        [-6, -91],
      ],
      beam,
    );
  }
  hut(7, -34, 34, 25, 24, chalk, aqua);
}
function space(a) {
  const { c, bar, cylinder, add, block, slab, spire, lit } = a;
  slab(-44, -37, 0, 77, 74, 8, metal);
  block(-38, 3, 16, 14, 13, 76, aqua, 1, 4);
  for (let j = 0; j < 3; j++) {
    bar([-33, 11, 29 + j * 28], [0, 0, 29 + j * 28], '#de7f5d', 6);
  }
  for (const x of [-11, 11]) {
    cylinder(x, -x, 13, 7, 47, '#ff8e46');
    spire(x, -x, 60, 7, 15, ruby);
  }
  cylinder(0, 0, 15, 15, 68, '#f4ffff');
  for (const h of [24, 69, 82]) cylinder(0, 0, h, 16, 5, h === 69 ? aqua : ink);
  spire(0, 0, 87, 16, 32, ruby);
  orb(c, -3, -58, 7, sky, ink, 2);
  orb(c, -5, -61, 2.2, '#c1ffff');
  for (const s of [-1, 1])
    poly(
      c,
      [
        [s * 10, -43],
        [s * 23, -13],
        [s * 12, -20],
      ],
      ruby,
      ink,
    );
  if (lit) bloom(c, 0, -9, 30, '#ffc351', 0.9);
  for (let i = -1; i <= 1; i++) add(21 + i * 13, 23 - i * 13, 13, sand, 3.3);
}
function science(a) {
  const { c, cylinder, slab, add, paint, lit, block, glow } = a;
  block(-41, -17, 0, 68, 32, 35, metal, 5, 2);
  cylinder(-8, 4, 35, 30, 10, aqua, true);
  c.save();
  c.translate(-10, -46);
  c.beginPath();
  c.arc(0, 0, 29, Math.PI, TAU);
  c.ellipse(0, 0, 29, 9, 0, 0, Math.PI);
  c.fillStyle = vertical(c, -33, 43, paint('#ccfbff'), paint('#79adee'), paint('#51359f'));
  c.fill();
  c.strokeStyle = ink;
  c.stroke();
  c.beginPath();
  c.ellipse(0, 0, 15, 28, 0, Math.PI * 1.08, TAU);
  c.strokeStyle = a.dark;
  c.lineWidth = 7;
  c.stroke();
  c.rotate(0.78);
  box(c, -7, -58, 14, 49, 4, paint('#e2f5ff'), ink, 2);
  box(c, -10, -55, 20, 8, 2, ink);
  box(c, -10, -60, 20, 6, 2, glow, ink);
  c.restore();
  slab(18, -31, 1, 22, 33, 36, plum, mint);
  cylinder(26, -21, 36, 8, 16, '#afc4ff');
  add(26, -21, 56, lit ? '#ffe68a' : '#aa93fd', 4);
}
function airport(a) {
  const { c, cylinder, block, glow, add, bar, slab } = a;
  cylinder(-26, 17, 0, 12, 53, metal);
  cylinder(-26, 17, 51, 21, 7, ink);
  cylinder(-26, 17, 56, 18, 14, glow);
  cylinder(-26, 17, 69, 20, 4, chalk);
  bar([-26, 17, 68], [-26, 17, 94], ink, 3);
  add(-26, 17, 94, ruby, 3);
  block(-17, -35, 0, 55, 42, 32, aqua, 5);
  slab(-21, -39, 30, 61, 48, 5, metal);
  c.save();
  c.translate(24, -62);
  c.rotate(-0.32);
  poly(
    c,
    [
      [-17, -4],
      [-29, -24],
      [-16, -25],
      [5, -7],
      [29, -6],
      [37, 0],
      [23, 6],
      [8, 7],
      [-7, 26],
      [-18, 25],
      [-10, 6],
      [-34, 4],
      [-43, -9],
      [-36, -12],
      [-25, -4],
    ],
    '#d9f8ff',
    ink,
    1.9,
  );
  line(c, -24, 0, 33, 0, '#2875bf', 2.7);
  for (let j = 0; j < 5; j++) orb(c, -9 + j * 6, -2, 1.24, ink);
  poly(
    c,
    [
      [-42, -9],
      [-35, -10],
      [-27, -3],
      [-36, -3],
    ],
    ruby,
  );
  c.restore();
}
function farm(a) {
  const { c, cylinder, spire, tree, fan, bar, glow, lit, hut } = a;
  for (let i = 0; i < 7; i++) {
    bar([-43 + i * 11, -15, 1], [-43 + i * 11, 29, 1], i % 2 ? '#7eb645' : '#e49847', 6);
    for (let j = 0; j < 4; j++) {
      const [x, y] = at(-38 + i * 11, -10 + j * 10, 1);
      orb(c, x, y, 3, lit ? '#fcda5a' : '#9faa56', ink, 1);
    }
  }
  tree(61, -3, 0.99, '#37b779');
  hut(-33, -35, 31, 30, 24, chalk, ruby);
  cylinder(9, 0, 0, 20, 49, '#fff0c2');
  spire(9, 0, 49, 22, 25, ruby);
  box(c, 0, -22, 11, 15, 2, glow, ink, 2);
  fan(c, 8, -45, 39, 0.57);
}
function school(a) {
  const { c, tree, block, slab, spire, add } = a;
  block(-41, -12, 0, 78, 32, 39, chalk, 5, 2);
  slab(-42, -13, 39, 80, 35, 5, aqua);
  block(-12, 6, 0, 24, 24, 70, '#ffb998', 2, 3);
  slab(-16, 2, 66, 32, 32, 6, chalk);
  spire(0, 18, 75, 21, 24, aqua);
  add(0, 18, 99, '#fff7ae', 2.8);
  clock(c, -8, -49, 10.5);
  for (const x of [-57, -42, 51]) tree(x, x === 51 ? 10 : 2, x === -42 ? 0.84 : 1.25, '#ff87ab');
}
function library(a) {
  const { c, bar, slab, face, block, add } = a;
  block(-32, -26, 4, 62, 42, 39, '#dc745e', 4, 2);
  slab(-39, -24, 0, 73, 60, 5, metal);
  for (let i = 0; i < 5; i++) {
    const x = -32 + i * 14;
    bar([x, 24, 3], [x, 24, 39], ink, 8);
    bar([x, 24, 3], [x, 24, 39], chalk, 5);
    add(x, 25, 39, '#ffd575', 2.4);
  }
  slab(-36, -29, 38, 68, 60, 7, chalk);
  face(
    [
      [-34, 31, 45],
      [-2, 31, 70],
      [30, 31, 45],
    ],
    '#fa908b',
  );
  face(
    [
      [-2, 31, 70],
      [30, 31, 45],
      [30, -27, 45],
      [-2, -27, 70],
    ],
    '#b03c69',
  );
  face(
    [
      [-2, 31, 70],
      [-2, -27, 70],
      [-34, -27, 45],
      [-34, 31, 45],
    ],
    '#fc937f',
  );
  sign(c, -14, -55, 'book', '#773ca5', 22);
}
function office(a) {
  const { block, bar, add, slab } = a;
  block(-24, -37, 0, 41, 37, 111, '#3f78b3', 4, 6);
  slab(-26, -39, 110, 45, 41, 5, metal);
  block(-15, -29, 115, 13, 18, 7, '#526494', 1, 1);
  bar([3, -21, 121], [3, -21, 141], metal, 2);
  add(3, -21, 141, ruby, 2.8);
  block(-37, -2, 0, 31, 42, 72, '#5060be', 3, 4);
  slab(-38, -3, 72, 33, 44, 4, '#83beef');
  block(0, 4, 0, 25, 24, 41, '#b06e9e', 2, 2);
}
function hospital(a) {
  const { c, block, slab, bar, glow, tree } = a;
  block(-36, -20, 0, 68, 37, 61, '#dcf4f6', 5, 3);
  block(-6, -19, 54, 22, 26, 17, '#f8f6ea', 1, 1);
  slab(-38, -22, 61, 73, 41, 5, '#84cfef');
  block(-12, 8, 1, 27, 22, 15, glow, 2);
  slab(-14, 6, 16, 31, 28, 3, mint);
  bar([-36, 18, 42], [32, 18, 42], '#7aecdd', 3);
  orb(c, -14, -61, 16, '#fff5db', ink, 2);
  line(c, -14, -71, -14, -51, ruby, 7);
  line(c, -24, -61, -4, -61, ruby, 7);
  tree(57, 8, 0.95, leaf, true);
}
function homes(a) {
  const { tree, hut, slab } = a;
  tree(-18, -25, 1.12, leaf, true);
  tree(-42, 4, 1.25);
  hut(-30, -33, 36, 24, 40, chalk, plum);
  hut(-30, 0, 36, 26, 28, '#fcc091', ruby);
  hut(12, -17, 32, 26, 33, '#9cafed', aqua);
  slab(21, 21, 0, 16, 13, 8, '#eb82bd');
  tree(55, 15, 0.88, '#59c662');
}

function market(a) {
  const { block, face, slab, add } = a;
  for (let j = -1; j <= 1; j++) {
    const x = j * 36 - 16,
      h = 39 + (j ? 0 : 18);
    const color = [ruby, sand, mint][j + 1];
    block(x, -23, 0, 33, 38, h, chalk, 2, 2);
    slab(x - 1, -24, h, 35, 40, 5, color);
    for (let i = 0; i < 6; i++) {
      const u = x + i * 5.5;
      face(
        [
          [u, 15, 22],
          [u + 5.5, 15, 22],
          [u + 5.5, 25, 17],
          [u, 25, 17],
        ],
        i % 2 ? color : chalk,
        ink,
        0.7,
      );
    }
    add(x + 18, 15, h + 4, color, 3.5);
  }
  sign(a.c, -11, -47, 'bag', ruby, 19);
}
function plaza(a) {
  const { c, slab, bar, lit, block, add } = a;
  block(-56, -9, 0, 31, 25, 36, chalk, 2, 2);
  block(19, -28, 0, 29, 29, 26, metal, 2);
  for (const d of [-1, 1]) {
    line(c, d * 33, 14, d * 10, -61, ink, 8);
    line(c, d * 33, 14, d * 10, -61, ruby, 5);
    line(c, d * 10, -61, d * 3, -100, ruby, 4.5);
    line(c, d * 20, -28, -d * 10, -57, ruby, 3.4);
    line(c, d * 20, -28, -d * 27, -8, ruby, 3.3);
    line(c, d * 10, -61, -d * 8, -78, ruby, 2.6);
    line(c, d * 28, -1, d * 23, -15, chalk, 5);
  }
  slab(-13, -13, 51, 26, 26, 11, lit ? '#ffd682' : '#9997ba', chalk);
  slab(-8, -8, 85, 16, 16, 9, ruby);
  bar([0, 0, 97], [0, 0, 134], chalk, 4);
  for (let h = 102; h <= 130; h += 10) bar([0, 0, h - 6], [0, 0, h], ruby, 4.5);
  add(0, 0, 136, '#ffe292', 4);
  if (lit) bloom(c, 0, -51, 58, '#fa732c', 0.62);
}
function stadium(a) {
  const { c, glow, lit, paint, add } = a;
  const r = 62;
  cylinderLights(a, -52, -6);
  cylinderLights(a, 50, -8);
  oval(c, 0, 4, r, 32, '#283874', ink, 2.3);
  for (let i = 0; i < 26; i++) {
    const t = (i * Math.PI) / 26,
      x = Math.cos(t) * r,
      y = Math.sin(t) * 32;
    line(c, x, y - 14, x, y + 4, i % 2 ? '#81a3df' : '#324887', 3);
  }
  oval(c, 0, -14, r, 32, paint('#aecce4'), ink, 2);
  oval(c, 0, -14, r - 5, 27, paint(aqua), glow, 2);
  oval(c, 0, -13, r - 14, 21, paint(ruby), ink);
  oval(c, 0, -9, r - 17, 16, paint('#20b376'), '#ceffb9', 1.5);
  for (const point of [
    [0, -21],
    [-24, -9],
    [25, -9],
    [0, 3],
  ])
    box(c, point[0] - 2.5, point[1] - 1.8, 5, 3.6, 0.5, chalk);
  for (let j = 0; j < 20; j++) {
    const t = (j / 20) * TAU;
    orb(c, 53 * Math.cos(t), -14 + 24 * Math.sin(t), 1.68, lit ? chalk : '#69a2d4');
  }
  add(26, -12, 29, ruby, 3);
}
function cylinderLights(a, x, y) {
  const { c, lit, glow } = a;
  line(c, x, y, x, y - 60, ink, 4);
  box(c, x - 11, y - 66, 22, 14, 2, '#5673b2', ink, 2);
  if (lit) bloom(c, x, y - 59, 26, '#a0fafd', 0.68);
  for (let i = -1; i < 2; i++) for (let j = 0; j < 2; j++) orb(c, x + i * 6, y - 63 + 7 * j, 2.5, glow);
}
function station(a) {
  const { c, block, bar, roof, glow, slab } = a;
  block(-37, -32, 0, 65, 37, 30, '#61a1cd', 4);
  roof(-39, -35, 31, 67, 44, 17, mint);
  clock(c, -4, -42, 12.1);
  for (const x of [-25, 26]) bar([x, 26, 0], [x, 26, 24], metal, 5);
  slab(-42, 0, 21, 76, 32, 2, '#4274aa', glow);
  for (let i = 0; i < 3; i++) {
    const x = -41 + i * 28;
    block(x, 27, 0, 26, 13, 14, metal, 3);
    bar([x, 40, 5], [x + 26, 40, 5], ruby, 2);
  }
}
function bakery(a) {
  const { c, hut, face, tree, slab, cylinder, glow, lit } = a;
  tree(48, -6, 1.1, '#faa56b');
  hut(-35, -26, 70, 39, 42, '#ffd293', '#bd554b', false);
  for (let i = 0; i < 9; i++) {
    const x = -33 + i * 7.5;
    face(
      [
        [x, 13, 31],
        [x + 7.5, 13, 31],
        [x + 7.5, 26, 23],
        [x, 26, 23],
      ],
      i % 2 ? chalk : '#fa624c',
      ink,
      0.8,
    );
  }
  for (let i = 0; i < 2; i++) cylinder(9 - i * 32, 34, 0, 8, 7, '#f99457');
  slab(-14, 11, 0, 12, 8, 6, mint);
  oval(c, 24, -59, 17, 8, null, ink, 6);
  oval(c, 24, -59, 17, 8, null, chalk, 3);
  cylinder(6, -8, 45, 18, 22, chalk, true);
  oval(c, 12, -67, 14, 5, '#5c3351', glow);
  if (lit) bloom(c, 11, -69, 24, '#ffbf51', 0.68);
  for (const w of [-6, 6]) {
    c.beginPath();
    c.moveTo(12 + w, -69);
    c.bezierCurveTo(2 + w, -73, 24 + w, -78, 12 + w, -88);
    c.strokeStyle = '#ffebd2c4';
    c.lineWidth = 3;
    c.stroke();
  }
}
function stage(a) {
  const { c, lit, glow, slab, block, tree } = a;
  block(-29, -21, 0, 63, 50, 45, '#973e9b', 5, 2);
  for (let j = 0; j < 4; j++)
    slab(-22 + j * 2, -23 + j * 2, 45 + j * 5, 51 - j * 4, 39 - j * 4, 6, j % 2 ? ruby : '#d44d91');
  for (let i = 0; i < 2; i++) {
    const X = i === 0 ? -47 : 47;
    tree(X, 6, 1.27, '#eb86ba');
    line(c, X, 2, X, -56, '#be809d', 2.9);
    poly(
      c,
      [
        [X, -52],
        [X, -32],
        [X + 18, -42],
      ],
      pink,
      ink,
    );
  }
  box(c, -45, -51, 83, 27, 5, '#95295d', ink, 2);
  box(c, -42, -49, 77, 20, 3, ink, glow, 1.9);
  for (let j = 0; j < 7; j++) {
    orb(c, -34 + j * 10, -54, 2.8, glow, ink);
    orb(c, -34 + j * 10, -22, 2.5, glow, ink);
  }
  for (let i = -1; i < 2; i++) gemStar(c, -5 + 20 * i, -38, i === 0 ? 11 : 7);
  sign(c, -3, -72, 'music', lit ? pink : plum, 24);
}
function broadcast(a) {
  const { c, block, slab, glow, bar, add } = a;
  block(-38, -24, 0, 42, 30, 66, plum, 3, 4);
  block(3, -17, 0, 32, 37, 46, '#83588e', 3, 2);
  slab(-42, -28, 66, 51, 38, 6, metal);
  bar([-16, -8, 71], [-16, -8, 119], '#d8a4ff', 5);
  for (const side of [-1, 1]) {
    bar([-16 + side * 18, -8, 71], [-16, -8, 104], metal, 3);
    for (const r of [12, 20]) {
      const ang = side === 1 ? 0 : Math.PI;
      c.beginPath();
      c.arc(-7, -126, r, ang - 0.69, ang + 0.69);
      c.lineWidth = 3.4;
      c.strokeStyle = glow;
      c.stroke();
    }
  }
  add(-16, -8, 115, ruby, 5);
  box(c, -37, -53, 63, 41, 9, '#161a45', ink, 2);
  box(c, -34, -50, 57, 35, 6, '#332369', mint, 2.1);
  for (const i of [-1, 1]) line(c, -15 + 6 * i, -32, -15 - 6 * i, -32, glow, 4.1);
  line(c, -15, -38, -15, -26, glow, 4);
  orb(c, 6, -31, 3.5, pink);
  orb(c, 14, -37, 3.5, sand);
}

function works(a) {
  const { c, block, cylinder, face, slab, glow } = a;
  for (const x of [0, 19]) {
    cylinder(x, -36, 0, 9, 70, metal);
    for (const h of [42, 59]) cylinder(x, -36, h, 9, 8, ruby);
    for (let j = 0; j < 3; j++) {
      const [x0, y0] = at(x, -36, 79 + 10 * j);
      orb(c, x0 + j * j * 3, y0, 8 + j * 1.9, '#ffe5fb5c');
    }
  }
  block(-34, -23, 0, 63, 51, 31, '#af6978', 4);
  for (let j = 0; j < 3; j++) {
    const x = -34 + j * 21;
    face(
      [
        [x, 28, 31],
        [x + 21, 28, 31],
        [x + 21, 28, 49],
      ],
      glow,
    );
    face(
      [
        [x, 28, 31],
        [x + 21, 28, 49],
        [x + 21, -23, 49],
        [x, -23, 31],
      ],
      '#779fc3',
    );
  }
  slab(28, 23, 0, 15, 19, 11, sand);
  sign(c, -22, -21, 'bolt', ruby, 21);
}
function hotel(a) {
  const { c, block, slab, tree, add } = a;
  block(-32, -25, 0, 60, 47, 48, '#ea9b99', 4, 3);
  slab(-34, -27, 48, 64, 50, 5, chalk);
  for (let i = 0; i < 2; i++) {
    const x = -31 + i * 39;
    block(x, -8, 44, 23, 29, 33, chalk, 2, 2);
    a.spire(x + 11, 6, 77, 18, 25, ruby);
    add(x + 11, 6, 102, sand, 3.3);
  }
  for (let k = -1; k < 2; k++) gemStar(c, k * 14 - 9, -39, 7);
  tree(-57, 5, 1.04, leaf);
  tree(47, 6, 0.8, leaf, true);
}
function oasis(a) {
  const { c, lit, glow, slab } = a;
  oval(c, 0, 0, 77, 29, '#98c7a9');
  oval(c, -7, 3, 60, 23, '#e8c07e');
  for (const x of [-48, 30]) {
    const y = x < 0 ? -4 : 6;
    const x1 = x - 4;
    line(c, x, y, x1, y - 52, '#744864', 7);
    for (let j = 0; j < 7; j++) {
      c.save();
      c.translate(x1, y - 52);
      c.rotate((j * TAU) / 7);
      poly(
        c,
        [
          [0, 0],
          [18, -9],
          [31, 3],
          [14, -1],
        ],
        j % 2 ? '#66d889' : '#289b80',
        ink,
        1.25,
      );
      c.restore();
    }
    orb(c, x1 - 2, y - 48, 4, '#93584b', ink);
  }
  slab(-12, -8, 0, 23, 18, 17, '#a5524c', sand);
  stamp(c, -1, -36, 47, 'jewel', lit ? '#75fff7' : glow, 3);
  oval(c, -2, -53, 8, 4, '#affbef7d');
  for (const x of [-24, 9, 17, -37])
    for (let i = 0; i < (x === 17 ? 2 : 4); i++) oval(c, x, 11 - i * 4, 7, 3.8, sand, ink, 1.25);
}
function docks(a) {
  const { c, slab, bar, block, glow, add } = a;
  for (const x of [-18, 5]) for (const z of [-19, 11]) slab(x, z, 0, 18, 19, 18, z === -19 ? aqua : ruby);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) bar([i * 23 - 13, j * 21 - 11, 2], [i * 9 - 13, j * 8 - 11, 67], sand, 5);
  slab(-33, -32, 62, 38, 32, 8, '#dfa654');
  block(-20, -23, 70, 19, 22, 17, '#ff9374', 2);
  bar([-54, -16, 73], [57, -16, 73], ink, 9);
  bar([-54, -16, 73], [57, -16, 73], sand, 5);
  bar([-54, -16, 76], [-12, -16, 108], metal, 2.5);
  bar([-12, -16, 108], [57, -16, 76], metal, 2.5);
  bar([-12, -16, 74], [-12, -16, 108], sand, 5);
  add(-12, -16, 108, ruby, 3.7);
  bar([43, -16, 71], [43, -16, 43], ink, 2.5);
  slab(31, -26, 26, 27, 18, 17, mint, glow);
  for (let i = 0; i < 4; i++) line(c, 10 + i * 5, 5 + i * 2, 10 + i * 5, 17 + i * 2, '#fff7cb5e', 1.6);
}
const art = {
  hill: cliff,
  space,
  lab: science,
  flight: airport,
  field: farm,
  campus: school,
  books: library,
  office,
  care: hospital,
  home: homes,
  town: market,
  city: plaza,
  stadium,
  rail: station,
  cafe: bakery,
  stage,
  studio: broadcast,
  workshop: works,
  hotel,
  island: oasis,
  depot: docks,
};

export function landmark(c, place) {
  const a = build(c, place);
  c.save();
  c.translate(place.x, place.y);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (place.n) bloom(c, 0, -26, 104, place.tint, place.full ? 0.68 : 0.44);
  const ground = a.lit ? '#344c80' : '#243876';
  oval(c, 0, 3, 85, 33, ground);
  if (place.id !== 'island') {
    a.tree(-70, 2, 0.82, place.index % 2 ? '#548ed1' : '#319581', true);
    a.tree(-79, 8, 0.63, leaf);
    a.tree(67, -5, 0.81, leaf, true);
    a.tree(75, 5, 0.68, place.index % 3 ? '#69a4b5' : '#ec96b6');
    oval(c, 3, 1, 62, 25, '#0c144db2');
  }
  art[place.id](a);
  c.restore();
}
