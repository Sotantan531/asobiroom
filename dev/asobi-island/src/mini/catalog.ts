import { similar } from './variety';
import { zone } from '../game/board';
import { integer, pick, type Stream } from '../game/random';
export type Genre = 'race' | 'precision' | 'move' | 'dodge' | 'memory' | 'battle' | 'luck' | 'puzzle';
export type GameSpec = {
  id: number;
  title: string;
  area: 0 | 1 | 2;
  genre: Genre;
  aim: string;
  tip: string;
  pad: 'stick' | 'horizontal' | 'none';
  primary: string;
  secondary: string;
  unit: string;
  special: boolean;
};
type Row = [string, Genre, string, string, GameSpec['pad'], string, string, string?];
const rows: Row[] = [
  [
    'ギリギリ！ジェットスキー',
    'precision',
    '滝の手前ぎりぎりで止まろう。3本の合計で勝負！',
    '2本目からは金の線が出るよ。指定の速さで通過し、滝の前で止まれば加点！',
    'none',
    '加速',
    'ブレーキ',
    'cm',
  ],
  [
    'ビーチフラッグ争奪戦',
    'race',
    '合図で起きて左右交互に走り、旗へダイブ！',
    '前の人のすぐ後ろで4歩走ろう。追い風で遠くから飛びつけるよ。',
    'horizontal',
    '起きる',
    'ダイブ',
  ],
  [
    'サメから逃げろ！',
    'dodge',
    '岩とサメは跳び、浮き輪の下を潜ろう！',
    '浮き輪の下で「放す！」が出たら浮上。海流でサメを引き離せるよ。',
    'none',
    'ジャンプ',
    '潜る',
  ],
  [
    'スイカ割り名人',
    'memory',
    'スイカの場所を覚えて、目隠しで割ろう！',
    '丸い印を合わせて一撃！ 青い足あとが出る前に割ると＋33点。',
    'stick',
    '割る',
    '',
  ],
  [
    'どっさり！南国フルーツ',
    'move',
    'カゴを動かして実を受けよう。違う3種で＋27点！',
    '2色そろったら、同じ実を見送ろう。金の実はどの色にもなるよ。',
    'horizontal',
    '',
    '',
  ],
  [
    '海賊船大砲バトル',
    'battle',
    '近くの船をため撃ちで沈めよう！',
    '金色になったら舵を戻して発射。敵の弾は当たる寸前に加速してはじこう！',
    'stick',
    'ため撃ち',
    '加速',
  ],
  [
    'ぴったり砂山職人',
    'precision',
    '砂山を盛ったり削ったりして赤い線に合わせよう！',
    '手を止めると砂が固まるよ。青い線まで盛って波に削らせると＋28点！',
    'none',
    '盛る',
    '削る',
  ],
  [
    '大波ジャンプ',
    'dodge',
    '波の高さを見て、跳ぶ長さを変えよう！',
    '二連波は「短く、長く」の順で跳ぶと16点上乗せ！',
    'none',
    'ジャンプ',
    '',
  ],
  [
    'グラグラいかだバトル',
    'battle',
    '波に揺れるいかだの上で、最後のひとりまで残ろう！',
    '体当たりの直前にふんばると、はじき返してすぐ反撃できる！',
    'stick',
    '体当たり',
    'ふんばる',
  ],
  [
    'お宝ダイビング',
    'move',
    '海底でお宝を3つまで拾い、海面に持ち帰ろう！',
    '深いほど息が減るよ。青い泡で「浮上」を押すと、酸素を補って急浮上！',
    'stick',
    '潜る',
    '浮上',
  ],
  [
    'ヤドカリはどこだ？',
    'memory',
    '貝の入れ替えを追ってヤドカリを見つけよう！',
    '途中で「選ぶ」を長押しして貝を予約。あとで選び直すと点が減るよ。',
    'horizontal',
    '選ぶ',
    '',
  ],
  [
    'バナナボート耐久戦',
    'move',
    '波と逆に傾けて安定させ、長く乗り続けよう！',
    '浮き輪の方へ傾いたら反対へ戻そう。落ちても一度助かるよ。',
    'horizontal',
    '',
    '',
  ],
  [
    '海辺の水切り選手権',
    'precision',
    '石が水面で何回跳ねるか競おう！',
    '左右で角度を決め、回転を連打。強さが緑で決定！ 金の輪で跳ねると加速。',
    'horizontal',
    '決める',
    '回転',
  ],
  [
    '大漁！一本釣り',
    'precision',
    '糸を巻いて釣り上げ、魚の合計の重さで勝負！',
    '金の魚が跳ねたら短くゆるめて大物に乗り換えよう。赤い糸に注意！',
    'none',
    '巻く',
    'ゆるめる',
    'g',
  ],
  [
    '欲張り海賊の宝箱',
    'luck',
    'かぶらない箱を選ぼう。2人戦は相手の箱を当てて封印！',
    '「決定」を長押しで1回だけ2倍。かぶったり封印されたりすると空振り！',
    'horizontal',
    '決定',
    '',
    '枚',
  ],
  [
    '砂浜トレジャーハント',
    'move',
    '探知機の輪が小さくなる場所でお宝を掘ろう！',
    '掘り跡から光が伸びたら、光る×印に注目。先に掘ると＋12点！',
    'stick',
    '掘る',
    '',
  ],
  [
    'トロピカルサーフレース',
    'race',
    '星へジャンプ！ 空中で技を決めてゴールへ。',
    '赤星は早めに跳ぼう。「トリック」を長押しして、着水前に離すと大加速！',
    'horizontal',
    'ジャンプ',
    'トリック',
  ],
  [
    'ゴロゴロ巨大岩',
    'race',
    '巨大岩から逃げろ！ 丸太を飛び、低い門は滑り抜けよう。',
    '左右で岩をよけよう。金貨を連続で取るほど加速が長続き！',
    'horizontal',
    'ジャンプ',
    'スライド',
  ],
  [
    'ターザン飛距離選手権',
    'precision',
    'ツタをこいで遠くへ飛ぼう！ 3回の最長記録で勝負。',
    '一番下でこぐと勢いがつくよ。金の輪をくぐると追い風！',
    'none',
    'こぐ',
    '離す',
    'cm',
  ],
  [
    'ワニワニリバー',
    'move',
    '流れる丸太とワニの背を渡って対岸へ！',
    '赤いワニで上＋ジャンプなら2列先へ。金の輪が光ったら一気に岸へ！',
    'stick',
    'ジャンプ',
    '',
  ],
  [
    '崩れる吊り橋',
    'dodge',
    '落ちる板を跳び越え、橋の上に残ろう！',
    '金の結び目に跳び乗ると、板が横一列つながって得点！',
    'stick',
    'ジャンプ',
    '',
  ],
  [
    '古代遺跡の暗号',
    'memory',
    '光る矢印を覚え、指定の順で入力しよう！',
    '「逆から」なら最後の矢印から。ミスしても光を見て再挑戦！',
    'stick',
    '',
    '',
  ],
  [
    'サルのバナナ泥棒',
    'battle',
    'バナナを集めよう！ 相手の後ろから奪えるよ',
    '落下の輪にダッシュ！ 地面に着く前にキャッチすると増量。',
    'stick',
    '奪う',
    'ダッシュ',
  ],
  [
    '何匹通ったでしょう？',
    'memory',
    '門を通り抜けた動物は何匹？',
    '指定の動物が通ったら、右で1匹ずつ数えよう。途中で引き返す子に注意！',
    'horizontal',
    '回答',
    '',
  ],
  [
    'デタラメ探検隊',
    'puzzle',
    '幕が開いたら変わった宝物を全部探そう！',
    '左右で選んで1つずつ決定。間違えるとその問題は終了だよ。',
    'horizontal',
    '決定',
    '',
  ],
  [
    '丸太ぐるぐるバトル',
    'battle',
    '左右でバランスを取り、丸太を蹴って勝負！',
    '相手が蹴ったら「回す」で反撃。落ちかけたら逆方向を押そう！',
    'horizontal',
    '回す',
    '',
  ],
  [
    'ジャングル弓道大会',
    'precision',
    '風を読んで的を射よう！ 5本の合計で勝負',
    '長押しで弓を引き、離して発射。動く金の実は16点！',
    'stick',
    '弓を引く',
    '',
  ],
  [
    'ハチの巣危機一髪',
    'luck',
    'ハチミツを集めて、ハチが来る前に逃げよう！',
    'みんなが採るほど巣が揺れるよ。最後の1人はひとすくい＋5点！',
    'none',
    '集める',
    '逃げる',
  ],
  [
    'ピラニアパニック',
    'move',
    'ピラニアをよけながら網で魚をすくおう！',
    '金の魚に仲間が集まるよ。一度にすくうと2匹目から＋4点！',
    'stick',
    'すくう',
    '',
  ],
  [
    '大滝カヌーレース',
    'race',
    '左右を交互にこいで大滝を下ろう！',
    '片側を続けてこぐと曲がるよ。滝の手前の門でこぐと急加速！',
    'none',
    '左こぎ',
    '右こぎ',
  ],
  [
    '石像になりきれ！',
    'precision',
    '石像が振り向く前に止まろう！',
    '長押しで走り、緑の合図で離すと次のスタートで加速！',
    'none',
    '進む',
    '',
  ],
  [
    '迷宮からの脱出',
    'puzzle',
    '霧が出る前に道を覚えて迷宮を抜けよう！',
    '金の扉を見つけたら矢印の方へ。迷ったときは道しるべが出るよ。',
    'stick',
    '',
    '',
  ],
  [
    'ジャングルかくれんぼ',
    'luck',
    '隠れる茂みと探す茂みを順に決めよう！',
    '風に合わせて隠れると＋12点。金の茂みは隠れても見つけても2倍！',
    'horizontal',
    '決める',
    '',
  ],
  [
    '遺跡のお宝争奪戦',
    'move',
    '遺跡が崩れる前にお宝を入口まで運ぼう！',
    '重さは合計5まで。杯と一緒に金塊か宝石を持ち帰ると＋18点！',
    'stick',
    '拾う',
    '置く',
  ],
  [
    'ぐるぐる溶岩バー',
    'dodge',
    '回転バーをかわして、金色のバーを踏みつけよう！',
    '低いバーはジャンプ、高いバーはしゃがむ。金を越えたらすぐしゃがむ！',
    'none',
    'ジャンプ',
    'しゃがむ',
  ],
  [
    '暴走トロッコグランプリ',
    'race',
    '自動で加速！ 左右で線路を選び、切れ目を跳び越えよう。',
    'カーブは時速76km以下で通過。68〜76kmでブレーキ中なら加速！',
    'horizontal',
    'ジャンプ',
    'ブレーキ',
  ],
  [
    'マグマが来るぞ！',
    'race',
    'マグマが迫る！ 左右の足場を跳んで頂上へ！',
    '青い噴気口へ着地すると3段ジャンプ！ 18段目の金なら一気に頂上へ！',
    'horizontal',
    'ジャンプ',
    '',
  ],
  [
    '火山弾サバイバル',
    'dodge',
    '火山弾をよけて、最後まで生き残ろう！',
    '赤い円は危険！ 着弾後の青い輪へダッシュで体力回復。',
    'stick',
    'ダッシュ',
    '',
  ],
  [
    'グラグラ大鍋',
    'move',
    '傾く大鍋の上で転がる岩から生き残ろう！',
    '岩が当たる直前にふんばると、岩を強くはじき返せるよ！',
    'stick',
    'ふんばる',
    '',
  ],
  [
    'ゴールドラッシュ',
    'precision',
    '鉱山で金を掘り集めて大金持ちになろう！',
    '左右で選んで、針が真ん中に来たら掘ろう！ 光る鉱脈は2倍。同じ石2個で加点。',
    'horizontal',
    '掘る',
    '',
  ],
  [
    '爆弾押しつけバトル',
    'battle',
    '爆弾を相手に渡して爆発から逃げ切ろう！',
    '爆弾を持って赤い点火台を踏むと残り時間が急に短くなるよ！',
    'stick',
    '渡す',
    'ダッシュ',
  ],
  [
    '灼熱の鉄球転がし',
    'precision',
    '鉄球を転がして目標の輪に近づけよう！',
    '左右で狙って長押しで強さを調整。金の壁で跳ね返して輪に入れると高得点！',
    'horizontal',
    '転がす',
    '',
  ],
  [
    '黄金像を守れ！',
    'dodge',
    '岩を盾で受け止めて黄金像を守ろう！',
    '左右で盾を動かし、直前にガード！ 受けたら星へ盾を向けて反撃。',
    'horizontal',
    'ガード',
    '',
  ],
  [
    'どの岩が沈む？',
    'memory',
    '揺れなかった岩を覚え、そこへ飛び移ろう！',
    '左右で行き先を選びジャンプ。蒸気が出る前に決めて正解なら高得点！',
    'horizontal',
    'ジャンプ',
    '',
  ],
  [
    'ぴったり溶鉱炉',
    'precision',
    '加熱を長押しして目標の秒数に近づけよう！',
    '短いと感じたらもう1回だけ加熱。1回で最大600点、2回で最大508点。',
    'none',
    '加熱',
    '',
  ],
  [
    '鉱山エレベーター危機一髪',
    'puzzle',
    '自分の番号の錠前をたどり、正しいロープを切ろう！',
    '左右で選んで切る！ 長押しで点を使って光を追い、離すと決定。',
    'horizontal',
    '切る',
    '',
  ],
  [
    '足場消滅バトル',
    'dodge',
    '踏むと消える3層の床で最後まで残ろう！',
    '矢印の床を踏むと自分の階と上の階で同じ列が崩れる！ 跳んで逃げよう！',
    'stick',
    'ジャンプ',
    '',
  ],
  [
    '神殿の扉を開けろ',
    'puzzle',
    '連動する輪の印を上にそろえて扉を開けよう！',
    '左右で輪を選んで回そう。表示された手数で解けば黄金の鍵！',
    'horizontal',
    '右回転',
    '左回転',
  ],
  [
    '一攫千金！宝石オークション',
    'luck',
    '予算18枚で高価な宝石を競り落とそう！',
    '左右で金額を決めて入札。同額1位なら宝石の価値は次の品へ持ち越し！',
    'horizontal',
    '入札',
    '',
  ],
  [
    '大噴火！火山大脱出',
    'race',
    '走って、乗って、飛んで火山から脱出しよう！',
    '星とカーブで力をためよう。空の輪をくぐった直後にジャンプで急加速！',
    'horizontal',
    'ジャンプ',
    'ブレーキ',
  ],
  [
    '浜辺のドラムフェスタ',
    'precision',
    '輪に合わせて赤は左、青は右、両方なら同時に叩こう！',
    '★は反対の太鼓で裏打ち。前の音をミスしても連続記録を取り戻せるよ。',
    'none',
    '右・青',
    '左・赤',
  ],
  [
    'できたて！フルーツバー',
    'puzzle',
    '左右で果物を選び、注文どおり左から順に入れよう！',
    '同じ実が続いたら「入れる」を長押し！ 入れすぎる前に放せば加点。',
    'horizontal',
    '入れる',
    '戻す',
  ],
  [
    'シャッター！海鳥パラダイス',
    'precision',
    '照準を動かして海鳥をたくさん撮ろう！',
    '金の鳥はズーム。★の2羽は近づくまで待ち、ズームせず一緒に撮ると＋71点！',
    'stick',
    '撮る',
    'ズーム',
  ],
  [
    'ふくらめ！フグ風船',
    'move',
    '連打でふくらませ、割れる前にフグを飛ばそう！',
    '上昇気流が来たら60〜80％で飛ばして＋79点。風がなければ大きく！',
    'none',
    '空気入れ',
    '飛ばす',
  ],
  [
    '波打ち際の陣取り合戦',
    'battle',
    '浜を自分の色に塗ろう。2秒ごとに陣地の数が得点に！',
    '縦か横に挟むと相手の色もまとめて自分のもの。★へダッシュで奪おう！',
    'stick',
    'ダッシュ',
    '',
  ],
  [
    'ビーチボール名人',
    'precision',
    '左右に動いてボールを打ち返し、空の星を通そう！',
    'ボールの真下で星の方向＋打つ！ 高い赤星はジャンプして打とう。',
    'horizontal',
    '打つ',
    'ジャンプ',
  ],
  [
    'ぐるぐる海底クレーン',
    'move',
    '左右で狙いを決め、回るお宝にフックを降ろそう！',
    'トゲをつかんでも大丈夫。巻き上げ中に青い帯で手放すと次の1回だけ2倍！',
    'horizontal',
    '降ろす',
    '手放す',
  ],
  [
    '星石を押しこめ！',
    'puzzle',
    '金の石を押して星の台座へ運ぼう！',
    '青い宝石を拾ってからクリアすると＋43点。詰まったら一手戻そう。',
    'stick',
    '一手戻す',
    'やり直す',
  ],
  [
    '足あとトレイル',
    'memory',
    '探検家の足あとを追い、同じ列に着地！',
    '左右で列を選び、中央は手を離そう。早く合わせ続けると高得点！',
    'horizontal',
    '',
    '',
  ],
  [
    'ホタルの空中散歩',
    'move',
    'ホタルを順に通って夜空に星座を描こう！',
    '大きい星はブレーキでゆっくり通ると＋15点。時間も見てね。',
    'stick',
    '加速',
    'ブレーキ',
  ],
  [
    '遺跡のフラッグ争奪戦',
    'battle',
    '旗を奪って自分の色の陣地に届けよう！',
    '旗を持ってもう一度押すと自陣へ投げるよ。飛んでくる旗を途中で奪えるよ！',
    'stick',
    '奪う・投げる',
    'ダッシュ',
  ],
  [
    '追跡！いたずらザル',
    'precision',
    '王冠ザルの着地を狙って網を張ろう！',
    '跳ぶたびに左右で先回り。着地ぴったりに網を張れば20点！',
    'horizontal',
    '網を張る',
    '',
  ],
  [
    '大樹のてっぺんレース',
    'race',
    'トゲをよけてツタを登り、大樹のてっぺんへ！',
    '長押しで登り、左右で移ろう。花のそばで少し休むと加速！',
    'horizontal',
    '登る',
    '',
  ],
  [
    '神殿ピンボール',
    'precision',
    '左右のフリッパーで球を打ち返し石柱に当てよう！',
    '光ったら強打のチャンス！ 石柱5本を点灯させると＋48点。',
    'none',
    '右',
    '左',
  ],
  [
    '火花の鍛冶屋',
    'precision',
    'ふいごで金属を熱し、丈夫な剣を鍛えよう！',
    '針が緑のうちにハンマー！ 長押しで強打をためて離すと大きく鍛えられるよ。',
    'none',
    'ハンマー',
    'ふいご',
  ],
  [
    'つなげて鉱山トレイン',
    'move',
    'カートをつないで一番長い列車を作ろう！',
    '上下左右で壁や溶岩を回避！ 事故で外れたカートを先に拾おう。',
    'stick',
    '加速',
    '',
  ],
  [
    '消火だ！炎の城塞',
    'move',
    '放水して城壁の窓の炎を消そう！',
    '長押しで放水、離して給水。左右に火が出たら中央の青いタルで同時消火！',
    'horizontal',
    '放水',
    '',
  ],
  [
    'トゲトゲ水晶の洞窟',
    'dodge',
    '上下のトゲをかわして洞窟を飛び抜けよう！',
    '長押しで上昇、離すと下降。分かれ道は狭い方に金の水晶！',
    'none',
    '上昇',
    '',
  ],
  [
    '鉱山のポイント切り替え',
    'puzzle',
    '線路を切り替え、鉱石を同じ色の倉庫へ！',
    '左右で分岐を選び切り替え。先頭が通ったら次に備え、連続成功で＋189点！',
    'horizontal',
    '切り替え',
    '',
  ],
  [
    '灼熱のパックバトル',
    'battle',
    'パックを弾いて相手のゴールに打ち込もう！',
    '左右で動いてスマッシュ！ 3回打ち合うと金色に。次のゴールは2倍！',
    'horizontal',
    'スマッシュ',
    '',
  ],
];
export const games: GameSpec[] = rows.map(([title, genre, aim, tip, pad, primary, secondary, unit], i) => ({
  id: i + 1,
  title,
  genre,
  aim,
  tip,
  pad,
  primary,
  secondary,
  unit: unit || '点',
  area: i < 17 || (i >= 50 && i < 57) ? 0 : i < 34 || (i >= 57 && i < 64) ? 1 : 2,
  special: [9, 17, 18, 30, 34, 36, 47, 50, 57, 61, 64, 68, 70].includes(i + 1),
}));
export const gameInfo = (id: number) => games[id - 1];
export const featureIds = [9, 18, 36];
export const available: number[] = games.map((g) => g.id);
export const odds = [
  [70, 20, 10],
  [20, 60, 20],
  [10, 20, 70],
];

function prefer(pool: GameSpec[], test: (g: GameSpec) => boolean) {
  const subset = pool.filter(test);
  return subset.length ? subset : pool;
}

/** Keep board odds tied to the leader. Non-board series have no leader tile,
 * so visit each region once before revisiting one. The king final draws
 * from a separate shortlist without regional weighting. */
export function chooseGame(
  rng: Stream,
  leader: number,
  round: number,
  history: number[],
  allowed = available,
  format: 'board' | 'series' | 'king' = 'board',
) {
  const recent = history.slice(-3).map(gameInfo);
  const last = recent.at(-1);
  const deck = allowed.map(gameInfo).filter(Boolean);
  if (!deck.length) throw Error('Empty game list');
  let pool = prefer(
    deck,
    (g) =>
      !(last?.genre === 'luck' && g.genre === 'luck') &&
      !(recent.length >= 2 && recent.slice(-2).every((k) => k.genre === g.genre)),
  );
  pool = prefer(pool, (g) => g !== last);
  if (round % 5 === 0) pool = prefer(pool, (g) => g.special);
  pool = prefer(pool, (g) => !history.includes(g.id));
  if (format === 'series') {
    // Save specials for rounds 5 and 10 so both offer a real choice even
    // after three trips to the same region.
    if (round % 5 !== 0) pool = prefer(pool, (g) => !g.special);
    const visits = [0, 0, 0];
    for (const id of history) visits[gameInfo(id).area]++;
    const fewest = Math.min(...pool.map((g) => visits[g.area]));
    pool = prefer(pool, (g) => visits[g.area] === fewest);
    pool = prefer(pool, (g) => g.area !== last?.area);
    // Several regions may be equally due. Avoid committing to the only
    // region where every unused special would repeat the last challenge.
    if (last) {
      pool = prefer(pool, (g) => !similar(g.id, last.id));
      pool = prefer(pool, (g) => g.genre !== last.genre);
    }
  }
  if (format !== 'king') {
    const weights = (format === 'series' ? [1, 1, 1] : odds[zone(leader)]).map((v, i) =>
      pool.some((g) => g.area === i) ? v : 0,
    );
    let token = integer(
      rng,
      weights.reduce((x, y) => x + y, 0),
    );
    const z = weights.findIndex((w) => (token -= w) < 0);
    pool = pool.filter((g) => g.area === z);
  }
  // Separate the most recent event first. A restricted list can relax
  // preferences, but never reintroduce an excluded game.
  for (const prev of recent.reverse()) {
    pool = prefer(pool, (g) => !similar(prev.id, g.id));
    if (prev === last || format !== 'board') pool = prefer(pool, (g) => g.genre !== prev.genre);
  }
  return pick(rng, pool).id;
}
