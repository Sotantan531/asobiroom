// Design coordinates in the 1536 × 1024 island frame, before the 92 px legend offset.
// Keep rules authoritative where a reference mock-up shows a different icon.
export type TileKind =
  | 'start'
  | 'normal'
  | 'coin'
  | 'advance'
  | 'item'
  | 'back'
  | 'event'
  | 'branch'
  | 'shop'
  | 'duel'
  | 'reroll'
  | 'mystery'
  | 'danger'
  | 'gate'
  | 'goal';
export interface Tile {
  n: number;
  x: number;
  y: number;
  title: string;
  kind: TileKind;
  detail: string;
}
export const areas = ['南国ビーチ', 'ジャングル', '火山'] as const;
export const zone = (n: number): 0 | 1 | 2 => (n < 26 ? 0 : n < 56 ? 1 : 2);
export const tiles: Tile[] = [
  {
    n: 0,
    x: 212,
    y: 890,
    title: '桟橋から出発',
    kind: 'start',
    detail: '海沿いを右へ。通常ルートは番号順に進みます。',
  },
  { n: 1, x: 255, y: 848, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  { n: 2, x: 303, y: 811, title: 'コイン5枚', kind: 'coin', detail: 'コイン5枚' },
  { n: 3, x: 350, y: 782, title: '3マス進む', kind: 'advance', detail: '3マス進む' },
  { n: 4, x: 404, y: 765, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  { n: 5, x: 456, y: 787, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  { n: 6, x: 502, y: 821, title: '2マス戻る', kind: 'back', detail: '2マス戻る' },
  {
    n: 7,
    x: 556,
    y: 835,
    title: 'ヤシの実チャレンジ',
    kind: 'event',
    detail: '黄金なら6マス進む。普通ならコイン10枚。直撃すると3マス戻る。',
  },
  {
    n: 8,
    x: 612,
    y: 846,
    title: 'イルカ乗り場',
    kind: 'branch',
    detail: 'コイン8枚で17へ直行して移動終了。歩けば10のショップに寄れます。',
  },
  { n: 9, x: 669, y: 848, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 10,
    x: 725,
    y: 840,
    title: '海の家ショップ',
    kind: 'shop',
    detail: '通過時にもコインでアイテムを購入できます。',
  },
  { n: 11, x: 780, y: 826, title: 'コイン10枚', kind: 'coin', detail: 'コイン10枚' },
  { n: 12, x: 833, y: 810, title: '1対1の勝負', kind: 'duel', detail: '他プレイヤーとミニゲームで対戦。' },
  { n: 13, x: 887, y: 795, title: '3マス戻る', kind: 'back', detail: '3マス戻る' },
  { n: 14, x: 943, y: 793, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  { n: 15, x: 994, y: 819, title: 'もう一度振る', kind: 'reroll', detail: 'もう一度振る' },
  { n: 16, x: 1050, y: 824, title: '漂流した宝箱', kind: 'mystery', detail: 'ランダムイベントが発生。' },
  { n: 17, x: 1106, y: 820, title: 'イルカ合流', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 18,
    x: 1162,
    y: 810,
    title: '巨大な波',
    kind: 'event',
    detail: '14〜20にいる全員でジャンプ。成功で3マス進み、失敗で4マス戻る。',
  },
  { n: 19, x: 1216, y: 793, title: '4マス進む', kind: 'advance', detail: '4マス進む' },
  { n: 20, x: 1267, y: 767, title: 'コイン8枚', kind: 'coin', detail: 'コイン8枚' },
  {
    n: 21,
    x: 1318,
    y: 740,
    title: '海賊船の砲撃',
    kind: 'danger',
    detail: '左右に動いて砲撃を回避。直撃で15へ戻る。',
  },
  { n: 22, x: 1365, y: 705, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  { n: 23, x: 1354, y: 650, title: '3マス戻る', kind: 'back', detail: '3マス戻る' },
  { n: 24, x: 1299, y: 655, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 25,
    x: 1243,
    y: 689,
    title: '巨大カニの関門',
    kind: 'gate',
    detail: '連打でカニを押し返す。初回は必ず停止。3回目は必ず突破。',
  },
  { n: 26, x: 1194, y: 657, title: '密林入口', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  { n: 27, x: 1155, y: 614, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  {
    n: 28,
    x: 1099,
    y: 605,
    title: 'いたずらザル',
    kind: 'event',
    detail: 'サルがアイテムやコインを盗むことも、レアアイテムをくれることも。',
  },
  { n: 29, x: 1046, y: 625, title: '3マス進む', kind: 'advance', detail: '3マス進む' },
  {
    n: 30,
    x: 990,
    y: 613,
    title: '探検家のショップ',
    kind: 'shop',
    detail: '通過時にもコインでアイテムを購入できます。',
  },
  { n: 31, x: 998, y: 555, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 32,
    x: 1052,
    y: 536,
    title: '古代遺跡',
    kind: 'branch',
    detail: '3つの扉から選択。42へ直行、35へ移動＋コイン20枚、28へ落下が各1/3。',
  },
  { n: 33, x: 1110, y: 535, title: 'コイン10枚', kind: 'coin', detail: 'コイン10枚' },
  { n: 34, x: 1166, y: 522, title: '3マス戻る', kind: 'back', detail: '3マス戻る' },
  { n: 35, x: 1222, y: 510, title: '1対1の勝負', kind: 'duel', detail: '他プレイヤーとミニゲームで対戦。' },
  { n: 36, x: 1272, y: 479, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  {
    n: 37,
    x: 1290,
    y: 422,
    title: '巨大な岩',
    kind: 'event',
    detail: '33〜37にいる全員が対象。回避に失敗すると5マス戻る。',
  },
  { n: 38, x: 1246, y: 387, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  { n: 39, x: 1186, y: 397, title: 'もう一度振る', kind: 'reroll', detail: 'もう一度振る' },
  { n: 40, x: 1124, y: 400, title: 'コイン15枚', kind: 'coin', detail: 'コイン15枚' },
  { n: 41, x: 1062, y: 395, title: '遺跡の宝箱', kind: 'mystery', detail: 'ランダムイベントが発生。' },
  { n: 42, x: 1000, y: 393, title: '遺跡合流', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 43,
    x: 948,
    y: 430,
    title: '滝の裏側',
    kind: 'event',
    detail: '3色のクリスタルから選んで、アイテム・コイン・追加移動のいずれかを獲得。',
  },
  { n: 44, x: 911, y: 500, title: '吊り橋入口', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 45,
    x: 761,
    y: 565,
    title: '吊り橋崩落',
    kind: 'danger',
    detail: '止まるたびに耐久度が1減る。3回目に44〜46の全員が38へ。次のラウンドに修復。',
  },
  { n: 46, x: 616, y: 532, title: '4マス進む', kind: 'advance', detail: '4マス進む' },
  { n: 47, x: 552, y: 546, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  {
    n: 48,
    x: 486,
    y: 546,
    title: 'ターザンジャンプ',
    kind: 'branch',
    detail: 'ツタを離すタイミングで決定。最高で55、次いで53、51。失敗で44へ。',
  },
  { n: 49, x: 424, y: 552, title: '4マス戻る', kind: 'back', detail: '4マス戻る' },
  { n: 50, x: 363, y: 534, title: '2対2の勝負', kind: 'duel', detail: '他プレイヤーとミニゲームで対戦。' },
  { n: 51, x: 306, y: 509, title: 'コイン10枚', kind: 'coin', detail: 'コイン10枚' },
  { n: 52, x: 263, y: 461, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  {
    n: 53,
    x: 251,
    y: 403,
    title: '食虫植物',
    kind: 'event',
    detail: 'つるがゆるむ瞬間に脱出。失敗すると3マス戻る。',
  },
  { n: 54, x: 287, y: 350, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 55,
    x: 345,
    y: 315,
    title: '古代石像の関門',
    kind: 'gate',
    detail: '光った順に石像を押そう。3回目は石像が道を開けてくれる。',
  },
  { n: 56, x: 405, y: 296, title: '火山入口', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 57,
    x: 464,
    y: 286,
    title: '最後のショップ',
    kind: 'shop',
    detail: '通過時にもコインでアイテムを購入できます。',
  },
  { n: 58, x: 525, y: 288, title: 'アイテム獲得', kind: 'item', detail: 'アイテム獲得' },
  { n: 59, x: 583, y: 303, title: '4マス戻る', kind: 'back', detail: '4マス戻る' },
  { n: 60, x: 642, y: 317, title: 'コイン15枚', kind: 'coin', detail: 'コイン15枚' },
  {
    n: 61,
    x: 702,
    y: 333,
    title: 'トロッコ乗り場',
    kind: 'branch',
    detail: 'トロッコを操作。金の線路で71、銀で67、崩落で57へ。',
  },
  { n: 62, x: 762, y: 348, title: '間欠泉', kind: 'event', detail: '大噴出で73、中で68、小で65、失敗で58へ。' },
  { n: 63, x: 823, y: 357, title: '通常', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  { n: 64, x: 884, y: 360, title: '溶岩噴出', kind: 'danger', detail: 'ジャンプに失敗すると59へ戻る。' },
  { n: 65, x: 945, y: 353, title: '1対1の勝負', kind: 'duel', detail: '他プレイヤーとミニゲームで対戦。' },
  { n: 66, x: 1006, y: 340, title: 'レアアイテム', kind: 'item', detail: 'レアアイテム' },
  { n: 67, x: 1066, y: 329, title: '5マス進む', kind: 'advance', detail: '5マス進む' },
  { n: 68, x: 1124, y: 307, title: '火山の秘宝', kind: 'mystery', detail: 'ランダムイベントが発生。' },
  { n: 69, x: 1156, y: 256, title: '5マス戻る', kind: 'back', detail: '5マス戻る' },
  { n: 70, x: 1114, y: 210, title: 'もう一度振る', kind: 'reroll', detail: 'もう一度振る' },
  { n: 71, x: 1054, y: 192, title: 'トロッコ合流', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 72,
    x: 997,
    y: 160,
    title: '火山弾',
    kind: 'event',
    detail: '火山エリアの全員が対象。火山弾に当たると4マス戻る。',
  },
  { n: 73, x: 940, y: 186, title: '全員対戦', kind: 'duel', detail: '他プレイヤーとミニゲームで対戦。' },
  {
    n: 74,
    x: 881,
    y: 216,
    title: '火口への落下',
    kind: 'danger',
    detail: '岩につかまると69、失敗すると61へ。',
  },
  { n: 75, x: 828, y: 257, title: '3マス進む', kind: 'advance', detail: '3マス進む' },
  { n: 76, x: 768, y: 281, title: '黄金アイテム', kind: 'item', detail: '黄金アイテム' },
  { n: 77, x: 709, y: 265, title: '4マス戻る', kind: 'back', detail: '4マス戻る' },
  {
    n: 78,
    x: 654,
    y: 239,
    title: '最後の運試し',
    kind: 'mystery',
    detail: '80、79、その場、75のいずれかに各25％。',
  },
  { n: 79, x: 700, y: 194, title: '神殿入口', kind: 'normal', detail: '通常ルートを番号順に進みます。' },
  {
    n: 80,
    x: 774,
    y: 205,
    title: '黄金神殿・最後の鍵',
    kind: 'goal',
    detail:
      '余った出目は切り捨て。3つの鍵穴に毎ターン1回挑戦。外れは次回から除外。直前の対戦1位なら外れを1つ除外。',
  },
];

export const branches = [8, 32, 48, 61];
export const shops = [10, 30, 57];
export const gates = [25, 55];
export const shortcuts = [
  {
    from: 8,
    to: 17,
    control: [
      [650, 1020],
      [1080, 975],
    ],
  },
  {
    from: 32,
    to: 42,
    control: [
      [1015, 510],
      [1022, 461],
    ],
  },
  { from: 48, to: 55, control: [[528, 347]] },
  {
    from: 61,
    to: 71,
    control: [
      [835, 300],
      [1025, 319],
    ],
  },
];
