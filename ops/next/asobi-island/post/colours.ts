import type { Service } from './flight.mjs';
import type { Progress } from './postbook.mjs';
import { areas } from '../game/board';

export const counters = [
  {
    name: 'ウミガメのココ',
    role: '岬の灯台守',
    site: '潮だまりの桟橋',
    spot: 7,
    ink: '#07515a',
    sky: '#0b9099',
    seal: '#e04f32',
    sun: 0xffbe22,
    cloth: 0x00b2bb,
    air: '海風が横から吹く。矢印の逆に少しずつ当て舵を。',
    stamp: '帆と波',
    device: '灯台',
    view: '沖から見ると、白い塔と赤い屋根が目印になるよ。夜の海を渡ってきた船に、おかえりって手を振ろう。',
    notes: [
      '大しけの夜から、岬の明かりが消えたまま。ここへ届く便りで、帰りを待つ人がいると船に伝えてくれる？',
      '桟橋に最初の消印を飾ったよ。潮が引くと見える白い貝殻で、灯台の足もとを整えたんだ。',
      '浜辺の仲間と古いレンズを磨いた。岬で光が回るよ。おかえりって、海の端まで言えるね。',
      '夜の便に旗の色を教えてもらった。船から読めるよう、手紙と同じ赤い旗を掲げたよ。',
      '今朝、僕が初めて運んだ手紙の返事が来た。浜の空に浮かぶ小さな灯りは、帰ってきた船の数なんだ。',
    ],
  },
  {
    name: 'オオハシのピコ',
    role: '森の苗木番',
    site: '大滝の吊り橋',
    spot: 44,
    ink: '#20442b',
    sky: '#31814b',
    seal: '#ce3a5c',
    sun: 0xff9c1d,
    cloth: 0x38b770,
    air: '木々の切れ目で上昇と下降が入れ替わる。下に流されたら少し早く上へ。',
    stamp: '若葉',
    device: '種の風車',
    view: '吊り橋の東の崖が風の通り道。五枚の羽根のうち、黄色い一枚は僕のくちばしの色だよ。',
    notes: [
      '吊り橋を渡る風が、種の袋を持っていっちゃった。届け直したら、向こう岸にどんな花が咲くだろう。',
      '戻ってきた種を小さな風車にしまったよ。雨粒が落ちるたび、羽がコトコト鳴るんだ。',
      '羽が回って、種の便りが流れ出した！　ほら、霧の向こうにも緑の目印が見える。',
      'この先、山から見ても分かるように、橋の上まで花の旗をつないだよ。留守の間も頼もしいね。',
      '春まで待つはずの花が一輪だけ咲いたんだ。花びらの白い斑点、君が押した消印と同じ形だよ。',
    ],
  },
  {
    name: '山猫のテラ',
    role: '火口のガラス職人',
    site: '赤岩の鉱山駅',
    spot: 61,
    ink: '#5f3030',
    sky: '#a34238',
    seal: '#c44320',
    sun: 0xff8f24,
    cloth: 0xec5341,
    air: '火口から上昇気流が吹き上がる。急に浮いたら減速して翼を水平に。',
    stamp: '星灯り',
    device: '星見塔',
    view: '頂上の金の輪を三本、重ねてみたの。火山灰が空を隠しても、星の巡りがわかるようにね。',
    notes: [
      '火山の灰から、星の光を集めるガラスが作れるの。空を飛ぶ人にしか頼めないお届けものがあるよ。',
      '無事に届いたね。最初の一枚は曇りガラス。これから何度も火に入れて透明にしていくよ。',
      '星見塔に青いガラスをはめたよ。山の熱を受けてゆっくり回る。次は夜空に道を描こう。',
      '浜から船の汽笛、森から風車の音。二つの音が重なった瞬間、空に向けて新しい旗を揚げたよ。',
      '星見塔のいちばん上からは島の灯りが全部見えるよ。君の消印が増えるたび、もう一つ星が生まれたみたい。',
    ],
  },
] as const;

export const routes: Record<Service, { name: string; skill: string; tips: string }> = {
  shore: {
    name: 'はじめての便',
    skill: '左右だけ',
    tips: '高度はおまかせ。左と右にかじを切り、八つの輪のうち四つを通ろう。',
  },
  gust: {
    name: '風読み速達',
    skill: '上下左右',
    tips: '上昇と下降も自分で操作。風に合わせて加速と減速を使い分けよう。',
  },
  today: {
    name: 'きょうの航路',
    skill: '日替わり',
    tips: '日本時間の午前０時に新しい輪の並びに変わる。飛び始めた便は最後まで同じ配置。',
  },
  pair: {
    name: 'ふたりの便',
    skill: '１台で協力',
    tips: '１人目は左右と加速、２人目は上下と減速。両方の操縦で力を合わせて届けよう。',
  },
};
export const grades = ['もう一度', '配達成功', '名配達人', '特等配達人'];
export const ranks = ['はじめまして', '見習い', '顔なじみ', '相棒', '大親友'];
export function progressLine(p: Progress) {
  const req = [
    [0, 0],
    [1, 1],
    [2, 3],
    [3, 7],
  ];
  if (!p.level) return 'この地方で配達に成功するか、競技を１つ遊ぼう。';
  if (p.level === 4) return areas[p.area] + 'の手紙は全て到着。全競技の消印に挑もう。';
  const [trips, stamps] = req[p.level];
  const left = [
    trips > p.trips ? '別の便であと' + (trips - p.trips) + '回配達' : '',
    stamps > p.stamps ? '未挑戦の競技をあと' + (stamps - p.stamps) + '種' : '',
  ];
  return '次の手紙まで　' + left.filter(Boolean).join('、');
}
export function ceremony(books: Progress[]) {
  return books.every((p) => p.level >= 2);
}
export const canVisit = (p: Progress, walk: number) => p.level > 0 || walk >= 3;
