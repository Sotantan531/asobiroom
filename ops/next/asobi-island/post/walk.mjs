import { jst } from './flight.mjs';

// Every clue is a detail in this board's rulebook. The camera can visit
// the entire district, not just the three destinations on a delivery slip.
export const districts = Object.freeze([
  [0, 25],
  [26, 55],
  [56, 80],
]);
export const slips = Object.freeze([
  [
    [
      7,
      '金の実を待つ人',
      '金なら六歩、茶色なら十枚。木陰のひと休みに、水を届けて。',
      'ボトルは空っぽ。手紙には小さなヤシの葉が挟まっていた。',
    ],
    [
      10,
      '潮風の店主',
      '歩いても、通るだけでも買えるんだ。浜で一軒の店に釣り銭を。',
      '店主さんが真珠のボタンを分けてくれた。次の船へのおまけだって。',
    ],
    [
      16,
      '流れ着いた地図',
      '波に乗って岸に打ち上がった箱。何が出るかは、開けた人だけの秘密。',
      '地図の裏に貝で描いた灯台がある。ここが、ココの生まれた浜。',
    ],
    [
      8,
      '帰りの切符',
      '八枚払えば、次の買い物ができなくなる。背中を貸すあの子に切符を。',
      '鼻先でぽん、と切符を押した。波の向こうにも配達先があるらしい。',
    ],
    [
      18,
      '合図の笛',
      '十四から二十。そこにいるみんなに、同時に跳ぶ合図を送りたい。',
      '笛に応えて連なる七つの水しぶき。海はずっと向こうまで続いている。',
    ],
    [
      12,
      '二人分のタオル',
      '店と漂流した箱の間、一人と一人で挑む浜の勝負を見ておいで。',
      'ライバル同士でタオルを交換していた。後ろには小さな船の刺繍。',
    ],
    [
      21,
      '黒帆への白旗',
      '左右にかわしそこねると十五まで流される。船長に白旗を届けて。',
      '休戦の合図は貝の汽笛。船長がカニにも聞かせたいって。',
    ],
    [
      25,
      '最後の貝笛',
      '浜の出口で止められても、三度目には道が開く。大きなハサミが目印。',
      '二本のハサミが波に合わせて手拍子。船長の笑い声も聞こえた。',
    ],
    [
      0,
      '出港の朝',
      'みんなが初めて足をつける、番号がいちばん小さいあの桟橋へ。',
      '出帆の支度ができた。灯台に海色の飛行旗をかけよう。',
    ],
  ],
  [
    [
      28,
      'いたずらの返礼',
      '宝をくれたり、逆に盗ったり。気まぐれな子に、お礼のバナナを。',
      'バナナの皮に小さな歯形。帰りのカゴには、まだ青い果実。',
    ],
    [
      32,
      '三つの扉',
      '先へ飛ぶ道、二十枚をもらう道、サルの所へ落ちる道の分かれ目。',
      '扉には花粉がびっしり。見かけない色の花が咲いたみたいだ。',
    ],
    [
      43,
      '滝音の宝石',
      '色のちがう結晶が三つ。水のカーテンの向こうに採集袋を届けて。',
      '光を透かすと葉脈が見える。あの花の種は石のように固いんだ。',
    ],
    [
      37,
      '谷の警報',
      '三十三から三十七。そこにいる全員を転がる影から守りたい。',
      '丸い轍に芽を出した双葉。ピコが小さな目印を立ててくれた。',
    ],
    [
      45,
      '架け直す縄',
      '三度踏むと近くの仲間も三十八へ。次のラウンドに直る道へ新しい縄を。',
      '雨のあとも滑らない組み方を習った。飛行旗にも使えそう。',
    ],
    [
      48,
      '遠くまで届くツタ',
      '離す瞬間が肝心。いちばん飛べば石像の前、失敗すると橋の入口だ。',
      '飛んだ先から風の便り。木の実を運ぶには、ちょうどいい追い風。',
    ],
    [
      50,
      '四人分の種袋',
      '二人と二人が組んで戦う場所。終わったらみんなで植える種を。',
      '勝った二人が穴を掘る、負けた二人が水をくむ。交代で、もう一勝負。',
    ],
    [
      53,
      'つるの合図',
      'つかまったら、ゆるむ瞬間が逃げどき。腹ぺこの花にごはんを届けて。',
      '花がぱくり。種を飛ばす先に、古い石の門が見えた。',
    ],
    [
      55,
      '石に灯る順番',
      '光を順にたどる門。三度目に通してくれる番人のところへ。',
      '石の目に森色の光。風車に新緑の飛行旗を掲げよう。',
    ],
  ],
  [
    [
      57,
      '最後の補給',
      '山を登り始めたばかり。ここを過ぎると頂上まで買い物できないよ。',
      '厚い手袋を貸してくれた。熱い石を拾うときに役立つよ。',
    ],
    [
      61,
      '金の線路',
      '金なら七十一、銀なら六十七。崩れると最後の店に戻される乗り場へ。',
      '車輪の音が軽くなった。軸に塗った油は島の木の実からできてる。',
    ],
    [
      62,
      '湯けむり便',
      'いちばん大きな噴き上げなら全員対戦までひとっ飛び。湯気が目印。',
      '熱い湯が雲になって、山のむこうで降る。森の滝へと続いてるんだ。',
    ],
    [
      64,
      '赤い川',
      '踏み切りそこねると五十九へ。足元の熱い流れに気をつけて。',
      '赤い石は冷めると黒くなる。まだ中で小さな星が光っている。',
    ],
    [
      68,
      '眠る宝',
      '山の秘宝をしまう箱へ。何が起こるか、開けるまでだれにもわからない。',
      '小さな鏡が出てきた。山のてっぺんで空を映すためのものらしい。',
    ],
    [
      72,
      '空から降る岩',
      '山にいる全員、頭上注意。当たれば四歩戻る飛んできた影にご用心。',
      '星だと思って手を伸ばしたテラ。手袋があって本当によかった。',
    ],
    [
      74,
      '落ちないお守り',
      '落ちても岩をつかめれば六十九、離せばトロッコの乗り場へ。',
      '拾った石は軽い。浮かべたら港まで流れるかな、とテラが言った。',
    ],
    [
      78,
      '四つの行き先',
      '七十五、その場、七十九、八十。どれも同じ確率の運試しをしよう。',
      '小さな鏡が朝日を捕まえた。金色の扉にも眩しい光が跳ねる。',
    ],
    [
      80,
      '最後の鍵穴',
      '三つの鍵穴がある扉へ。直前の対戦で勝つと、外れを一つ消せるよ。',
      '鏡に島がまるごと映った。星の塔に夜明けの飛行旗を掲げよう。',
    ],
  ],
]);
export function spots(area, index) {
  if (!Number.isInteger(area) || !districts[area] || !Number.isInteger(index) || index < 0 || index > 8)
    throw RangeError('No such request');
  const [lower, upper] = districts[area];
  const [tile, name, clue, reply] = slips[area][index];
  const candidates = slips[area].filter(([t]) => t !== tile).map(([t]) => t);
  const i = (index * 5 + area * 3 + 2) % 8;
  const choices = [tile, candidates[i], candidates[(i + 3) % 8]].sort((a, b) => a - b);
  return { tile, name, clue, reply, choices, lower, upper };
}

export function satchel(io, prefix) {
  const local = new Set();
  const preserve = new Set();
  function has(area, index) {
    const { tile } = spots(area, index);
    const key = prefix + 'airmail.v1.stroll.' + area + '.' + tile;
    if (local.has(key)) return true;
    try {
      const text = io.getItem(key);
      if (text === null) return false;
      const parsed = JSON.parse(text);
      if (
        parsed?.v === 1 &&
        parsed.tile === tile &&
        Number.isInteger(parsed.day) &&
        parsed.day >= 0 &&
        parsed.day <= 1_000_000
      )
        return true;
    } catch {}
    preserve.add(key);
    return false;
  }
  function list(area) {
    return slips[area].map((_, i) => has(area, i));
  }
  function give(area, index, place, day = jst()) {
    const { tile } = spots(area, index);
    if (place !== tile || has(area, index) || !Number.isInteger(day) || day < 0 || day > 1_000_000)
      return false;
    const key = prefix + 'airmail.v1.stroll.' + area + '.' + tile;
    if (!preserve.has(key)) {
      try {
        io.setItem(key, JSON.stringify({ v: 1, tile, day }));
        return true;
      } catch {
        preserve.add(key);
      }
    }
    local.add(key);
    return true;
  }
  return {
    give,
    list,
    get temporary() {
      return preserve.size > 0;
    },
  };
}
