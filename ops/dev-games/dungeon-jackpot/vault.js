import { box, orb, bloom, path, line, linear, vertical, glint, fitText, dice, TAU } from '../life-jackpot/paint.js';
import { knight, shadow, dragon, gem, ink, white, gold, blue, jade, violet, red } from './sprites.js';
import { honor, STAGES } from './adventure.js';
export const place = (s) => (s ? Math.floor(s.index / 4) : 2);
const colors = [
  ['#0a1630', '#316172', '#0d2c42', '#7883a7', jade, '#4c7d95'],
  ['#251333', '#874337', '#442138', '#ac6a54', gold, '#ba434b'],
  ['#111034', '#51387f', '#241047', '#676ca6', blue, '#835bd7'],
];
export const serif = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif';
export function word(c, t, x, y, size, max, fill = white, stroke = ink, w = 3, f = serif) {
  c.font = `900 ${size}px ${f}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  fitText(c, t, x, y, max, fill, stroke, w);
}
export function rune(c, x, y, r, angle, col) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 100, r / 100);
  orb(c, 0, 0, 99, null, col, 1.6);
  orb(c, 0, 0, 92, null, col, 4);
  for (let i = 0; i < 12; i++) {
    c.rotate(TAU / 12);
    if (i % 3 === 0) path(c, 'M-4 -90L0 -76L4 -90Z', col);
    line(c, -8, -89, 5, -64, col, 1);
    line(c, 5, -64, 11, -89, col, 2);
  }
  for (let j = 0; j < 2; j++) {
    c.rotate(Math.PI / 3);
    path(c, 'M0 -74L64 37H-64Z', null, col, 2.2);
  }
  orb(c, 0, 0, 33, null, col, 1.7);
  c.restore();
}
function torch(c, x, y, k, p) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  path(c, 'M-13 -6L-40 -25H32L16 -6L9 41L0 51L-9 42Z', vertical(c, -24, 74, '#ffce6b', '#733552', ink), ink, 4);
  box(c, -16, -4, 32, 10, 2, ink, gold, 2);
  bloom(c, 0, -43, 132, '#ff7133', 0.7);
  c.rotate(p * 0.1);
  path(c, 'M-23 -25C-40 -64 -10 -57 -19 -91Q-4 -84 -3 -64Q16 -83 10 -105Q52 -59 20 -25Z', '#ff4d22');
  path(c, 'M-17 -25Q-24 -59 -6 -69L-5 -52Q14 -60 16 -78Q32 -42 15 -25Z', gold);
  path(c, 'M-7 -25Q-19 -37 2 -53L3 -43L10 -52L12 -25Z', white);
  bloom(c, 0, -48, 69, '#ffaf37', 0.58);
  c.restore();
}
function archway(c, x, y, k, b) {
  const [rock, light, dark, ledge] = colors[b];
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    path(c, 'M0 0 Q181 47 210 193V501H155V228Q164 108 0 47Z', linear(c, 0, 0, 206, 0, ledge, dark, rock), ink, 6);
    path(c, 'M0 46Q173 114 157 226V490', null, ledge, 4);
    for (let j = 0; j < 4; j++) {
      const a = (j + 1) * Math.PI * 0.092;
      line(c, 181 * Math.sin(a), 219 - 198 * Math.cos(a), 228 * Math.sin(a), 225 - 247 * Math.cos(a), ink, 5);
    }
    for (let j = 0; j < 7; j++)
      box(c, 156, 234 + j * 42, 50, 43, 3, linear(c, 151, 0, 210, 0, ledge, light, rock), ink, 3);
    for (const y of [222, 443]) {
      box(c, 143, y, 79, 23, 5, vertical(c, y, 24, ledge, light, rock), ink, 3);
      box(c, 151, y + 20, 64, 14, 2, rock, ink, 2);
    }
    c.restore();
  }
  path(c, 'M-27 11L0 -22L27 11L0 69Z', dark, ink, 4);
  gem(c, 0, 22, 18, colors[b][4]);
  c.restore();
}
function relics(c, b) {
  const r = dice(813 + b);
  for (const d of [-1, 1]) {
    c.save();
    c.translate(d === 1 ? 0 : 1200, 0);
    c.scale(d, 1);
    if (b === 0) {
      for (let i = 0; i < 4; i++) {
        const x = 168 + i * 102,
          y = 579 + (i % 2) * 23,
          k = 0.45 + 0.49 * r();
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        c.rotate((r() - 0.5) * 0.25);
        path(
          c,
          'M-46 -6L-47 -91Q-1 -159 45 -91L44 0L-49 0Z',
          linear(c, -45, 0, 45, 0, '#25425a', '#50828a', '#1e2f4d'),
          ink,
          4,
        );
        path(c, 'M-5 -99L5 -99L5 -81L24 -81L24 -69L5 -69L5 -45L-5 -45L-5 -69L-23 -69L-23 -81L-5 -81Z', ink);
        box(c, -55, -15, 110, 22, 4, '#192139', ink, 4);
        for (let j = 0; j < 3; j++) line(c, -18, -34 + j * 6, 17, -34 + j * 6, ink, 2);
        c.restore();
      }
    } else if (b === 1) {
      c.save();
      c.translate(243, 561);
      c.scale(1.18, 1.18);
      path(
        c,
        'M-57 -4L-32 -172L-65 -193L-52 -259L25 -271L62 -206L45 -67L55 0Z',
        linear(c, -68, 0, 60, 0, '#41233b', '#b36650', '#352042'),
        ink,
        6,
      );
      path(c, 'M-34 -242L-42 -298L-22 -341L31 -329L41 -263L4 -223Z', '#98504c', ink, 5);
      path(c, 'M-29 -302Q4 -326 34 -307L14 -275L-22 -281Z', ink);
      path(c, 'M-43 -251L2 -236L43 -247L18 -215L-21 -222Z', gold, ink, 3);
      line(c, -15, -291, 6, -292, gold, 5);
      bloom(c, -4, -293, 27, gold, 0.61);
      path(c, 'M-49 -199L-12 -181L-26 -140L-51 -157ZM41 -202L13 -179L32 -145L57 -167Z', '#854747', ink, 5);
      path(c, 'M-7 -182V-28L6 -7L14 -123L7 -182Z', gold, ink, 4);
      line(c, -24, -178, 27, -178, gold, 9);
      box(c, -69, -24, 138, 39, 3, '#4e283d', ink, 5);
      c.restore();
    } else {
      for (let j = 0; j < 9; j++) {
        c.save();
        c.translate(115 + r() * 330, 540 + r() * 51);
        const len = 49 + r() * 142;
        c.rotate((r() - 0.5) * 0.91);
        gem(c, 0, -0.71 * len, 0.86 * len, j % 2 ? blue : violet, '#5232aa');
        c.restore();
      }
      for (let j = 0; j < 4; j++) {
        c.save();
        c.translate(86 + r() * 304, 72 + r() * 165);
        c.rotate((r() - 0.5) * 0.75);
        gem(c, 0, 0, 11 + r() * 18, blue, '#304daa');
        glint(c, -5, -7, 9);
        c.restore();
      }
    }
    c.restore();
  }
  if (!b)
    for (let i = 0; i < 24; i++) {
      c.save();
      c.translate(r() * 1200, 510 + r() * 95);
      c.scale(2.1, 0.22);
      bloom(c, 0, 0, 98 + r() * 52, jade, 0.17);
      c.restore();
    }
}

function room(c, b) {
  const [rock, light, dark, ledge, glow, far] = colors[b];
  const r = dice(7276 + b);
  box(c, 0, 0, 1200, 750, 0, vertical(c, 0, 600, rock, dark, light, rock));
  bloom(c, 600, 304, 402, far, 0.86);
  for (let i = 0; i < 32; i++) {
    const x = r() * 1150,
      y = r() * 201 - 37;
    path(c, `M${x} -40l${62 * r()} ${83 + y} l${72 * r()} ${-83 - y}Z`, ink + 'ae');
  }
  for (let i = 3; i >= 0; i--) {
    c.save();
    c.globalAlpha = 1 - 0.18 * i;
    archway(c, 600, 37 + i * 63, 1.031 - i * 0.17, b);
    c.restore();
  }
  bloom(c, 600, 390, 152, glow, 0.44);
  rune(c, 600, 370, 69, 0.34, glow + 'bd');
  for (let j = 0; j < 7; j++) {
    const y = 480 + j * 11;
    box(c, 493 - j * 15, y, 214 + j * 30, 11, 1, vertical(c, y, 11, ledge, dark, ink));
  }
  for (const d of [1, -1]) {
    c.save();
    c.translate(d === 1 ? 0 : 1200, 0);
    c.scale(d, 1);
    for (let i = 0; i < 4; i++) {
      const x = i * 93;
      const tall = 1.5 - i * 0.11;
      for (let j = 0; j < 11; j++) {
        const y = 567 - (j + 1) * 59 * tall;
        box(
          c,
          x,
          y,
          92,
          56 * tall,
          3,
          linear(c, x, y, x + 92, y + 65, rock, dark, b === 0 ? '#283456' : '#492952'),
          ink,
          2,
        );
        line(c, x + 4, y + 3, x + 82, y + 3, ledge + '82', 2);
        if (r() > 0.61) path(c, `M${x + 46} ${y + 3}l-17 18 14 6 -9 22`, null, ink, 2);
      }
    }
    archway(c, 134, -49, 1.31, b);
    path(
      c,
      'M88 27V302L178 360L264 298V27Z',
      vertical(c, 0, 355, '#290f2b', b === 0 ? '#0d504c' : '#822145', '#330d26'),
      gold,
      3,
    );
    rune(c, 176, 209, 62, 0, '#fbcd81a4');
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(117 + j * 117, 0);
      for (let l = 0; l < 9 + j * 3; l++) {
        const z = 10 + l * 17;
        box(c, l % 2 ? -6 : -3, z, l % 2 ? 12 : 6, 28, 5, null, ink, 4);
      }
      c.restore();
    }
    torch(c, 362, 382, 0.75, 2 * d);
    torch(c, 108, 474, 1.2, d);
    c.restore();
  }
  box(c, 0, 556, 1200, 194, 0, vertical(c, 556, 194, dark, ledge, dark, rock));
  for (let x = -8; x <= 8; x++) line(c, 600 + x * 92, 556, 600 + x * 179, 751, ink + '98', 3);
  for (const y of [564, 588, 626, 688]) {
    line(c, 0, y, 1200, y, ink + '88', 4);
    line(c, 0, y + 3, 1200, y + 3, ledge + '60', 2);
  }
  c.save();
  c.translate(600, 620);
  c.scale(1, 0.236);
  rune(c, 0, 0, 331, 0.17, glow + '69');
  c.restore();
  relics(c, b);
  for (const d of [1, -1]) {
    c.save();
    c.translate(d === 1 ? 30 : 1170, 690);
    c.scale(d, 1);
    for (let i = 0; i < 7; i++) {
      const x = i * 31 - 34,
        y = 31 - 84 * Math.sin(i * 2.8) * r();
      path(c, `M${x - 66} ${y + 8}l13 -53 24 -11 56 8 21 38 -40 28Z`, vertical(c, y - 64, 66, ledge, ink), ink, 3);
      if (b === 2 || i % 3 === 0) {
        c.save();
        c.translate(x, y - 51);
        c.rotate(r() - 0.39);
        gem(c, 0, -23, 52 * r() + 19, glow, far);
        bloom(c, 0, -19, 79, glow, 0.27);
        c.restore();
      }
    }
    c.restore();
  }
  for (let i = 0; i < 68; i++) {
    const x = r() * 1200,
      y = r() * 672;
    if (i % 11 === 0) glint(c, x, y, 8, glow);
    else orb(c, x, y, 1 + r() * 2, gold + 'bb');
  }
}
let layer,
  key = -1;
export function backdrop({ c, w, h }, s, dim = false) {
  const b = place(s),
    k = Math.max(h / 750, w / 1200);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = 1680;
    layer.height = 1050;
  }
  if (key !== b) {
    key = b;
    const g = layer.getContext('2d');
    g.setTransform(1.4, 0, 0, 1.4, 0, 0);
    room(g, b);
  }
  c.drawImage(layer, (w - 1200 * k) * 0.5, (h - 750 * k) * 0.65, 1200 * k, 750 * k);
  if (dim) box(c, 0, 0, w, h, 0, vertical(c, 0, h, '#08082244', '#0d091f26', '#030516c2'));
}
export const sky = (view, s) => backdrop(view, s, true);
export function logo(canvas) {
  const c = canvas.getContext('2d');
  c.save();
  c.clearRect(0, 0, 1040, 596);
  c.translate(520, 0);
  c.lineJoin = 'round';
  bloom(c, 0, 258, 352, '#995add', 0.74);
  rune(c, 0, 270, 234, 0.1, '#ffdc91a3');
  c.save();
  c.translate(-23, 383);
  c.scale(1.09, 1.085);
  dragon(c, 0.46);
  c.restore();
  const trim = vertical(c, 262, 276, white, gold, '#8f4c2d', gold, white);
  const top =
    'M-508 287L-404 275L-382 291L0 251L385 291L406 275L508 287L470 344L490 435L353 437L327 493L50 497L0 568L-50 497L-327 493L-353 437L-490 435L-470 344Z';
  path(c, top, ink, ink, 17);
  path(c, top, vertical(c, 261, 272, '#61294e', '#22102a', ink, '#300c29'), trim, 9);
  path(c, 'M-382 304L0 267L382 304M-342 463L0 486L342 463', null, '#ce6139', 4);
  const grad = vertical(c, 309, 112, '#fffad3', '#ffbd40', '#fff590', '#c47829');
  word(c, 'ダンジョン', 0, 365, 131, 816, '#871938', ink, 19);
  word(c, 'ダンジョン', 0, 356, 131, 816, grad, '#440e33', 10);
  word(c, 'ジャックポット', 0, 463, 77, 610, white, ink, 10);
  for (const d of [-1, 1]) {
    gem(c, 420 * d, 358, 34, red, '#a32a53');
    glint(c, d * 376, 312, 21, white);
    glint(c, d * 265, 452, 13, blue);
  }
  gem(c, 0, 521, 32, violet, '#41118a');
  c.restore();
}
export function vista(canvas, s) {
  const c = canvas.getContext('2d');
  c.save();
  c.clearRect(0, 0, 880, 352);
  backdrop({ c, w: 880, h: 352 }, s);
  c.translate(354, 290);
  c.scale(0.89, 0.89);
  shadow(c, 0, 5, 108);
  knight(c);
  c.restore();
  const boss = (s.index + 1) % 4 === 0,
    glow = boss ? red : colors[place(s)][4];
  bloom(c, 556, 144, 126, glow, 0.45);
  rune(c, 556, 144, 74, 0.17, glow);
  gem(c, 556, 144, 21, glow);
}

export function card(canvas, s) {
  const c = canvas.getContext('2d');
  c.save();
  c.clearRect(0, 0, 880, 1080);
  box(c, 6, 6, 868, 1068, 46, ink, gold, 10);
  box(c, 23, 23, 834, 1034, 35, '#211c38', '#bf816d', 4);
  c.save();
  c.beginPath();
  c.roundRect(43, 43, 794, 456, 21);
  c.clip();
  c.translate(43, 43);
  backdrop({ c, w: 794, h: 456 }, s);
  box(c, 0, 0, 794, 456, 0, vertical(c, 0, 456, ink + '64', ink + '10', ink + 'dd'));
  c.save();
  c.translate(416, 315);
  c.scale(1.14, 1.14);
  rune(c, 0, -108, 165, 0.28, s.won ? gold + 'a6' : violet + '82');
  shadow(c, 0, 8, 115);
  knight(c, { wind: s.won ? 0.46 : 0 });
  c.restore();
  word(c, honor(s), 397, 394, 56, 718, white, ink, 9);
  c.restore();
  word(c, 'D U N G E O N   J A C K P O T', 440, 552, 31, 695, gold, ink, 3, 'Georgia');
  [
    ['到達階', s.index + 1 + 'F'],
    ['撃破', s.defeated + '体'],
    ['装備', s.equipment.length + '個'],
    ['所持金', s.gold + 'G'],
  ].forEach(([k, v], i) => {
    const x = 149 + i * 194;
    word(c, k, x, 625, 28, 169, '#baa9e4');
    word(c, v, x, 689, 54, 173, white);
  });
  for (let j = 0; j < 12; j++) {
    const x = 120 + (j % 6) * 128,
      y = j >= 6 ? 894 : 767;
    const boss = j % 4 === 3,
      entry = s.log[j],
      passed = s.won || j < s.index,
      color = passed ? (boss ? gold : jade) : entry ? red : '#606184';
    if (j % 6 !== 0) line(c, x - 96, y + 23, x - 27, y + 23, color, 4);
    if (boss) rune(c, x, y + 23, 43, 0.17, color);
    orb(c, x, y + 23, 31, ink, color, 4);
    word(c, String(j + 1), x, y + 25, 30, 54, color, ink, 1, 'Georgia');
    if (entry)
      word(
        c,
        {
          fight: '戦闘',
          elite: '強敵',
          treasure: '宝箱',
          rest: '焚き火',
          shrine: '祭壇',
          merchant: '商人',
          trap: '罠',
          boss: '守護者',
        }[entry.kind],
        x,
        y + 82,
        23,
        110,
        color,
      );
  }
  word(c, STAGES[s.index][1] + '　 ◆　 ASOBIROOM', 440, 1023, 18, 563, gold);
  c.restore();
}
