import {start,step,tuple,index,score,sign} from './position.js';
import {restoreFrames} from './tower-state.js';

export const allowed=(p,i)=>p.win===null&&index(i,54)&&Math.floor(p.slots[i]/3)<17+Math.floor(p.ply/3);
const initial=()=>start({slots:Array.from({length:54},(_,n)=>n),frame:null,removed:null});
function play(p,q){
  if(!tuple(q,54,2)||!allowed(p,q[0]))return null;
  const slots=p.slots.slice(),removed=slots[q[0]];
  slots[q[0]]=54+p.ply;
  return step(p,{slots,removed,frame:null},q,q[1]?3-p.turn:null);
}
function actions(p){
  const out=[];
  for(let i=0;i<54;i++)if(allowed(p,i))out.push([i,0]);
  return out;
}
export function where(slot) {
  const layer=Math.floor(slot/3);
  return (layer+1)+'段目・'+(layer%2?['左','中央','右']:['奥','中央','手前'])[slot%3];
}

// Quasi-static estimate only. At each layer project the centroid of all
// higher blocks onto the supporting interval perpendicular to the grain.
// Negative margins mean a static tower cannot rest on those supports.
export function support(slots,ignore=-1) {
  const levels=[];
  for(const [i,q] of slots.entries()){
    if(i===ignore)continue;
    const h=Math.floor(q/3),v=(q%3-1)*.92;
    const row=levels[h]??(levels[h]={n:0,lo:Infinity,hi:-Infinity,x:0,z:0});
    row.n++;row.lo=Math.min(row.lo,v-.435);row.hi=Math.max(row.hi,v+.435);
    if(h%2)row.x+=v;else row.z+=v;
  }
  let n=0,x=0,z=0,minimum=Infinity,level=0,thin=0;
  for(let h=levels.length-1;h>=0;h--){
    const row=levels[h];
    if(!row)return {margin:-3,level:h,thin:99};
    if(n){
      const centre=(h%2?x:z)/n;
      const margin=Math.min(centre-row.lo,row.hi-centre);
      if(margin<minimum){minimum=margin;level=h;}
      if(margin<.22)thin++;
    }
    n+=row.n;x+=row.x;z+=row.z;
  }
  return {margin:minimum,level,thin};
}
export function risk(p,i){
  const next=play(p,[i,0]);
  if(!next)return null;
  const before=support(p.slots,i),after=support(next.slots);
  const lowest=before.margin<after.margin?before:after;
  const high=lowest.margin<0,med=lowest.margin<.25;
  const text=high?'崩れやすい':med?'要注意':'余裕あり';
  return {...lowest,text,high,med};
}
const label=p=>'下から'+where(p.removed)+(!p.frame?'':p.last[1]?'・崩壊':'・成功');
function explain(p,[i]){
  const estimate=risk(p,i);
  if(!estimate)return '';
  return '支え幅の目安は「'+estimate.text+'」。下から'+(estimate.level+1)+'段目に余裕が少なくなります。';
}
function preview(p,[i]){
  const a=risk(p,i);
  const layer=Math.floor(p.slots[i]/3);
  return a.margin*64-a.thin*1.4+(p.slots[i]%3===1?8:0)+
    Math.max(0,12-Math.abs(10-layer))*.14;
}
function think(p) {
  const rows=actions(p).map(action=>({action,value:preview(p,action)}));
  return {depth:1,rows:rows.sort((a,b)=>b.value-a.value)};
}
function measure(p) {
  if(p.win!==null)return score(p,0);
  const {margin,thin}=support(p.slots);
  return score(p,-sign(p.turn)*Math.max(0,31-55*margin+thin*3));
}
export const tower={initial,actions,play,measure,think,label,explain,risk,where,allowed,restoreFrames,
  method:'各段の支えと上の重心を仮計算します。揺れと摩擦があるため安全を保証できません。実際の成否は剛体計算で決まります。'};
