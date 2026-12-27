import {start,step,score,sign,tuple} from './position.js';
import {planner,point,loc} from './race.js';

const mass=['','軽','中','重'];
const x=i=>i%7-3,z=i=>Math.floor(i/7)-3;
function initial(){
  return start({b:Array(49).fill(0),stock:[[0,0,0,0],[0,5,5,5],[0,5,5,5]],x:0,z:0,norm:0});
}
function actions(p){
  const out=[];
  if(p.win===null)for(let i=0;i<49;i++)if(!p.b[i])for(let m=1;m<=3;m++)
    if(p.stock[p.turn][m])out.push([i,m]);
  return out;
}
const load=(p,i,m)=>Math.hypot(p.x+x(i)*m,p.z+z(i)*m);
function play(p,q){
  if(p.win!==null||!tuple(q,49,4))return null;
  const [i,m]=q;
  if(p.b[i]||!p.stock[p.turn][m])return null;
  const b=p.b.slice(),stock=p.stock.slice();
  stock[p.turn]=stock[p.turn].slice();stock[p.turn][m]--;
  b[i]=m*sign(p.turn);
  const norm=load(p,i,m);
  const win=norm>15?3-p.turn:p.ply===29?0:null;
  return step(p,{b,stock,x:p.x+x(i)*m,z:p.z+z(i)*m,norm},q,win);
}
function safe(p,side) {
  let count=0,remaining=0;
  for(let i=0;i<49;i++)if(!p.b[i])for(let k=1;k<=3;k++){
    if(!p.stock[side][k])continue;
    remaining++;
    if(load(p,i,k)<=15)count++;
  }
  return {count,remaining};
}
function value(p) {
  const a=safe(p,1),b=safe(p,2);
  const reserves=(s)=>2*p.stock[s][1]+p.stock[s][2];
  if(p.win===null&&!(p.turn===1?a:b).count)return -sign(p.turn)*200;
  return ((a.remaining?a.count/a.remaining:1)-(b.remaining?b.count/b.remaining:1))*50+
    1.4*(reserves(1)-reserves(2))-.27*sign(p.turn)*p.norm;
}
const measure=p=>p.win===null?score(p,value(p)*3.1):score(p,0);

// Prefer reserving lighter pieces for the final moves. Search for traps if
// the opponent has few choices. The chart is an estimate, including near the endgame.
function ordered(p){
  const picks=actions(p).map(q=>{
    const [i,m]=q,loadAfter=load(p,i,m);
    return {q,v:loadAfter>15?-1000:1.6*m-0.15*loadAfter+(loadAfter>=13?3:0)};
  });
  return picks.sort((a,b)=>b.v-a.v).map(row=>row.q);
}
const think=planner({play,value,depth:5,width:15,options:ordered});
const label=p=>mass[p.last[1]]+'　'+point(p.last[0],7)+'・負荷 '+p.norm.toFixed(1);
function explain(p,q){
  const next=play(p,q);
  if(next.norm>15)return '負荷が15を越え、盤を支えられません。';
  if(!next.norm)return '横と縦の力がどちらも0です。盤が水平になります。';
  if(next.win===0)return '最後の駒を置き切ると引き分けです。';
  const dir=(v,plus,minus)=>v===0?'':(v>0?plus:minus)+Math.abs(v);
  const forces=[dir(next.x,'右','左'),dir(next.z,'手前','奥')].filter(Boolean).join('、');
  const replies=safe(next,next.turn);
  return forces+'の力。相手が安全に置ける組み合わせは'+replies.remaining+'通り中'+replies.count+'通りです。';
}
export const gravity={initial,actions,play,think,label,measure,explain,load,safe,loc:q=>loc(q,7),
  method:'重さと支点までの距離が生む横・縦の力を合成。負荷15以内の選択肢と軽い駒の残りを比較します。'};
