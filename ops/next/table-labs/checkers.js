import {start,step,score,tuple,sign} from './position.js';
import {point,loc,inGrid,planner} from './race.js';

const owner=x=>x===0?0:x%2?1:2;
const crowned=(v,to)=>v===1&&to<8||v===2&&to>=56;
const capture=(a,b)=>Math.abs(a-b)>9;
const rays=Array.from({length:64},(_,q)=>{
  const [r,c]=loc(q,8);
  const list=[];
  for(const dr of [-1,1])for(const dc of [-1,1]){
    const near=inGrid(r+dr,c+dc,8);
    if(near>=0)list.push({dr,near,far:inGrid(r+2*dr,c+2*dc,8)});
  }
  return list;
});
function initial(){
  const b=Array(64).fill(0);
  for(let r=0;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2)
    b[r*8+c]=r<3?2:r>=5?1:0;
  return start({b,chain:-1,trail:[],king:false});
}
function moves(b,turn,chain=-1) {
  const jumps=[],walk=[];
  for(let q=chain>=0?chain:0;q<64;q++){
    const unit=b[q];
    if(owner(unit)!==turn)continue;
    for(const {dr,near,far} of rays[q]){
      if(unit<3&&dr!==-sign(turn))continue;
      if(far>=0&&!b[far]&&owner(b[near])===3-turn)jumps.push([q,far]);
      else if(chain<0&&!b[near])walk.push([q,near]);
    }
    if(chain>=0)break;
  }
  return jumps.length?jumps:walk;
}
const actions=p=>p.win===null?moves(p.b,p.turn,p.chain):[];
function after(p,q) {
  const [from,to]=q;
  const b=p.b.slice(),unit=b[from],king=crowned(unit,to),jump=capture(from,to);
  b[from]=0;b[to]=unit+(king?2:0);
  if(jump)b[(from+to)/2]=0;
  const trail=p.chain>=0?[...p.trail,to]:[from,to];
  const more=jump&&!king&&moves(b,p.turn,to).length>0;
  const win=!more&&!moves(b,3-p.turn).length?p.turn:null;
  return step(p,{b,chain:more?to:-1,trail,king},q,win,more);
}
function play(p,q) {
  if(!tuple(q,64,64)||!actions(p).some(([a,b])=>a===q[0]&&b===q[1]))return null;
  return after(p,q);
}
function value({b,chain,turn}){
  let v=0;
  for(let i=0;i<64;i++){
    if(!b[i])continue;
    const [r,c]=loc(i,8),side=owner(b[i]);
    const king=b[i]>2,row=side===1?7-r:r;
    const centre=7-Math.abs(c-3.5)-Math.abs(r-3.5);
    let point=king?194+4*centre:98+row*4+(row===0||row>=6?12:0);
    if(!king&&(c===0||c===7))point+=8;
    if(rays[i].some(x=>x.dr===sign(side)&&owner(b[x.near])===side))point+=6;
    v+=sign(side)*point;
  }
  return v+(chain>=0?sign(turn)*100:0);
}
const measure=p=>score(p,94*Math.tanh(value(p)/440));
function describe(p,q) {
  const [a,b]=q;
  return (crowned(p.b[a],b)?200:0)+(capture(a,b)?p.b[(a+b)/2]>2?185:101:0)+
    (b%8===0||b%8===7?9:0)-Math.abs(3.5-b%8);
}
const think=planner({depth:12,play:after,value,key:p=>p.b.join('')+':'+p.turn+':'+p.chain,
  options:p=>actions(p).sort((a,b)=>describe(p,b)-describe(p,a))});
function label({last:[from,to],trail,king,chain}){
  return point(from,8)+(capture(from,to)?' × ':' → ')+point(to,8)+
    (king?'・キング':chain>=0?'・続けて取る':trail.length>2?'・'+(trail.length-1)+'連続':'');
}
function explain(p,q){
  const t=after(p,q);
  if(t.win===p.turn)return '相手に次の合法手が残りません。';
  if(t.king)return 'キングの段に到着。連続取りはここで終わり、次の手番から後ろにも動けます。';
  if(t.chain>=0)return '同じ駒でもう一度取れます。相手に手番を渡さず連続して跳びましょう。';
  if(actions(t).some(([a,b])=>capture(a,b)&&(a+b)/2===q[1]))return '相手の取りを誘う手です。取られた後の取り返しを確認しましょう。';
  if(capture(...q))return '取りは必須です。着地した駒は次の一手では取り返されません。';
  return q[1]%8===0||q[1]%8===7?'端なら外側へ跳び越されずに進めます。':'相手に跳び越されない地点へ移ります。';
}
export const checkers={initial,actions,play,measure,think,label,explain,capture,owner,loc:q=>loc(q,8),
  method:'キングの価値、昇格までの距離、支え合う配置、連続取りを比較します。'};
