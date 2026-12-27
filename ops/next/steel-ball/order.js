import {pair,coupling} from './coupling.js';
import {shift,team,ok,lines,month,inspect,tools} from './gauge.js';

// The two lines belong to the side gauge, not to the static art on
// the legacy deck. Calibrated against unassisted, single-step commands.
export const squeeze={lo:205,hi:206,z:.666};
export const release={lo:348,hi:354,z:1.66};
export function pace(n,cmd,on){
  if(!on)return 1;
  if(!cmd[0]&&n>188&&n<222)return Math.min(1,.035+.965*((n-205.5)/16)**2);
  if(cmd[0]&&!cmd[1]&&n>=304&&n<408)return Math.min(.42,.095+.325*((n-350)/12)**2);
  return 1;
}

export const stations=[
  ['直送機','短い横送り。まずは設定を変えずに投入し、着地点を見よう。'],
  ['縦送り','受け皿が手前と奥を往復。同じ投球で始点を変えてみよう。'],
  ['回転台','楕円の前後で横のずれが小さくなる。開く時刻で狙う場所を選ぼう。'],
  ['交差路','縦の8字。交点に受け皿が来るタイミングは1周に2回。'],
  ['冷却風','右の送風機が球を左へ。受け皿は少し手前、開くのを遅らせて。'],
  ['複動軸','両端ではしばらく横に動かない。折り返しの前で左右差を使おう。'],
  ['偏心軸','右寄りの縦送り。右を先に開き、落ちる側を調整しよう。'],
  ['長円台','少し左を中心に回転。押し出しの強さで手前を狙うのも手。'],
  ['強風路','右からの風と速い縦8字。高い位置で放すほど風を受ける。'],
  ['横交差','横8字で横方向が素早く反転。交点の少し前に注目。'],
  ['急戻り','幅の広い複動軸。強い押し出しで奥の折り返しを狙おう。'],
  ['最終炉','高速の横8字と左からの風。測った着地点から始点を見直そう。']
];
export const alloys=[
  ['磨き鋼','#e4edf4','初期装備'],
  ['赤銅','#ff754c','3台を完成'],
  ['青金','#80ecff','6台を完成'],
  ['黄金','#ffd258','12台を完成'],
  ['紫紺','#c99aff','すべての★36個'],
  ['翡翠','#58efbc','連動で6組を完成']
];
export const levels=['横送り','縦送り','回転','縦8字','複動','横8字'];
export const id=i=>String(i+1).padStart(2,'0');
export const lineName=k=>id(k)+'　'+stations[k][0];
export const digits=n=>n.toLocaleString('ja-JP');
export const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
export const setup=k=>[206,350,0,[6,0,2,6,9,7,4,7,1,4,8,2][k]];
export function guide(line){
  const [kind,,,,,,wind]=tools[line];
  return levels[kind]+(wind?' ・ 風 '+(wind<0?'←':'→'):'');
}
export function station(k){
  if(!ok(k,0,11))throw RangeError('Unknown station');
  return {mode:'forge-line-'+(k+1),name:stations[k][0],type:'line',
    seed:33073+k*101,k,ids:[k],players:1};
}
export function series(type,seed=month(),players=1){
  if(!['month','duel','team','club'].includes(type)||!ok(players,type==='club'?2:1,type==='club'?4:1))throw RangeError('Format');
  return {type,mode:type==='team'?team:shift,seed,players,ids:lines(seed),
    name:{month:'精密鋳造 月例杯',duel:'3球対戦',team:'鋳造団体戦',club:'交代戦'}[type]};
}
export function incoming(data){
  if(!data||data.params?.v!==1||data.better!=='high')return;
  try{
    const spec=data.mode===shift?series('month',data.seed):
      data.params.pair!=null?pair(data.params.pair):station(data.params.line);
    if(data.mode!==spec.mode||data.seed!==spec.seed||!ok(data.score,0,spec.ids.length*1000))return;
    return {...spec,target:data.score};
  }catch{}
}
export function challenge(run){
  const {spec}=run;
  const params={v:1};
  if(spec.type==='line')params.line=spec.k;
  if(spec.type==='pair')params.pair=spec.pair;
  return {...receipt(run),seed:spec.seed,params};
}
export function receipt(run,seat){
  const {spec,score,hits,stars}=run;
  return {mode:spec.type==='duel'?'forge-duel':spec.mode,label:spec.name,
    unit:'点',score,better:'high',won:hits===spec.ids.length,
    highlight:stars===spec.ids.length*3,...(seat?{id:seat.id}:{})};
}
export function lineAt(spec,n){return spec.ids[Math.floor(n/spec.players)]}
export function turnAt(spec,n){
  // Rotate the first player from one machine to the next in a hot-seat match.
  return (n+Math.floor(n/spec.players))%spec.players;
}
export function assemble(spec,rows=[]){
  const total=spec.ids.length*spec.players;
  if(!Array.isArray(rows)||rows.length>total)throw Error('Unknown shift');
  const list=Array.from({length:spec.players},(_,index)=>({index,score:0,hits:0,stars:0}));
  const items=[];
  rows.forEach((row,i)=>{
    const k=lineAt(spec,i),player=turnAt(spec,i);
    const outcome=inspect(k,row);
    if(!outcome)throw Error('Unrecognized report');
    const data=list[player];
    data.score+=outcome.score;data.hits+=Number(outcome.win);data.stars+=outcome.stars;
    items.push({k,player,outcome,row});
  });
  for(const p of list)p.rank=1+list.filter(q=>q.score>p.score).length;
  const next=rows.length;
  const seal=spec.type==='pair'?coupling(spec,items):0;
  return {spec,rows,items,list,total,seal,done:next===total,
    score:list[0].score,stars:list[0].stars,hits:list[0].hits,
    line:lineAt(spec,next),player:turnAt(spec,next)};
}
