// The atlas is a second view of the SAME careers/locations as the cards.
// No unlock table, thresholds or save data of its own.
import { locations } from './postcard.js';
import { JOBS } from './catalog.js';

export const width = 1120,
  height = 1056;
export const places = [
  ['hill', '星見岬', 165, 293, '#89e9dd', '灯台の上から、まだ見ぬ世界を探しに。'],
  ['space', '宇宙センター', 429, 282, '#81d7ff', 'カウントダウンの先に、地球の青が待つ。'],
  ['lab', '海辺の研究所', 683, 284, '#b2b6ff', '小さな発見に、夜明けまで夢中になる。'],
  ['flight', 'つばさ空港', 940, 291, '#86ddf4', '異国へ飛び立つ人たちを、ここで見送る。'],
  ['field', '風車の丘', 112, 452, '#cdea77', '海風を浴びた畑から、街の食卓へ。'],
  ['campus', '桜坂の学園', 338, 445, '#ffb1da', 'チャイムが鳴る。次の春が始まる。'],
  ['books', '星空図書館', 560, 438, '#ffa59a', '古い本のあいだで、新しい物語が生まれる。'],
  ['office', 'ベイタワー', 785, 456, '#82caff', '海の見える会議室で、明日の作戦会議。'],
  ['care', '白い屋根の病院', 1004, 446, '#90ecd8', '眠れない夜にも、窓辺にはやさしい光。'],
  ['home', 'あかり坂', 213, 613, '#ffb978', 'ただいまの声に、台所の明かりがこたえる。'],
  ['town', 'にじいろ商店街', 448, 599, '#ff9b8b', '店先に並ぶ品々と、おなじみの笑い声。'],
  ['city', '中央広場', 684, 611, '#ffd575', '街の安全と暮らしを支える人が集う場所。'],
  ['stadium', '潮風スタジアム', 913, 606, '#8bea9d', '海の向こうまで、歓声が響きわたる。'],
  ['rail', 'みなと中央駅', 113, 778, '#78d8ff', '街の朝を連れてくる一番列車。'],
  ['cafe', 'パンと珈琲通り', 330, 773, '#ffca7e', '焼きたての香りで、一日が始まる。'],
  ['stage', '月の劇場', 555, 770, '#ff95ca', '暗い客席が、ひと晩だけの星空になる。'],
  ['studio', '電波スタジオ', 787, 776, '#bbadff', 'この部屋から、世界の誰かの画面へ。'],
  ['workshop', 'かもめ工房', 1000, 770, '#ffab76', '設計図をひろげて、次の一台をつくる。'],
  ['hotel', '波音ホテル', 226, 946, '#ffb7df', 'チェックインのあとには、海辺の散歩を。'],
  ['island', '宝石島', 530, 951, '#ffe883', '海の真ん中に、小さな自分だけの楽園。'],
  ['depot', '夕凪ふ頭', 880, 944, '#ffba7a', 'クレーンが運ぶのは、誰かの待ちわびたもの。'],
].map(([id, name, x, y, tint, story], index) => ({
  id,
  name,
  x,
  y,
  tint,
  story,
  index,
  jobs: JOBS.filter((job) => locations[job.id - 1] === id),
}));
export function address(id) {
  return places.findIndex((p) => p.id === locations[id - 1]);
}
export function neighborhood(book) {
  return places.map((p) => {
    const lit = p.jobs.map((job) => book[job.id] > 0);
    const n = lit.filter(Boolean).length;
    return { ...p, lit, n, full: n === p.jobs.length };
  });
}
// The promenade sits in front of each landmark. Give the deck priority
// over the upper edge of roofs and selection markers in the row below.
export function pier(x, y) {
  for (const p of places) {
    if (((x - p.x) / 107) ** 2 + ((y - p.y - 5) / 61) ** 2 <= 1) return p.index;
  }
  return -1;
}
export function locate(x, y) {
  const deck = pier(x, y);
  if (deck >= 0) return deck;
  let id = -1,
    dist = Infinity;
  for (const p of places) {
    const d = ((x - p.x) / 111) ** 2 + ((y - p.y + 34) / 87) ** 2;
    if (d < dist && d <= 1.35) {
      dist = d;
      id = p.index;
    }
  }
  return id;
}
