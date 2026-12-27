// Inputs are move coordinates only. The server computes legality, random
// outcomes, the side to play and the win. Nothing here accepts client scores.
import * as reversi from 'dev:reversi';
import * as shogi from 'dev:shogi';
import * as cannon from 'dev:cannon';
import {backgammon} from '../table-labs/backgammon.js';
import {tower} from '../table-labs/tower.js';
import {first} from './first.js';
import {decide} from '../table-labs/tower-kernel.js';
import {checkers} from '../table-labs/checkers.js';
import {diamond} from '../table-labs/diamond.js';
import {marble} from '../table-labs/marble.js';
import {kingdom} from '../table-labs/kingdom.js';
import {gravity} from '../table-labs/gravity.js';
import {labyrinth} from '../table-labs/labyrinth.js';
import {lineGame} from '../table-labs/lines.js';
import {chess} from '../table-labs/chess.js';
import {go} from '../table-labs/go.js';

const table={chess,backgammon,go,checkers,'diamond-game':diamond,'marble-push':marble,
  'kingdom-wars':kingdom,'gravity-balance':gravity,'labyrinth-duel':labyrinth,'balance-tower':tower};
for(const id of ['gomoku','connect-four','cube-four'])table[id]=lineGame(id);

const glyph=i=>String(9-i%9)+'abcdefghi'[Math.floor(i/9)];
const usi=m=>(m.drop?m.drop+'*':glyph(m.from))+glyph(m.to)+(m.promote?'+':'');
const seat=d=>d===1?1:2;
function forwardShogi(p,q){
  if(typeof q!=='string'||!/^(?:[1-9][a-i]|[RBGSNLP]\*)[1-9][a-i]\+?$/.test(q))return null;
  const move=shogi.legal(p.st).find(m=>usi(m)===q);
  if(!move)return null;
  const st=shogi.apply(p.st,move),check=shogi.inCheck(st.b,st.turn),mover=p.st.turn;
  // Preserve the game's perpetual-check loss rule. Only the signatures,
  // movers and check flags are retained, never an unbounded board history.
  const key=shogi.signature(st),past=[...p.past,{key,check,mover}];
  let win=null;
  if(!shogi.legal(st).length)win=p.turn;
  else{
    let hits=0;
    for(let i=past.length-1;i>=0;i--){
      if(past[i].key!==key||++hits<4)continue;
      win=0;
      for(const side of [1,-1]){
        const turns=past.slice(i+1).filter(row=>row.mover===side);
        if(turns.length&&turns.every(row=>row.check)){win=seat(-side);break;}
      }
      break;
    }
  }
  return {st,past,turn:seat(st.turn),win,last:q,ply:p.ply+1};
}
function forwardReversi(p,i) {
  if(!Number.isInteger(i)||i<0||i>63)return null;
  const side=p.turn===1?1:-1;
  const f=reversi.flips(p.b,i,side);
  if(!f.length)return null;
  const b=reversi.move(p.b,{i,f},side);
  const next=reversi.legal(b,-side).length?-side:reversi.legal(b,side).length?side:0;
  const [black,white]=reversi.counts(b);
  const win=next?null:black===white?0:black>white?1:2;
  return {b,win,last:i,turn:next?seat(next):p.turn,ply:p.ply+1};
}

export function initial(game,opts) {
  if(game==='reversi')return {b:reversi.initial(),win:null,turn:1,ply:0};
  if(game==='shogi'){
    const st=shogi.initial();
    return {st,past:[{key:shogi.signature(st),check:false,mover:0}],turn:1,ply:0,win:null};
  }
  return table[game].initial(opts);
}
export function draw(n) {
  const bound=Math.floor(2**32/n)*n;
  const slot=new Uint32Array(1);
  do{crypto.getRandomValues(slot);}while(slot[0]>=bound);
  return slot[0]%n;
}
export function play(game,p,q) {
  if(!p||p.win!==null)return null;
  if(game==='reversi')return forwardReversi(p,q);
  if(game==='shogi')return forwardShogi(p,q);
  if(game==='balance-tower'){
    if(!Number.isInteger(q)||!tower.allowed(p,q))return null;
    const outcome=p.ply===0?first[q]:decide(cannon,p,q);
    if(!outcome)return null;
    return {...tower.play(p,outcome.action),frame:outcome.frame};
  }
  if(game==='backgammon'&&!p.dice.length){
    if(q!=='roll')return null;
    q=[0,1+draw(6),1+draw(6)];
  }
  if(!(Number.isInteger(q)||typeof q==='string'||Array.isArray(q)&&q.length<=4&&q.every(Number.isInteger)))return null;
  return table[game].play(p,q);
}
export const maxActions=game=>game==='balance-tower'?200:game==='shogi'?768:game==='reversi'?60:1200;
