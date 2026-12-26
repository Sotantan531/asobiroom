// A field owns at most one active turn. Waiting archers cannot consult queue
// positions or the player's current phase to infer their draw.
import { prepTime } from './yatsugae.js?v=kyudo20261227';

export function actionAt(turn, time) {
  if (!turn) return { phase:'waiting', age:0, progress:0 };
  const { since, sample, direction, speed } = turn;
  const { rhythm, hold, sway } = sample;
  let t = (time-since) * speed;
  const phases = [['prep',prepTime(turn.kind)*rhythm],['breathe',.45*rhythm],['uchi',1.12*rhythm],['hiki',2.04*rhythm],['kai',hold]];
  for(const [phase,duration] of phases){
    if(t<duration) {
      const progress=Math.max(t/duration,0);
      const amplitude = phase==='kai' ? sway*Math.sin(Math.PI*progress) : 0;
      return {phase,kind:turn.kind,age:t,progress,direction,tension:sample.tension,sway:{x:amplitude*Math.sin(time*7),y:amplitude*Math.sin(time*6.1)}};
    }
    t-=duration;
  }
  const elapsed = time - (turn.releasedAt ?? time);
  const phase = elapsed < .22 ? 'flight' : elapsed < .94 ? 'zanshin' : elapsed < 1.68 ? 'lower' : 'done';
  const start = {flight:0,zanshin:.22,lower:.94,done:1.68}[phase];
  return { phase, kind:turn.kind, age:elapsed-start, progress:Math.min(1,(elapsed-start)/({flight:.22,zanshin:.72,lower:.74,done:1}[phase])),
    since:elapsed, direction };
}
