// Stable units for the voluntary DEV scoreboard. The first part of a key
// is the profile ID, including the original sector-09. Do not use the URL
// slug to look up a saved record or combine different courses into a score.
import {headlines} from '../awards/marks.js';
import {curriculum,samples} from '../awards/goals.js';
const limits={
  'sector-03':1,'sector-04':1,'sector-11':1,
  'life-jackpot':2000,'baseball-jackpot':9500,'dungeon-jackpot':128,
  'sky-stack':1,'five-bomber':1,'trick-shot':1000,croon:1,
  'asobi-island':70,gymkhana:1,'steel-ball':1,'treasure-rail':1,
  'kanji-travelers':14000,'grand-prix':5,'medal-pusher':5000,
  ...Object.fromEntries(curriculum.map(id=>[id,samples.includes(id)?3:id==='chess'?32:24])),
};
const old={
  kyudo:['four','4射の的中','中',4],bowling:['score','10フレーム','点',300],
  darts:['turn','3投の合計','点',180],
  shogi:['level','CPU勝利','',20],reversi:['level','CPU勝利','',20],
  'sector-09':['difficulty','脱出難度','',3],'sector-02':['difficulty','脱出難度','',3],
  'hanger-toss':['stage','クリアした面','面',10],
  'otoshidama-gacha':['found','図鑑','種',100],
  'new-year-jump':['precision','年越しの誤差','ms',1000],
  'homerun-impact':['hrs','10球で本塁打','本',10],
  'crystal-pop':['combo','最大連鎖','連鎖',128],
  gunman:['survival','サバイバル連勝','連勝',1000],
  'gravity-crash':['removed','CPU勝利時の支柱除去','本',64],
  billiards:['cpu','CPU勝利','',1],
  'zero-dive':['correct','正解','問',10],
  'choice-ten':['correct','正解','問',10],
  'dobon-quiz':['correct','正解','個',10]
};
export const records=Object.freeze(Object.fromEntries([
  ...Object.entries(old),
  ...Object.entries(headlines).map(([id,rule])=>[id,[...rule,limits[id]]])
].map(([id,[field,metric,unit,max]])=>{
  if(!Number.isInteger(max)||max<1)throw Error('Review record limit '+id);
  return [id,{field,metric,unit,max,key:id+'.'+field}];
})));
const books=new Set(['found','study','postmarks']);
export const lifetime=id=>books.has(records[id].field)||id==='sector-11';
export function points(facts,id){
  if(!Object.hasOwn(records,id))return null;
  const {field,max,key}=records[id];
  const value=facts?.[key];
  if(!Number.isSafeInteger(value)||value<1||value>max||
     field==='voyage'&&value<10000||field==='turn'&&!validTurns.has(value))return null;
  return value;
}
// Reachable throws. A miss may occur at any point. No imaginary 179s.
const segments=new Set([0,25,50]);
for(let i=1;i<=20;i++)for(let t=1;t<=3;t++)segments.add(i*t);
const validTurns=new Set();
for(const a of segments)for(const b of segments)for(const c of segments)validTurns.add(a+b+c);
export function better(id,n){
  if(n>=records[id].max)return null;
  let value=n+1;
  if(id==='darts')while(value<180&&!validTurns.has(value))value++;
  return value;
}
export function label(id,value){
  if(value==null)return '未記録';
  const {field,max,unit}=records[id];
  if(max===1)return '達成';
  if(field==='precision')return (1000-value)+' ms';
  if(field==='difficulty')return ['','やさしい','ふつう','むずかしい'][value];
  if(field==='strength')return ['','入門','標準','上級'][value];
  if(field==='level')return 'Lv.'+value;
  return value.toLocaleString('ja-JP')+unit;
}
export function rule(id){
  const {field,max,metric}=records[id];
  if(max===1)return metric+'を達成した人が全員1位。';
  if(field==='precision')return '成功時の誤差が小さい順。';
  return metric+'の高い順。';
}
