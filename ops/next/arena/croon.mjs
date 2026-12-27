import {month,drive,relay,verify,legal} from '../croon/drive.js';
export const clockMonthly=(data,score,now)=>verify(drive,month(now),data,score);

export function clockRoom({mode,seed,log,players},sender,msg){
  if(mode===drive)return msg.type==='post'&&verify(mode,seed,msg.proof,msg.score);
  if(mode!==relay||players.some(p=>p.out)||log.length>6)return false;
  const inputs=log.map(p=>p.move.t);
  if(msg.type==='post')return verify(mode,seed,{v:1,seed,mode,inputs},msg.score);
  return msg.type==='move'&&log.length%players.length===sender&&msg.move.n===log.length&&
    Object.keys(msg.move).sort().join(',')==='n,t'&&legal(mode,seed,inputs,msg.move.t);
}
