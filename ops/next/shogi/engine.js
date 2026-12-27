import { apply, base, cpuProfiles, destinations, legal, signIndex, types, value } from '../../shogi/rules.js?v=20261220';
import { openingMoves } from './openings.js';

const steps = [[1,0],[-1,0],[0,1],[0,-1],[-1,-1],[-1,1],[1,-1],[1,1]];
const rays = Array.from({length:81},(_,i)=>steps.map(([r,c])=>{
  const path=[];
  for (let a=Math.floor(i/9)+r,b=i%9+c;a>=0&&a<9&&b>=0&&b<9;a+=r,b+=c) path.push(a*9+b);
  return path;
}));

// Search-only attacked-square query. Normal matches continue to validate the
// selected move with the game's own move generator and check detection.
export function checked(board,side) {
  const at=board.findIndex(p=>p?.s===side && p.t==='K');
  if(at<0)return true;
  const col=at%9;
  const knight=at-18*side;
  if(col && board[knight-1]?.t==='N' && board[knight-1].s===-side)return true;
  if(col<8 && board[knight+1]?.t==='N' && board[knight+1].s===-side)return true;
  const paths=rays[at];
  for(let d=0;d<8;d++){
    const row=steps[d][0]*side, diagonal=d>=4;
    const line=paths[d];
    for(let n=0;n<line.length;n++){
      const p=board[line[n]];
      if(!p)continue;
      if(p.s===side)break;
      const t=p.t;
      if(diagonal ? t==='B'||t==='+B' : t==='R'||t==='+R'||(t==='L'&&row<0))return true;
      if(!n) {
        if(t==='K'||t==='+R'||t==='+B')return true;
        if(t==='P'&&row===-1&&!diagonal)return true;
        if(t==='S'&&(diagonal||row===-1))return true;
        if((t==='G'||t[0]==='+')&&(!diagonal||row===-1))return true;
      }
      break;
    }
  }
  return false;
}

function evaluate(st, sign, report) {
  const { b,h }=st;
  const king=[b.findIndex(p=>p?.t==='K'&&p.s===1),b.findIndex(p=>p?.t==='K'&&p.s===-1)];
  let material=0, defence=0, threats=0, position=0;
  for(let i=0;i<81;i++){
    const p=b[i];
    if(!p)continue;
    const {s,t}=p, owner=signIndex(s), k=king[owner], enemy=king[1-owner];
    const row=Math.floor(i/9), col=i%9, progress=s===1?8-row:row;
    if(t==='K') {
      position += s * (Math.abs(col-4)*3 - progress*16);
      continue;
    }
    material+=s*value[t];
    const friendlyDistance = Math.max(Math.abs(row-Math.floor(k/9)),Math.abs(col-k%9));
    const enemyDistance = Math.max(Math.abs(row-Math.floor(enemy/9)),Math.abs(col-enemy%9));
    if(friendlyDistance<=2) defence+=s*(t==='G'||t==='S'?34:9)*(3-friendlyDistance);
    if(enemyDistance<=2) threats+=s*(t==='P'?9:24)*(3-enemyDistance);
    position+=s*((t==='P'?7:3)*progress + 4-Math.abs(col-4));
    if(t==='R'||t==='B'||t==='+B'||t==='+R'){
      const squares=destinations(b,i);
      position+=s*squares.length*5;
      for(const j of squares)if(b[j])threats+=s*(b[j].t==='K'?12:Math.min(38,Math.round(value[b[j].t]/23)));
    }
  }
  for(const s of [1,-1])for(const t of types) {
    const n=h[signIndex(s)][t];
    material+=s*value[t]*n;
    if(n)position+=s*(t==='P'?8:14);
  }
  const check = checked(b,st.turn);
  if(check)threats-=st.turn*55;
  const total = material + position + threats + defence;
  if(report)Object.assign(report,{material,defence,threats,position,total,check});
  return total*sign;
}
export function balance(st) {
  const result={};
  evaluate(st,1,result);
  return result;
}
const timeout=Symbol('budget'), mate=100000;
function priority(st,m) {
  const take=st.b[m.to];
  const type=m.drop||st.b[m.from].t;
  return (m.promote?value['+'+type]-value[type]:0) +
    (take?value[take.t]+value[base(take.t)]-.12*value[type]:0);
}

export function analyse(st,{ms=180,depth=4,multi=true,maxNodes=32000}={}) {
  const deadline=performance.now()+ms;
  let nodes=0, completed=0;
  const captures=(st,m)=>!!st.b[m.to]||m.promote;
  const moves=legal(st,true,false,checked);
  if(!moves.length)return {rows:[],depth:0,nodes};
  function budget(){
    if(++nodes>maxNodes || ((nodes&15)===0 && performance.now()>deadline))throw timeout;
  }
  function order(pos,options){
    return options.sort((a,b)=>priority(pos,b)-priority(pos,a));
  }
  function leaf(pos,alpha,beta,ply,extra){
    budget();
    const check=checked(pos.b,pos.turn);
    let best=check?-mate+ply:evaluate(pos,pos.turn);
    if(best>=beta)return best;
    if(!extra) {
      if(check&&!legal(pos,true,true,checked).length)return -mate+ply;
      return check?evaluate(pos,pos.turn):best;
    }
    const options=legal(pos,true,false,checked,!check);
    alpha=Math.max(alpha,best);
    for(const m of order(pos,options)){
      if(!check&&!captures(pos,m))continue;
      const score=-leaf(apply(pos,m),-beta,-alpha,ply+1,extra-1);
      best=Math.max(best,score);
      if(best>=beta)break;
      alpha=Math.max(best,alpha);
    }
    return best;
  }
  function search(pos,d,alpha,beta,ply){
    if(d===0)return leaf(pos,alpha,beta,ply,2);
    budget();
    const options=order(pos,legal(pos,true,false,checked));
    if(!options.length)return -mate+ply;
    let best=-mate;
    for(const m of options){
      const v=-search(apply(pos,m),d-1,-beta,-alpha,ply+1);
      best=Math.max(best,v);
      alpha=Math.max(alpha,v);
      if(alpha>=beta)break;
    }
    return best;
  }
  // Before narrowing, scan every legal one-ply check for mate. A checking
  // drop can be the only solution even when numerous captures are available.
  let rows=moves.map(m=>{
    const next=apply(st,m);
    const check=checked(next.b,next.turn);
    const won=check&&!legal(next,true,true,checked).length;
    return { m, v:won?mate-1:evaluate(next,st.turn), check };
  }).sort((a,b)=>b.v-a.v);
  completed=1;
  if(rows[0].v<mate-1) {
    for(let d=1;d<=depth;d++){
      let alpha=-mate;
      const next=[];
      try{
        for(const row of rows){
          budget();
          const v=-search(apply(st,row.m),d-1,-mate,multi?mate:-alpha,1);
          next.push({...row,v});
          alpha=Math.max(alpha,v);
        }
      }catch(e){
        if(e!==timeout)throw e;
        break;
      }
      completed=d;
      rows=next.sort((a,b)=>b.v-a.v);
      if(rows[0].v>mate-100 || performance.now()>deadline)break;
    }
  }
  return {rows:multi?rows:rows.slice(0,1),depth:completed,nodes};
}

export function strongest(st,level) {
  const book=openingMoves(st);
  if(book.length)return book[Math.floor(Math.random()*book.length)];
  const profile=cpuProfiles[level-1];
  return analyse(st,{depth:profile.depth+1,ms:profile.budget,multi:false}).rows[0]?.m;
}
