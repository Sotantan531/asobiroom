// Score/physics and choreography have different lifetimes. A field owns
// just one release ticket. Every member owns a preparation and the tail
// of their own last release, available to live rendering and tape seeks.
import { intervalMotion, prepTime } from './interval.js?v=kyudo20261229';

export function recover(plan,release,k,turn) {
  plan.release=release;
  plan.lower=release+.94*k.zanshin;
  plan.end=plan.lower+.74*k.lower;
  if(Number.isFinite(turn))plan.turn=turn;
}
export function tailAt(plan,time,direction,shot){
  const {row,goal,kind,release,lower,end,turn}=plan;
  const since=time-release;
  if(time>=end)return {phase:'done',row:row+1,goal,kind:'empty'};
  const phase=time>=lower?'lower':since<.22?'flight':'zanshin';
  return {row,goal,kind,phase,turn,since,direction,shot,
    progress:phase==='lower'?(time-lower)/(end-lower):0};
}

export function actionAt(turn, time) {
  if (!turn) return { phase:'waiting', age:0, progress:0 };
  const { since, sample, direction, speed, plan } = turn;
  const { rhythm, hold, sway } = sample;
  if(plan) {
    if(plan.release!=null && time>=plan.release)return tailAt(plan,time,direction,turn.shot);
    const m=intervalMotion(plan,time);
    if(m.phase==='kai') {
      // Reaching kai on a neighbouring lane never authorises its release.
      if(time>=plan.launch)return {...m,phase:'flight',since:0,direction,shot:turn.shot};
      const progress=Math.min(1,m.age/Math.max(.001,plan.launch-plan.kai));
      const amp=sway*Math.sin(Math.PI*progress);
      m.sway={x:amp*Math.sin(time*7),y:amp*Math.sin(time*6.1)};
    }
    return {...m,direction,tension:sample.tension};
  }
  // Saved matches from before concurrent preparation store one clip
  // per release. Keep the old duration calculation for those recordings.
  const k=turn.timing || {prep:1,uchi:1,hiki:1,kai:1,zanshin:1,lower:1};
  let t = (time-since) * speed;
  const phases = [['prep',prepTime(turn.kind)*rhythm*k.prep],['breathe',.45*rhythm],['uchi',1.12*rhythm*k.uchi],['hiki',2.04*rhythm*k.hiki],['kai',hold*k.kai]];
  for(const [phase,duration] of phases){
    if(t<duration) {
      const progress=Math.max(t/duration,0);
      const amplitude = phase==='kai' ? sway*Math.sin(Math.PI*progress) : 0;
      return {phase,kind:turn.kind,age:t,progress,direction,tension:sample.tension,sway:{x:amplitude*Math.sin(time*7),y:amplitude*Math.sin(time*6.1)}};
    }
    t-=duration;
  }
  const old={kind:turn.kind,row:turn.row,goal:turn.goal};
  recover(old,turn.releasedAt??time,k);
  return tailAt(old,time,direction,turn.shot);
}
