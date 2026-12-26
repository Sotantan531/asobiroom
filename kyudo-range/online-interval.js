// Shared visual timing for the referee, live view, recovery and the
// spectator buffer. Wire stamps are milliseconds. Clip times are seconds.
import { TEMPO, TSUNOMI } from './flight.js?v=kyudo20261227';
import { timingFor } from './shooting-profile.js?v=kyudo20261227';
import { prepareInterval, hookInterval, liftInterval } from './interval.js?v=kyudo20261227';

// One half breath cycle for a network entrance. Crossing a four-arrow
// boundary adds the outgoing walk as a separate, empty-handed phase.
const step=1.3;
export function fieldMove(room,turn,now){
  const line=room.lines?.[turn?.seat];
  if(!turn?.feet || turn.skipped || !line || line.stand!==turn.stand)return;
  const left=line.start-now/1000;
  if(left>turn.feet || left<=0)return;
  return left>step ? {phase:'exit',progress:2-left/step,kind:'empty'} :
    {phase:'enter',progress:1-left/step};
}
export function turnAngle(last,person){
  if(last.verdict.fault)return 0;
  return Math.PI*TSUNOMI[person.tsunomi].turn*(.8+.4*person.torque)*
    (.18+.82*last.verdict.charge/100)*(last.early?.16:1);
}
export const handoff = t => t.plan && t.continuing ? 0 : TEMPO.prep;
const cadence = (room,field,lane,row) => ({
  field,lane,timing:timingFor(room.players[field].roster[lane],row),
  manager:room.options.progress==='independent' && room.players[field].controls?.every(id=>id===-1),
});

export function readyPlan(room,field,lane,row) {
  const line=room.lines?.[field];
  if(!line || line.stand!==Math.floor(row/4)+1 || row>=room.round.arrows)return;
  const start=row%4 ? line.lower[lane] : line.start;
  if(start==null)return;
  return prepareInterval({...cadence(room,field,lane,row),start,row,goal:room.round.arrows,
    priorTurn:row%4?line.turns?.[lane]:undefined});
}

// Project at most two neighbours from an observed lift. A CPU-only
// line has a known kai timestamp. Never predict a human's release.
export function nextPlan(room,turn,lane) {
  if(!turn?.next || turn.began==null)return;
  const field=turn.seat;
  const o=cadence(room,field,turn.next.lane,turn.next.arrow-1);
  if(lane!==turn.next.lane && (!o.manager || lane!==turn.following?.lane))return;
  const p=readyPlan(room,field,o.lane,turn.next.arrow-1);
  if(!p)return;
  const prior={raise:turn.began/1000};
  if(o.manager)prior.kai=prior.raise+TEMPO.uchi+TEMPO.hiki;
  hookInterval(p,prior,o);
  if(o.manager){
    liftInterval(p,prior,o);
    // The referee uses a common gesture kernel for online draws.
    p.draw=p.raise+TEMPO.uchi;
    p.kai=p.draw+TEMPO.hiki;
  }
  if(lane===o.lane)return p;
  const row=turn.following.arrow-1;
  const following=readyPlan(room,field,lane,row);
  if(following)hookInterval(following,p,cadence(room,field,lane,row));
  return following;
}

// Called once by the referee on a team turn change. The only mutable
// state per position is the last time that archer finished lowering.
export function setLine(room,t,together,prior){
  const {seat,lane,gender,stand,arrow,at}=t;
  const group=together?'all':gender;
  const lines=room.lines??=[null,null];
  const line=lines[seat];
  if(!line || line.group!==group || line.stand!==stand){
    const feet=t.kind==='regular' && !t.skipped ? (line?2:1)*step : 0;
    lines[seat]={group,stand,start:at/1000+feet,lower:[],turns:[]};
    t.feet=feet;
  }else if(prior?.no===t.no && prior.kind===t.kind && prior.lane!==lane)t.continuing=true;
  const plan=t.continuing && nextPlan(room,prior,lane) || readyPlan(room,seat,lane,arrow-1);
  if(!plan)return; // Older in-flight rooms may not have a lower stamp.
  if(plan.hook==null){
    hookInterval(plan,null,cadence(room,seat,lane,arrow-1));
    if(plan.hook<at/1000){
      plan.breath+=at/1000-plan.hook;
      plan.hook=at/1000;
    }
  }
  t.plan=plan;
  t.readyAt=at+handoff(t)*1000;
}
