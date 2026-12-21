// The 14 original competitions have different assignments, props and cues.
// Coordinates relative to the centre of the act. t only advances during it.
import { bloom, box, orb, path, line, stamp, glint, gemStar, vertical, TAU } from './paint.js';
const { sin, cos, PI, max } = Math;
const ink = '#170f39',
  milk = '#fff8d7',
  gold = '#ffe680',
  aqua = '#83f2ff',
  pink = '#ff5688',
  plum = '#564c9a';
const ease = (t) => t * t * (3 - 2 * t);
const navy = (c, y = -48, h = 96) => vertical(c, y, h, '#65679d', '#313568', '#202142');
const shell = (c, y = -48, h = 96) => vertical(c, y, h, '#fff8c7', '#fff9fa', '#a2b6da');
const brass = (c, y = -50, h = 100) => vertical(c, y, h, '#fff5a7', '#ffb227', '#bc5511', '#ffe171');

function launch(c, t) {
  const firing = sin(PI * t);
  c.save();
  c.translate(0, 15 - 33 * ease(t));
  c.rotate(-0.27 + 0.52 * t);
  if (t > 0) {
    bloom(c, 0, 42, 38, '#ffb022', 0.74);
    c.save();
    c.translate(0, 29);
    c.scale(1, 0.62 + 0.22 * sin(44 * t) + 0.19 * firing);
    path(c, 'M-14 0 Q-14 20 0 40 Q13 24 14 0Z', pink, ink, 3);
    path(c, 'M-9 0 Q-8 16 0 28 Q9 11 8 0Z', gold);
    c.restore();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    path(c, 'M14 -8 Q38 2 36 36 L14 21Z', pink, ink, 4);
    c.restore();
  }
  box(c, -15, 18, 30, 14, 4, brass(c, 18, 14), ink, 3);
  path(c, 'M-17 19 Q-32 -21 0 -57 Q31 -21 17 19Z', shell(c, -53, 78), ink, 4);
  path(c, 'M-15 -34 Q-8 -48 0 -57 Q11 -44 15 -34Z', pink, ink, 3);
  orb(c, 0, -10, 14, navy(c), ink, 3);
  orb(c, 0, -10, 10, vertical(c, -23, 21, aqua, '#3499f6', '#1547a0'));
  glint(c, -4, -14, 6);
  c.restore();
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.44 - t * 5.11;
    glint(c, 55 * cos(angle), 49 * sin(angle), 6 + i * 1.8, i === 1 ? gold : milk);
  }
}

function hurdle(c, t) {
  const stride = Math.sin(PI * t);
  for (const x of [-42, 42]) {
    line(c, x, 54, x, 8, ink, 14);
    line(c, x, 54, x, 8, milk, 8);
    line(c, x - 9, 55, x + 10, 55, ink, 14);
    line(c, x - 9, 55, x + 10, 55, aqua, 8);
  }
  box(c, -57, -4, 114, 19, 5, milk, ink, 4);
  for (const x of [-48, -22, 4, 30]) path(c, 'M' + x + ' -2 h13 l6 15 h-13Z', pink);
  c.save();
  c.translate(9 - 21 * stride, -20 - 16 * stride);
  c.rotate(-0.24 + 0.24 * sin(PI * t * 4));
  path(
    c,
    'M-12 -19 L4 -19 L7 -8 Q32 -4 33 7 Q36 17 26 18 L-24 18Q-33 17 -33 8 L-31 -16 Q-20 -12 -12 -19Z',
    pink,
    ink,
    4,
  );
  path(c, 'M-32 4 Q-1 13 33 3 L33 11 Q31 19 13 19H-26Q-34 18 -32 4Z', milk, ink, 3);
  path(c, 'M-1 -18L-8 -8M9 -9L4 -2M18 -5L14 1', null, milk, 4);
  line(c, -27, -4, -14, 0, gold, 4);
  c.restore();
  for (let i = 0; i < 3; i++) line(c, -60, -38 + i * 11, -48 + sin(t * TAU + i) * 6, -38 + i * 11, gold, 2.7);
}
function canvasArt(c, t) {
  for (const d of [-1, 1]) {
    line(c, d * 39, 60, d * 4, -56, ink, 12);
    line(c, d * 39, 60, d * 4, -56, '#f89e55', 6);
  }
  box(c, -55, -47, 110, 84, 8, brass(c, -50, 85), ink, 4);
  box(c, -47, -39, 94, 68, 3, vertical(c, -40, 65, '#554096', '#e75995', '#ffcc82'), ink, 2);
  orb(c, 20, -12, 14, gold);
  path(c, 'M-46 8L-22 -21L9 10L27 -2L46 9V28H-46Z', '#644fa0');
  path(c, 'M-46 11Q-8 4 46 12V28H-46Z', '#527ece');
  line(c, 7, 15, 28, 15, milk, 2);
  line(c, 16, 20, 22, 20, gold, 2);
  for (const x of [-36, -17, 3]) glint(c, x, -32 + ((x + 41) % 12), 2 + 3 * t, milk);
  c.save();
  c.translate(-6 + ease(t) * 42, 20 + 7 * sin(t * TAU * 2));
  c.rotate(0.64 + 0.19 * sin(12 * t));
  box(c, -5, -57, 10, 61, 5, brass(c, -56, 60), ink, 3);
  box(c, -7, -8, 14, 15, 2, shell(c, -9, 14), ink, 2.7);
  path(c, 'M-6 6Q-17 17 -7 29Q12 20 6 6Z', aqua, ink, 3);
  c.restore();
}
function paper(c, t, cv = false) {
  c.save();
  c.rotate(cv ? -0.12 : 0.09);
  box(c, -47, -45, 94, 103, 8, cv ? plum : '#489ccc', ink, 4);
  box(c, -39, -50, 78, 97, 6, shell(c, -50, 114), ink, 3.5);
  if (cv) {
    box(c, -29, -38, 29, 33, 4, '#a8dff9', plum, 2);
    orb(c, -14, -25, 8, plum);
    path(c, 'M-25 0Q-14 -27 -3 0Z', plum);
    for (let j = 0; j < 3; j++) line(c, 8, -32 + j * 10, 25, -32 + j * 10, plum, 4);
    for (let j = 0; j < 3; j++) line(c, -27, 12 + j * 11, 23 - j * 6, 12 + j * 11, plum, 4);
    c.save();
    c.translate(35, 17 - 21 * sin(t * PI));
    c.rotate(0.31);
    orb(c, 0, 0, 22, gold, ink, 3.5);
    orb(c, 0, 0, 17, pink, ink, 2);
    stamp(c, 0, 0, 24, 'bag', milk, 2.7);
    c.restore();
  } else {
    box(c, -22, -58, 44, 15, 4, navy(c, -58, 13), ink, 3);
    for (let j = 0; j < 4; j++) {
      const y = -31 + j * 21;
      box(c, -31, y, 12, 12, 3, null, plum, 2.6);
      line(c, -9, y + 6, 23 - j * 3, y + 6, plum, 3.6);
      if (j < t * 4 + 0.12) stamp(c, -25, y + 5, 20, 'check', '#e63265', 3.5);
    }
    c.save();
    c.translate(42 - 8 * cos(8 * PI * t), -28 + 56 * t);
    c.rotate(0.54);
    box(c, -7, -33, 14, 58, 4, brass(c), ink, 3);
    path(c, 'M-7 24H7L0 40Z', milk, ink, 3);
    box(c, -7, -35, 14, 10, 3, pink, ink, 2);
    c.restore();
  }
  c.restore();
}
function code(c, t) {
  box(c, -56, -45, 112, 83, 8, navy(c), ink, 4);
  box(c, -49, -37, 98, 66, 5, '#151c44', ink, 2);
  for (let i = 0; i < 6; i++) {
    const v = 1 + sin(i + t * 12);
    const x = -41 + (i % 2) * 9;
    line(c, x, -27 + i * 9.5, x + 9 + v * 10, -27 + i * 9.5, [aqua, pink, gold][i % 3], 4);
  }
  path(c, 'M-56 35H56L64 49Q65 54 57 54H-57Q-65 54 -64 49Z', shell(c, 35, 19), ink, 4);
  line(c, -10, 43, 10, 43, plum, 4);
  c.save();
  c.translate(19, -8 * sin(t * PI * 3));
  for (const [y, row] of ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].entries()) {
    Array.from(row).forEach((on, j) => {
      if (on === '1') box(c, (j - 3.5) * 6, (y - 3) * 6, 5.8, 5.8, 1, y === 1 && j === 2 ? milk : pink);
    });
  }
  c.restore();
}
function stage(c, t, final = false) {
  const l = sin(t * TAU * 2);
  if (final) {
    path(c, 'M-64 30 Q0 -3 64 30 L54 57Q0 37 -54 57Z', pink, ink, 3);
    for (let j = -1; j <= 1; j++) gemStar(c, 31 * j, 32 + 6 * Math.abs(j), 11);
  } else {
    line(c, -8, -16, -8, 49, ink, 12);
    line(c, -8, -16, -8, 49, milk, 5);
    box(c, -33, 48, 50, 10, 5, navy(c, 48, 10), ink, 3);
  }
  c.save();
  c.translate(-5, final ? -15 : 0);
  c.rotate(0.44 + l * 0.12);
  path(c, 'M-13 -13 H13 L8 36 Q0 43 -8 36Z', brass(c, -13, 50), ink, 4);
  orb(c, 0, -27, 23, shell(c, -50, 46), ink, 4);
  for (let j = -2; j <= 2; j++)
    line(c, -17 + Math.abs(j) * 3, -27 + 6 * j, 17 - Math.abs(j) * 3, -27 + 6 * j, plum, 2);
  box(c, -12, -8, 24, 7, 2, pink, ink, 2);
  c.restore();
  for (const s of [-1, 1]) {
    const y = -22 * s + l * 10 - 9;
    stamp(c, 47 * s, y, 27, 'music', s > 0 ? aqua : gold, 2.8);
    glint(c, 50 * s, -26 * s - 31, 5, milk);
  }
}

function goal(c, t) {
  path(c, 'M-37 38L-25 -36H58L48 39Z', '#29386690', ink, 10);
  for (let j = 1; j <= 5; j++) line(c, -36 + j * 14, 38, -26 + j * 14, -37, '#f7ffd7aa', 2);
  for (let i = 1; i < 5; i++) line(c, -25 - i * 2.2, -37 + i * 15, 58 - i * 2, -37 + i * 15, '#f7ffd7aa', 2);
  path(c, 'M-37 39L-25 -36H58L47 40', null, milk, 6);
  const kick = ease(t);
  c.save();
  c.translate(-33 + 64 * kick, 23 - 24 * kick - 19 * sin(kick * PI));
  c.rotate(7 * kick);
  orb(c, 0, 0, 28, shell(c, -28, 57), ink, 4);
  for (let i = 0; i < 5; i++) {
    c.rotate(TAU / 5);
    path(c, 'M-10 -25L-7 -17H7L10 -25Q0 -29 -10 -25Z', ink);
    line(c, 0, -20, 0, -10, ink, 2.4);
  }
  path(c, 'M0 -11L10 -3L6 9L-6 9L-10 -3Z', ink);
  c.restore();
}
function talk(c, t) {
  for (let j = 0; j < 2; j++) {
    const d = j ? 1 : -1;
    c.save();
    c.translate(d * 22, d * 14 - 5 * sin(t * 10 + j));
    c.scale(-d, 1);
    path(c, 'M-34 24Q-30 20 -27 10C-61 -37 34 -51 39 -9Q45 24 -13 19Z', j ? shell(c, -32, 54) : aqua, ink, 4);
    for (let i = -1; i <= 1; i++) orb(c, 14 * i, -6, max(2, 4 + 1.9 * sin(t * 15 + i * 2)), j ? pink : ink);
    c.restore();
  }
}
function lens(c, t) {
  box(c, -48, -45, 26, 12, 5, pink, ink, 3);
  path(c, 'M-58 -30H-26L-18 -46H17L25 -30H58V42H-58Z', shell(c, -45, 90), ink, 4);
  box(c, -58, -13, 116, 40, 1, navy(c), ink, 3);
  box(c, 31, -24, 17, 8, 2, gold, ink, 2);
  orb(c, 0, 6, 34, brass(c, -30, 70), ink, 3.4);
  orb(c, 0, 6, 26, vertical(c, -21, 45, '#260e55', '#216edb', '#25c2d9'), ink, 4);
  orb(c, 0, 6, 13, ink);
  glint(c, -11, -5, 12, milk);
  orb(c, 10, 18, 4, milk);
  const flash = sin(PI * t) ** 18;
  bloom(c, 40, -20, 44, '#fff0b1', flash);
  glint(c, 40, -20, 6 + 20 * flash);
}
function trade(c, t) {
  box(c, -57, -41, 114, 84, 6, navy(c), ink, 4);
  for (let i = 0; i < 4; i++) {
    const y = 8 + Math.pow(i + 1, 1.52) * 5 + 9 * (1 - cos(PI * t));
    box(
      c,
      -45 + i * 24,
      31 - y,
      17,
      y,
      3,
      vertical(c, 31 - y, y, i === 3 ? gold : milk, i === 3 ? '#f09924' : '#42b2dc'),
      ink,
      2,
    );
  }
  const y = -23 - 31 * t;
  c.save();
  c.translate(0, y);
  path(c, 'M-45 30L-14 4L9 16L43 -9M23 -9H43V11', null, ink, 10);
  path(c, 'M-45 30L-14 4L9 16L43 -9M23 -9H43V11', null, pink, 5);
  glint(c, 43, -9, 7);
  c.restore();
}
function creator(c, t) {
  box(c, -57, -22, 114, 72, 7, navy(c), ink, 4);
  box(c, -57, -26, 114, 16, 4, milk, ink, 3);
  c.save();
  c.translate(-50, -24);
  c.rotate(-0.21 - 0.094 * cos(t * TAU * 2));
  box(c, -6, -15, 112, 15, 4, milk, ink, 3);
  for (let i = 0; i < 4; i++) {
    path(c, 'M' + (i * 25 + 5) + ' -14 h12 l-6 13 h-12Z', ink);
    path(c, 'M' + i * 25 + ' 0 h12 l7 13 h-12Z', ink);
  }
  orb(c, 0, 0, 5, gold, ink, 2);
  c.restore();
  box(c, -28, 0, 56, 39, 10, pink, ink, 2);
  path(c, 'M-7 8L12 20L-7 32Z', milk);
  for (let i = 0; i < 3; i++) {
    const p = (i / 3 + t * 1.1) % 1;
    stamp(
      c,
      43 + 13 * sin(i + t * PI * 3),
      27 - 81 * p,
      13 + 10 * sin(PI * p),
      'heart',
      i === 1 ? gold : pink,
      3.2,
    );
  }
}
function idea(c, t) {
  c.save();
  c.translate(-28, 20);
  c.rotate(t * TAU * 0.66);
  for (let i = 0; i < 9; i++) {
    c.rotate(TAU / 9);
    box(c, -8, -36, 16, 24, 3, plum, ink, 3);
  }
  orb(c, 0, 0, 28, shell(c, -25, 51), ink, 4);
  orb(c, 0, 0, 14, plum, ink, 3);
  c.restore();
  const q = 0.5 + 0.5 * sin(PI * t * 3);
  c.save();
  c.translate(13, -10);
  bloom(c, 0, -10, 56, '#ffdf74', 0.3 + 0.6 * q);
  for (let j = -2; j <= 2; j++) {
    const a = PI * (j / 5 - 0.5);
    line(c, 36 * cos(a), -5 + 36 * sin(a), (42 + 5 * q) * cos(a), -5 + (42 + 5 * q) * sin(a), gold, 4);
  }
  path(
    c,
    'M-15 30Q-14 16 -22 13C-58 -52 58 -52 22 13Q12 20 15 30Z',
    vertical(c, -33, 63, milk, gold, '#fa9d1e'),
    ink,
    4,
  );
  path(c, 'M-6 29L-10 -5L0 4L10 -5L6 29', null, '#c26b24', 4);
  box(c, -14, 31, 28, 20, 6, shell(c, 31, 21), ink, 4);
  line(c, -13, 42, 13, 39, ink, 2.6);
  glint(c, -9, -15, 9 + 7 * q);
  c.restore();
}

const acts = {
  'SCIENCE EXHIBITION': ['goggle', 'planet', launch],
  'JUNIOR CHAMPIONSHIP': ['band', 'bolt', hurdle],
  'ART EXHIBITION': ['beret', 'pen', canvasArt],
  'ACADEMIC CHALLENGE': ['specs', 'book', paper],
  'CODE CHAMPIONSHIP': ['phones', 'bolt', code],
  'SCHOOL FESTIVAL FINAL': ['bow', 'music', stage],
  'SPORTS FINAL': ['band', 'ring', goal],
  'SPEECH GRAND PRIX': ['suite', 'chat', talk],
  'TALENT SCOUT': ['cap', 'jewel', lens],
  'INTERVIEW SESSION': ['suite', 'bag', (c, t) => paper(c, t, true)],
  'STARTUP PITCH FINAL': ['specs', 'wallet', trade],
  'CREATOR AWARDS': ['phones', 'movie', creator],
  'AUDITION FINAL': ['bow', 'crown', (c, t) => stage(c, t, true)],
  'INVENTION GRAND PRIX': ['goggle', 'sun', idea],
};
export function assignment(config) {
  return acts[config.venue];
}
