import { atelier } from './enamel.js';
import { seven, bell, cherries, melon, diamond, heart, crown, cup, book } from './plates.js';
import {
  bar,
  replay,
  eclipse,
  shield,
  cash,
  letter,
  campus,
  towers,
  ring,
  study,
  card,
  bouquet,
  contract,
  chart,
} from './seals.js';
import {
  lotus,
  match,
  together,
  bolt,
  invitations,
  stripes,
  rocket,
  reversal,
  sun,
  phoenix,
  hourglass,
} from './modes.js';

const dies = {
  red7: ['赤７', seven],
  blue7: ['青７', seven],
  gold7: ['金７', seven],
  rainbow7: ['虹７', seven],
  bar: ['バー', bar],
  bell: ['ベル', bell],
  cherry: ['チェリー', cherries],
  melon: ['スイカ', melon],
  replay: ['リプレイ', replay],
  diamond: ['ダイヤモンド', (a) => diamond(a)],
  crown: ['王冠', crown],
  heart: ['ハート', (a) => heart(a)],
  cash: ['札束', cash],
  book: ['本', book],
  trophy: ['トロフィー', cup],
  star: [
    '一番星',
    (a) => {
      a.wings('blue');
      a.star(128, 84, 75);
      a.flare(119, 34, 23);
    },
  ],
  fate: ['運命', (a) => shield(a, '運命', 'violet')],
  awake: ['覚醒', (a) => shield(a, '覚醒', 'ruby', 'ruby')],
  life: ['人生', (a) => shield(a, '人生', 'blue', 'gold')],
  blank: ['月蝕', eclipse],
  pass: ['合格通知', letter],
  university: ['大学', campus],
  study: ['参考書', study],
  offer: ['内定通知', letter],
  card: ['名刺', card],
  office: ['企業ビル', (a) => towers(a)],
  ring: ['指輪', ring],
  bouquet: ['花束', bouquet],
  company: ['新会社', (a) => towers(a, true)],
  contract: ['契約書', contract],
  chart: ['株価チャート', chart],
  mode0: ['才能の花', lotus],
  mode1: ['青春のシュート', match],
  mode2: ['両想い', together],
  mode3: ['努力の雷', bolt],
  mode4: ['内定の束', invitations],
  mode5: ['出世の階段', stripes],
  mode6: ['起業ロケット', rocket],
  mode7: ['逆転の輪', reversal],
  mode8: ['黄金時計', sun],
  mode9: ['神鳥', phoenix],
  mode10: ['巻き戻る砂時計', hourglass],
};
export const symbols = Object.freeze(Object.fromEntries(Object.entries(dies).map(([k, [n]]) => [k, n])));
export const ids = Object.keys(symbols),
  columns = 7,
  tileW = 256,
  tileH = 168;
export const rows = Math.ceil(ids.length / columns);
function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
function draw(layer, key) {
  layer.place(128 * 0.095, 84 * 0.095, 0.905, 0, () => dies[key][1](layer, key));
}
export function symbolImage(id) {
  const canvas = surface(tileW, tileH);
  const key = Object.hasOwn(dies, id) ? id : 'blank';
  draw(atelier(canvas.getContext('2d')), key);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', symbols[key]);
  return canvas;
}
export function createAtlas() {
  const sheet = surface(columns * tileW, rows * tileH);
  const ctx = sheet.getContext('2d');
  const layer = atelier(ctx);
  ids.forEach((id, i) => {
    const x = (i % columns) * tileW,
      y = Math.floor(i / columns) * tileH;
    layer.place(x, y, 1, 0, () => draw(layer, id));
  });
  return sheet;
}
