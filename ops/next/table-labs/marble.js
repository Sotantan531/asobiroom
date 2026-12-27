import {start,step,score,tuple,sign} from './position.js';
import {planner} from './race.js';
import {hexGrid} from './hex-grid.js';

const {cells,cell,radius,neighbours,notation}=hexGrid(false);
function initial(){
  const b=cells.map(([q,r])=>r<=-3||r===-2&&q>=0&&q<=2?1:r>=3||r===2&&q>=-2&&q<=0?2:0);
  return start({b,capt:[0,0,0],off:false,own:[],opp:[]});
}
function line({b,turn},[from,to]){
  if(b[from]!==turn||b[to]===turn)return null;
  const d=neighbours[from].indexOf(to);
  if(d<0)return null;
  if(!b[to])return {own:[from],opp:[],off:false,d};
  const opp=[],own=[from];
  let i=to;
  while(i>=0&&b[i]===3-turn&&opp.length<3){opp.push(i);i=neighbours[i][d];}
  if(i>=0&&b[i]||opp.length>=3)return null;
  let tail=from;
  while(own.length<3){
    tail=neighbours[tail][d^1];
    if(tail<0||b[tail]!==turn)break;
    own.push(tail);
  }
  return own.length>opp.length?{own,opp,off:i<0,d}:null;
}
function actions(p) {
  const list=[];
  if(p.win!==null)return list;
  for(let i=0;i<61;i++)if(p.b[i]===p.turn)for(const j of neighbours[i])
    if(j>=0&&line(p,[i,j]))list.push([i,j]);
  return list;
}
function after(p,q,plan=line(p,q)){
  if(!plan)return null;
  const b=p.b.slice(),capt=p.capt.slice();
  const {own,opp,d,off}=plan;
  if(off)capt[p.turn]++;
  const shift=i=>{
    const j=neighbours[i][d];
    if(j>=0)b[j]=b[i];
    b[i]=0;
  };
  for(let i=opp.length-1;i>=0;i--)shift(opp[i]);
  for(const i of own)shift(i);
  return step(p,{b,capt,own,opp,off},q,capt[p.turn]===6?p.turn:null);
}
const play=(p,q)=>p.win!==null||!tuple(q,61,61)?null:after(p,q);
function value(p) {
  let total=165*(p.capt[1]-p.capt[2]);
  for(let i=0;i<61;i++){
    const own=p.b[i];
    if(!own)continue;
    const side=sign(own);
    let worth=22-4*radius[i]-(radius[i]===4?4:0);
    for(const j of neighbours[i]){
      if(j<0)continue;
      if(p.b[j]===own)worth+=1.9;
      else if(p.b[j]){
        const ray=line({b:p.b,turn:own},[i,j]);
        if(ray)worth+=ray.off?own===p.turn?161:35:5;
      }
    }
    total+=side*worth;
  }
  return total;
}
const measure=p=>score(p,90*Math.tanh(value(p)/460));
function best(p) {
  const choices=actions(p).map(q=>{
    const [a,b]=q,plan=line(p,q);
    return {q,v:(plan.off?90:0)+plan.opp.length*3+radius[a]-radius[b]};
  });
  return choices.sort((a,b)=>b.v-a.v).map(r=>r.q);
}
const think=planner({depth:6,width:18,options:best,value,play:after,key:p=>p.b.join('')+p.turn});
function label({last:[from,to],own,opp,off}){
  return notation(from)+' → '+notation(to)+(opp.length?'・'+own.length+'対'+opp.length:'')+(off?' 盤外':'');
}
function explain(p,q) {
  const {own,opp,off}=line(p,q);
  if(off)return '押し出し成功。'+(p.capt[p.turn]===5?'6個目で勝利です。':'あと'+(5-p.capt[p.turn])+'個で勝利です。');
  const n=after(p,q);
  if(actions(n).some(m=>line(n,m).off))return '相手に押し出される列が残ります。残りの個数も確認しましょう。';
  if(opp.length)return own.length+'対'+opp.length+'。相手より長い列を使い、間を詰めます。';
  const count=neighbours[q[1]].filter(i=>n.b[i]===p.turn).length;
  return '移動先に隣接する味方は'+count+'個。中央を確保し、直線に並べると押し込みに使えます。';
}
export const marble={initial,play,actions,measure,think,label,explain,line,cell,cells,neighbours,notation,
  method:'押し出し数と、盤端の危険な列、中央を押さえる味方のつながりを比較。座標は上からA〜I、左から番号です。'};
