import { box, orb, path, vertical, line, bloom, linear, TAU } from '../life-jackpot/paint.js';
export const ink = '#080d26',
  gold = '#ffd684',
  white = '#fff7cf',
  blue = '#78ebff',
  jade = '#58edb0',
  red = '#ff666f',
  violet = '#d89aff';
const steel = '#88a8c5',
  slate = '#34426b',
  dusk = '#161632';
function mirror(c, paint) {
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    paint(d);
    c.restore();
  }
}
export function shadow(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k * 0.21);
  bloom(c, 0, 0, 1, '#03051a', 0.94);
  orb(c, 0, 0, 0.73, '#01051559');
  c.restore();
}
export function gem(c, x, y, r, light = blue, dim = '#1944a6') {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, 'M0 -1.33L.53 -.62L.63 .31L0 1.1L-.63 .3L-.53 -.63Z', vertical(c, -1.2, 2.3, light, dim), ink, 0.065);
  path(c, 'M0 -1.3L-.16 -.53L0 .7L.34 -.57Z', light);
  path(c, 'M0 -1.3L-.55 -.56L-.62 .3L-.17 -.56Z', '#ffffff99');
  path(c, 'M0 1.06 L.15 .04L.52 -.6L.61 .32Z', '#211a7655');
  c.restore();
}
function glimmer(c, x, y, r, light) {
  orb(c, x, y, r, light);
  bloom(c, x, y, r * 3.25, light, 0.7);
  orb(c, x, y, r * 0.46, '#ffffff');
}
function visor(c, y, k, enemy = false) {
  c.save();
  c.translate(0, y);
  c.scale(k, k);
  const silver = linear(
    c,
    -44,
    -10,
    44,
    18,
    enemy ? '#484876' : '#4f6794',
    enemy ? '#747ab0' : '#b9d4dd',
    enemy ? '#23233e' : '#f9f1c8',
    enemy ? '#17182e' : '#9ab3c5',
  );
  const light = enemy ? red : blue;
  path(c, 'M-36 4Q-47 -43 -5 -49Q40 -51 42 -8L34 23L6 42L-28 31Z', silver, ink, 4);
  path(c, 'M-34 1L-18 -17Q7 -20 40 -11L39 6L-11 8Z', ink, ink, 2);
  path(c, 'M-28 -12L8 -5L18 -12L37 -10L27 -25L11 -24Z', slate);
  path(c, 'M-10 -10L11 -6L9 -1L-4 -4Z', light);
  path(c, 'M24 -4 L37 -8L32 -2L24 -1Z', light);
  bloom(c, 25, 0, 21, light, 0.69);
  path(c, 'M-30 -3L13 5L22 0L40 1L35 26L15 38L-18 30Z', silver, ink, 3);
  path(c, 'M-17 2L-4 28L16 37L16 10Z', enemy ? '#2b2345' : '#5f7392');
  for (let i = 0; i < 3; i++) line(c, -8 + i * 7, 9 + i, -5 + i * 7, 22 + i * 2, dusk, 3);
  path(c, 'M-15 -48L-7 -55L0 -23L19 -12L6 -5L-6 -13Z', gold, ink, 2);
  path(c, 'M-38 -10L-23 7L-26 29L-41 17Z', slate, ink, 3);
  orb(c, -30, 8, 6, gold, dusk, 2);
  if (enemy) {
    path(c, 'M-29 -30Q-63 -63 -37 -79Q-51 -51 -14 -43Z', '#f4ce95', ink, 3);
    path(c, 'M26 -30Q61 -52 51 -73Q48 -47 16 -43Z', '#f4ce95', ink, 3);
  } else {
    path(
      c,
      'M-10 -50Q-47 -101 -82 -43Q-74 -45 -66 -45Q-79 -27 -76 -7Q-68 -19 -55 -21Q-42 -56 -10 -48Z',
      '#c91c40',
      ink,
      3,
    );
    path(c, 'M-25 -61Q-53 -80 -73 -51Q-52 -63 -33 -57Z', '#ff745c');
  }
  c.restore();
}
function sword(c, enemy) {
  c.save();
  c.translate(0, -7);
  box(c, -5, -26, 10, 52, 2, '#673047', ink, 3);
  for (let i = 0; i < 4; i++) line(c, -4, i * 8 - 11, 5, i * 8 - 16, gold, 2);
  path(
    c,
    'M-11 -25L-10 -124L2 -147L11 -121L11 -25Z',
    linear(c, -11, -80, 11, -80, enemy ? red : blue, white, enemy ? '#c53c59' : '#498fbc'),
    ink,
    3,
  );
  path(c, 'M0 -135V-29H-6Z', white);
  path(c, 'M-28 -34Q-23 -20 0 -27Q21 -20 28 -34L30 -18L5 -12L0 -4L-5 -12L-30 -18Z', gold, ink, 3);
  gem(c, 0, -20, 8, enemy ? red : jade);
  orb(c, 0, 24, 7, gold, ink, 2.5);
  c.restore();
}
function shield(c, enemy) {
  c.save();
  c.scale(0.86, 1);
  path(
    c,
    'M-46 -39Q-7 -53 2 -59Q22 -44 45 -41L41 10Q32 41 4 55Q-24 41 -38 13Z',
    vertical(c, -55, 110, white, gold, '#ab6235'),
    ink,
    4,
  );
  path(
    c,
    'M-37 -32Q-4 -44 2 -49L37 -32L32 8Q22 31 4 43Q-18 30 -29 8Z',
    vertical(c, -51, 102, enemy ? '#953951' : '#537cc4', ink),
    dusk,
    2,
  );
  path(c, 'M2 -43L13 -15L30 -8L11 -1L5 31L-8 -1L-29 -7L-9 -15Z', gold);
  gem(c, 1, -6, 15, enemy ? red : blue);
  for (const x of [-37, 36]) orb(c, x, -34, 3, white);
  c.restore();
}
export function knight(c, { stride = 0, wind = 0, arc = 0, block = 0, cast = 0, enemy = false } = {}) {
  const metal = enemy ? '#6a729a' : '#dce7e4';
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (let d of [-1, 1]) {
    c.save();
    c.translate(d * (25 + stride * 12), -7);
    c.rotate(d * 0.09);
    path(c, 'M-14 -58L17 -54L13 -14Q31 -12 29 4H-15Z', slate, ink, 4);
    path(c, 'M-16 -45L17 -42L13 -19L-12 -17Z', metal, ink, 3);
    path(c, 'M-12 -14L13 -14L22 -5L-14 -5Z', steel);
    line(c, -12, -4, 25, -4, gold, 2);
    c.restore();
  }
  c.save();
  c.translate(0, -63 + stride * 4);
  c.rotate(0.08 + 0.15 * stride - 0.12 * wind);
  path(
    c,
    'M-26 -66Q-62 -54 -78 -18Q-100 15 -125 19Q-81 31 -68 22L-81 36Q-41 32 -14 14L18 -1Z',
    vertical(c, -63, 104, enemy ? '#712f66' : '#f23242', enemy ? '#300d38' : '#991a49'),
    ink,
    4,
  );
  path(c, 'M-27 -50Q-48 -17 -91 17Q-51 8 -27 -17Z', enemy ? '#963e7e' : '#ff7056');
  path(c, 'M-35 -57L0 -73L36 -56L27 15Q0 34 -34 12Z', vertical(c, -66, 90, metal, slate), ink, 4);
  path(c, 'M-27 -43L2 -26L33 -41L27 -19L5 -8L-26 -23Z', metal, ink, 3);
  path(c, 'M-33 -8Q4 -2 31 -10V5Q1 13 -35 5Z', '#833935', ink, 3);
  box(c, 3, -7, 17, 17, 3, '#9a632e', gold, 4);
  visor(c, -83, 1.05, enemy);
  const x = 44 + arc * 19,
    y = -39 + wind * -28 + arc * 12;
  line(c, 26, -45, x, y, ink, 23);
  line(c, 26, -45, x, y, metal, 16);
  c.save();
  c.translate(x, y);
  c.rotate(0.68 - wind * 1.16 + 1.34 * arc + cast * 0.49);
  c.scale(0.75, 0.75);
  sword(c, enemy);
  c.restore();
  orb(c, x, y, 14, steel, ink, 3);
  line(c, x - 8, y - 4, x + 6, y - 5, white, 2);
  c.save();
  c.translate(-31 + block * 85, -17 - block * 14);
  c.rotate(-0.18 + block * 0.21);
  shield(c, enemy);
  c.restore();
  c.restore();
  c.restore();
}
function slime(c, t) {
  c.save();
  c.scale(1 - 0.06 * t, 1 + 0.09 * t);
  path(
    c,
    'M-82 -7Q-108 -27 -67 -76Q-49 -99 -15 -108Q7 -115 20 -151Q58 -134 58 -91Q110 -37 76 -8Q52 8 -16 1Z',
    vertical(c, -122, 120, '#abffdc', '#3edbc0', '#176fa4'),
    ink,
    4,
  );
  path(c, 'M-78 -18Q-40 -2 -20 -25Q0 -14 34 -32Q68 -23 85 -45Q90 2 12 -4L-49 -4Z', '#cffff980');
  path(c, 'M-49 -73Q-30 -98 14 -102Q-10 -92 -21 -73Z', '#e0fff7');
  path(c, 'M-59 -50L-33 -59Q-20 -37 -41 -41ZM-6 -55L21 -67Q28 -45 8 -47Z', ink);
  for (const x of [-43, 9]) orb(c, x, -51, 4, gold);
  path(c, 'M-36 -32Q-17 -43 -2 -30L-4 -20L-12 -27L-19 -20L-27 -26L-35 -23Z', dusk);
  orb(c, 52, -74, 8, '#cefff6');
  orb(c, 66, -55, 4, white);
  c.restore();
}
function wolf(c, t) {
  c.save();
  path(
    c,
    'M-50 -75L-44 -29L-75 -16L-78 -7L-43 -7L-22 -37L-1 -51ZM40 -69L54 -42L104 -21L88 -15L88 -5L120 -6L113 -40L74 -83Z',
    '#252647',
    ink,
    4,
  );
  for (let i of [-1, 1]) {
    path(c, `M${i * 68} -83 l-19 43 -20 31 11 8h31l-7 -19 34 -49Z`, '#4b4c7b', ink, 4);
    path(c, `M${i * 68 - 25} -17 l24 8 3 6h-33Z`, steel, ink, 2);
  }
  path(c, 'M58 -103Q112 -135 124 -175L132 -149L148 -161Q152 -99 70 -71Z', slate, ink, 4);
  path(
    c,
    'M-83 -73Q-62 -129 17 -118Q96 -132 89 -63L43 -46L16 -52L-15 -38L-45 -52Z',
    linear(c, -70, 0, 65, 0, steel, slate, '#34315c'),
    ink,
    4,
  );
  c.translate(-51, -106 + 3 * t);
  c.rotate(t * 0.036);
  path(
    c,
    'M-24 -44L-30 -91L7 -62L35 -55L66 -79L51 -28L70 -11L49 -11L70 20L45 13L57 41L28 26L24 59L-12 26L-56 32L-86 9L-89 -1L-51 -18Z',
    vertical(c, -79, 116, '#7197bb', '#24224b', steel),
    ink,
    4,
  );
  path(c, 'M-87 6L-36 6L-10 0L-29 28L-51 31Z', ink);
  path(c, 'M-68 7L-58 22L-54 7L-40 11L-36 22L-24 4Z', white);
  path(c, 'M-79 22L-49 29L-14 18L10 -2L5 22L37 15L25 46L0 29L6 47L-23 29L-50 38Z', steel, ink, 2);
  path(c, 'M-51 -39L-10 -24L-36 -12Z', ink);
  glimmer(c, -32, -24, 6, red);
  path(c, 'M-89 -3L-66 -6L-78 9L-90 4Z', ink);
  c.restore();
}

function golem(c, t, boss) {
  const stone = vertical(c, -214, 0 + 206, '#8794ad', '#455677', '#383253'),
    rune = boss ? '#ff883e' : blue;
  c.save();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    path(c, 'M12 -80L69 -85L81 -41L92 -35L92 -7L81 0L17 0L4 -12L9 -36L22 -42Z', stone, ink, 4);
    path(c, 'M14 -33L40 -38L85 -29L74 -16L19 -21Z', '#636586', ink, 3);
    path(c, 'M46 -49L67 -44L73 -57L62 -65Z', rune);
    c.restore();
  }
  c.translate(0, t * 4);
  path(c, 'M-85 -168L-57 -198L62 -192L86 -163L53 -70L0 -53L-59 -78Z', stone, ink, 5);
  mirror(c, (d) => {
    c.save();
    c.translate(0, d * t * 6);
    path(c, 'M60 -163L89 -181L124 -163L133 -135L111 -110L76 -111L47 -143Z', stone, ink, 5);
    path(c, 'M63 -162L96 -176L123 -160L101 -146L70 -141Z', '#99a2ba');
    path(c, 'M82 -137L106 -141L116 -130L108 -115L83 -117Z', rune, ink, 3);
    path(c, 'M79 -104L123 -106L140 -80L138 -40L114 -21L82 -24L65 -44L64 -83Z', stone, ink, 5);
    for (let j = 0; j < 3; j++) box(c, 72 + j * 21, -71 + j * 3, 20, 36, 6, '#67688b', ink, 3);
    line(c, 77, -92, 126, -87, rune, 5);
    c.restore();
    path(c, 'M32 -122L61 -143L54 -126L37 -102L24 -98Z', rune);
  });
  path(c, 'M-45 -169L-37 -213L-19 -227L24 -224L37 -207L38 -168L22 -146L-26 -146Z', stone, ink, 5);
  path(c, 'M-40 -191L0 -181L29 -195L19 -170L-29 -171Z', ink);
  line(c, -28, -183, -9, -179, rune, 5);
  line(c, 7, -179, 19, -185, rune, 5);
  if (boss) path(c, 'M-46 -207L-49 -247L-23 -225L-6 -257L12 -225L39 -247L36 -205L-4 -214Z', gold, ink, 4);
  gem(c, -5, -111, 25, rune, boss ? '#9d2440' : '#1c3569');
  bloom(c, -5, -114, 53, rune, 0.52);
  c.restore();
}
function sorcerer(c, t, boss) {
  const hue = boss ? red : violet;
  c.save();
  c.translate(0, -9 + t * 6);
  path(
    c,
    'M-34 -128Q-65 -82 -59 -45L-97 0L-43 -8L-12 -3L39 -14L92 -4L58 -82L38 -125Z',
    vertical(c, -137, 139, boss ? '#991755' : '#7530a4', dusk),
    ink,
    4,
  );
  path(c, 'M-25 -101L-33 -13L-9 -21L42 -16L18 -55L38 -93Z', ink, gold, 2);
  path(c, 'M-66 -110L-101 -72L-74 -39L-30 -69L20 -51L58 -30L79 -50L54 -116Z', '#452959', ink, 4);
  path(
    c,
    'M-56 -122Q-65 -161 -11 -212Q21 -201 43 -139L57 -104L-10 -80L-68 -111Z',
    vertical(c, -203, 130, boss ? '#b82954' : '#53379a', '#261d42'),
    ink,
    4,
  );
  path(c, 'M-60 -122Q-55 -159 -22 -174Q26 -159 34 -116L-14 -94Z', ink, gold, 3);
  for (const x of [-26, 42]) path(c, `M${x} -78l7 11 -7 12 -7 -12Z`, gold, ink, 2);
  for (const xx of [-38, -5]) glimmer(c, xx, -138, 5, hue);
  gem(c, -10, -91, 15, hue);
  if (boss) path(c, 'M-54 -164L-67 -230L-31 -201L-13 -247L7 -203L42 -230L36 -170L-17 -185Z', gold, ink, 4);
  line(c, -88, -14, -111, -170, ink, 15);
  line(c, -88, -14, -111, -170, gold, 8);
  path(c, 'M-108 -158L-140 -190L-138 -219L-106 -191L-84 -226L-80 -194Z', gold, ink, 3);
  gem(c, -110, -204, 20, hue);
  bloom(c, -110, -205, 64, hue, 0.72);
  orb(c, -100, -80, 13, steel, ink, 3);
  for (let i = 0; i < 5; i++) {
    const a = t * 0.6 + (TAU * i) / 5;
    glimmer(c, 69 + 17 * Math.sin(a), -113 + 18 * Math.cos(a), 4, hue);
  }
  glimmer(c, 69, -114, 14, hue);
  c.restore();
}
export function dragon(c, t = 0) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const scale = vertical(c, -276, 230, '#9a4a9c', '#4b306b', '#251a46');
  const skin = vertical(c, -200, 174, '#f18b4f', '#9a1f47', '#370e43');
  c.save();
  c.translate(4, -162);
  c.rotate(0.06 * t);
  mirror(c, (side) => {
    c.save();
    c.rotate(-0.1 + 0.1 * t * side);
    path(c, 'M11 52Q76 6 87 -52Q173 -84 199 -22Q184 -92 218 -112Q179 -118 133 -157Q51 -161 21 -41Z', skin, ink, 5);
    path(
      c,
      'M7 28Q43 -132 129 -169L143 -151L213 -113L176 -117L130 -140L77 -86L119 -121L76 -36L43 -59Z',
      '#51427e',
      ink,
      4,
    );
    path(c, 'M128 -145Q155 -114 198 -21M133 -145L144 -80M59 -72L86 -48', null, '#6f3165', 7);
    path(c, 'M113 -152L131 -184L152 -145Z', gold, ink, 3);
    c.restore();
  });
  c.restore();
  path(c, 'M49 -103Q121 -143 153 -65Q191 -24 223 -105Q230 -17 180 -15Q137 -14 108 -70L64 -42Z', scale, ink, 5);
  path(c, 'M221 -77L202 -91L234 -143L242 -89Z', gold, ink, 3);
  for (let i = 0; i < 4; i++) path(c, `M${68 + i * 19} ${-97 + i * i * 3}l26 -29 -2 36Z`, gold, ink, 3);
  path(
    c,
    'M-34 -188Q-6 -174 60 -123Q114 -100 95 -45Q76 -11 13 -15Q-65 -18 -78 -57Q-86 -101 -79 -159Z',
    scale,
    ink,
    6,
  );
  path(c, 'M-74 -145Q-32 -144 -11 -91Q5 -62 39 -32Q-31 -24 -62 -65Q-83 -95 -74 -145Z', skin, ink, 4);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = 7 + 16 * j - i * 7,
        y = -107 + i * 15 + 6 * j;
      path(c, `M${x} ${y}l10 -3 -1 10 -7 2Z`, '#9069bf8d');
    }
  for (let i = 0; i < 4; i++) line(c, -72 + i * 8, -109 + i * 17, -24 + i * 10, -127 + i * 24, '#672145', 3);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(66 * side + 7, -44);
    path(c, 'M-16 -43Q23 -62 39 -31L27 5L39 29L22 39L-44 38L-32 17L-11 6Z', scale, ink, 4);
    for (let i = 0; i < 3; i++) path(c, `M${-37 + i * 20} 20l19 5 -24 20Z`, white, ink, 3);
    c.restore();
  }
  c.translate(-49, -173 + t * 4);
  c.rotate(-0.095 + t * 0.05);
  path(c, 'M19 -56Q67 -118 124 -91Q77 -84 61 -21L100 -14L55 10L73 29L30 25L-31 31L-64 -16L-49 -59Z', scale, ink, 5);
  path(c, 'M-46 -33Q-88 -66 -71 -123Q-62 -90 -16 -72Z', gold, ink, 5);
  path(c, 'M3 -55Q28 -83 81 -130Q79 -69 43 -24Z', gold, ink, 5);
  path(c, 'M-55 -57L-4 -62L52 -23L29 36L12 47L-51 52L-110 38L-119 6L-80 -7Z', scale, ink, 5);
  path(c, 'M-109 23L-42 17L11 5L-14 28L-55 44L-96 40Z', ink);
  for (let i = 0; i < 6; i++) path(c, `M${-105 + i * 15} ${22 - i * 1.9}l10 0 -8 ${i % 2 ? 10 : 17}Z`, white);
  path(c, 'M-56 -39L3 -16L-18 1L-50 -6Z', ink);
  path(c, 'M-46 -29L-8 -16L-23 -9L-40 -12Z', gold);
  line(c, -28, -21, -30, -13, ink, 3);
  bloom(c, -28, -18, 30, red, 0.69);
  path(c, 'M-102 3L-88 2L-98 11Z', ink);
  path(c, 'M-63 -24L-51 -54L-11 -60M16 -39L58 -28L19 -5M-112 9L-82 -3', null, '#bf78bd', 3);
  gem(c, -23, -49, 14, red, '#ad1b5d');
  c.restore();
}
export function foe(c, e, t) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  switch (e.shape) {
    case 'knight':
      c.scale(-1, 1);
      knight(c, { wind: t * 0.13, enemy: true });
      break;
    case 'slime':
      slime(c, t);
      break;
    case 'wolf':
      wolf(c, t);
      break;
    case 'dragon':
      dragon(c, t);
      break;
    case 'mage':
      sorcerer(c, t, e.boss);
      break;
    case 'golem':
      golem(c, t, e.boss);
      break;
  }
  c.restore();
}
