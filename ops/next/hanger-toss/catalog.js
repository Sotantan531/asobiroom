// Distances for the creator are in cm, winds in tenths of m/s. The handset
// and the shared challenge both use this one integer format (protocol v1).
export const venues=[
  ['朝の洗濯室','WASH DAY','#146c70','#ffbd65','洗濯物のすき間を探そう。正面は角度 0°。'],
  ['海風のベランダ','SEA BREEZE','#246da4','#ffd890','向かって右は＋。風上へ向けて離そう。'],
  ['夜のコインランドリー','SPIN CLUB','#5b4e95','#f9abae','回転を重ねて、服にぶつかる前にフックをバーへ。'],
  ['ホテルの一室','ROOM 702','#813d41','#ffdf93','高い台に注目。トランク越しに山なりの軌道を。'],
  ['雷雲の下で','SQUALL','#263f75','#9cd8f5','風の向きと強さが変わる。矢印と風速を見て離そう。'],
  ['動くハンガーラック','CROSSING','#237b6b','#f0db64','振り子の両端ではラックがゆっくり折り返す。'],
  ['ビルの屋上','HIGH RISE','#a54d32','#ffc970','高所からの落下分を見込み、遠くのラックに狙いを。'],
  ['搬送ライン','ASSEMBLY','#475665','#ffb845','ベルトの上を往復。等速区間では進む先を狙おう。'],
  ['軌道上の洗濯室','ORBITAL','#23345d','#9bf1ea','重力が弱い。ふわりと浮いた後の回転と戻りを見よう。'],
];
export const closet=['空のラック','シャツ・右','シャツ・左','シャツとハンガー','シャツ 2 枚','中央にシャツ'];
export const classes=['はじめて','応用','達人'];
// All authored combinations are checked against the patched Cannon simulation.
// [range, lateral, base height, turns, wind, gust, stroke, cycle, garments,
// gravity, trunk height, trunk offset]. The last two editor values default to 0.
const courses=[
  [194,0,0,1,0,0,0,60,1,100],
  [227,32,0,1,0,0,0,60,2,100],
  [255,-47,0,2,0,0,0,60,4,100,58,8],

  [213,-4,0,1,38,0,0,60,2,100],
  [281,24,0,2,-53,0,0,60,3,100],
  [321,-74,0,2,65,14,0,72,1,100],

  [262,0,0,2,0,0,0,60,4,100],
  [314,-63,8,2,0,0,0,60,1,100,90,26],
  [374,66,12,3,0,0,0,60,5,100,136,19],

  [234,0,20,1,0,0,0,60,1,100,88,-5],
  [320,-53,32,2,0,0,0,60,3,100,115,-27],
  [414,68,42,3,0,0,0,60,5,100,143,28],

  [261,0,0,1,-55,28,0,64,0,100],
  [302,48,12,2,37,48,0,43,2,100],
  [367,-28,15,3,-71,38,0,35,3,100],

  [260,-20,0,1,0,0,44,56,1,100],
  [335,12,12,2,0,0,65,50,2,100],
  [360,-15,20,3,0,0,89,42,3,100],

  [265,4,0,2,24,0,0,60,2,100],
  [367,36,16,2,-42,0,0,60,3,100],
  [495,-42,24,3,52,20,0,62,4,100],

  [300,15,12,2,0,0,57,57,2,100],
  [375,0,18,2,0,0,80,40,5,100,87,0],
  [430,14,24,3,0,0,94,36,4,100,130,-5],

  [270,-15,0,1,0,0,0,60,1,28],
  [350,19,10,2,0,0,33,88,2,23],
  [424,-25,0,3,0,0,63,78,3,18],
];
export const fields=[
  ['distance','距離',170,510,'cm'],
  ['side','位置・右が＋',-115,115,'cm'],
  ['rise','ラックの台',0,48,'cm'],
  ['spin','回転数',1,3,'回転'],
  ['wind','横風・右が＋',-90,90,'m/s',.1],
  ['gust','風の変化幅',0,65,'m/s',.1],
  ['span','左右に動く幅',0,100,'cm'],
  ['cycle','往復する秒数',32,125,'秒',.1],
  ['clothes','先客',0,closet.length-1],
  ['gravity','重力',18,130,'%'],
  ['trunk','荷物の高さ',0,180,'cm'],
  ['boxX','荷物・右が＋',-95,95,'cm'],
];
const inRange=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function course(i){
  if(!inRange(i,0,courses.length-1)) throw RangeError('course');
  const r={v:1,venue:Math.floor(i/3)};
  fields.forEach(([k],j)=>r[k]=courses[i][j]??0);
  return r;
}
export function parse(r){
  if(!r||r.v!==1||!inRange(r.venue,0,venues.length-1))return null;
  const out={v:1,venue:r.venue};
  for(const [key,,min,max] of fields){
    if(!inRange(r[key],min,max))return null;
    out[key]=r[key];
  }
  return Math.abs(out.side)+out.span<=178?out:null;
}
export function month(time=Date.now()){
  const d=new Date(time+9*3600000);
  return d.getUTCFullYear()*100+d.getUTCMonth()+1;
}
export function rally(seed){
  let state=seed>>>0;
  const next=n=>Math.floor((state=(Math.imul(state,1664525)+1013904223)>>>0)*n/4294967296);
  // One of the first three locations, one of the middle three, one of the
  // last three. Each third begins at a different difficulty.
  return [3*next(3),9+3*next(3)+1,18+3*next(3)+2];
}
export function invitation(api){
  const d=api?.challenge?.();
  if(!d||d.better==='low'||!inRange(d.seed,1,2147483647))return;
  if(d.mode==='rack-rally'&&inRange(d.score,0,3000))return {kind:'rally',seed:d.seed,goal:d.score};
  if(!inRange(d.score,1,3))return;
  if(d.mode==='rack-tour'&&inRange(d.params?.id,0,26))return {kind:'solo',id:d.params.id,goal:d.score};
  if(d.mode==='rack-maker'){
    const map=parse(d.params);
    if(map)return {kind:'design',map,goal:d.score};
  }
}
// Genuine releases verified with the shipped capsules. A hint only shows
// the dials. It never launches the frame or grants a result.
export const examples=[
  [0, 118.7],[8.2, 125.1],[-13.6, 131.9],
  [-5.4, 122.2],[9.5, 133.9],[-25.3, 153.5],
  [2.9, 129.2],[-11.7, 140.9],[6, 148.4],
  [0, 127],[-9.7, 143.5],[3.5, 157.3],
  [5.3, 129.5],[-1, 136.5],[1.2, 146.8],
  [4, 129.1],[16.8, 148.1],[12, 149.6],
  [-4.1, 128.2],[11.3, 150],[-14.6, 174.3],
  [13.2, 140],[16.6, 155],[10.9, 160.4],
  [-3.3, 130.5],[8.9, 145.4],[2.5, 154],
];
