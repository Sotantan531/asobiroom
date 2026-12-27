import { Chess, DEFAULT_POSITION } from './chess-v1.js';
import { start,step,score } from './position.js';

const weights = {p:100,n:317,b:333,r:505,q:935,k:0};
const piece = {p:'ポーン',n:'ナイト',b:'ビショップ',r:'ルーク',q:'クイーン',k:'キング'};
const fields = fen => fen.split(' ').slice(0,4).join(' ');
export const token = m => m.from+m.to+(m.promotion||'');
export const coordinates = s => ({from:s.slice(0,2),to:s.slice(2,4),promotion:s[4]});
const square = i => String.fromCharCode(97+(i&7))+(8-(i>>4));
const moveId = m => square(m.from)+square(m.to)+(m.promotion||'');
function initial(){
  return fromPosition(DEFAULT_POSITION);
}
export function fromPosition(fen){
  const ch=new Chess(fen);
  const key=fields(ch.fen());
  return start({turn:ch.turn()==='w'?1:2,fen:ch.fen(),visits:{[key]:1},san:'',draw:''});
}
function play(p,id) {
  if(p.win!==null||typeof id!=='string'||!/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(id))return null;
  const ch=new Chess(p.fen);
  let m;
  try { m=ch.move(coordinates(id)); } catch { return null; }
  if(token(m)!==id)return null;
  const fen=ch.fen(),key=fields(fen);
  const visits=m.piece==='p'||m.captured?{}:{...p.visits};
  visits[key]=(visits[key]||0)+1;
  const draw=ch.isStalemate()?'ステイルメイト':visits[key]>=3?'同一局面3回':
    ch.isInsufficientMaterial()?'戦力不足':ch.isDrawByFiftyMoves()?'50手ルール':'';
  const check=ch.isCheck(),win=ch.isCheckmate()?p.turn:draw?0:null;
  return step(p,{fen,san:m.san,visits,check,draw},id,win);
}
function actions(p) {
  return p.win!==null?[]:new Chess(p.fen).moves({verbose:true}).map(token);
}

// chess.js 1.0.0 is pinned. The worker uses its reversible 0x88 move list
// to avoid allocating every SAN and FEN for every search node. The public
// move() API above is the only adjudicator; always re-check a chosen move.
function boardValue(ch) {
  const board=ch._board;
  let phase=0, value=0;
  const bishops=[0,0],kings=[0,0],pawns=Array(16).fill(0),rooks=[];
  for(let q=0;q<120;q++){
    if(q&8){q+=7;continue;}
    const u=board[q];if(!u)continue;
    const side=u.color==='w'?0:1,s=side?-1:1;
    const file=q&7,rank=side?q>>4:7-(q>>4);
    const central=7-Math.abs(file-3.5)-Math.abs(rank-3.5);
    value+=s*weights[u.type];
    if(u.type==='p'){
      pawns[file+side*8]++;
      value+=s*(rank*rank*2+central*2+(rank>1&&file>=3&&file<=4?19:0));
    }else if(u.type==='k')kings[side]=q;
    else{
      phase+=weights[u.type];
      if(u.type==='n')value+=s*(central*10-29-(rank===0?16:0));
      if(u.type==='b'){value+=s*(central*5-15+(rank>0?7:0));bishops[side]++;}
      if(u.type==='q')value+=s*(central*1.5-5);
      if(u.type==='r'){rooks.push([file,side]);if(rank===6)value+=s*23;}
    }
  }
  for(const side of [0,1]){
    const s=side?-1:1,q=kings[side],home=side?0:7;
    const f=q&7,r=q>>4;
    if(bishops[side]>1)value+=s*31;
    if(phase>2600){
      if(r===home&&(f===6||f===2))value+=s*52;
      if(r!==home)value-=s*34;
      for(let x=-1;x<=1;x++){
        const pawn=board[q+x-s*16];
        if(pawn?.type==='p'&&pawn.color===(side?'b':'w'))value+=s*10;
      }
    }else value+=s*(7-Math.abs(f-3.5)-Math.abs(r-3.5))*12;
    for(let i=0;i<8;i++){
      const a=i+side*8;
      if(pawns[a]>1)value-=s*16*(pawns[a]-1);
      if(pawns[a]&&!(i&&pawns[a-1])&&!(i<7&&pawns[a+1]))value-=s*13;
    }
  }
  for(const [f,side] of rooks)if(!pawns[f+side*8])value+=(side?-1:1)*(pawns[f+8-side*8]?10:21);
  return value;
}
const measure=p=>score(p,Math.tanh(boardValue(new Chess(p.fen))/560)*90);
function think(p,{ms=330}={}) {
  const ch=new Chess(p.fen),end=performance.now()+ms;
  const limit=Symbol(),killers=[],history=new Map();
  let nodes=0,depth=0,rows=[];
  const evalSide=()=>boardValue(ch)*(ch.turn()==='w'?1:-1);
  const heat=(a,ply)=>{
    const danger=a.captured?weights[a.captured]*12-weights[a.piece]:0;
    if(danger||a.promotion)return 40000+danger+(weights[a.promotion]||0);
    const move=a.from*128+a.to;
    return killers[ply]===move?30000:(history.get(move)||0);
  };
  function visit(left,ply,alpha,beta){
    if(++nodes%32===0&&performance.now()>end)throw limit;
    const check=ch.isCheck();
    let legal=ch._moves();
    if(!legal.length)return check?-100000+ply:0;
    if(ch.isDrawByFiftyMoves()||ch.isInsufficientMaterial())return 0;
    if(left<=-4)return evalSide();
    if(left<=0&&!check){
      const v=evalSide();
      if(v>=beta)return v;
      alpha=Math.max(alpha,v);
      legal=legal.filter(a=>a.captured||a.promotion);
    }
    legal.sort((a,b)=>heat(b,ply)-heat(a,ply));
    for(const m of legal){
      ch._makeMove(m);
      let v;
      try{v=-visit(left-1,ply+1,-beta,-alpha);}finally{ch._undoMove();}
      if(v>=beta){
        if(!m.captured&&left>0){
          const id=m.from*128+m.to;
          killers[ply]=id;
          history.set(id,(history.get(id)||0)+left*left);
        }
        return v;
      }
      if(v>alpha)alpha=v;
    }
    return alpha;
  }
  const legal=ch._moves();
  for(let d=1;d<=6;d++){
    const previous=rows.map(v=>v.action);
    const order=previous.length?legal.slice().sort((a,b)=>previous.indexOf(moveId(a))-previous.indexOf(moveId(b))):legal;
    const batch=[];
    let peak=-Infinity;
    try{
      for(const m of order){
        ch._makeMove(m);
        let value;
        try {
          const repeated=(p.visits[fields(ch.fen())]||0)>=2;
          value=repeated?0:-visit(d-1,1,-Infinity,Infinity);
        }finally{ch._undoMove();}
        peak=Math.max(peak,value);
        batch.push({action:moveId(m),value});
        if(d>1&&performance.now()>end)throw limit;
      }
    }catch(e){
      if(e!==limit)throw e;
      if(!depth)rows=batch.sort((a,b)=>b.value-a.value);
      break;
    }
    depth=d;rows=batch.sort((a,b)=>b.value-a.value);
    if(peak>99000||performance.now()>end)break;
  }
  if(!rows.length&&legal.length)rows.push({action:moveId(legal[0]),value:0});
  return {rows,depth,nodes};
}
function explain(p,id){
  const ch=new Chess(p.fen),m=ch.move(coordinates(id));
  if(ch.isCheckmate())return 'キングの移動、攻撃駒の捕獲、合い駒のすべてを封じるメイトです。';
  if(m.san.startsWith('O-'))return 'キャスリングでキングを端へ逃がし、ルークを中央へ出します。';
  if(m.promotion)return '最終段に届きました。'+piece[m.promotion]+'への昇格で新しい利きが生まれます。';
  if(m.flags.includes('e'))return 'アンパッサン。相手がポーンを2マス進めた直後だけ使える手です。';
  if(m.captured)return piece[m.captured]+'を取る手。'+(ch.isCheck()?'チェックもかかり、相手の応手を絞れます。':
    ch.isAttacked(m.to,ch.turn())?'取り返された後の駒の損得も読みましょう。':'すぐに取り返されない場所です。');
  if(ch.isCheck())return 'チェックで相手に応手を迫ります。キングの逃げ先を数えてみましょう。';
  return piece[m.piece]+'を'+m.to+'へ。中央の利きと、動かした後に空く筋を確かめましょう。';
}
export function pgn(path,result) {
  const ch=new Chess(path[0].fen);
  for(const p of path.slice(1))ch.move(coordinates(p.last));
  const tag=result===0?'1/2-1/2':result===1?'1-0':result===2?'0-1':'*';
  ch.header('Event','Asobiroom DEV','White','White','Black','Black','Result',tag);
  return ch.pgn();
}
export const chess={initial,play,actions,think,measure,explain,
  label:p=>p.san||'開始局面',notation:a=>a.slice(0,2)+' → '+a.slice(2),
  file:path=>['pgn',pgn(path,path.at(-1).win)],
  method:'駒の損得、中央の利き、ポーンのつながり、キング周囲の守りを比較。'
};
