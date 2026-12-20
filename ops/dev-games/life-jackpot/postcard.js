// Backdrops for the saved 900 × 1160 career cards. All coordinates are in
// the 836 × 536 illustration window. Keep x=265..571 free for the portrait.
// Decorative variations are a function of the career, never another game draw.
import { path, orb, line, box, vertical, linear, bloom, glint, gemStar, TAU, dice } from './paint.js';
import { paintCity } from './harbor.js';

export const locations = [
  'hill',
  'hill',
  'home',
  'home',
  'town',
  'home',
  'studio',
  'campus',
  'campus',
  'cafe',
  'town',
  'depot',
  'town',
  'depot',
  'workshop',
  'field',
  'office',
  'hotel',
  'office',
  'stage',
  'books',
  'cafe',
  'town',
  'home',
  'studio',
  'town',
  'workshop',
  'studio',
  'books',
  'hill',
  'studio',
  'cafe',
  'cafe',
  'workshop',
  'workshop',
  'workshop',
  'hotel',
  'care',
  'rail',
  'office',
  'city',
  'city',
  'city',
  'city',
  'campus',
  'studio',
  'hill',
  'studio',
  'studio',
  'town',
  'studio',
  'studio',
  'workshop',
  'lab',
  'office',
  'city',
  'care',
  'care',
  'campus',
  'cafe',
  'lab',
  'flight',
  'flight',
  'city',
  'studio',
  'studio',
  'stage',
  'stage',
  'stage',
  'studio',
  'studio',
  'office',
  'care',
  'lab',
  'books',
  'care',
  'office',
  'flight',
  'stadium',
  'stadium',
  'stage',
  'stage',
  'stage',
  'office',
  'books',
  'lab',
  'city',
  'stage',
  'stage',
  'studio',
  'stadium',
  'space',
  'office',
  'city',
  'stage',
  'lab',
  'studio',
  'workshop',
  'home',
  'island',
];
const W = 836,
  H = 536,
  mid = W / 2;
const cream = '#fff4b5',
  sun = '#ffc160',
  wine = '#47203c',
  blue = '#122951',
  snow = '#f7ffff';
function eachSide(c, fn) {
  for (const side of [1, -1]) {
    c.save();
    c.translate(side === 1 ? 0 : W, 0);
    c.scale(side, 1);
    fn(side);
    c.restore();
  }
}
function wash(c, ...colors) {
  c.fillStyle = vertical(c, 0, H, ...colors);
  c.fillRect(0, 0, W, H);
}
function shine(c, x, y, r, col) {
  bloom(c, x, y, r * 4, col, 0.52);
  orb(c, x, y, r, cream);
  orb(c, x, y, r * 0.72, snow);
}
function gleam(c, x, y, w, d = 1) {
  path(c, `M${x} ${y}l${w} 0l${-w * 0.8} ${222 * d}h${-w}Z`, '#f9feff31');
}
function mountain(c, y, dy, ink, rng) {
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x < W + 115; x += 110) c.lineTo(x, y + (rng() - 0.5) * dy);
  c.lineTo(W, H);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
}
function clouds(c, rng) {
  for (let i = 0; i < 12; i++) {
    const x = W * rng(),
      y = 52 + 182 * rng();
    c.save();
    c.translate(x, y);
    c.scale(0.7 + rng(), 0.4 + 0.2 * rng());
    path(c, 'M-42 14Q-37 -2 -17 3Q2 -49 21 0Q35 -15 50 12Z', '#fff3db86');
    c.restore();
  }
}
function daylight(c, { rng, dusk }) {
  if (dusk) wash(c, '#222d78', '#ef657f', '#ffcc7b', '#343a79');
  else wash(c, '#24469a', '#56bcdb', '#acedd9', '#3184c7');
  clouds(c, rng);
  const x = dusk ? 690 : 151,
    y = dusk ? 203 : 164;
  bloom(c, x, y, 140, dusk ? '#ffe695' : '#ffeab9', 0.9);
  orb(c, x, y, 39, vertical(c, y - 39, 78, '#fffdf4', cream));
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate((dusk ? 128 : 650) + i * 40, 156 - 15 * i + 25 * (i % 2));
    c.rotate(i * 0.26 - 0.34);
    path(c, 'M-18 -5Q-6 -7 0 2Q10 -6 17 -5Q7 -1 0 9Q-6 0 -18 -5', '#304879');
    c.restore();
  }
}
function hill(c, e) {
  daylight(c, e);
  mountain(c, 277, 132, e.dusk ? '#9b668a' : '#409bbb', e.rng);
  mountain(c, 321, 110, e.dusk ? '#615487' : '#387694', e.rng);
  // Inland lake and the blue shadow of a trail.
  box(c, 0, 310, W, 158, 0, vertical(c, 310, 144, e.dusk ? '#e4978c' : '#7be7ea', '#22699b'));
  for (let i = 0; i < 66; i++) {
    const x = e.rng() * W,
      y = e.rng() * 66 + 313;
    line(c, x, y, x + e.rng() * 47, y, '#fffddd85', 2);
  }
  path(
    c,
    'M0 330Q114 331 450 389Q655 314 836 322V536H0Z',
    vertical(c, 326, 156, e.dusk ? '#cb8467' : '#7abf6d', e.dusk ? '#4e304e' : '#1c746f'),
  );
  path(c, 'M531 372Q340 389 399 407Q454 429 319 461H538Q554 427 441 405Q365 389 531 372', cream);
  for (const [x, y, s] of [
    [83, 340, 0.6],
    [36, 370, 1.08],
    [784, 341, 0.81],
    [826, 380, 1.45],
    [700, 373, 0.5],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    path(
      c,
      'M0 -128L-27 -67H-17L-42 -29H-27L-52 7L-6 3V33H6V3L51 7L27 -29H42L17 -67H28Z',
      e.dusk ? '#322c5b' : '#184963',
    );
    c.restore();
  }
  if (e.id === 30 || e.id === 47) {
    for (const [x, y, z] of [
      [145, 180, 1],
      [232, 141, 0.5],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(z, z);
      line(c, -14, 33, -8, 53, wine, 3);
      line(c, 14, 33, 8, 53, wine, 3);
      path(c, 'M-13 39C-85 -63 85 -63 13 39Z', '#d83c56', wine, 3);
      path(c, 'M-8 39C-39 -51 39 -51 8 39Z', '#fff0a1');
      box(c, -11, 50, 22, 19, 4, '#914029', wine, 3);
      c.restore();
    }
  } else {
    box(c, 132, 244, 12, 156, 2, wine);
    path(c, 'M80 247H175L199 266L174 284H80Z M193 294H98L77 312L98 328H193Z', sun, wine, 4);
    path(c, 'M108 265H166M155 257L167 265L155 273M161 310H107M118 302L106 310L118 318', null, wine, 4);
  }
}
function island(c, e) {
  daylight(c, e);
  box(c, 0, 241, W, 293, 0, vertical(c, 242, 176, '#1e7bca', '#27cedd', '#c6fdf4'));
  for (let i = 0; i < 110; i++) {
    const x = e.rng() * W,
      y = e.rng() * 150 + 247;
    line(c, x, y, x + e.rng() * 39, y, '#fffbb369', 2 + e.rng() * 2);
  }
  path(c, 'M575 298Q680 284 758 287Q790 291 783 300L737 311L625 310Z', blue);
  path(c, 'M654 288L695 198V285Z M702 190L744 276L702 287Z', cream);
  line(c, 699, 193, 699, 296, wine, 4);
  path(c, 'M0 349C225 356 525 424 836 336V536H0Z', vertical(c, 333, 112, '#fffffc', cream, sun));
  eachSide(c, () => {
    path(c, 'M-5 405Q68 265 51 111Q86 258 18 413Z', wine);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(53, 122);
      c.rotate(-1.6 + i * 0.63);
      path(c, 'M-10 6Q44 -55 141 12L112 1L117 11L49 -3L60 8Z', i % 2 ? '#08756c' : '#154968');
      c.restore();
    }
  });
}
function field(c, e) {
  daylight(c, e);
  mountain(c, 310, 100, '#428c9a', e.rng);
  path(c, 'M0 292Q478 353 836 284V536H0Z', vertical(c, 302, 158, '#ffdf6c', '#338559'));
  for (let i = -8; i <= 8; i++) {
    const x = mid + i * 140;
    c.beginPath();
    c.moveTo(385 + i * 55, 312);
    c.lineTo(x, 489);
    c.lineTo(x + 64, 489);
    c.closePath();
    c.fillStyle = '#4f873e';
    c.fill();
  }
  for (const x of [173, 684]) {
    path(c, `M${x - 10} 310L${x - 3} 184h7l19 128Z`, cream);
    c.save();
    c.translate(x, 184);
    for (let i = 0; i < 3; i++) {
      c.rotate(TAU / 3);
      path(c, 'M-7 0L-9 -44L11 -104L5 -10L0 5Z', '#fbf8dd', '#6587ac', 2);
    }
    orb(c, 0, 0, 10, '#ef535b');
    c.restore();
  }
  box(c, 0, 231, 133, 108, 2, '#b63143');
  path(c, 'M-20 242L46 192L148 243H-20Z', blue, cream, 5);
  box(c, 24, 274, 71, 63, 1, '#91374b', cream, 5);
  line(c, 24, 274, 95, 337, cream, 5);
  line(c, 24, 337, 95, 274, cream, 5);
}

// Midnight desk, academy and reading room.
function sill(c, x, y, w, h) {
  box(c, x - 7, y - 7, w + 14, h + 14, 12, '#411d39', '#ecaa5a', 6);
  box(c, x, y, w, h, 4, vertical(c, y, h, '#25317c', '#945493', '#ffbe72'));
  orb(c, x + w * 0.64, y + 63, 27, '#fffccc');
  orb(c, x + w * 0.64 - 9, y + 54, 24, '#563d7b');
  for (let i = 0; i < 10; i++)
    box(c, x + (i * w) / 10, y + h - ((i * 31) % 63) - 14, w / 10 + 1, ((i * 31) % 63) + 14, 3, blue);
  box(c, x + w * 0.5 - 5, y, 10, h, 1, wine);
  box(c, x, y + h * 0.5, w, 9, 1, wine);
  box(c, x - 16, y + h, w + 32, 13, 2, wine, sun, 2);
  gleam(c, x + 36, y + 8, 33, 0.74);
}
function books(c, e) {
  wash(c, '#361d43', '#81384a', '#512743');
  const spines = ['#476db1', '#c16d36', '#b63940', '#61764f', '#438480', '#b7804d'];
  for (let j = 0; j < 4; j++) {
    const y = 5 + 109 * j;
    for (let i = 0; i < 34; i++) {
      const h = Math.round(60 + e.rng() * 43),
        x = 25 * i;
      box(c, x, y + 99 - h, 23, h, 4, spines[Math.floor(e.rng() * 6)], wine, 2);
      for (const k of [8, 12, h - 10]) line(c, x + 4, y + 99 - h + k, x + 19, y + 99 - h + k, cream, 2);
      box(c, x + 7, y + 99 - h + 22, 8, h * 0.27, 1, '#fbd18e93');
    }
    box(c, 0, y + 99, W, 12, 2, '#894134', sun, 2);
    box(c, 0, y + 112, W, 12, 0, '#160d3b55');
  }
  lamp(c, 112, 165);
  c.save();
  c.translate(701, 264);
  c.rotate(-0.42);
  orb(c, 0, 0, 81, null, sun, 6);
  orb(c, 0, 0, 69, linear(c, -20, -58, 45, 64, '#94e9ee', '#498cc6', '#275492'), wine, 5);
  path(
    c,
    'M-64 -8L-50 -26L-45 -49L-28 -58L12 -43L30 -49L38 -35L13 -21L24 -11L12 -6L-21 -13L-26 -4L-42 2L-46 28L-58 24Z M9 9L39 16L55 39L27 60L11 55L16 32L-2 22Z',
    '#a4cb6d',
  );
  line(c, 0, -83, 0, 82, '#f8efbe60', 2);
  c.restore();
  line(c, 701, 346, 701, 380, sun, 12);
  box(c, 643, 378, 115, 16, 6, wine, sun, 3);
}
function lamp(c, x, y) {
  line(c, x, -3, x, y, '#d98e53', 6);
  bloom(c, x, y + 14, 112, '#ffd261', 0.84);
  orb(c, x, y + 17, 22, cream);
  glint(c, x, y + 16, 23, snow);
  c.save();
  c.translate(x, y);
  path(c, 'M-55 21Q-46 -2 -30 -6L-22 -34H24L31 -6Q46 -2 55 21Z', vertical(c, -35, 55, '#9d4452', wine), sun, 5);
  line(c, -27, -4, 26, -4, cream, 3);
  c.restore();
}
function deskTop(c) {
  box(c, 0, 350, W, 186, 1, vertical(c, 350, 106, '#fbb171', '#8d4946', wine));
  line(c, 0, 385, W, 385, cream, 4);
  line(c, 0, 413, W, 413, '#45173685', 8);
}
function home(c, e) {
  wash(c, '#522145', '#ae5550', '#622549');
  for (let i = 0; i < 34; i++) line(c, 25 * i, 0, 25 * i, 369, '#ef9f6855', 4);
  sill(c, 566, 55, 220, 244);
  lamp(c, 140, 144);
  deskTop(c);
  box(c, 15, 245, 175, 107, 10, blue, cream, 5);
  box(c, 25, 254, 155, 82, 4, vertical(c, 253, 82, '#143871', '#8866b2'));
  orb(c, 103, 293, 26, '#fcbe64');
  gemStar(c, 103, 293, 19);
  box(c, 0, 348, 206, 10, 3, '#efcaaa', wine, 3);
  for (let j = 0; j < 3; j++) box(c, 694 - j * 14, 325 + j * 17, 93, 18, 2, j === 1 ? '#43a1b6' : sun, wine, 3);
  if (e.id === 99) gemStar(c, 729, 273, 44, cream, sun, '#ca6641', 0.13);
}
function campus(c, e) {
  wash(c, '#462f47', '#f29f61', '#723f39');
  box(c, 20, 22, 796, 282, 4, vertical(c, 22, 280, '#196070', '#24534c', '#1f434a'), '#c98650', 13);
  box(c, 6, 307, 822, 12, 3, '#c87c4b', wine, 3);
  c.fillStyle = '#e6ffe5';
  c.textAlign = 'left';
  c.font = 'bold italic 44px serif';
  c.fillText(e.id === 59 ? 'y=ax+b' : 'A B C', 64, 164);
  c.fillText(e.id === 9 ? 'x² + y²' : '1 + 2 = 3', 52, 235);
  path(c, 'M605 237L709 119L780 237Z M711 119V237M714 219H730V237', null, '#ffd670', 5);
  path(c, 'M600 258L659 262L700 251L742 259', null, '#ff919b', 5);
  orb(c, 184, 220, 44, null, '#ff8271', 4);
  line(c, 86, 300, 133, 300, snow, 9);
  deskTop(c);
  for (const s of [0, 1]) {
    const x = 52 + 639 * s;
    box(c, x, 326, 116, 39, 5, blue, wine, 4);
    box(c, x + 4, 333, 109, 24, 2, '#d0e7dc');
  }
}
function care(c, e) {
  wash(c, '#236c95', '#4cc0c5', '#c2fff7', '#5479b3');
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++) box(c, 107 * i + 2, 99 * j + 2, 103, 94, 6, '#faffff23', '#b7eff37a', 2);
  box(c, 38, 113, 161, 144, 18, '#f4fcff', '#317496', 6);
  box(c, 92, 134, 54, 102, 6, '#ff3955');
  box(c, 68, 160, 102, 51, 6, '#ff3955');
  box(c, 591, 147, 232, 132, 13, '#1a4772', snow, 7);
  path(c, 'M603 218H640L658 198L670 235L688 172L704 256L720 205L746 221H810', null, '#64ffd0', 6);
  for (let i = 0; i < 6; i++) orb(c, 637 + i * 19, 310, 6, i < 4 ? '#2582af' : cream);
  for (const x of [76, 133, 661, 743]) {
    box(c, x, 342, 43, 74, 11, snow, '#248db5', 4);
    box(c, x + 6, 332, 31, 15, 3, '#335998');
    box(c, x + 3, 365, 36, 25, 0, x % 2 ? '#2f72ce' : '#ed6464');
  }
  line(c, 0, 419, W, 419, blue, 10);
}

// Street shops, neon studio and the performance hall.
function canopy(c, accent) {
  for (let i = 0; i < 16; i++) {
    let x = i * 53 - 6;
    const col = i % 2 ? cream : accent;
    path(c, `M${x} 0h54v120q-28 43 -54 0Z`, col, wine, 3);
    line(c, x + 6, 11, x + 6, 109, '#ffffff63', 5);
  }
  line(c, 0, 112, W, 112, wine, 3);
}
function town(c, e) {
  wash(c, '#3562a0', '#f9ba6b', '#8e4066');
  for (let i = 0; i < 4; i++)
    box(c, i * 230 + 20, 82, 209, 262, 8, vertical(c, 100, 228, '#073457', '#267890', '#89bfb1'), wine, 9);
  for (let i = 0; i < 13; i++) gleam(c, 62 * i, 129, i % 2 ? 12 : 24);
  canopy(c, e.id % 2 ? '#ce295d' : '#0a826f');
  for (let i = 0; i < 13; i++) {
    const x = 30 + i * 67,
      h = (i % 3) * 23;
    box(c, x, 283 - h, 55, 61 + h, 4, ['#675689', '#ce3757', '#ef8922', '#327e6f'][i % 4], wine, 4);
    path(c, `M${x + 12} ${287 - h}a15 23 0 1 1 30 0`, null, cream, 4);
    path(c, `M${x + 5} ${300 - h}h22l9 11l-9 11h-22Z`, '#ffedac');
  }
  box(c, 0, 337, W, 108, 1, '#b44a39', wine, 6);
  for (let i = 0; i < 20; i++) line(c, 40 * i, 353, 40 * i, 434, wine, 4);
  line(c, 0, 339, W, 339, '#fbd687', 11);
}
function cafe(c, e) {
  wash(c, '#7e2e4b', '#bd4b41', '#ffb454');
  for (let i = 0; i < 11; i++)
    for (let j = -1; j < 9; j++)
      box(c, j * 105 + (i % 2) * 53, i * 41, 101, 37, 4, (i + j) % 3 ? '#833238' : '#9e3940');
  const a = e.id === 33;
  canopy(c, a ? '#dd773c' : '#ca3850');
  box(c, 41, 157, 156, 142, 10, '#194343', '#ecc07d', 7);
  c.textAlign = 'center';
  c.fillStyle = '#fffbd9';
  c.font = 'bold italic 37px serif';
  c.fillText(a ? 'BAKE' : e.id === 32 ? 'CHEF' : 'MENU', 118, 201, 135);
  for (let i = 0; i < 3; i++) line(c, 61, 231 + 18 * i, 161 - i * 12, 231 + 18 * i, cream, 4);
  lamp(c, 713, 168);
  deskTop(c);
  if (a) {
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(60 + 30 * j, 324);
      c.rotate(-0.38 + 0.37 * j);
      box(c, -14, -78, 36, 122, 16, linear(c, -14, 0, 25, 0, sun, '#d26125'), wine, 3);
      for (let i = 0; i < 4; i++) line(c, -6, -53 + i * 20, 12, -63 + i * 20, cream, 6);
      c.restore();
    }
  } else {
    orb(c, 157, 320, 27, null, snow, 12);
    path(c, 'M32 291H155V326Q155 359 116 363H71Q32 359 32 326Z', vertical(c, 290, 80, snow, '#ffc98b'), wine, 4);
    line(c, 19, 365, 160, 365, cream, 9);
    path(c, 'M81 277Q49 255 79 238Q103 220 75 199M117 277Q94 257 114 243', null, '#ffffffb2', 8);
  }
  for (let i = 0; i < 3; i++) {
    const x = 661 + i * 49;
    box(c, x, 286 - 15 * (i % 2), 38, 74 + 15 * (i % 2), 10, i % 2 ? '#cb2c39' : '#1b8062', wine, 4);
    box(c, x + 11, 254 - 15 * (i % 2), 15, 36, 4, sun, wine, 4);
    box(c, x + 2, 306, 34, 29, 4, snow);
    orb(c, x + 19, 320, 8, wine);
  }
}
function hotel(c) {
  wash(c, '#34142b', '#b24557', '#85334b');
  for (let i = 0; i < 14; i++) line(c, 62 * i, 0, 62 * i, 349, '#f9a65150', 3);
  eachSide(c, () => {
    box(c, 54, 65, 112, 239, 50, vertical(c, 53, 232, '#8f6484', '#daa774', '#fddeb4'), sun, 8);
    gleam(c, 118, 93, 42, 0.7);
    line(c, 35, 123, 35, 223, sun, 8);
    shine(c, 36, 170, 14, sun);
  });
  deskTop(c);
  box(c, 38, 345, 153, 22, 8, wine, cream, 3);
  path(
    c,
    'M51 339Q55 278 114 277Q174 278 181 339Z',
    linear(c, 50, 280, 181, 347, '#ee8717', cream, '#ad6020'),
    wine,
    4,
  );
  orb(c, 114, 275, 12, sun, wine, 3);
  glint(c, 140, 300, 17, snow);
  for (let i = 0; i < 4; i++) orb(c, 683 + i * 26, 328 - (i % 2) * 15, 19, i % 2 ? '#fa7f8f' : '#e35268', cream, 3);
}
function screen(c, x, y, accent, e) {
  box(c, x, y, 180, 127, 10, '#1d143f', accent, 5);
  box(c, x + 12, y + 13, 156, 99, 5, vertical(c, y, 107, '#071830', '#343479'));
  if (e.id === 70 || e.id === 52 || e.id === 90) {
    path(c, `M${x + 36} ${y + 91}l29 -38l20 21l32 -48l29 65Z`, accent);
    orb(c, x + 54, y + 40, 11, cream);
  } else if ([25, 31, 46, 49, 66, 71, 97].includes(e.id)) {
    for (let i = 0; i < 17; i++) {
      const a = 5 + e.rng() * 36;
      line(c, x + 26 + 8 * i, y + 62 - a, x + 26 + 8 * i, y + 62 + a, i % 2 ? '#ff6b99' : accent, 5);
    }
  } else
    for (let i = 0; i < 6; i++) {
      const a = x + 27 + (i % 3) * 17;
      line(c, a, y + 28 + 13 * i, a + 23 + 54 * e.rng(), y + 28 + 13 * i, [cream, accent, '#fd73bb'][i % 3], 5);
    }
}
function studio(c, e) {
  wash(c, '#150e3b', '#1d336a', '#401779', '#080c26');
  const neon = e.id % 2 ? '#ff4ebb' : '#47ecf9';
  for (let i = 0; i < 7; i++) line(c, 0, 91 + i * 45, W, 91 + i * 45, '#6c87e741', 4);
  eachSide(c, () => {
    line(c, 11, 9, 214, 0, neon, 9);
    line(c, 13, 0, 13, 398, neon, 8);
    line(c, 117, 259, 117, 360, '#0b1033', 23);
    line(c, 53, 349, 180, 349, neon, 6);
    bloom(c, 109, 195, 193, neon, 0.65);
  });
  screen(c, 26, 132, neon, e);
  screen(c, 630, 148, '#84e4ff', e);
  box(c, 0, 354, W, 143, 2, '#111435');
  line(c, 0, 369, W, 369, neon, 5);
  for (let i = 0; i < 40; i++) orb(c, i * 21, 401, 7, i % 4 ? neon : cream);
}
function stage(c, e) {
  wash(c, '#190d38', '#4d2472', '#986088', '#412675');
  const rose = e.id % 2 ? '#da2055' : '#972d89';
  eachSide(c, () => {
    for (let j = 0; j < 5; j++)
      path(
        c,
        `M0 0H${249 - j * 42}Q${216 - j * 39} 165 61 266L${191 - 37 * j} 452H0Z`,
        linear(c, 0, 0, 254 - j * 42, 77, wine, rose, '#731543', wine),
        '#fbb54370',
        3,
      );
    line(c, 9, 257, 85, 268, sun, 14);
    line(c, 9, 268, 82, 279, cream, 6);
    path(c, 'M210 0L525 458H224L178 0Z', '#fff9a835');
    path(c, 'M287 0L480 444H58L279 0Z', '#b8f8ff26');
    for (let i = 0; i < 10; i++) shine(c, 116 + i * 34, 352 - Math.sin(i * 0.155) * 57, 7, sun);
  });
  box(c, 0, 405, W, 94, 12, '#95284b', sun, 8);
  for (let i = 0; i < 48; i++) orb(c, i * 18, 429, 5, cream);
  gemStar(c, mid, 48, 40);
}

function city(c, e) {
  paintCity(c, W, H, e.id % 2 === 0 ? 8 : -1);
  for (let x = 0; x < W; x += 100) box(c, x, 375, 5, 51, 1, '#231545');
  line(c, 0, 374, W, 374, blue, 7);
  line(c, 0, 374, W, 374, '#f5a96e', 2);
}
function office(c, e) {
  paintCity(c, W, H, e.dusk ? 8 : 2);
  for (let i = 0; i < 8; i++) {
    const x = i * 127;
    gleam(c, x + 89, 12, 36, 1.6);
    box(c, x - 7, 0, 15, 365, 0, blue, '#789cc4', 2);
  }
  line(c, 0, 236, W, 236, blue, 11);
  deskTop(c);
  box(c, 24, 149, 182, 150, 8, '#ecf6f2', blue, 7);
  for (let i = 0; i < 5; i++) {
    const h = 33 + 15 * i;
    box(c, 47 + i * 30, 280 - h, 17, h, 3, i % 2 ? '#1682b5' : '#1a9a90');
  }
  path(c, 'M43 223L78 199L119 208L173 169M147 169H173V193', null, '#cf3057', 7);
  box(c, 676, 243, 151, 119, 12, '#243255', '#c78362', 6);
  box(c, 712, 221, 75, 25, 8, null, blue, 9);
  line(c, 682, 281, 822, 281, sun, 3);
  box(c, 741, 262, 26, 34, 5, sun);
}
function depot(c) {
  wash(c, '#22446f', '#518599', '#7fa394', '#70474e');
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 7; i++) {
      const x = i * 131 - 53 + (j % 2) * 53,
        y = j * 101 + 22;
      box(c, x, y, 124, 92, 5, linear(c, x, y, x + 97, y + 71, '#fadc93', '#c6753e'), wine, 4);
      box(c, x + 43, y + 1, 28, 38, 0, '#e6a450');
      box(c, x + 13, y + 43, 65, 34, 1, cream);
      for (let k = 0; k < 11; k++) line(c, x + 19 + 5 * k, y + 48, x + 19 + 5 * k, y + 70, wine, (k % 2) + 2);
      line(c, x + 7, y + 4, x + 117, y + 4, cream, 3);
    }
    line(c, 0, 118 + 101 * j, W, 118 + 101 * j, blue, 7);
  }
}
function workshop(c, e) {
  const dark = '#21345b',
    yellow = '#ffbc33';
  wash(c, '#22386a', '#295273', '#52a4b5', '#213255');
  for (let x = 0; x < W; x += 46) for (let y = 0; y < 390; y += 52) orb(c, x + 13, y + 18, 4, dark);
  eachSide(c, (s) => {
    c.save();
    c.translate(100, 210);
    c.rotate(0.4 * s);
    const metal = linear(c, -103, -104, 98, 132, '#82b4cd', '#f1feff', '#8fc4c2', '#def2fb');
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8);
      box(c, -18, -97, 36, 51, 6, '#b5d2e3', dark, 4);
    }
    orb(c, 0, 0, 73, metal, dark, 4);
    orb(c, 0, 0, 54, '#426783');
    orb(c, 0, 0, 37, metal, dark, 4);
    orb(c, 0, 0, 20, dark);
    c.restore();
    box(c, 80, 344, 128, 71, 7, e.id % 2 ? '#ad363a' : '#2b74a4', dark, 6);
    box(c, 115, 330, 58, 14, 2, null, dark, 6);
    line(c, 82, 372, 206, 372, dark, 5);
    box(c, 134, 359, 21, 26, 4, yellow, dark, 3);
  });
  box(c, 0, 410, W, 38, 0, dark);
  for (let x = -15; x < W; x += 52) path(c, `M${x} 448l24 -38h28l-24 38Z`, yellow);
}
function lab(c, e) {
  wash(c, '#0c3059', '#147794', '#67d9d5', '#3977a7');
  const atom = e.id % 2 ? '#74fff0' : '#f5dd75';
  for (let i = 0; i < 11; i++) line(c, i * 80, 0, i * 80, 348, '#99ecff34', 2);
  for (let i = 0; i < 7; i++) line(c, 0, i * 52, W, i * 52, '#99ecff34', 2);
  for (let j = 0; j < 3; j++) {
    c.save();
    c.translate(117, 220);
    c.rotate((j * TAU) / 6 + 0.2);
    c.beginPath();
    c.ellipse(0, 0, 95, 31, 0, 0, TAU);
    c.strokeStyle = atom;
    c.lineWidth = 5;
    c.stroke();
    shine(c, 95, 0, 6, atom);
    c.restore();
  }
  bloom(c, 117, 220, 83, snow, 0.62);
  orb(c, 117, 220, 16, snow);
  box(c, 0, 389, W, 140, 0, '#1e4f86', snow, 6);
  for (let j = 0; j < 2; j++) {
    c.save();
    c.translate(678 + 114 * j, 382);
    const col = j ? '#45fb96' : '#ef55de';
    if (j) c.scale(0.69, 0.69);
    path(c, 'M-23 -188H23V-107L62 -20Q70 0 51 0H-51Q-71 0 -62 -20L-23 -107Z', '#ffffff30', snow, 6);
    path(c, 'M-35 -66Q0 -82 35 -66L57 -17Q60 -6 50 -6H-50Q-59 -6 -56 -17Z', col);
    line(c, -34, -190, 34, -190, snow, 10);
    for (let i = 0; i < 7; i++) orb(c, 30 * e.rng() - 15, -72 - i * 24, 4 + e.rng() * 7, null, snow, 2);
    c.restore();
  }
}

function rail(c, e) {
  daylight(c, e);
  mountain(c, 230, 129, '#317e98', e.rng);
  for (let j = 0; j < 6; j++) {
    const x = j * 147;
    line(c, x, 21, x, 309, blue, 9);
    line(c, x - 31, 101, x + 31, 101, blue, 6);
    path(c, `M${x} 101q73 26 147 0`, null, blue, 3);
  }
  box(c, 91, 187, 812, 205, 72, vertical(c, 189, 205, '#ffffff', '#cddeec', '#5488a7'), blue, 5);
  path(c, 'M92 214Q92 187 153 197H837V294H91Z', '#255283', blue, 4);
  for (let i = 0; i < 10; i++) box(c, 114 + i * 83, 204, 67, 81, 7, '#112c4c', '#699ea6', 4);
  box(c, 93, 310, W, 21, 0, '#ef4349');
  shine(c, 137, 345, 15, sun);
  line(c, 0, 395, W, 395, wine, 13);
  line(c, 0, 419, W, 419, wine, 10);
}
function flight(c, e) {
  daylight(c, e);
  mountain(c, 336, 50, '#396e9b', e.rng);
  // Takeoff across the horizon, and a control tower.
  c.save();
  c.translate(99, 176);
  c.rotate(-0.36);
  path(
    c,
    'M-88 0L-110 -36H-89L-53 -6H2L-46 -55H-19L57 -9H103Q132 -8 139 4Q121 16 60 13L-12 60H-40L9 12L-59 10Z',
    snow,
    blue,
    4,
  );
  path(c, 'M-109 -35H-90L-50 -5H-83Z', '#ee4446');
  for (let i = 0; i < 10; i++) orb(c, -50 + 16 * i, 2, 3, blue);
  c.restore();
  box(c, 681, 222, 57, 153, 0, '#d5dde4', blue, 4);
  path(c, 'M648 173H777L749 231H667Z', vertical(c, 180, 50, '#45c3de', '#205074'), blue, 6);
  for (let i = 0; i < 3; i++) line(c, 692 + i * 20, 180, 692 + i * 20, 221, cream, 2);
  line(c, 710, 165, 710, 95, blue, 5);
  shine(c, 710, 92, 6, '#fe6a53');
  box(c, 629, 163, 157, 17, 2, blue);
  box(c, 0, 372, W, 177, 1, '#445684');
  for (let i = 0; i < 11; i++) line(c, i * 83, 396, i * 83 + 42, 396, sun, 8);
}
function stadium(c, e) {
  wash(c, '#070f39', '#27377f', '#4e9cdb');
  eachSide(c, () => {
    line(c, 77, 118, 77, 317, blue, 14);
    path(c, 'M1 102H147L450 351H173Z', '#a3dbff44');
    box(c, -6, 83, 180, 81, 4, blue);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) shine(c, 8 + 23 * i, 99 + j * 25, 9, '#c6f5ff');
    bloom(c, 87, 128, 118, '#dbf4ff', 0.88);
  });
  box(c, 0, 226, W, 116, 1, blue);
  for (let i = 0; i < 360; i++)
    orb(c, e.rng() * W, 233 + e.rng() * 87, 2 + e.rng() * 3, [sun, cream, snow, '#f56c4a', '#61c3ff'][i % 5]);
  line(c, 0, 218, W, 218, cream, 6);
  box(c, 0, 327, W, 201, 0, vertical(c, 328, 111, '#56c87c', '#198c5b'));
  if (e.id === 79) {
    path(c, 'M74 420L420 335L776 420L420 603Z', '#da7e49', snow, 6);
    for (const x of [88, 749]) box(c, x, 391, 44, 21, 3, snow);
  } else {
    path(c, 'M11 408L246 332H627L830 408ZM12 373H829', null, snow, 5);
    if (e.id === 91) {
      for (let j = 0; j < 4; j++) {
        const y = 344 + j * 22;
        box(c, 0, y, W, 22, 0, '#c55242');
        line(c, 0, y, W, y, snow, 3);
      }
    }
  }
}
function space(c, e) {
  wash(c, '#090d31', '#372971', '#633785', '#171b47');
  for (let i = 0; i < 210; i++) orb(c, e.rng() * W, e.rng() * 346, 0.5 + 2 * e.rng(), i % 3 ? snow : '#88eaff');
  bloom(c, 132, 202, 182, '#fc82ff', 0.42);
  c.save();
  c.translate(121, 184);
  c.rotate(-0.45);
  orb(c, 0, 0, 60, vertical(c, -60, 120, cream, '#f69258', '#a33d79'));
  c.beginPath();
  c.ellipse(0, 0, 109, 17, 0, -0.4, Math.PI + 0.42);
  c.strokeStyle = cream;
  c.lineWidth = 8;
  c.stroke();
  c.restore();
  orb(c, 665, 175, 25, '#c2f1ff');
  orb(c, 418, 999, 683, vertical(c, 316, 120, '#5afcff', '#3787d4', '#112469'), '#92fbff', 13);
  orb(c, 418, 999, 695, null, '#91ebff6e', 17);
}
const worlds = {
  hill,
  home,
  town,
  studio,
  campus,
  cafe,
  depot,
  workshop,
  field,
  office,
  hotel,
  stage,
  books,
  care,
  rail,
  city,
  lab,
  flight,
  stadium,
  space,
  island,
};
export function postcard(c, id, setting = locations[id - 1]) {
  const e = { id, rng: dice(913 * id + 77), dusk: id % 2 === 1 };
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.clip();
  worlds[setting](c, e);
  // A soft vignette keeps the white-gold job number legible against any palette.
  const shade = c.createRadialGradient(mid, 216, 118, mid, 216, 520);
  shade.addColorStop(0, '#25286100');
  shade.addColorStop(1, '#060a387a');
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  c.restore();
}
