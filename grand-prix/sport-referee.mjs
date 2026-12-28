// This entry is used only by the private room and local parity tests.
// Never attach an instance of a physics engine to a durable snapshot.
import * as archery from './kyudo-round.mjs';
import * as pool from './billiards-round.mjs';
import * as lane from './bowling-round.mjs';
import { integer, sport } from './sport-shared.mjs';

const judges={kyudo:archery,billiards:pool,bowling:lane};
const reject=()=>{ throw Error('入力を確認できません。手番の同期をお試しください。'); };
export function stroke(id,turn,index,move,elapsed){
  if(!sport(id)||!Number.isFinite(elapsed)||elapsed<0)reject();
  const rules=judges[id], previous=turn.strokes??[];
  if(!integer(index,0,rules.count-1)||index>previous.length||!rules.valid(move))reject();
  if(index<previous.length){
    if(JSON.stringify(previous[index].move)!==JSON.stringify(move))reject();
    return {stroke:previous[index],changed:false};
  }
  // Quantised draw and hold times must fit into the elapsed turn. Other
  // events have a short minimum interval; loading/reconnection time counts.
  const ms=id==='kyudo'?move[1]+move[8]:0;
  const min=(previous.at(-1)?.min??0)+ms+(index?220:0);
  if(min>elapsed+250)reject();
  const result=rules.resolve(turn.seed,index,move);
  if(!integer(result.points,0,1300))reject();
  const row={move,points:result.points,min};
  turn.strokes=[...previous,row];
  return {stroke:row,changed:true};
}
export function complete(id,turn,score){
  if(!sport(id)||!Array.isArray(turn?.strokes))return false;
  return judges[id].count===turn.strokes.length &&
    turn.strokes.reduce((n,s)=>n+s.points,0)===score;
}
export const releases=turn=>(turn.strokes||[]).map(({move,points})=>({move,points}));
