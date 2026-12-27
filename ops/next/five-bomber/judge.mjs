import {make,step,check,depart,crew,duel,league,dateSeed} from './rail.js';

export function railMonthly(proof,score,now){
  return check(make(league,dateSeed(league,now)),proof,score);
}
export function railRoom({mode,seed,log,players},sender,msg){
  const spec=make(mode,seed);
  if(mode===duel)return msg.type==='post'&&check(spec,msg.proof,msg.score);
  if(mode!==crew||players.some(p=>p.out)||log.length>15)return false;
  let state=depart(spec);
  for(const packet of log){
    state=step(state,packet.move);
    if(!state)return false;
  }
  if(msg.type==='post')return state.done&&msg.score===state.points;
  return msg.type==='move'&&sender===state.n%players.length&&Boolean(step(state,msg.move));
}
