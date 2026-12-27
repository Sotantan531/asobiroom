import {start,step,score,tuple,sign,deadline} from './position.js';
import {hexGrid} from './hex-grid.js';

const {cells,cell,neighbours,distance,notation}=hexGrid(true);
const end=121;
const camp=(i,side)=>cells[i][1]*sign(side)>4;
const targets=[null,[],[]];
function initial(){
  return start({b:cells.map((_,q)=>camp(q,1)?2:camp(q,2)?1:0),chain:-1,trail:[],home:[0,0,0],jump:false});
}
for(const i of [1,2])for(let q=0;q<121;q++)if(camp(q,i))targets[i].push(q);
const options=(b,q,jumpOnly,trail)=>{
  const out=[];
  for(let d=0;d<6;d++){
    const middle=neighbours[q][d];
    if(middle<0)continue;
    if(!b[middle]){
      if(!jumpOnly)out.push([q,middle]);
    }else{
      const land=neighbours[middle][d];
      if(land>=0&&!b[land]&&!trail.includes(land))out.push([q,land]);
    }
  }
  return out;
};
function actions({win,b,turn,chain,trail}) {
  if(win!==null)return [];
  if(chain>=0)return [...options(b,chain,true,trail),[chain,end]];
  const out=[];
  for(let q=0;q<b.length;q++)if(b[q]===turn)out.push(...options(b,q,false,[]));
  return out;
}
function after(p,q) {
  const [from,to]=q;
  if(to===end)return step(p,{chain:-1},q);
  const {turn}=p,b=p.b.slice(),home=p.home.slice(),jump=distance(from,to)===2;
  const trail=p.chain>=0?[...p.trail,to]:[from,to];
  b[from]=0;b[to]=turn;
  home[turn]+=Number(camp(to,turn))-Number(camp(from,turn));
  const win=home[turn]===10?turn:null;
  const keep=jump&&!win&&options(b,to,true,trail).length>0;
  return step(p,{b,home,jump,trail,chain:keep?to:-1},q,win,keep);
}
function play(p,q){
  if(p.win!==null||!tuple(q,121,122))return null;
  const [from,to]=q;
  if(p.b[from]!==p.turn||p.chain>=0&&p.chain!==from)return null;
  if(to===end)return p.chain===from?after(p,q):null;
  if(!options(p.b,from,p.chain>=0,p.chain>=0?p.trail:[]).some(([,v])=>v===to))return null;
  return after(p,q);
}

// An optimal assignment of each marble to a different goal. Measuring only
// forward progress misses stranded corner marbles in the last few moves.
export function distanceToGoal(p,side){
  const sources=[],goals=targets[side];
  for(let i=0;i<121;i++)if(p.b[i]===side)sources.push(i);
  const u=Array(11).fill(0),v=u.slice(),match=v.slice(),through=v.slice();
  for(let i=1;i<=10;i++){
    match[0]=i;
    const best=Array(11).fill(Infinity),done=Array(11).fill(false);
    let j=0;
    do{
      done[j]=true;
      const row=match[j];
      let cap=Infinity,next=0;
      for(let k=1;k<=10;k++)if(!done[k]){
        const cost=distance(sources[row-1],goals[k-1])-u[row]-v[k];
        if(cost<best[k]){best[k]=cost;through[k]=j;}
        if(best[k]<cap){cap=best[k];next=k;}
      }
      for(let k=0;k<=10;k++){
        if(done[k]){u[match[k]]+=cap;v[k]-=cap;}
        else best[k]-=cap;
      }
      j=next;
    }while(match[j]);
    do{
      const k=through[j];match[j]=match[k];j=k;
    }while(j);
  }
  return Math.abs(v[0]);
}

function value(p,side){
  const d=sign(side);
  let n=p.home[side]*2.5-distanceToGoal(p,side)*4;
  for(let i=0;i<121;i++)if(p.b[i]===side){
    const [q,r]=cells[i],h=d*r;
    n+=h*.6-Math.abs(q+r/2)*.19;
    if(h<=-5)n-=1.6;
    if(h>4)n+=.7*(h-5);
  }
  return n;
}
const measure=p=>score(p,92*Math.tanh((value(p,1)-value(p,2))/68));

// Explore the jump graph breadth first. Intermediate landing cells become
// empty, so all continuations reaching a given destination are equivalent
// at the end of the turn. This is exact and avoids factorial walk counts.
function reachable(p){
  const list=[],d=sign(p.turn);
  const seen=new Set();
  for(const q of actions(p)){
    const child=after(p,q);
    list.push({action:q,pos:child,sequence:[q]});
    seen.add(q[0]*122+q[1]);
  }
  for(let i=0;i<list.length;i++){
    const {action,pos,sequence}=list[i];
    if(pos.chain<0)continue;
    for(const m of options(pos.b,pos.chain,true,pos.trail)){
      const id=action[0]*122+m[1];
      if(seen.has(id))continue;
      seen.add(id);
      list.push({action,pos:after(pos,m),sequence:[...sequence,m]});
    }
  }
  for(const row of list){
    const {action,pos}=row;
    row.gain=action[1]===end?0:d*(cells[pos.trail.at(-1)][1]-cells[action[0]][1]);
  }
  return list;
}
function choice(p){
  const all=reachable(p);
  for(const row of all)row.value=row.pos.win!==null?100000:value(row.pos,p.turn)+row.gain*.12-.04*row.sequence.length;
  return all.sort((a,b)=>b.value-a.value);
}
function think(p,{ms=235}={}){
  const stop=deadline(ms),items=choice(p);
  if(items.length<2||items[0].value>99000)return {rows:items.map(({action,value})=>({action,value})),depth:1};
  const shortlist=items.slice(0,12),evaluated=[];
  for(const row of shortlist){
    if(stop())break;
    const child=row.pos.chain<0?row.pos:after(row.pos,[row.pos.chain,end]);
    const reply=choice(child)[0];
    evaluated.push({...row,value:row.value-(reply?.value??0)});
  }
  const source=evaluated.length===shortlist.length?evaluated.sort((a,b)=>b.value-a.value):items;
  const rows=[];
  for(const {action,value} of source)if(!rows.some(r=>r.action===action))rows.push({action,value});
  return {rows,depth:source===items?1:2};
}
function label(p){
  const [from,to]=p.last;
  if(to===end)return notation(from)+'・ジャンプ終了';
  return notation(from)+(p.jump?' ↗ ':' → ')+notation(to)+(p.jump?'・'+(p.trail.length-1)+'跳':'');
}
function explain(p,q) {
  if(q[1]===end)return 'ここで止めて移動を確定します。';
  const child=after(p,q);
  if(child.win)return '最後の一つが相手陣に届きます。';
  if(child.home[p.turn]>p.home[p.turn])return 'ゴールへ到着。あと'+(10-child.home[p.turn])+'個です。';
  const count=child.chain>=0?actions(child).length-1:0;
  if(count)return 'この着地点からさらに'+count+'方向へ跳べます。同じ場所には戻れません。';
  const d=distanceToGoal(p,p.turn)-distanceToGoal(child,p.turn);
  return d>0?'10個の駒を別々のゴールに割り振ると、残りの距離は合計で'+d+'縮まります。':'次に跳ぶための足場や奥の空きに注目。';
}
export const diamond={initial,actions,play,measure,think,label,explain,reachable,cell,cells,notation,distance,camp,end,
  method:'ゴールまでの距離と到着数、連続ジャンプの到達点を比較。座標は上からA〜Q、左から番号です。'};
