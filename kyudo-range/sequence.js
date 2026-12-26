// A field owns at most one active turn. Waiting archers cannot consult queue
// positions or the player's current phase to infer their draw.
import { prepTime } from './yatsugae.js?v=kyudo20261227';

export function actionAt(turn, time) {
  if (!turn) return { phase:'waiting', age:0, progress:0 };
  const { since, sample, direction, speed } = turn;
  const { rhythm, hold, sway } = sample;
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
  const sinceRelease = time - (turn.releasedAt ?? time);
  const elapsed = sinceRelease < .94*k.zanshin ? sinceRelease/k.zanshin : .94+(sinceRelease-.94*k.zanshin)/k.lower;
  const phase = elapsed < .22 ? 'flight' : elapsed < .94 ? 'zanshin' : elapsed < 1.68 ? 'lower' : 'done';
  const start = {flight:0,zanshin:.22,lower:.94,done:1.68}[phase];
  return { phase, kind:turn.kind, age:elapsed-start, progress:Math.min(1,(elapsed-start)/({flight:.22,zanshin:.72,lower:.74,done:1}[phase])),
    since:sinceRelease, direction, shot:turn.shot };
}
