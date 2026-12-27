import {start,step,score,tuple,sign} from './position.js';
import {point,loc,inGrid,planner} from './race.js';

const name=['','兵','騎','砲','城'];
const cost=[0,102,277,340,7000];
const orth=[[1,0],[-1,0],[0,-1],[0,1]];
const jump=[[2,1],[1,2],[-1,2],[-2,1],[-2,-1],[-1,-2],[1,-2],[2,-1]];
const rays=Array.from({length:49},(_,q)=>{
  const [r,c]=loc(q,7);
  const paths=(dirs,span)=>dirs.map(([dr,dc])=>{
    const row=[];
    for(let i=1;i<=span;i++){
      const u=inGrid(r+i*dr,c+i*dc,7);
      if(u<0)break;
      row.push(u);
    }
    return row;
  });
  return [[],paths(orth,1),paths(jump,1),paths(orth,3),[]];
});
function initial(){
  const b=Array(49).fill(0);
  for(let i=0;i<7;i++){
    b[i]=-[1,3,2,4,2,3,1][i];
    b[42+i]=-b[i];
  }
  for(const i of [9,10,11]){b[i]=-1;b[48-i]=1;}
  return start({b,won:[0,0,0],taken:0});
}
function actions({b,win,turn},side=turn) {
  if(win!==null)return [];
  const out=[],d=sign(side);
  for(let i=0;i<49;i++){
    if(b[i]*d<=0)continue;
    for(const row of rays[i][Math.abs(b[i])]){
      for(const target of row){
        if(b[target]*d>0)break;
        out.push([i,target]);
        if(b[target])break;
      }
    }
  }
  return out;
}
function after(p,q) {
  const b=p.b.slice(),won=p.won.slice();
  const [a,t]=q,taken=Math.abs(b[t]);
  if(taken)won[p.turn]++;
  b[t]=b[a];b[a]=0;
  const win=taken===4||!actions({...p,b},3-p.turn).length?p.turn:null;
  return step(p,{b,won,taken},q,win);
}
function play(p,q){
  if(!tuple(q,49,49)||!actions(p).some(([a,t])=>a===q[0]&&t===q[1]))return null;
  return after(p,q);
}
function forceMap(p,side) {
  const map=new Map();
  const d=sign(side);
  for(let i=0;i<49;i++)if(p.b[i]*d>0){
    for(const row of rays[i][Math.abs(p.b[i])])for(const target of row){
      if(!map.has(target))map.set(target,[]);
      map.get(target).push(i);
      if(p.b[target])break;
    }
  }
  return map;
}
function value(p){
  const b=p.b;
  let v=0,prize=0;
  for(let i=0;i<49;i++){
    const t=Math.abs(b[i]);
    if(!t||t===4)continue;
    const d=b[i]>0?1:-1,front=d*(3-Math.floor(i/7));
    v+=d*(cost[t]+front*(t===1?8:5)+6-2*Math.abs(i%7-3));
    for(const row of rays[i][t])for(const a of row){
      const u=b[a]*d;
      if(u===0){v+=d*2;continue;}
      if(u>0)v+=d*(u===4?30:4);
      else if(u===-4)v+=d*(d===sign(p.turn)?3000:260);
      else if(d===sign(p.turn))prize=Math.max(prize,cost[-u]);
      else v+=d*cost[-u]*.12;
      break;
    }
  }
  return v+.58*sign(p.turn)*prize;
}
const measure=p=>score(p,94*Math.tanh(value(p)/690));
const order=(p,[a,b])=>cost[Math.abs(p.b[b])]*4-sign(p.turn)*(b-a)-2*Math.abs(3-b%7)-
  (p.b[b]?cost[Math.abs(p.b[a])]*.15:0);
const think=planner({depth:7,play:after,value,key:p=>p.b.join('')+':'+p.turn,
  options:p=>actions(p).sort((a,b)=>order(p,b)-order(p,a))});
function label({last:[a,b],b:board,taken}){
  return name[Math.abs(board[b])]+point(a,7)+' → '+point(b,7)+(taken?'・'+name[taken]+'を取る':'');
}
function explain(p,q) {
  const [a,b]=q,t=after(p,q),type=Math.abs(p.b[a]);
  if(t.taken===4)return name[type]+'の射程に相手の城があります。城を取れば即勝利です。';
  if(t.win)return '相手が動かせる駒が残りません。';
  const hot=forceMap(t,p.turn),enemy=forceMap(t,t.turn);
  if(hot.has(p.turn===1?3:45))return '次に城を狙います。相手が割り込める位置や守りの駒にも注意。';
  if(t.taken)return name[t.taken]+'を取り、'+(enemy.has(b)?'取り返されたあとの損得を読みます。':'次の一手で取り返されない位置を確保します。');
  if(hot.has(b))return '味方の利きがある地点へ。取られても取り返せるかを考えましょう。';
  return type===3?'砲台は直線で3マス。駒を飛び越せないので、前を空けて使います。':
    type===2?'騎兵は2＋1マスを跳びます。味方の背後からでも城に届きます。':'兵を一歩進めて相手の射線や進路を制限します。';
}
const piece=v=>v?{p:v>0?1:2,t:name[Math.abs(v)]}:0;
export const kingdom={initial,actions,play,label,measure,think,explain,forceMap,piece,loc:q=>loc(q,7),
  method:'駒の戦力、砲の射線、味方の支え、城への直接攻撃を重視します。'};
