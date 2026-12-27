// Route the original dry footstep samples and the last-pillar warning through
// the same moving ears. Their recorded dynamics already convey distance.
import { STAGE_DISTANCES } from '../../sector-02/rules.js?v=20261220';
const facing=new WeakMap();
export function face(ctx,side) {
  if(facing.get(ctx)===side)return;
  const listener=ctx.listener;
  if(!listener)return;
  if(listener.forwardX) {
    listener.forwardX.setTargetAtTime(side,ctx.currentTime,.026);
    listener.forwardZ.setTargetAtTime(side?0:-1,ctx.currentTime,.026);
  } else listener.setOrientation?.(side,0,side?0:-1,0,1,0);
  facing.set(ctx,side);
}
export function position(ctx,{stage,side}) {
  if(!ctx.createPanner)return null;
  try {
    const point=ctx.createPanner();
    point.panningModel='HRTF';
    point.refDistance=3;
    point.rolloffFactor=.044;
    const x=STAGE_DISTANCES[stage-1]*side;
    if(point.positionX) {
      point.positionX.value=x;
      point.positionY.value=-1.55;
      point.positionZ.value=-.19;
    } else point.setPosition(x,-1.55,-.19);
    return point;
  } catch {
    return null;
  }
}
