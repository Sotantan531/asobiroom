// These collectibles are read from completed runs only. No gameplay or odds depend on them.
import { EDU } from './catalog.js';
import { total } from './story.js';

export const keepLimit = 8;
export const honors = [
  ['count', 1, 'star', '旅の始まり', '初めて就職まで進む'],
  ['peak', 20, 'bolt', '最高の出目', 'どれか1つのリールで +20 を出す'],
  ['big', 65, 'sun', 'まぶしい一日', '1回の成長で合計 +65 以上'],
  ['strong', 100, 'jewel', '得意を極める', '1つの能力が100に届く'],
  ['even', 55, 'ring', '六つの才能', '6つの能力をすべて55以上にする'],
  ['wins', 3, 'cup', '三つの優勝旗', 'ひとつの人生で大会に3回勝つ'],
  ['exams', 2, 'scholar', '合格の花束', 'ひとつの人生で入試に2回合格'],
  ['heat', 2, 'heart', 'フィーバー再来', 'ひとつの人生でFEVERを2回経験'],
  ['freeze', 1, 'planet', '時間を止めた日', 'フリーズ演出を引く'],
  ['paths', 5, 'compass', '五つの道', '異なる進路で5種類の結末を迎える'],
  ['score', 500, 'crown', '光の頂点', '総合500以上で就職する'],
  ['found', 25, 'book', '図鑑の収集家', '職業図鑑を25種類埋める'],
];
const measures = ['peak', 'big', 'strong', 'even', 'wins', 'exams', 'heat', 'freeze'];
function maxInto(target, key, value) {
  if (Number.isInteger(value) && value > 0) target[key] = Math.max(target[key] || 0, value);
}
function include(summary, row) {
  if (!row) return;
  const { stats, log, edu } = row;
  const { marks, routes } = summary;
  if (Object.hasOwn(EDU, edu) && !routes.includes(edu)) routes.push(edu);
  if (!summary.best || total(stats) > total(summary.best.stats)) summary.best = row;
  maxInto(marks, 'big', Math.max(...log.map((e) => total(e.v))));
  maxInto(marks, 'peak', Math.max(...log.map((e) => Math.max(...e.v))));
  maxInto(marks, 'strong', Math.max(...stats));
  maxInto(marks, 'even', Math.min(...stats));
  maxInto(marks, 'wins', log.filter((e) => e.battle?.win).length);
  maxInto(marks, 'exams', log.filter((e) => e.exam?.pass).length);
  maxInto(marks, 'heat', log.filter((e) => e.fever).length);
  maxInto(marks, 'freeze', log.some((e) => e.freeze) ? 1 : 0);
}
export function summarize(source, rows, book) {
  const marks = {},
    summary = { best: null, marks, routes: [] };
  for (const key of measures) {
    const n = source?.marks?.[key];
    if (n <= 240) maxInto(marks, key, n);
  }
  const routes = source?.routes;
  if (Array.isArray(routes)) summary.routes = Object.keys(EDU).filter((k) => routes.includes(k));
  // Include existing cards on first use without mutating their saved schema.
  include(summary, source?.best);
  for (const row of rows) include(summary, row);
  marks.count = total(Object.values(book));
  marks.found = Object.keys(book).length;
  marks.score = summary.best ? total(summary.best.stats) : 0;
  marks.paths = summary.routes.length;
  return summary;
}
export function earned(summary) {
  return honors.filter(([type, min]) => summary.marks[type] >= min).map(([type]) => type);
}
