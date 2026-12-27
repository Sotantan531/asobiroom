import {start,step,index,score,sign,deadline} from './position.js';

const topology=new Map();
function neighbours(n) {
  if(!topology.has(n)){
    const edges=Array.from({length:n*n},(_,q)=>
      [q-n,q+n,q%n?q-1:-1,q%n===n-1?-1:q+1].filter(k=>index(k,n*n)));
    topology.set(n,edges);
  }
  return topology.get(n);
}
function initial({size}={}){
  const n=[9,13,19].includes(size)?size:9,b=Array(n*n).fill(0);
  return start({n,b,seen:[b.join('')],taken:[],prison:[0,0,0],passes:0});
}
export function chain(b,edges,i){
  const q=[i],stones=new Set(),breaths=new Set(),side=b[i];
  while(q.length){
    const a=q.pop();
    if(stones.has(a))continue;
    stones.add(a);
    for(const j of edges[a]){
      if(!b[j])breaths.add(j);
      else if(b[j]===side&&!stones.has(j))q.push(j);
    }
  }
  return {stones,breaths};
}
export function capture(p,i,history=p.seen) {
  if(p.win!==null||!index(i,p.b.length)||p.b[i])return null;
  const edges=neighbours(p.n),b=p.b.slice(),taken=[],opponent=3-p.turn;
  b[i]=p.turn;
  for(const k of edges[i]){
    if(b[k]!==opponent)continue;
    const g=chain(b,edges,k);
    if(!g.breaths.size)for(const x of g.stones){b[x]=0;taken.push(x);}
  }
  const links=chain(b,edges,i);
  if(!links.breaths.size)return null;
  const key=b.join('');
  if(history instanceof Set?history.has(key):history.includes(key))return null;
  return {b,taken,links,key};
}
function play(p,i) {
  if(p.win!==null)return null;
  if(i===-1){
    const passes=p.passes+1;
    const win=passes===2?(count(p).diff>0?1:2):null;
    return step(p,{passes,taken:[]},i,win);
  }
  const t=capture(p,i);
  if(!t)return null;
  const prison=p.prison.slice();
  prison[p.turn]+=t.taken.length;
  return step(p,{b:t.b,taken:t.taken,prison,passes:0,seen:[...p.seen,t.key]},i);
}
function actions(p) {
  if(p.win!==null)return [];
  const history=new Set(p.seen),list=[];
  for(let q=0;q<p.b.length;q++)if(capture(p,q,history))list.push(q);
  return [...list,-1];
}
export function toggle(p,marked,i) {
  if(!p.b[i])return marked;
  const touched=chain(p.b,neighbours(p.n),i).stones;
  const out=new Set(marked);
  if(marked.has(i))for(const j of touched)out.delete(j);
  else for(const j of touched)out.add(j);
  return out;
}
// Chinese-style area, no separate prisoner points. Manually marked dead
// chains exist in the analysis overlay only. The official game is unchanged.
export function count(p,marked) {
  const {n}=p,edges=neighbours(n),b=marked?.size?p.b.map((v,i)=>marked.has(i)?0:v):p.b;
  const land=[0,0,0],stones=[0,0,0],area=[0,0,6.5];
  const owner=Array(b.length).fill(0),visited=new Set();
  for(let i=0;i<b.length;i++){
    if(b[i]){stones[b[i]]++;area[b[i]]++;continue;}
    if(visited.has(i))continue;
    let border=0;
    const empty=[i];
    visited.add(i);
    for(const q of empty){
      for(const t of edges[q]){
        if(b[t])border|=b[t];
        else if(!visited.has(t)){visited.add(t);empty.push(t);}
      }
    }
    const player=border===1||border===2?border:0;
    for(const q of empty)owner[q]=player;
    land[player]+=empty.length;
    area[player]+=empty.length;
  }
  return {area,land,stones,owner,diff:area[1]-area[2]};
}
function label(p) {
  if(p.last===null)return '開始局面';
  if(p.last===-1)return 'パス';
  const q=p.last;
  return (q%p.n+1)+'の'+(Math.floor(q/p.n)+1)+(p.taken.length?'　'+p.taken.length+'子取り':'');
}
function influence(p) {
  const {n,b}=p;
  const strengths=Array(b.length).fill(0);
  for(let q=0;q<b.length;q++){
    if(!b[q])continue;
    const r=Math.floor(q/n),c=q%n,side=sign(b[q]);
    for(let a=Math.max(0,r-3);a<=Math.min(n-1,r+3);a++)
      for(let d=Math.max(0,c-3);d<=Math.min(n-1,c+3);d++){
        const distance=Math.abs(a-r)+Math.abs(d-c);
        if(distance<4)strengths[a*n+d]+=side*[1,.47,.22,.09][distance];
      }
  }
  return strengths;
}
function measure(p){
  const fields=influence(p);
  let result=-6.5*(1-Math.exp(-p.ply/11));
  for(let q=0;q<p.b.length;q++)result+=p.b[q]?sign(p.b[q]):Math.tanh(fields[q])*.81;
  return score(p,92*Math.tanh(result/(p.n*1.33)));
}
function eye(p,q,side){
  const {n,b}=p,edges=neighbours(n);
  if(!edges[q].every(j=>b[j]===side))return false;
  let rivals=0;
  for(const x of [-1,1])for(const z of [-1,1]){
    const c=q%n+x,r=Math.floor(q/n)+z;
    if(index(c,n)&&index(r,n)&&b[r*n+c]===3-side)rivals++;
  }
  return rivals===(edges[q].length===4?1:0)||rivals===0;
}
function heat(p,fields=influence(p)) {
  const {n,b,turn:side}=p,opp=3-side;
  const edges=neighbours(n),history=new Set(p.seen),list=[];
  const chains=new Map();
  for(let i=0;i<b.length;i++)if(b[i]&&!chains.has(i)){
    const t=chain(b,edges,i);
    for(const j of t.stones)chains.set(j,t);
  }
  for(let i=0;i<b.length;i++){
    const t=capture(p,i,history);
    if(!t)continue;
    const allies=new Set(),foes=new Set(),lib=t.links.breaths.size;
    let saved=0,pressure=0;
    for(const j of edges[i]){
      if(b[j]===side)allies.add(chains.get(j));
      if(t.b[j]===opp)foes.add(chains.get(j));
    }
    for(const u of allies)if(u.breaths.size===1&&lib>=2)saved+=u.stones.size;
    for(const u of foes)if(u.breaths.size===2)pressure+=Math.min(u.stones.size,5);
    const rim=Math.min(i%n,n-1-i%n,Math.floor(i/n),n-1-Math.floor(i/n));
    const edgeBonus=rim===2||rim===3?5:rim===1?-1:rim===0?-5:1.2;
    const open=edges[i].filter(j=>!t.b[j]).length;
    const solid=allies.size;
    const front=1/(1+Math.abs(fields[i])*.65);
    const fill=eye(p,i,side);
    let worth=34*t.taken.length+27*saved+3.3*pressure+4*Number(solid>1)+
      1.13*Math.min(lib,7)+4*front+edgeBonus+open;
    if(lib===1)worth-=Math.min(t.links.stones.size,20)*19;
    if(fill)worth-=70;
    if(fields[i]*sign(side)>1.6&&!pressure)worth-=9;
    if(fields[i]*sign(side)<-1.2&&!t.taken.length)worth-=9;
    list.push({action:i,value:worth,saved,pressure,captured:t.taken.length,fill});
  }
  return list.sort((a,b)=>b.value-a.value);
}
function think(p,{ms=280}={}) {
  const stop=deadline(ms),raw=heat(p);
  if(!raw.length||(p.passes&&count(p).diff*sign(p.turn)>0)||raw[0].value<=0)
    return {depth:1,rows:[{action:-1,value:0}]};
  const sample=raw.slice(0,p.n===19?8:14),answers=[];
  for(const row of sample){
    if(stop())return {depth:1,rows:raw};
    const next=play(p,row.action);
    const reply=heat(next)[0];
    answers.push({...row,value:row.value-.68*Math.max(0,reply?.value||0)+
      .65*sign(p.turn)*measure(next)});
  }
  return {depth:2,rows:answers.sort((a,b)=>b.value-a.value)};
}
function explain(p,i) {
  if(i===-1)return 'パス。次もパスなら、盤上の石＋囲んだ空点と、白のコミ6.5で終局します。';
  const next=play(p,i);
  if(!next)return '';
  if(next.taken.length)return '相手の連の最後の呼吸点を詰め、'+next.taken.length+'子を取れます。';
  const edges=neighbours(p.n);
  if(edges[i].some(j=>p.b[j]===p.turn&&chain(p.b,edges,j).breaths.size===1))
    return 'アタリになった石の逃げ道を増やせます。';
  if(edges[i].some(j=>next.b[j]===3-p.turn&&chain(next.b,edges,j).breaths.size===1))
    return '相手をアタリにします。相手の残りの呼吸点はひとつです。';
  return '新しい連の呼吸点は'+chain(next.b,edges,i).breaths.size+'か所。近くの味方との連絡も確認しましょう。';
}
function file(path) {
  const n=path[0].n;
  let out='(;GM[1]FF[4]CA[UTF-8]AP[Asobiroom:1]SZ['+n+']KM[6.5]RU[Chinese]';
  const last=path.at(-1);
  if(last.win!==null)out+='RE['+(last.win===1?'B':'W')+'+'+Math.abs(count(last).diff)+']';
  for(let i=1;i<path.length;i++){
    const q=path[i].last;
    out+=';'+(path[i-1].turn===1?'B':'W')+'['+
      (q<0?'':String.fromCharCode(97+q%n,97+Math.floor(q/n)))+']';
  }
  return ['sgf',out+')'];
}
export const go={initial,play,actions,measure,think,label,explain,file,count,toggle,
  method:'近くの空点への影響と盤上の石から推定。終局は面積法。'
};
