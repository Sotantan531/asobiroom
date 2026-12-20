// A 24-second vertical cut. At 25 fps a whole four-beat bar is exactly 40
// frames. Each of the twelve spins has one bar, the career two, the title one.
// Both the local preview and encoders call the same random-access painter.
import { drawSymbol, drawCabinet, paintLogo, token, crown } from './marquee.js';
import { colors, labels, rankFor } from './catalog.js';
import {
  gemStar,
  box,
  orb,
  glint,
  bloom,
  vertical,
  line,
  linear,
  fitText,
  stamp,
  symbols,
  dice,
  TAU,
} from './paint.js';
import { scenery, paintPicture } from './picture.js';
export const FPS = 25,
  FRAMES = 600,
  WIDTH = 720,
  HEIGHT = 1280,
  SECONDS = FRAMES / FPS;
export const bar = 1.6;
const face = '"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const gold = '#ffdb78',
  cream = '#fffce1',
  dark = '#170f36';
const night = ['#171337', '#292867', '#183164', '#14102c'];
const rose = ['#2d1443', '#8a364d', '#52224c', '#190e34'];
const ice = ['#10193d', '#3772ba', '#293a8d', '#140f3e'];
const mint = ['#171335', '#186476', '#133663', '#0e122a'];
const limit = (x) => Math.max(0, Math.min(1, x));
const { sin, cos, PI } = Math;
const soft = (x) => {
  x = limit(x);
  return x * x * (3 - 2 * x);
};
const rise = (x) => 1 - (1 - limit(x)) ** 3;
const pad = (n) => String(n).padStart(2, '0');
export function shot(sec) {
  const time = Math.min(SECONDS - 1e-6, Math.max(0, sec));
  const i = Math.min(12, Math.floor(time / bar + 1e-9) - 1),
    t = time - (i + 1) * bar;
  const duration = i === 12 ? 2 * bar : bar;
  return { i, t, duration, beat: (t * 4) / bar };
}
function makeLayer(w, h) {
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
}
function write(c, text, x, y, width, size, fill = cream, edge = null, weight = 900, align = 'center') {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = weight + ' ' + size + 'px ' + face;
  fitText(c, text, x, y, width, fill, edge, edge ? size * 0.122 : 0);
}
function ribbon(c, text, x, y, width, accent = gold) {
  const r = 25;
  box(c, x - width * 0.5 - 4, y - 30, width + 8, 60, r + 3, dark, accent, 2.5);
  box(c, x - width * 0.5, y - 26, width, 52, r, vertical(c, y - 28, 56, accent, '#fffbde', accent));
  write(c, text, x, y + 1, width - 32, 31, dark);
}
function cinema(c, row, palette, intro) {
  c.fillStyle = vertical(c, 0, HEIGHT, ...palette);
  c.fillRect(0, 0, WIDTH, HEIGHT);
  const random = dice(38415 + row.step);
  for (let i = 0; i < 96; i++) {
    const x = random() * WIDTH,
      y = random() * HEIGHT,
      r = 1 + random() ** 3 * 4;
    orb(c, x, y, r, i % 3 ? '#fff9b54d' : '#c4e8ff67');
  }
  c.save();
  c.translate(360, 525);
  c.fillStyle = '#fff5b30d';
  for (let j = 0; j < 30; j++) {
    c.rotate(TAU / 30);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(900, 0);
    c.lineTo(900, 68);
    c.fill();
  }
  c.restore();
  bloom(c, 360, 546, 409, palette[1], 0.65);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(720, 0);
      c.scale(-1, 1);
    }
    line(c, 40, 104, 218, 104, '#fcd57c96', 2);
    for (let j = 0; j < 6; j++) orb(c, 55 + j * 25, 104, j === 0 ? 5 : 3, cream);
    gemStar(c, 216, 104, 11);
    c.restore();
  }
  write(c, intro ? 'M Y    S T O R Y' : 'L I F E   J A C K P O T', 360, 104, 242, 24, gold);
}
function constellation(c, t) {
  for (let i = 0; i < 13; i++) {
    const a = t * 1.76 + i * 0.74;
    const x = 50 + ((i * 81) % 610),
      y = 171 + ((193 * i) % 935);
    glint(c, x, y, 5 + (1 + sin(a)) * 5, '#fff2b8');
  }
}
function lanterns(c, rows, index, time) {
  const y = 1146;
  line(c, 86, y, 634, y, '#f4d87c78', 3);
  for (let k = 0; k < 12; k++) {
    const x = 85 + 50 * k,
      s = rows[k],
      color = colors[s.who];
    if (k === index) {
      bloom(c, x, y, 36, color, 0.52);
      gemStar(c, x, y, 20, cream, color, '#d16f2e', 0.1 * sin(time * 6));
    } else orb(c, x, y, k < index ? 9 : 6, k < index ? color : dark, k < index ? cream : '#9b9acb', 2.4);
  }
  write(c, 'a s o b i r o o m', 360, 1204, 270, 23, '#e1dfff');
}
function gate(c, row, image, t, zoom = 1, dy = 0) {
  const x = 30,
    y = 307 + dy,
    w = 660,
    h = 512;
  box(c, x, y + 8, w, h, 42, dark);
  box(c, x, y, w, h, 42, dark, vertical(c, y, h, '#ffea8d', '#fffbc3', '#db732a', '#fff197'), 6);
  box(c, x + 8, y + 8, w - 16, h - 16, 34, '#171030');
  c.save();
  c.clip();
  c.translate(x + 8 + (w - 16) * 0.5, y + 8 + (h - 16) * 0.5);
  c.scale(zoom, zoom);
  c.translate(-(w - 16) * 0.5, -(h - 16) * 0.5);
  paintPicture(c, row.art, t, image, w - 16, h - 16);
  c.restore();
  box(c, x + 8, y + 8, w - 16, h - 16, 34, null, '#ffe4a053', 2);
}
function prologue(c, cab, t, logo) {
  const f = 0.985 + 0.015 * rise(t / 0.48);
  c.save();
  c.translate(360, 254 + 5 * sin(3 * t));
  c.scale(f, f);
  c.drawImage(logo, -344, -100, 688, 201);
  c.restore();
  c.save();
  c.translate(64, 366);
  c.drawImage(cab, 0, 0, 640, 540);
  for (let j = 0; j < 3; j++) {
    const u = limit(t / (0.4 * (j + 1))),
      revolutions = 3 * (1 - (1 - u) ** 2.2);
    drawSymbol(c, j, revolutions);
    if (u === 1) glint(c, 210 + 112 * j, 230, 26 * (1 - rise((t - 0.4 * (j + 1)) / 0.4)));
  }
  c.restore();
  for (let i = 0; i < 6; i++) {
    const u = t + i * 2.6;
    token(
      c,
      i % 2 ? 651 : 69,
      373 + Math.floor(i / 2) * 256 + 21 * sin(u * 2),
      i === 1 ? 36 : 29,
      0.39 * sin(u),
      0.12 + 0.88 * Math.abs(cos(t * 3 + i * 2)),
    );
  }
  ribbon(c, '12 回のスピン', 360, 925, 329);
  write(c, 'どんな未来が待ってる？', 360, 1023, 626, 52, cream, dark);
}
function chapter(c, row, still, t, beat, quick) {
  const accent = row.art.freeze ? '#beeeff' : row.art.fever ? '#ffad95' : row.triumph ? gold : colors[row.who];
  const drift = quick ? 0 : 1 - rise(t / 0.3);
  const off = 42 * drift;
  const key = row.art.challenge;
  c.save();
  c.translate(-off, 0);
  c.textAlign = 'left';
  write(c, row.stamp, 57, 226, 193, 71, cream, dark, 1000, 'left');
  line(c, 260, 187, 260, 254, accent, 4);
  write(c, row.title, 290, 228, 365, 46, accent, dark, 900, 'left');
  c.restore();
  const pop = quick ? 0 : Math.max(0, sin(PI * limit(t / 0.36))) * 0.05;
  gate(c, row, still, beat, quick ? 1 : 1 + 0.023 * sin(beat * 0.74), 0);
  const emblem = row.art.freeze ? 'FREEZE' : row.art.fever ? 'FEVER' : row.step === 0 ? 'START' : row.tag || null;
  if (emblem) ribbon(c, emblem, 173, 366, 226, accent);
  box(c, 490, 339, 156, 53, 26, '#130d2ad6', '#f8d77b96', 2);
  write(c, pad(row.step + 1) + ' / 12', 568, 367, 128, 27, cream);
  c.save();
  c.translate(360, 853 + off * 0.31);
  c.scale(1 + pop, 1 + pop);
  write(
    c,
    key ? (row.award || row.title) + '　' + row.result.split('　')[0] : row.value || row.title,
    0,
    12,
    598,
    54,
    cream,
    dark,
  );
  c.restore();
  const selected = typeof row.at === 'string' && !row.at.startsWith('累計');
  const line2 = key ? row.result.split('　').slice(1).join('　') : selected ? row.at : row.story || row.title;
  write(c, line2, 360, 946, 603, 34, '#f7eaff', null, 750);
  const who = row.who,
    color = colors[who];
  box(c, 92, 1006, 536, 80, 40, '#130d30de', color, 2.6);
  stamp(c, 142, 1046, 38, symbols[who], color, 2.25);
  write(c, labels[who] + '  +' + row.gains[who], 181, 1047, 186, 34, color, null, 900, 'left');
  line(c, 389, 1027, 389, 1065, '#ddd4f695', 2);
  write(c, '合計  +' + row.score, 504, 1047, 179, 33, cream);
}
function finale(c, s, still, t, beat, quick) {
  const lift = quick ? 1 : rise(t / 0.27);
  c.save();
  c.translate(360, 223 + 12 * (1 - lift));
  crown(c, 0, 30, 1.1);
  c.restore();
  gate(c, s, still, beat, quick ? 1 : 1 + 0.04 * soft(t / 2.7));
  ribbon(c, s.tag, 360, 325, 296);
  if (!quick) {
    for (let i = 0; i < 42; i++) {
      const f = (t * 0.48 + i * 0.71) % 1,
        x = 37 + ((i * 97) % 639),
        r = 6 + (i % 7);
      const y = 293 + 468 * f;
      if (x > 168 && x < 552) continue;
      c.save();
      c.translate(x + cos(i + t * 2) * 37, y);
      c.rotate(i + 3 * t);
      c.globalAlpha = sin(f * PI);
      if (i % 3) box(c, -r / 2, -r, r, 2 * r, 2, colors[i % 6]);
      else glint(c, 0, 0, r * 1.4);
      c.restore();
    }
  }
  c.save();
  c.translate(360, 870);
  c.scale(1 + 0.07 * sin(PI * lift), 1 + 0.07 * sin(PI * lift));
  write(c, s.value, 0, 0, 622, 64, cream, dark, 1000);
  c.restore();
  write(c, s.at + '　・　総合 ' + s.score, 360, 943, 615, 37, gold, dark);
  s.stat.forEach((value, i) => {
    const color = colors[i],
      rank = rankFor(value);
    const x = 118 + i * 97;
    stamp(c, x, 1006, 47, symbols[i], color);
    write(c, value, x, 1064, 84, 38, cream);
    write(c, rank, x, 1102, 77, 22, color);
  });
}
export function shortFilm(steps, reduced = false) {
  if (steps.length !== 13 || !steps[12]?.job) throw new Error('Incomplete life');
  const cab = makeLayer(640, 540),
    still = makeLayer(836, 536),
    logo = makeLayer(820, 240),
    set = makeLayer(WIDTH, HEIGHT);
  const back = set.getContext('2d', { alpha: false });
  drawCabinet(cab.getContext('2d'));
  paintLogo(logo.getContext('2d'), 820, 240);
  let previous = -9;
  function draw(canvas, time) {
    const { i, t, duration, beat } = shot(time);
    const s = steps[Math.max(0, i)];
    if (i !== previous) {
      previous = i;
      scenery(s.art, still);
      cinema(
        back,
        s,
        i < 0 || i === 12
          ? night
          : s.art.freeze
            ? ice
            : s.triumph || s.art.fever
              ? rose
              : i % 3 === 2
                ? mint
                : night,
        i < 0,
      );
    }
    const c = canvas.getContext('2d', { alpha: false });
    c.save();
    c.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.drawImage(set, 0, 0);
    if (!reduced) constellation(c, time);
    if (i < 0) prologue(c, cab, reduced ? 1.4 : t, logo);
    else if (i < 12) chapter(c, s, still, t, reduced ? 0.46 : beat, reduced);
    else finale(c, s, still, t, reduced ? 0.46 : beat, reduced);
    lanterns(c, steps, i, reduced ? 0 : time);
    if (!reduced) {
      const pulse = t % bar;
      if (i >= 0 && pulse < 0.38) {
        const warm = rise(pulse / 0.38);
        c.globalAlpha = (1 - warm) * 0.86;
        const r = 41 + 65 * warm;
        glint(c, 644, 783, r, cream);
        c.globalAlpha = 1;
      }
      const transition = i === 12 ? 1 : soft((duration - t) / 0.116);
      if (transition < 1) {
        c.save();
        c.globalAlpha = 0.16 * (1 - transition);
        c.fillStyle = linear(c, 0, 0, 720, 980, '#ffd6a3', '#ffcfc8', '#ffe1a100');
        c.fillRect(0, 0, WIDTH, HEIGHT);
        c.restore();
      }
    }
    c.restore();
  }
  return {
    draw,
    dispose() {
      for (const a of [still, logo, set, cab]) a.width = a.height = 0;
    },
  };
}
