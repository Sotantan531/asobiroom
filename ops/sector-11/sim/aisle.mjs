// Optional guided first encounter used by balance.mjs. Compare the same
// initial approach, taking either branch of the visible paving. For these
// trials use seeds 1,4,7,... to start the local walker facing the altar.
// No destination or location of any hidden pursuer reaches that walker.
import {angle,facing} from '../../../sector-11/sim/tuning.js';

export function followAisle(sim,aspect,seed,side) {
  let paving, through=false;
  function steer(view,task) {
    if (through) return task;
    const target=view.threats[0];
    if (!paving && target && target.gap<17.35 && view.time<10 && view.y===0 &&
        Math.abs(view.x)<1.7 && view.z<=9 && view.z>3) {
      // The inlaid rose has to be in view. Remember it as it disappears
      // underfoot. Vary the decision by one 5 Hz observation each way.
      const x=2.135*side,z=3,y=.002,eye=sim.camera(aspect);
      const offset=Math.abs(angle(facing(eye,{x,z})-eye.yaw));
      const radius=Math.tan(eye.fov*Math.PI/360);
      const dip=Math.atan2(eye.y-y,Math.hypot(x-eye.x,z-eye.z));
      if (offset<Math.atan(radius*aspect) && Math.abs(eye.pitch+dip)<Math.atan(radius) &&
          !sim.blocked(eye,{x,y,z})) {
        paving={z,time:view.time,lag:[-.2,0,.2][Math.floor(seed/3)%3],turned:0};
      }
    }
    if (!paving) return task;
    if (view.time>paving.time+10 || view.x*side>11.55) {
      through=true;
      return task;
    }
    if (!paving.turned && view.z<=paving.z+.24+paving.lag*2.4) paving.turned=view.time;
    if (!paving.turned) return {heading:0,pitch:-.1,go:0,walk:1};
    return {heading:side*(target ? .51 : 1.56),pitch:0,go:side*Math.PI/2,walk:1};
  }
  return {steer,mark:()=>paving};
}
