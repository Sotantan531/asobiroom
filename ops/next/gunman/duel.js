import {sequence,natural} from '../core/vault.js';

// Use the same signal script on both clients. A result is always measured
// against the locally painted signal, never against a server arrival time.
export const deadline=3200;
export function cadence(seed,round,level=1){
  const roll=sequence((seed^Math.imul(round+1,0x99e3779b))>>>0);
  const n=level>=4&&roll()>.37?2:level&&(roll()<.28+level*.12||round%3===1)?1:0;
  const delay=1420+Math.floor(roll()*1920)+n*480;
  return {delay,feints:Array.from({length:n},(_,i)=>({
    at:Math.floor((i+.69+roll()*.35)*delay/(n+1)),
    duration:285+Math.floor(roll()*105),
    bird:roll()>.5
  }))};
}
export function winner(a,b){
  if(a<=0&&b<=0)return -1;
  if(a<=0)return 1;
  if(b<=0)return 0;
  return a===b?-1:a<b?0:1;
}
const empty=()=>({ready:[false,false],ms:[null,null]});
export function tally(log){
  const rev={wins:[0,0],done:false,rounds:[],...empty()};
  for(const {move:m,index:i} of log){
    if(!m||rev.done||!natural(i,1)||m.round!==rev.rounds.length||Object.keys(m).length!==2)return null;
    if(m.ms===0){
      if(rev.ready[i])return null;
      rev.ready[i]=true;
    }else{
      if(!rev.ready.every(Boolean)||rev.ms[i]!==null||
        !(m.ms===-1||m.ms===-2||(natural(m.ms,deadline)&&m.ms>=100)))return null;
      rev.ms[i]=m.ms;
      if(rev.ms.every(Boolean)){
        const w=winner(...rev.ms);
        if(w!==-1)rev.wins[w]++;
        rev.rounds.push({ms:rev.ms,w});
        rev.done=rev.wins.includes(2)||rev.rounds.length===9;
        Object.assign(rev,empty());
      }
    }
  }
  return rev;
}
export function verify(state,index,msg,now) {
  const rev=tally(state.log);
  if(msg.type==='post')return rev?.done&&msg.score===rev.wins[index];
  const m=msg.move;
  if(!rev||!tally([...state.log,{index,move:m}]))return false;
  if(m.ms===0){
    if(rev.ready[1-index])state.cued=now;
    return true;
  }
  // Reject a reported hit before the planned start. Private friendly
  // matches still use self-reported reaction times, not official scores.
  return m.ms<0 || (Number.isFinite(state.cued)&&
    now-state.cued+35>=cadence(state.seed,m.round,2).delay+m.ms);
}
// A fast player's timing is invisible to the other until both are in.
// Rejoins receive the same redacted stream without reconstructing fake moves.
export function streamFor(log,index){
  const last=log.at(-1);
  if(!last?.move.ms||last.index===index)return log;
  return log.at(-2)?.move.ms?log:log.slice(0,-1);
}
export function relay(room,packet,send){
  const prev=room.state.log.at(-2);
  for(const client of room.sockets()){
    const i=client.deserializeAttachment().index;
    if(packet.move.ms&&prev?.move.ms){
      if(i!==prev.index)send(client,prev);
    }else if(packet.move.ms&&packet.index!==i)continue;
    send(client,packet);
  }
}
