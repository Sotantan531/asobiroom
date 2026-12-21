// All one hundred careers have a fixed costume and a keepsake to carry.
// Slots in this table correspond to job IDs (not rarity or sorted book order).
import { orb, path, box, bloom, vertical, linear, TAU, glint, line, stamp, icons, gemStar } from './paint.js';
import { crown } from './marquee.js';
const ink = '#281441',
  red = '#dc2844',
  white = '#fff8e8';
export const wardrobes = [
  'cap compass',
  'hood compass',
  'sleep moon',
  'helmet home',
  'cap wallet',
  'sleep bolt',
  'beret star',
  'grad bag',
  'band book',
  'visor fork',
  'bow bag',
  'cap parcel',
  'scarf broom',
  'cap truck',
  'helmet bolt',
  'straw leaf',
  'specs pen',
  'bell bell',
  'phones chat',
  'helmet music',
  'specs book',
  'beret coffee',
  'visor cart',
  'scarf home',
  'cap camera',
  'visor crown',
  'band hammer',
  'beret pen',
  'grad cup',
  'straw compass',
  'phones camera',
  'chef fork',
  'chef coffee',
  'band ruler',
  'helmet spark',
  'cap wrench',
  'beret snips',
  'nurse heart',
  'pilot train',
  'suite bag',
  'suite home',
  'fire drop',
  'pilot shield',
  'specs school',
  'bow heart',
  'phones film',
  'beret camera',
  'beret jewel',
  'phones mic',
  'visor wallet',
  'specs code',
  'phones pad',
  'helmet ruler',
  'specs bolt',
  'suite chart',
  'beret ruler',
  'nurse bag',
  'nurse bolt',
  'specs scholar',
  'chef leaf',
  'goggle flask',
  'helmet plane',
  'suite planet',
  'cap pen',
  'specs brush',
  'phones music',
  'bow mic',
  'top mask',
  'bow music',
  'goggle pad',
  'phones cup',
  'hood chart',
  'nurse pulse',
  'specs pill',
  'suite scale',
  'nurse paw',
  'specs chart',
  'pilot plane',
  'band ball',
  'band soccer',
  'bow bolt',
  'bow star',
  'top star',
  'suite crown',
  'beret book',
  'goggle code',
  'top chart',
  'top film',
  'beret music',
  'goggle star',
  'band cup',
  'space planet',
  'top bag',
  'helmet school',
  'bow jewel',
  'goggle jewel',
  'phones crown',
  'goggle spark',
  'crown home',
  'crown clover',
];
const props = {
  fork: 'M5 3V9Q5 13 9 13Q13 13 13 9V3M9 3V21M19 4Q15 9 17 13H19M19 3V21',
  parcel: 'M3 7L12 3L21 7V17L12 21L3 17ZM3 7L12 11L21 7M12 11V21M8 5L16 9V13',
  broom: 'M20 3L12 12M14 14L10 10Q4 11 2 18Q8 22 14 20Z M8 17L6 20',
  truck:
    'M2 5H14V16H2ZM14 9H18L22 13V16H14M8 18A2 2 0 1 1 4 18A2 2 0 1 1 8 18M20 18A2 2 0 1 1 16 18A2 2 0 1 1 20 18',
  bell: 'M5 12Q5 5 12 5Q19 5 19 12L21 17H3ZM12 3V5M9 20Q12 22 15 20',
  coffee: 'M3 8H17V13Q17 19 10 19Q3 19 3 13ZM17 9C23 7 23 16 17 15M4 21H18M8 5V3M12 5V3',
  cart: 'M2 4H5L7 15H19L22 8H6M10 19A1 1 0 1 1 9 18M18 19A1 1 0 1 1 17 18',
  camera: 'M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
  hammer: 'M3 19L13 9L16 12L6 22ZM9 6L13 2L22 11L18 15Z',
  ruler: 'M2 18L18 2L22 6L6 22ZM7 14L9 16M10 11L11 12M13 8L15 10M16 5L17 6',
  spark: 'M8 15C1 10 6 2 12 2C19 2 22 10 16 15L15 17H9ZM10 21H14M12 17V10L9 8M12 10L15 8',
  wrench: 'M3 18L11 10C9 6 13 1 18 3L15 6L18 9L21 6Q23 14 14 13L6 21Z',
  snips: 'M9 7A3 3 0 1 1 3 7A3 3 0 1 1 9 7L21 19M9 17A3 3 0 1 1 3 17A3 3 0 1 1 9 17L21 5',
  train: 'M5 6Q5 3 9 3H15Q19 3 19 6V16H5ZM6 11H18M12 5V11M8 14H9M15 14H16M9 16L5 21M15 16L19 21M7 20H17',
  shield: 'M3 5L12 2L21 5Q21 18 12 22Q3 18 3 5ZM8 12L11 15L16 9',
  drop: 'M12 2Q5 11 5 14C5 24 19 24 19 14Q19 11 12 2ZM9 14Q9 17 12 18',
  film: 'M3 5H21V19H3ZM7 6V18M17 6V18M3 10H7M17 10H21M3 14H7M17 14H21',
  mic: 'M9 6C9 2 15 2 15 6V12C15 16 9 16 9 12ZM5 10C5 20 19 20 19 10M12 18V22',
  code: 'M8 6L2 12L8 18M16 6L22 12L16 18M14 4L10 20',
  pad: 'M5 7C8 5 16 5 19 7Q24 21 20 19L16 15H8L4 19Q0 20 5 7ZM6 11H10M8 9V13M15 11H16M18 9H19',
  chart: 'M3 3V21H21M7 16V12M12 16V10M17 16V6M6 9L18 3',
  flask: 'M8 3H16M10 4V10L4 19Q4 21 7 21H17Q20 21 20 19L14 10V4M7 14H17',
  plane: 'M12 2Q10 3 10 9L2 14V16L10 14V19L7 21H17L14 19V14L22 16V14L14 9Q14 3 12 2Z',
  brush: 'M9 14L18 3Q24 1 21 6L11 16ZM8 14C2 14 6 19 2 20C12 23 14 15 8 14Z',
  mask: 'M3 6Q12 9 21 6Q21 20 12 21Q3 20 3 6ZM6 11L9 12M15 12L18 11M9 16Q12 18 15 16',
  pulse: 'M2 13H7L10 5L15 19L18 13H22',
  pill: 'M4 14L14 4C18 0 24 6 20 10L10 20C6 24 0 18 4 14ZM9 9L15 15',
  scale: 'M12 3V21M7 21H17M4 6H20M5 7L2 14Q5 19 8 14ZM19 7L16 14Q19 19 22 14Z',
  paw: 'M7 20C1 18 9 10 12 11C16 11 22 18 17 20ZM6 10Q2 11 3 7Q6 6 6 10M18 10Q22 11 21 7Q18 6 18 10M10 7Q7 7 8 4Q11 3 10 7M14 7Q17 7 16 4Q13 3 14 7',
  ball: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M6 6Q13 12 6 18M18 6Q11 12 18 18',
  soccer:
    'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 8L16 11L15 15H9L8 11ZM12 8V3M16 11L20 9M8 11L4 9M9 15L7 19M15 15L17 19',
};
Object.assign(icons, props);
const coat = ['#e93d52', '#4457c5', '#017d83', '#bf426f', '#3b57a3', '#682f9c', '#974862', '#0c70ac'];
function headwear(c, key, color) {
  c.save();
  c.translate(0, -28);
  const dark = vertical(c, -39, 48, '#7e87bf', '#2d347a', '#151742'),
    fabric = vertical(c, -36, 47, '#ffba94', color, color, '#2f245f');
  const gilt = vertical(c, -40, 41, '#ffffa8', '#fbb94e', '#d3780e');
  const glaze = vertical(c, -51, 63, '#fff', '#fffde4', '#b2c8ed');
  if (key === 'grad') {
    path(c, 'M-29 -21H29V0Q0 -10 -29 0Z', dark, ink, 3);
    path(c, 'M-54 -27L0 -45L54 -27L0 -10Z', dark, ink, 3);
    path(c, 'M0 -26L39 -21V7', null, '#ffd65b', 3);
    orb(c, 39, 7, 4, '#ffd65b');
  } else if (key === 'crown') {
    crown(c, 0, -3, 0.65);
  } else if (key === 'space') {
    orb(c, 0, 34, 81, '#cfefff42', ink, 10);
    orb(c, 0, 34, 81, null, '#d6f6ff', 5);
    path(c, 'M-62 -3Q-45 -32 -18 -33', null, white, 5);
    for (let s of [-1, 1]) box(c, s * 76 - 7, 21, 14, 30, 6, glaze, ink, 3);
  } else if (key === 'chef') {
    path(
      c,
      'M-30 3L-32 -19C-62 -23 -50 -54 -26 -47C-17 -68 13 -69 24 -46C53 -54 60 -18 32 -19L29 3Z',
      glaze,
      ink,
      3,
    );
    line(c, -30, -6, 30, -6, red, 4);
    path(c, 'M-15 -26L-12 -14M15 -26L12 -14', null, '#8aa2ce', 3);
  } else if (key === 'bow') {
    c.translate(22, -10);
    c.rotate(0.43);
    path(c, 'M0 0Q-37 -31 -26 1Q-36 32 0 5Q38 32 27 0Q36 -32 0 0Z', fabric, ink, 3);
    orb(c, 0, 3, 9, '#fff8aa', ink, 3);
  } else if (key === 'beret') {
    c.rotate(-0.25);
    path(c, 'M-38 -2Q-68 -28 -3 -37Q58 -39 32 -4Z', fabric, ink, 3);
    box(c, -35, -9, 68, 12, 5, dark, ink, 2);
    line(c, 1, -38, 5, -43, ink, 6);
    gemStar(c, -21, -17, 8);
  } else if (key === 'helmet' || key === 'fire') {
    const v = key === 'fire' ? red : '#fcba29';
    path(c, 'M-39 -4C-37 -55 37 -55 39 -4Z', v, ink, 3.5);
    box(c, -6, -44, 12, 36, 5, v, ink, 2.5);
    box(c, -46, -9, 92, 12, 5, v, ink, 3);
    if (key === 'fire') {
      orb(c, 0, -17, 13, gilt, ink, 2);
      stamp(c, 0, -17, 14, 'drop', ink);
    } else path(c, 'M-29 -16Q-28 -24 -20 -28', null, white, 3);
  } else if (key === 'phones') {
    path(c, 'M-56 38C-59 -67 57 -67 56 38', null, ink, 12);
    path(c, 'M-56 38C-59 -67 57 -67 56 38', null, color, 6);
    for (const v of [-1, 1]) box(c, v * 55 - 9, 19, 18, 35, 7, fabric, ink, 3);
  } else if (key === 'cap' || key === 'visor') {
    if (key === 'cap') {
      path(c, 'M-32 -4Q-26 -57 21 -31Q35 -22 35 -5Z', fabric, ink, 3);
      orb(c, 2, -36, 4, ink);
      gemStar(c, 8, -20, 10);
    }
    path(c, 'M-33 -9Q11 -14 43 -5Q70 9 14 3L-32 2Z', color, ink, 3);
  } else if (key === 'straw') {
    path(c, 'M-31 -12Q-28 -51 0 -42Q31 -51 31 -12Z', gilt, ink, 3);
    box(c, -32, -20, 64, 15, 4, red, ink, 3);
    box(c, -53, -9, 106, 13, 6, '#ffe291', ink, 3);
  } else if (key === 'nurse') {
    path(c, 'M-25 -2L-33 -30Q0 -43 33 -30L25 -2Z', glaze, ink, 3);
    line(c, -9, -19, 9, -19, red, 6);
    line(c, 0, -28, 0, -10, red, 6);
  } else if (key === 'pilot' || key === 'bell') {
    path(c, 'M-30 -7L-41 -27L0 -43L41 -27L30 -7Z', key === 'pilot' ? dark : fabric, ink, 3);
    box(c, -30, -11, 64, 13, 6, dark, ink, 3);
    line(c, -29, -11, 29, -11, '#fff482', 3);
    gemStar(c, 0, -26, 11);
  } else if (key === 'top') {
    path(c, 'M-23 -4L-29 -52H29L23 -4Z', dark, ink, 3);
    box(c, -23, -22, 46, 17, 3, color, ink, 2);
    box(c, -42, -10, 84, 10, 5, dark, ink, 3);
  } else if (key === 'band') {
    path(c, 'M-29 -8L-54 -22L-48 -6L-55 3L-26 0Z', red, ink, 2);
    box(c, -37, -13, 74, 15, 5, white, ink, 3);
    orb(c, 0, -6, 6, red);
  } else if (key === 'hood' || key === 'sleep') {
    path(c, 'M-34 -2Q-39 -59 16 -42Q48 -35 53 6Q30 -17 28 -4Z', fabric, ink, 3);
    box(c, -38, -12, 71, 15, 5, glaze, ink, 3);
    orb(c, 52, 3, 9, white, ink, 3);
  }
  c.restore();
}

export function mascot(c, x, y, size, key = 'cap', prop = 'star', id = 1, pose = 0, acting = null) {
  const coatColor = coat[(id * 7 + Math.floor(id / 7)) % coat.length],
    tint = id % 3 ? '#ffca24' : '#ffbf1a';
  c.save();
  c.translate(x, y);
  c.scale(size / 197, size / 197);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = '#080b3369';
  c.beginPath();
  c.ellipse(0, 84, 58, 9, 0, 0, TAU);
  c.fill();
  // Active scenes can animate the joints. Career cards keep their original pose.
  const { gait = 0, wave = 0, look = 0, blink = false, cheer = false, pensive = false, hop = 0 } = acting || {};
  c.translate(0, -4 * Math.sin(pose) - hop);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(24 * side + gait * side * 8, 69 - Math.max(0, gait * side) * 9);
    c.rotate(side * gait * 0.27);
    c.scale(side, 1);
    path(
      c,
      'M-11 12Q-18 -1 -5 -15L12 -10Q31 -7 25 10Q19 18 -11 12Z',
      vertical(c, -9, 23, coatColor, coatColor, ink),
      ink,
      3,
    );
    line(c, -7, 9, 20, 9, '#ffd686', 3);
    c.restore();
  }
  const px = 64 + wave * 9,
    py = 26 - wave * 14;
  const arm = `M41 44Q54 ${54 - wave * 14} ${px + 2} ${py + 1}`;
  path(c, arm, null, ink, 20);
  path(c, arm, null, '#ffb02e', 13);
  box(c, -38, 22, 76, 47, 17, vertical(c, 23, 48, coatColor, coatColor, ink), ink, 4);
  path(c, 'M-18 30L0 61L18 30Z', '#fff6cb', ink, 1);
  if (key === 'suite' || key === 'specs' || key === 'pilot')
    path(c, 'M-5 42L5 42L3 48L7 56L0 63L-7 56L-3 48Z', red, ink, 1.4);
  else if (key === 'scarf') path(c, 'M-30 38L33 38L37 65L23 62L23 49L-32 47Z', red, ink, 3);
  else {
    orb(c, 0, 52, 3, '#fcde64', ink, 1);
    orb(c, 0, 61, 3, '#fcde64', ink, 1);
  }
  c.save();
  c.translate(0, -2);
  c.rotate(Math.sin(pose) * 0.049 + look * 0.089);
  // A rounded five-pointed face, lit from the upper left.
  const outline =
    'M-10 -58Q0 -75 11 -58L27 -31L58 -26Q82 -22 64 -5L43 14L47 41Q52 64 31 54L0 39L-31 54Q-52 64 -47 41L-43 14L-64 -5Q-82 -22 -58 -26L-27 -31Z';
  path(c, outline, vertical(c, -50, 106, '#fff398', '#ffdc29', tint, '#ff8b12'), ink, 5);
  path(c, 'M-60 -18L-25 -23L-11 -45', null, '#fffcca', 5);
  path(c, 'M-38 45L0 29L37 46', null, '#ffb731', 5);
  c.save();
  c.translate(look * 6, 0);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 16, -1);
    if (blink) line(c, -6, 1, 6, 1, ink, 4);
    else if (cheer || (!pensive && side === 1 && id % 6 === 2)) path(c, 'M-6 3Q0 -8 6 3', null, ink, 4.8);
    else {
      box(c, -4.8, -8, 9.6, 16, 5, ink);
      orb(c, -1.45, -4, 1.8, white);
    }
    c.scale(1, 0.53);
    orb(c, side * 11, 19, 8, '#fa7951');
    c.restore();
  }
  if (pensive) path(c, 'M-6 18 Q0 14 6 18', null, ink, 3);
  else if (cheer || id % 3 === 0) path(c, 'M-8 12Q0 18 8 12Q5 29 0 27Q-5 28 -8 12Z', '#cf334a', ink, 2.7);
  else path(c, 'M-7 12Q0 21 7 12', null, ink, 3.5);
  if (key === 'specs' || key === 'goggle' || key === 'suite') {
    for (let s of [-1, 1]) {
      if (key === 'goggle') box(c, s * 17 - 14, -14, 28, 23, 7, '#69dfff5c', ink, 4);
      else orb(c, 16 * s, -2, 12.5, '#66eaff2e', ink, 2.6);
    }
    line(c, -4, -5, 4, -5, ink, 3);
  }
  c.restore();
  headwear(c, key, coatColor);
  c.restore();
  c.save();
  c.translate(-48, 37);
  c.rotate(-0.235 + gait * 0.097);
  const pale = id % 2 ? '#f7f0cd' : '#fff9ed';
  orb(c, 0, 0, 29, linear(c, -12, -24, 12, 29, '#fff7a0', '#e57210', '#ffe269'), ink, 4);
  orb(c, 0, 0, 24, pale, '#ba691f', 1.7);
  stamp(c, 0, 0, 32, prop, coatColor, 2.45);
  glint(c, 17, -19, 10);
  c.restore();
  orb(c, -27, 55, 10, '#ffdf62', ink, 3);
  orb(c, px, py, 11, '#ffdc48', ink, 3);
  glint(c, px - 2, py - 22, 9);
  c.restore();
}
export function profession(c, job, x, y, size, pose = 0) {
  const [key, prop] = wardrobes[job.id - 1].split(' ');
  mascot(c, x, y, size, key, prop, job.id, pose);
}
export const chapterClothes = [
  'sleep',
  'hood',
  'cap',
  'band',
  'grad',
  'phones',
  'grad',
  'scarf',
  'grad',
  'beret',
  'suite',
  'suite',
];
export function vignette(canvas, age, prop, contest = false) {
  const c = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(w * 0.5, h * 0.5);
  const k = h / 211;
  c.scale(k, k);
  bloom(c, 0, 0, 148, contest ? '#63bdfd' : '#fb8ddb', 0.75);
  for (let j = 0; j < 12; j++) {
    const a = (TAU * j) / 12;
    const x = Math.sin(a) * 142,
      y = Math.cos(a) * 76;
    if (j % 6 !== 0) glint(c, x, y, j % 2 ? 9 : 5, j % 2 ? white : '#ffdd77');
  }
  mascot(c, 0, 2, 212, contest ? 'grad' : chapterClothes[age], prop, age);
  c.restore();
}
export function workMark(canvas, job) {
  canvas.width = 162;
  canvas.height = 162;
  profession(canvas.getContext('2d'), job, 81, 80, 166);
}
