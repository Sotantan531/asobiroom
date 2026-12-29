// The catalogue is a lettering guide, not a duplicate map. Room names,
// architecture, stair coordinates, placements and adjacency come from the game.
// The last two numbers are suggested label anchors, in metres.
const entries = [
  ['entry',0,'正面玄関と前室','入口と左右の大階段',0,24.3],
  ['nave',0,'大聖堂','身廊と左右の側廊',0,3.1],
  ['altar',0,'主祭壇','紋章を納める高壇',-3.89,-19.56],
  ['apse',0,'祭壇裏の周歩廊','北側を横断する廊下',-7.9,-26.58],
  ['vespers',0,'晩祷の間','西翼北端の小礼拝室',-14,-20.36],
  ['procession',0,'彫像展示回廊','中庭を望む彫像列',-14,-5.08,true],
  ['court',0,'月下の中庭','噴水を囲む中庭',-24.16,7.9],
  ['cloister',0,'西回廊','西の搬入階段',-33.49,-6.7,true],
  ['tower',0,'鐘楼下の広間','鐘楼への上り口',-26.72,-25.41],
  ['confession',0,'告解室','木造の告解小屋',-26.5,22.26],
  ['east',0,'東回廊','修道院への分岐',13.55,3.33,true],
  ['library',0,'修道院図書室','書架と螺旋階段',25.8,-6.82],
  ['scriptorium',0,'写字室','古書の書き写し机',29.39,-24.46],
  ['archive',0,'禁書庫','鍵のかかった蔵書室',20.48,-24.39],
  ['refectory',0,'修道院食堂','長卓と暖炉の間',21.04,11.62],
  ['kitchen',0,'厨房','地下倉庫への近道',30.19,9.88],
  ['choir',1,'聖歌隊席','オルガンと演奏席',1.5,20.35],
  ['westLoft',1,'西の高廊','鐘楼と聖歌隊席を結ぶ',-9.96,-5.2,true],
  ['belfry',1,'鐘楼','鐘と綱の引き場',-31.17,-26.23],
  ['eastLoft',1,'東の高廊','院長室と閲覧回廊への渡り廊下',8.77,7.08,true],
  ['reading',1,'閲覧回廊','吹き抜けを巡る書架',23.54,4.84],
  ['abbot',1,'院長室','院長の机と隠し棚',21.31,-24.28],
  ['cells',1,'修道士の居住区','六つの個室と廊下',25.42,24.49],
  ['cellar',-1,'地下倉庫','木箱と樽の搬入口',26.7,16.16],
  ['works',-1,'歯車室','鉄格子の巻き上げ機',16.57,17.97],
  ['ossuary',-1,'地下納骨堂','石棺と二方向の階段',3.58,15.47],
  ['chapel',-1,'地下礼拝堂','最下層の祭壇',12.27,-2.38],
  ['undercroft',-1,'聖遺物庫と地下回廊','離れた西棟と北棟',-20,-4.19],
  ['seal',-1,'封印室','回転式の石盤',0,-29.55],
  ['escape',-1,'脱出通路','分岐と最終扉',23.81,-29.76],
];

export const catalogue = entries.map(([id,level,expected,role,x,z,vertical], i) => ({
  id, level, expected, role, x, z, vertical, code:String(i+1).padStart(2,'0')
}));
export const stairs = [
  ['A','西大階段','entry','entryUp'],
  ['B','東大階段','entry','entryUp'],
  ['C','鐘楼階段','tower','belfry'],
  ['D','東回廊階段','east','reading'],
  ['E','図書室螺旋階段','library','reading'],
  ['F','西搬入階段','undercroft','cloister'],
  ['G','厨房階段','cellar','kitchen'],
  ['H','祭壇裏の隠し階段','seal','altar'],
  ['I','祭壇正面の段','nave','altar'],
  ['J','納骨堂の下り階段','chapel','ossuary'],
  ['K','礼拝堂の戻り階段','chapel','chapelHigh'],
].map(([code,name,lower,higher])=>({code,name,lower,higher}));
export const extra = {
  entryUp:['entry','上階の踊り場',1,13.66,21.4],
  north:['undercroft','北の地下回廊',-1,-4.32,-14.5,true],
  chapelHigh:['chapel','北の踊り場',-1],
  westRun:['escape','西路',-1], eastRun:['escape','東路',-1],
  crossing:['escape','横断路',-1], junction:['escape','合流点',-1], out:['escape','出口前',-1],
};
export const decks = {
  '0': { name:'1F', base:0, title:'大聖堂と修道院', height:'基準床 ±0.0 m　主祭壇 ＋0.6 m', caption:'南の前室から身廊へ。東西の回廊は中庭と図書室を結ぶ。', number:2, file:'02-ground' },
  '1': { name:'2F', base:6, title:'高廊と聖歌隊席', height:'回廊床 ＋6.0 m　大聖堂北壁 ＋22.0 m', caption:'高廊の下は同じ身廊。図書室では書架の間から階下を望む。', number:3, file:'03-gallery' },
  '-1': { name:'B1', base:-4, title:'地下納骨堂と封印室', height:'地下床 −4.0 m　礼拝堂 −6.0 m', caption:'納骨堂の二つの階段が低い礼拝堂へ通じ、北では逃走路が二手に分かれる。', number:4, file:'04-undercroft' },
};
export const types = {
  key:'古い鍵', gear:'歯車', bell:'鐘の綱', lever:'巻き上げ機', altar:'欠片の台座',
  dial:'封印の石盤', exit:'脱出口', secret:'隠し書棚の仕掛け', record:'手記', shard:'封印の欠片候補',
  spawn:'探索の開始点',
};
export const lockNames = {
  key:'古い鍵', lever:'巻き上げ機', altar:'祭壇の紋章', dial:'封印の石盤', bookSwitch:'隠し書棚の仕掛け',
};
export const roman = ['I','II','III','IV','V'];
export const levelOf = y => y < -1 ? -1 : y >= 4 ? 1 : 0;
export const metres = n => n === 0 ? '±0.0' : (n>0?'＋':'−') + Math.abs(n).toFixed(1);
export const pointName = p => p.type==='shard' ? types.shard + ' ' + roman[p.group] : p.label && p.type==='record' ? p.label : types[p.type];
