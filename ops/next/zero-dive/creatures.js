// IDs are saved and never re-used. Habitats are chapters of the fictional
// voyage, not the species' actual depth ranges. Give each a distinct motion,
// size, silhouette, field mark, and short observable fact.
export const catalog=[
  ['dolphin','ハンドウイルカ','cetacean',0x6fb4c9,0xd9ffff,'口先が前へ伸びた丸い額。','尾びれの向きは水平。背中を上下に動かして泳ぎ、頭の上の噴気孔で息をする。'],
  ['flying','トビウオ','wings',0x439db5,0xd4fff2,'体の長さに迫る大きな胸びれ。','水面を離れる直前まで、尾びれの長い下側で水を打って加速する。'],
  ['tang','ナンヨウハギ','tang',0x238bff,0xffe054,'青い体の黒い模様と黄色い尾。','尾の付け根には鋭いとげがある。横から見ると平たい体でサンゴの隙間をすり抜ける。'],
  ['puffer','ハリセンボン','puffer',0xf1ad58,0xfff3bf,'大きな目とふくらんだ輪郭。','危険を感じると水を吸い込み、普段は寝ている長いとげを立てる。'],
  ['clown','カクレクマノミ','clown',0xff7428,0xfffbe4,'オレンジの体に白い帯が3本。','イソギンチャクの触手の間に隠れる。群れで最も大きな個体がメスになる。'],
  ['butterfly','ツノダシ','banner',0xffd461,0xfffbdc,'背びれの先が糸のように長い。','前へ突き出た口を使い、岩の隙間にあるカイメンなどを食べる。'],
  ['horse','タツノオトシゴ','horse',0xffc060,0xffd296,'物に巻き付く尾と筒状の口。','オスが腹の育児嚢で卵を守り、ふ化した子どもを海に送り出す。'],
  ['moon','マンボウ','sunfish',0xa0bec7,0xe8fbff,'尾びれの代わりに丸い舵びれ。','体の上下にある大きなひれを羽ばたかせて進む。横倒しで水面に浮かぶ姿も見られる。'],
  ['turtle','アオウミガメ','turtle',0x409783,0xd9e78a,'丸い甲羅と長い前足。','前足を翼のように動かして泳ぐ爬虫類。大人になると海草や海藻を多く食べる。'],
  ['manta','オニイトマキエイ','manta',0x203e73,0xe2ffff,'左右の大きな翼の前に2本の頭びれ。','頭びれを広げ、水に漂う動物プランクトンを口に集めてこし取る。'],
  ['octo','マダコ','octo',0xdb6247,0xffbe8b,'8本の腕と腕の内側の吸盤。','腕の吸盤で物をつかむほか、触れたものに含まれる化学物質も感じ取る。'],
  ['shark','トラフザメ','shark',0xc69c68,0xffddb0,'体の後ろに続く細長い尾。','幼いときの縞は成長すると斑点に変わる。海底にじっと休むことがある。'],
  ['moon-jelly','ミズクラゲ','jelly',0x72eefa,0xffbbfa,'透明な傘に浮かぶ四つの輪。','花のように見える四つの輪は生殖腺。傘を開閉して穏やかに移動する。'],
  ['lantern','ホタルイカ','squid',0x846dff,0x29fef1,'細長いひし形ときらめく青い光。','腕の先や腹側などに発光器を持つ。海面から差す光に合わせ、下から見た影を薄くできる。'],
  ['angler','チョウチンアンコウ','angler',0x684583,0x66ffea,'額の前にぶら下がる光る疑似餌。','メスは背びれの一部が変わった突起の先に光をともす。近づいた獲物を大きな口で捕らえる。'],
  ['oarfish','リュウグウノツカイ','ribbon',0x9ecee4,0xf64b60,'帯のように長い銀色の体と赤いひれ。','背びれを波打たせ、頭を上にして立つように泳ぐ様子が観察されている。'],
  ['chimera','ギンザメ','chimera',0x95a9d5,0xc0edff,'大きく光を返す目とむちのような尾。','サメやエイに近い軟骨魚類。胸びれを動かして進み、歯板で貝などをかみ砕く。'],
  ['dumpo','メンダコ','flap',0xf06e68,0xffb095,'耳のような一対のひれ。','ひれと、8本の腕の間の膜を使って泳ぐ。浅い海のタコと違い、墨袋を持たない。'],
  ['barrel','デメニギス','barrel',0x247b9b,0x88ff64,'透き通った頭の中の緑色の筒。','緑色の部分は眼。上を見ている眼を前に向け、口元の獲物を追うことができる。'],
  ['whale','マッコウクジラ','whale',0x436989,0x9ecce4,'四角く大きな頭と小さな下あご。','クリック音の反響を頼りに暗い海で獲物を探す。長い潜水のあと海面で呼吸する。'],
  ['guardian','潮の番人','dragon',0x36e7c0,0xffd964,'金のひげを持つ翡翠色の長い姿。','航海記にだけ登場する竜。潮の速さと光るひげの揺れで、竜宮城の扉を開く時刻を知らせる。',true],
  ['star-vessel','星灯りの使い','star',0xc591fe,0xffe783,'五つの光る腕と青い水晶の核。','竜宮城の灯台守。迷った調査艇が通ると、五つの腕を順に光らせて浅い海への道を示す。',true]
].map(([id,name,kind,color,accent,tip,about,fable],i)=>({id,name,kind,color,accent,tip,about,fable:!!fable,index:i,zone:i>>1}));

export const vessels=[
  {name:'なぎさ',tone:0xffbe32,trim:0xff703f,goal:0,description:'丸窓とふたつのスクリューを備えた観察艇。'},
  {name:'ほたる',tone:0x36ddf3,trim:0xe9fcff,goal:5,description:'暗い海の調査用。4つの推進器と大きな照明。'},
  {name:'あかつき',tone:0xff543a,trim:0xffdb58,goal:12,description:'長い主翼で静かに滑空する高速艇。'}
];
export const specimen=id=>catalog.find(s=>s.id===id);
export const names=['調査航海','今日の航路','単位の練習','復習航海'];
export const lesson=[[441,3],[22,4],[574,5]];
