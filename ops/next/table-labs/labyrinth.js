import {start,step,score,sign,index} from './position.js';
import {planner,point,loc,inGrid} from './race.js';

const rays=Array.from({length:81},(_,i)=>{
  const [r,c]=loc(i,9);
  return [inGrid(r-1,c,9),inGrid(r+1,c,9),inGrid(r,c-1,9),inGrid(r,c+1,9)];
});
const goal=(i,side)=>side===1?i<9:i>=72;
const wall=(r,c,t)=>81+r*8+c+(t==='v'?64:0);
const detail=i=>[Math.floor(((i-81)%64)/8),(i-81)%8,i<145?'h':'v'];
const fences=Array.from({length:128},(_,n)=>{
  const [r,c,t]=detail(81+n),a=r*9+c;
  return t==='h'?[[a,1],[a+1,1]]:[[a,3],[a+9,3]];
});
const open=(b,i,d)=>rays[i][d]>=0&&!(b[i]&(1<<d));
function initial(){
  return start({b:Array(81).fill(0),stock:[0,10,10],at:[0,76,4],length:[0,8,8],walls:[]});
}
function steps(p){
  const {b,at,turn}=p,i=at[turn],opp=at[3-turn],out=[];
  for(let d=0;d<4;d++){
    if(!open(b,i,d))continue;
    if(rays[i][d]!==opp){out.push(rays[i][d]);continue;}
    if(open(b,opp,d))out.push(rays[opp][d]);
    else for(const k of d<2?[2,3]:[0,1])if(open(b,opp,k))out.push(rays[opp][k]);
  }
  return out;
}

// A wall is legal if each pawn keeps at least one path ignoring the other
// pawn. Actual moves still follow the separate jump / side-step rule.
function shortest(b,i,side,path=null) {
  const queue=new Int8Array(81),depth=new Int8Array(81);
  const prev=path?new Int8Array(81):null;
  let seek=0,count=1;
  queue[0]=i;depth[i]=1;
  while(seek<count){
    const u=queue[seek++];
    if(goal(u,side)){
      if(path){
        for(let v=u;v!==i;v=prev[v])path.push(v);
        path.push(i);path.reverse();
      }
      return depth[u]-1;
    }
    for(let d=0;d<4;d++){
      const v=rays[u][d];
      if(v<0||depth[v]||b[u]&(1<<d))continue;
      queue[count++]=v;depth[v]=depth[u]+1;
      if(prev)prev[v]=u;
    }
  }
  return Infinity;
}
function route(p,side){
  const path=[];
  shortest(p.b,p.at[side],side,path);
  return path;
}
function fence(p,q) {
  if(!p.stock[p.turn]||p.walls.includes(q<145?q+64:q-64))return null;
  const f=fences[q-81];
  if(!f||f.some(([a,d])=>!open(p.b,a,d)))return null;
  const b=p.b.slice();
  for(const [a,d] of f){
    b[a]|=1<<d;b[rays[a][d]]|=1<<(d^1);
  }
  const a=shortest(b,p.at[1],1),c=shortest(b,p.at[2],2);
  if(!Number.isFinite(a+c))return null;
  return {b,length:[0,a,c]};
}
function actions(p){
  if(p.win!==null)return [];
  const list=steps(p);
  if(p.stock[p.turn])for(let i=81;i<209;i++)if(fence(p,i))list.push(i);
  return list;
}
function play(p,q){
  if(!index(q,209)||p.win!==null)return null;
  if(q<81){
    if(!steps(p).includes(q))return null;
    const at=p.at.slice(),length=p.length.slice();
    at[p.turn]=q;
    length[p.turn]=shortest(p.b,q,p.turn);
    return step(p,{at,length},q,goal(q,p.turn)?p.turn:null);
  }
  const change=fence(p,q);
  if(!change)return null;
  const stock=p.stock.slice();stock[p.turn]--;
  return step(p,{...change,stock,walls:[...p.walls,q]},q);
}
function value(p){
  const [_,a,b]=p.length;
  const initiative=p.win===null&&steps(p).some(i=>goal(i,p.turn))?150:0;
  return 16*(b-a)+6*(p.stock[1]-p.stock[2])+sign(p.turn)*(5+initiative);
}
const measure=p=>score(p,95*Math.tanh(value(p)/90));
const ordered=(p,depth)=>{
  const out=steps(p).map(q=>({q,v:goal(q,p.turn)?1000:p.length[p.turn]-shortest(p.b,q,p.turn)}));
  if(p.stock[p.turn])for(let q=81;q<209;q++){
    const shifted=fence(p,q);
    if(!shifted)continue;
    const diff=shifted.length[3-p.turn]-p.length[3-p.turn]-shifted.length[p.turn]+p.length[p.turn];
    if(depth===0||diff>0)out.push({q,v:diff-.45});
  }
  return out.sort((a,b)=>b.v-a.v).map(row=>row.q);
};
const think=planner({play,value,depth:5,width:12,options:ordered});
const label=({last:q})=>{
  if(q<81)return '移動　'+point(q,9);
  const [r,c,t]=detail(q);
  return (t==='h'?'横壁':'縦壁')+'　'+point(9*r+c,9);
};
function explain(p,q) {
  const child=play(p,q);
  if(child.win)return 'ゴールの列に到達します。';
  const own=child.length[p.turn]-p.length[p.turn];
  const opp=child.length[3-p.turn]-p.length[3-p.turn];
  if(q<81)return (own<=-2?'相手を跳び越します。':'')+'壁に沿ったゴールまでの最短距離は残り'+child.length[p.turn]+'歩です。';
  return '選んだマスの右下が壁の中心。駒を除いた最短距離が相手は＋'+opp+'歩、自分は＋'+own+'歩になります。';
}
export const labyrinth={initial,play,actions,think,label,measure,explain,wall,detail,route,loc:q=>loc(q,9),
  method:'壁を避けた最短距離と壁の残数、次の一手の到達可能性を比較。最短距離の計算では相手の駒を除きます。'};
