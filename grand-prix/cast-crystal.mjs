import { randomSequence } from './room-protocol.mjs';
import { gold, ice, mint } from './cast-pen.mjs';

let loading;
async function engine(){
  // The original standalone engine is UMD. In the spectator document,
  // borrow its constructor and restore any previous global immediately.
  const prior=Object.getOwnPropertyDescriptor(globalThis,'CrystalGame');
  await import('../crystal-pop/engine.js?v=gp1');
  const Engine=globalThis.CrystalGame;
  if(prior)Object.defineProperty(globalThis,'CrystalGame',prior);
  else delete globalThis.CrystalGame;
  return class Sprint extends Engine{
    gravity(){
      const before=this.moves;
      super.gravity();
      this.moves=before;
    }
  };
}

// Original easy-mode colours, with separate silhouettes at this scale.
const colors=['#ff558b','#51c8ff','#a6eb57','#ffbf51','#bb8cff'];
const shapes=[4,6,5,8,8];
function jewel(brush,p,x,y,s){
  if(!p||s<=0)return;
  const {c,dot,box,line,face,text}=brush;
  c.save();
  c.translate(x,y);c.scale(s,s);
  if(p.treasure){
    box(-19,-14,38,29,'#feb643',7);box(-15,-11,30,22,'#9a3537',6);
    line([[-17,-2],[17,-2]],gold,4);box(-4,-4,8,10,gold,2);
  }else{
    const fill=colors[p.c]||ice,n=shapes[p.c]||6;
    const outline=Array.from({length:n},(_,i)=>{
      const a=(i/n-.25+(p.c===3?.5/n:0))*Math.PI*2;
      const r=i%2&&p.c===4?15:19;
      return [r*Math.cos(a),r*Math.sin(a)];
    });
    face(outline,fill);
    outline.forEach((v,i)=>face([v,outline[(i+1)%n],[0,-5]],
      i<n/2?'#ffffff30':'#19033850'));
    dot(-4,-7,3,'#ffffffce');
    if(p.special){
      dot(0,0,13,'#121a4f');text(p.special==='rainbow'?'★':p.special==='big'?'✦':p.axis==='h'?'↔':'↕',0,0,20);
    }
  }
  c.restore();
}

export async function exchange(brush,film,index){
  const Sprint=await (loading??=engine());
  const game=new Sprint('easy',randomSequence(film.seed));
  game.moves=5;game.target=Infinity;
  for(let i=0;i<index;i++){
    const pair=film.moves?.[i];
    if(!pair||!(await game.play(...pair)))throw Error('Missing crystal move');
  }
  // Preserve piece identity across every actual swap, clear and gravity
  // step. Capturing only colours would lose special gems and chests.
  const sequence=[];
  const capture=stage=>{
    if(stage==='done'&&sequence.length>1&&sequence.at(-1).stage==='fall'&&
       game.board.every((v,i)=>v===sequence.at(-1).board[i]))return;
    if(sequence.length>25&&stage!=='done')return;
    sequence.push({board:game.board.slice(),pieces:game.board.map(v=>v&&({...v})),
      score:game.score,combo:game.combo,stage});
  };
  capture('start');
  const move=film.moves?.[index];
  if(move&&!(await game.play(...move,capture)))throw Error('Invalid crystal move');
  const {box,plate,text}=brush;
  const space=54;
  const X=i=>55+(i%7)*space,Y=i=>51+Math.floor(i/7)*space;
  return seconds=>{
    const t=seconds/.222;
    const n=Math.min(sequence.length-1,Math.floor(t)+1);
    const pose=sequence[n],from=sequence[Math.max(0,n-1)];
    const u=Math.min(1,t-n+1),p=u*u*(3-2*u);
    plate('#1b2154');
    box(24,21,386,386,'#0c1238',16);
    for(let i=0;i<49;i++)box(X(i)-25,Y(i)-25,50,50,'#232967',8);
    for(const [i,tile] of from.board.entries()){
      if(tile&&!pose.board.includes(tile))jewel(brush,from.pieces[i],X(i),Y(i),1-p);
    }
    for(const [i,tile] of pose.board.entries()){
      if(!tile)continue;
      const old=from.board.indexOf(tile);
      const x=old<0?X(i):X(old),y=old<0?Y(i)-space:Y(old);
      if(move?.includes(i)&&pose.stage==='swap')box(X(i)-24,Y(i)-24,48,48,'#3f74ad',8);
      jewel(brush,pose.pieces[i],x+(X(i)-x)*p,y+(Y(i)-y)*p,old<0?p:1);
    }
    text('第'+(index+1)+'手',572,109,35,mint);
    text(pose.score.toLocaleString('ja-JP'),572,197,59,ice,'center',260);
    text(pose.combo?pose.combo+' 連鎖':'5手勝負',572,277,43,gold);
    return t<sequence.length-1;
  };
}
