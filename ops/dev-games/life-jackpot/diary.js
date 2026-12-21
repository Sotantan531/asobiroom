// One self-contained souvenir. Art and captions come from the completed
// run, never from the current session, a server request or a screen capture.
import { png, downloadPNG } from './print.js';
import { box, vertical, linear, gemStar, fitText, stamp, symbols, orb, glint, line } from './paint.js';
import { paintPicture, scenery, W, H } from './picture.js';
import { colors, labels, rankFor } from './catalog.js';
const face = '"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const gold = '#ffdb79',
  ink = '#211943',
  light = '#fff7d6';
// One sheet and one reusable background. Yield between the 13 separate
// pictures, including in reduced-motion mode. No lower-resolution preview.
async function journalPrint(steps, sheet, bg, advance) {
  await advance(0);
  const width = (sheet.width = 1440),
    height = (sheet.height = 2200);
  const options = { alpha: false, willReadFrequently: true };
  const c = sheet.getContext('2d', options);
  bg.width = W;
  bg.height = H;
  bg.getContext('2d', options);
  const letter = (text, x, y, l, size, color, align = 'left', weight = 900) => {
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = `${weight} ${size}px ${face}`;
    fitText(c, text, x, y, l, color);
  };
  const picture = (s, x, y, w, h) => {
    c.save();
    c.translate(x, y);
    box(c, 0, 0, w, h, 19, '#241c49');
    c.clip();
    c.scale(w / W, h / H);
    paintPicture(c, s.art, 0.46, scenery(s.art, bg));
    c.restore();
  };
  c.fillStyle = vertical(c, 0, height, '#15143d', '#37356e', '#101031');
  c.fillRect(0, 0, width, height);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  box(c, 21, 18, 1398, 2164, 44, null, gold, 5);
  box(c, 30, 27, 1380, 2146, 37, null, '#ffcc787a', 2);
  const end = steps[12];
  for (const x of [112, 1328]) {
    gemStar(c, x, 101, 43, light, gold, '#ff7841');
    for (let j = 0; j < 4; j++) glint(c, x + (j % 2 ? 1 : -1) * (j < 2 ? 50 : 35), j < 2 ? 94 : 60, j % 2 ? 12 : 8);
  }
  letter('人生スロット', 195, 81, 398, 52, gold);
  letter('L I F E   J A C K P O T     /     A S O B I R O O M', 195, 139, 410, 20, light);
  letter('12 回のスピンと、ひとつの未来', 1236, 106, 620, 37, light, 'right');
  box(c, 61, 183, 1318, 404, 33, linear(c, 0, 0, width, 318, '#7b3352', '#28275b', '#172751'), gold, 4);
  await advance(1);
  picture(end, 76, 198, 582, 374);
  box(c, 76, 198, 582, 374, 18, null, gold, 2);
  letter(end.tag, 706, 238, 271, 32, gold);
  letter('総合  ' + end.score, 1322, 238, 318, 35, gold, 'right');
  letter(end.value, 704, 321, 626, 67, light);
  letter(end.at + '　・　' + end.award, 706, 390, 616, 29, '#ffca8e');
  line(c, 707, 430, 1329, 430, '#aca1c7', 2);
  labels.forEach((name, i) => {
    const x = 706 + (i % 3) * 214,
      y = 475 + Math.floor(i / 3) * 60;
    stamp(c, x + 13, y, 33, symbols[i], colors[i], 2.2);
    letter(name, x + 36, y, 90, 25, colors[i]);
    letter(end.stat[i], x + 176, y, 55, 30, light, 'right');
    letter(rankFor(end.stat[i]), x + 192, y, 33, 18, colors[i]);
  });
  // A regular three-column contact sheet, read from left to right.
  for (let i = 0; i < 12; i++) {
    await advance(i + 2);
    const s = steps[i],
      x = 60 + (i % 3) * 446,
      y = 614 + Math.floor(i / 3) * 374;
    const trim = s.art.freeze ? '#bbdeff' : s.art.fever ? '#ffaa83' : s.triumph ? gold : '#b5b5ec';
    box(c, x, y, 427, 355, 22, '#18173c', trim, 3);
    picture(s, x + 6, y + 6, 415, 266);
    box(c, x + 14, y + 16, 96, 43, 21, ink, trim, 2);
    letter(s.stamp, x + 62, y + 38, 76, 25, light, 'center');
    const label = s.art.freeze
      ? 'FREEZE'
      : s.art.fever
        ? 'FEVER'
        : s.art.challenge
          ? s.art.bright
            ? '突破'
            : '挑戦'
          : '+' + s.score;
    box(c, x + 309, y + 16, 102, 43, 21, trim);
    letter(label, x + 360, y + 38, 84, 23, ink, 'center');
    letter(s.title, x + 18, y + 297, 168, 23, trim);
    letter(s.value, x + 411, y + 297, 215, 23, light, 'right');
    const caption = s.art.challenge ? s.award + '　' + s.result.split('　')[0] : s.story || s.title;
    letter(caption, x + 18, y + 332, 385, 22, '#d8e5ff', 'left', 700);
  }
  for (let k = 0; k < 12; k++) orb(c, 90 + k * 29, 2133, 10, colors[steps[k].who]);
  letter(end.story, 1358, 2134, 801, 28, light, 'right');
}

export async function savePrint(steps, clock, signal, progress) {
  if (steps.length !== 13 || !steps[12].job) throw new Error('Incomplete life');
  const sheet = document.createElement('canvas'),
    bg = document.createElement('canvas');
  const advance = async (i) => {
    if (signal.aborted) throw signal.reason;
    progress(i / 15);
    await new Promise((resolve) => clock.requestAnimationFrame(resolve));
    if (signal.aborted) throw signal.reason;
  };
  try {
    await journalPrint(steps, sheet, bg, advance);
    bg.width = bg.height = 0;
    await advance(14);
    const file = await png(sheet, signal);
    if (clock.paused) await advance(15);
    if (!signal.aborted) downloadPNG(file, 'life-diary-' + String(steps[12].job.id).padStart(3, '0') + '.png');
  } finally {
    sheet.width = sheet.height = bg.width = bg.height = 0;
  }
}
