import { path, stamp, symbols, fitText, linear, vertical, orb, box, bloom, glint, line, gemStar } from './paint.js';
import { postcard } from './postcard.js';
import { JOBS, EDU, RARITIES, RC, labels, colors, rankFor } from './catalog.js';
import { total, number, maxIndex } from './story.js';
import { profession } from './stars.js';
const type = '"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const gold = '#ffe78e',
  ivory = '#fffbe6',
  navy = '#181747';
export function tagline(row) {
  const { stats, log } = row;
  const champion = log.filter((e) => e.battle?.win).length,
    hot = log.filter((e) => e.fever).length;
  if (log.some((e) => e.freeze)) return '時を止めた奇跡の世代';
  if (champion >= 3) return '表彰台の常連';
  if (hot >= 3) return 'フィーバー街道を走る';
  if (log.some((e) => e.exam?.pass && e.exam?.total === e.exam?.line)) return '1点の重みを知る人';
  if (log.some((e) => e.exam?.total === e.exam?.max && e.exam?.max)) return '満点の天才';
  if (Math.min(...stats) >= 82) return 'どこでも輝く万能選手';
  if (Math.max(...stats) - Math.min(...stats) <= 15) return '六つの才能が咲く';
  return [
    '視線を集める華やかさ',
    '知りたい気持ちが止まらない',
    '挑戦を続けるタフな心',
    '人をつなぐ架け橋',
    'チャンスを形にする力',
    '運を味方につける人',
  ][maxIndex(stats)];
}
export function bestMoment(row) {
  const e = row.log.reduce((r, e) => (total(e.v) > total(r.v) ? e : r), row.log[0]);
  return e.age + '歳　' + e.stage + 'で合計 +' + total(e.v);
}
export const cardWidth = 900;
export const jewelX = (index) => 86 + 66.1 * index;
export const marker = (index) => (100 * jewelX(index)) / cardWidth;
export function card(canvas, row) {
  const { stats, log } = row;
  const job = JOBS[row.jobId - 1],
    tier = RARITIES.indexOf(job.rarity),
    trim = RC[tier];
  const W = cardWidth,
    H = 1160;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  // The full-resolution print is drawn once and read back for PNG.
  // Keep it on a CPU-backed surface where possible. Accelerated WebKit
  // can lose a static canvas layer when only its CSS dimensions change.
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.clearRect(0, 0, W, H);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.textBaseline = 'middle';
  const ink = (copy, x, y, fs, limit, color = ivory, align = 'center', outline = 0) => {
    c.font = '900 ' + fs + 'px ' + type;
    c.textAlign = align;
    fitText(c, copy, x, y, limit, color, outline ? navy : null, outline);
  };
  const accent = linear(c, 0, 0, W, H, '#fffbc9', trim, '#ae6a38', '#ffe684', trim, '#fbf3dc');
  box(c, 0, 0, W, H, 49, '#11143e');
  box(c, 7, 7, W - 14, H - 14, 42, vertical(c, 0, H, '#3b3784', '#162261', '#0d143b'), accent, 13);
  box(c, 24, 24, W - 48, H - 48, 30, null, '#f2d99799', 3);
  c.save();
  box(c, 32, 32, W - 64, 530, 25, navy);
  c.clip();
  c.translate(32, 32);
  postcard(c, job.id);
  c.fillStyle = vertical(c, 0, 538, '#080a3530', '#17174208', '#100c320c', '#1a1142');
  c.fillRect(0, 0, W - 64, 536);
  c.restore();
  const cx = 450,
    cy = 293;
  bloom(c, cx, cy, 264, trim, 0.47);
  c.save();
  c.translate(cx, cy);
  for (let n = 0; n < 36; n++) {
    c.rotate(Math.PI / 18);
    path(c, 'M-6 -84L-11 -184L0 -209L11 -184L6 -84Z', n % 2 ? trim + '44' : '#fffdd244');
  }
  c.restore();
  profession(c, job, cx, 273, 371, 0.2);
  for (let s of [-1, 1]) {
    gemStar(c, cx + s * 236, 207, 24, ivory, gold, '#f89d27', 0.2 * s);
    glint(c, cx + s * 296, 277, 24);
    glint(c, cx + s * 221, 381, 19);
  }
  box(c, 61, 60, 238, 61, 29, '#101548cd', trim, 2);
  ink('No. ' + number(job.id), 180, 91, 37, 185, ivory);
  box(c, 623, 60, 216, 61, 29, navy, trim, 3);
  ink(job.rarity, 731, 92, 35, 180, trim);
  box(c, 44, 473, 812, 118, 28, vertical(c, 448, 146, '#45428a', '#13143c', '#222051'), accent, 4);
  ink(job.name, cx, 532, 68, 762, ivory, 'center', 7);
  ink(tagline(row), cx, 640, 34, 751, trim);
  ink(EDU[row.edu] || '進路未定', 131, 710, 33, 200, ivory);
  ink('総合 ' + total(stats), 445, 710, 45, 250, gold);
  ink('大会 ' + log.filter((x) => x.battle?.win).length + '勝', 747, 710, 32, 192, ivory);
  line(c, 280, 687, 280, 730, '#8995ba', 2);
  line(c, 610, 687, 610, 730, '#8995ba', 2);
  for (let i = 0; i < 6; i++) {
    const x = 55 + (i % 2) * 404,
      y = 759 + Math.floor(i / 2) * 84;
    box(c, x, y, 387, 69, 15, '#0a1037a8', '#8495dd6e', 2);
    stamp(c, x + 40, y + 34, 45, symbols[i], colors[i]);
    ink(labels[i], x + 78, y + 33, 32, 134, colors[i], 'left');
    ink(stats[i], x + 291, y + 33, 40, 82, ivory, 'right');
    box(c, x + 310, y + 10, 58, 47, 14, '#26346b');
    ink(rankFor(stats[i]), x + 339, y + 32, 30, 50, gold);
  }
  line(c, 60, 1020, 840, 1020, '#9093c7', 2);
  for (let i = 0; i < 12; i++) {
    const e = log[i],
      x = jewelX(i);
    const color = e?.v ? colors[maxIndex(e.v)] : gold;
    orb(c, x, 1020, 15, navy);
    orb(c, x, 1020, 10, color, ivory, 2);
    if (e?.freeze || e?.fever) {
      orb(c, x, 1020, 17, null, e.freeze ? '#ffb5ff' : '#ffa474', 3);
      glint(c, x + 10, 1007, 10);
    }
  }
  ink('人生スロット', 66, 1083, 40, 320, gold, 'left');
  ink('LIFE JACKPOT   /   ASOBIROOM', 831, 1084, 25, 432, ivory, 'right');
  c.restore();
  canvas.setAttribute('aria-label', job.name + '　' + job.rarity + '　' + tagline(row) + '　総合 ' + total(stats));
}
export function plainText(row) {
  const job = JOBS[row.jobId - 1];
  return [
    '人生スロット  LIFE JACKPOT',
    job.name + '（' + job.rarity + '）',
    tagline(row),
    (EDU[row.edu] || '') + '　総合 ' + total(row.stats),
    labels.map((s, i) => s + ' ' + row.stats[i]).join(' / '),
    ...row.log.map(
      (e) =>
        e.age +
        '歳 ' +
        e.stage +
        '　' +
        e.value +
        (e.route ? '（' + e.route + '）' : '') +
        (e.exam ? '　' + e.exam.title + ' ' + e.exam.total + '点 ' + (e.exam.pass ? '合格' : '不合格') : '') +
        (e.battle ? '　' + e.battle.title + ' ' + (e.battle.win ? '突破' : '惜敗') : ''),
    ),
  ].join('\n');
}
export function imageBlob(row) {
  return new Promise((resolve, reject) => {
    const c = document.createElement('canvas');
    card(c, row);
    c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))), 'image/png');
  });
}
