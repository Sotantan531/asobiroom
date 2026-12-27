// Apply one accepted crane input at a time. The same reducers compute the
// flight, placement and score in the browser and the DEV arena.
import {event,month,route,crew} from '../sky-stack/cities.js';
import {verify,replay,legal} from '../sky-stack/lift.js';

function proof(spec,data,score){
  return !!data&&Object.keys(data).sort().join(',')==='inputs,mode,seed,v'&&
    verify(spec,data,score);
}
export function monthlySky(data,score,now){
  return proof(event(route,month(now)),data,score);
}
export function skyRoom(next,sender,msg){
  const {seed,mode,players,log}=next;
  const spec=event(mode,seed);
  if(mode===route)return msg.type==='post'&&proof(spec,msg.proof,msg.score);
  if(mode!==crew||players.some(p=>p.out)||log.length>spec.goal)return false;
  const n=log.length;
  if(msg.type==='move'&&(
    n===spec.goal||n%players.length!==sender||msg.move.n!==n||
    Object.keys(msg.move).sort().join(',')!=='n,t'))return false;
  try{
    const run=replay(spec,log.map(p=>p.move.t));
    return msg.type==='post'?run.done&&run.score===msg.score:legal(run,msg.move.t);
  }catch{return false;}
}
