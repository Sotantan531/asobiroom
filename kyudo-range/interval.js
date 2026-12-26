// Seconds on the game's clock. These constants also run on the room
// referee, so there is intentionally no renderer dependency.
import { TEMPO } from './flight.js?v=kyudo20261227';

export const YUGAMAE = 7.05;
export function arrowKind(row, goal) {
  if (row >= goal) return 'empty';
  if (row % 2) return 'otoya';
  return row + 1 < goal ? 'haya' : 'single';
}
export const prepTime = kind => TEMPO.prep + 1.3 * (kind === 'haya' ? 14 : 12);
export const readyAt = kind => prepTime(kind) - YUGAMAE;

// Personal movement clock, separate from the authority to shoot. An
// archer can nock before a turn exists, but needs two explicit cues to
// hook and lift. A preview never consumes a ticket or samples a shot.
const unit = x => Math.max(0,Math.min(1,x));
const variation = (lane,field,row) => .5+.5*Math.sin(4.23*lane+2.46*field+5.84*row+1.45);
export function prepareInterval({lane,field,row,goal,start,speed=1,timing,priorTurn}) {
  const kind=arrowKind(row,goal), v=variation(lane,field,row);
  const at=start+(row%4 ? 0 : .24*v/speed);
  const ready=at+readyAt(kind)*(timing?.prep??1)*(.98+.04*v)/speed;
  return {row,goal,kind,at,ready,priorTurn};
}

export function hookInterval(plan, prior, {lane,field,speed=1,timing,manager=false}) {
  if (plan.hook != null || prior && prior.raise == null) return;
  const delay=(.06+.17*variation(lane,field,plan.row))/speed;
  plan.hook=prior ? Math.max(plan.ready,prior.raise+delay) : plan.ready;
  // Fit the same contact path to the available time between the two
  // signals. If the archer is late, allow time to finish taking the string.
  const full=YUGAMAE*(timing?.prep??1)/speed;
  const window=prior && prior.kai!=null ? prior.kai-prior.raise : TEMPO.uchi+TEMPO.hiki;
  const span=prior ? Math.min(full,Math.max(full*.53,window*(manager?.93:1.06))) : full;
  plan.breath=plan.hook+span;
}

export function liftInterval(plan,prior,{lane,field,speed=1,timing,manager=false,rhythm=1,notBefore=0}) {
  if (plan.raise!=null || plan.breath==null) return;
  const when=manager ? prior?.kai : prior?.release;
  if (prior && when==null) return;
  const gap=(.1+.18*variation(lane,field,plan.row+1))/speed;
  plan.raise=Math.max(plan.breath+(prior?.05:.45)/speed, prior ? when+gap : notBefore+gap);
  const rate=rhythm*(manager?1.36:1)/speed;
  plan.draw=plan.raise+TEMPO.uchi*rate*timing.uchi;
  plan.kai=plan.draw+TEMPO.hiki*rate*timing.hiki;
}

// The age passed to the rig is in the original clip's seconds, never
// the wall time since a team-mate took a turn. The plateau between
// ready and hook is exactly the nocked, right hand at hip posture.
export function prepAge(plan,now) {
  const {kind,at,ready,hook,breath}=plan;
  const nock=readyAt(kind);
  if (now<ready) return nock*unit((now-at)/Math.max(.001,ready-at));
  if (hook==null || now<=hook) return nock;
  return nock+YUGAMAE*unit((now-hook)/Math.max(.001,breath-hook));
}
export function intervalMotion(plan,now) {
  const {row,goal,kind,priorTurn,at,breath,raise,draw,kai}=plan;
  const common={row,goal,kind,priorTurn};
  if (now<at) return {...common,phase:'waiting'};
  if (breath==null || now<breath) {
    const age=prepAge(plan,now);
    return {...common,phase:'prep',age,progress:age/prepTime(kind)};
  }
  if (raise==null || now<raise) return {...common,phase:'breathe',age:now-breath};
  if (now<draw) return {...common,phase:'uchi',progress:unit((now-raise)/Math.max(.001,draw-raise))};
  if (now<kai) return {...common,phase:'hiki',progress:unit((now-draw)/Math.max(.001,kai-draw))};
  return {...common,phase:'kai',age:Math.max(0,now-kai)};
}
