// Each rescue has its own prop, intervention and timing. The family is selected
// by what actually interrupted the event. The outcome was already drawn.
export const routes = [
  [/合格|追試|推薦|審査|採用/, 'pass', 'letter', 6, 'mail', '届いた知らせ'],
  [/逆走|走っ|バトン|延長戦/, 'trophy', 'sprint', 5, 'bolt', '最後の直線'],
  [/スポンサー|支援|援助|出資|資金/, 'contract', 'startup', 12, 'rail', '救いの投資'],
  [/発明|ヒント|アイデア|名案/, 'awake', 'robot', 3, 'noise', 'ひらめきの瞬間'],
  [/友|仲間|声|助け舟|応援/, 'heart', 'cheer', 11, 'comet', '客席からの声'],
  [/約束|再会|返事/, 'bouquet', 'call', 14, 'pulse', 'つながる縁'],
  [/音|演奏|拍手|マイク/, 'star', 'recital', 4, 'side', '鳴りやまない拍手'],
  [/商|社員|会社|社長|開店/, 'office', 'knock', 12, 'lamp', '扉の向こう'],
  [/雨|波|空|臨時便/, 'fate', 'tide', 15, 'rain', '雲の切れ間'],
  [/夢|星|未来/, 'life', 'echo', 20, 'guide', '未来への約束'],
  [/撮|色|切れ端/, 'diamond', 'camera', 3, 'logo', 'ひとつの欠片'],
  [/料理|袋|食|八百屋/, 'cherry', 'table', 1, 'walk', '懐かしい味'],
  [/分|秒|残り/, 'replay', 'clock', 22, 'count', '時を巻き戻せ'],
  [/目覚|ひと押し|階段|踏み台/, 'bell', 'jump', 1, 'right', '最初の一歩'],
  [/明かり|一席|家/, 'ring', 'greetings', 0, 'dusk', '帰る場所'],
  [/初仕事|案件/, 'card', 'interview', 8, 'heavy', 'もう一度、現場へ'],
  [/朝練|練習|特訓|限界|同点決勝/, 'trophy', 'stumble', 17, 'flame', '止まらない挑戦'],
  [/ページ|余白|ノート/, 'book', 'page', 4, 'ghost', '見落とした一行'],
  [/席|人|二人/, 'star', 'friends', 7, 'night', '背中を押す手'],
  [/.+/, 'fate', 'shock', 18, 'crack', '閉ざされた道'],
];
export const trophies = [
  'page',
  'steps',
  'ring',
  'wing',
  'fire',
  'halo',
  'crown',
  'portal',
  'stellar',
  'solar',
  'infinity',
];
export function companion(h, person) {
  if (h.job === '猫の付き人') return ['story', 6];
  if (h.job === '山奥の仙人') return ['story', 8];
  if (h.job === '宇宙文明の発見者') return ['story', 7];
  if (person === 'friend' && h.age >= 19) return ['story', 1];
  if (person === 'rival' && h.age >= 19) return ['story', 2];
  if (person === 'parents' && h.age >= 3) return ['story', 0];
  if (person === 'partner' && h.id === '30-1' && h.success) return ['story', 4];
  if (person === 'partner' && h.id === '30-2' && h.success) return ['story', 5];
}
