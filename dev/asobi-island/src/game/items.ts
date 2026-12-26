import { integer, sample, type Stream } from './random';

export type Target = 'self' | 'rival' | 'board' | 'number';
export type Item = {
  name: string;
  price: number;
  weight: number;
  target: Target;
  text: string;
  icon: string;
  tier: 0 | 1 | 2;
  tint: string;
};
// One play before rolling. A second copy can be kept but status effects never stack.
export const items: Item[] = [
  {
    name: 'ダブルダイス',
    price: 10,
    weight: 15,
    target: 'self',
    icon: 'double',
    tier: 0,
    tint: '#13a5ef',
    text: '白いサイコロを1個追加。ボーナスもそのまま！',
  },
  {
    name: 'トリプルダイス',
    price: 20,
    weight: 5,
    target: 'self',
    icon: 'triple',
    tier: 1,
    tint: '#8853f5',
    text: '白を2個追加。ボーナスを含めて最大4個で勝負！',
  },
  {
    name: 'ぴったりダイス',
    price: 13,
    weight: 9,
    target: 'number',
    icon: 'exact',
    tier: 0,
    tint: '#ea5977',
    text: '1〜6の好きな数を選ぶ。今回は白1個だけで進む。',
  },
  {
    name: 'ロケット',
    price: 18,
    weight: 6,
    target: 'self',
    icon: 'rocket',
    tier: 1,
    tint: '#1c76d5',
    text: '次の出目に5マス加算！ 関門と分岐には立ち寄る。',
  },
  {
    name: 'バナナ',
    price: 5,
    weight: 12,
    target: 'board',
    icon: 'banana',
    tier: 0,
    tint: '#14984c',
    text: '今のマスに皮を置く。次に通る相手はすべって2マス戻る。',
  },
  {
    name: '巨大ハンマー',
    price: 14,
    weight: 6,
    target: 'rival',
    icon: 'hammer',
    tier: 1,
    tint: '#e65a23',
    text: '相手を4マス戻す。神殿の中には届かない。',
  },
  {
    name: 'マグネット',
    price: 12,
    weight: 8,
    target: 'self',
    icon: 'magnet',
    tier: 0,
    tint: '#4372dc',
    text: '相手全員からコインを最大3枚ずつ引き寄せる。',
  },
  {
    name: 'バリア',
    price: 8,
    weight: 12,
    target: 'self',
    icon: 'shield',
    tier: 0,
    tint: '#1989d9',
    text: '相手からの攻撃やトラップを1回だけ防ぐ。',
  },
  {
    name: '反射ミラー',
    price: 16,
    weight: 4,
    target: 'self',
    icon: 'mirror',
    tier: 1,
    tint: '#8e4ded',
    text: '次の攻撃を1回だけ持ち主に返す。',
  },
  {
    name: '泥棒グローブ',
    price: 10,
    weight: 8,
    target: 'rival',
    icon: 'glove',
    tier: 0,
    tint: '#d54657',
    text: '相手の道具を1つ奪う。持っていなければコイン5枚。',
  },
  {
    name: 'のろのろダイス',
    price: 13,
    weight: 8,
    target: 'rival',
    icon: 'snail',
    tier: 0,
    tint: '#c33ea0',
    text: '相手の次の投てきを1〜3の白いサイコロ1個にする。',
  },
  {
    name: 'ワープ装置',
    price: 25,
    weight: 3,
    target: 'rival',
    icon: 'warp',
    tier: 2,
    tint: '#6646ee',
    text: '同じエリア内で相手と位置交換。未突破の関門は越えられない。',
  },
  {
    name: 'パラシュート',
    price: 9,
    weight: 9,
    target: 'self',
    icon: 'parachute',
    tier: 0,
    tint: '#008ccb',
    text: '次にイベントやマスの効果で戻る距離を半分にする。',
  },
  {
    name: '宝の地図',
    price: 12,
    weight: 7,
    target: 'self',
    icon: 'chart',
    tier: 1,
    tint: '#8463cf',
    text: 'コイン12〜20枚か、珍しい道具を見つける。',
  },
  {
    name: '黄金の羽',
    price: 28,
    weight: 2,
    target: 'self',
    icon: 'feather',
    tier: 2,
    tint: '#ef8700',
    text: '出目に7マス加算。次のマイナス移動も1回防ぐ。',
  },
  {
    name: '爆弾',
    price: 9,
    weight: 8,
    target: 'board',
    icon: 'bomb',
    tier: 0,
    tint: '#ec5648',
    text: '1つ先に設置。踏んだ相手は3マス戻り、コインを3枚失う。',
  },
  {
    name: 'お守り',
    price: 18,
    weight: 5,
    target: 'self',
    icon: 'charm',
    tier: 1,
    tint: '#d74476',
    text: '次にマスやイベントで戻されるのを一度だけ防ぐ。',
  },
  {
    name: '福袋',
    price: 11,
    weight: 7,
    target: 'self',
    icon: 'bag',
    tier: 0,
    tint: '#cf3c4a',
    text: '空き枠に合わせて最大2個の道具が入っている。',
  },
];
export function drawItem(s: Stream, minTier = 0, exclude = -1) {
  const pool = items.map((it, id) => (it.tier >= minTier && id !== exclude ? it.weight : 0));
  let value = sample(s) * pool.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((value -= pool[i]) < 0) return i;
  return 0;
}
export function inventory(s: Stream, area: number) {
  // Guarantees a low-cost option and keeps late shops useful.
  const offer = [0, 2, 7, 4, 12][integer(s, 5)];
  const set = new Set([offer, area === 0 ? 3 : area === 1 ? 1 : 14]);
  const pool = items.map((_, i) => i).filter((i) => !set.has(i) && items[i].tier <= area + 1);
  while (set.size < 5 && pool.length) set.add(pool.splice(integer(s, pool.length), 1)[0]);
  return Array.from(set);
}
