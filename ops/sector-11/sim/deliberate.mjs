// Complement the exact-route trials with explicit look-to-confirm controls.
// Still has a route to every candidate. Never interpret as a human test.
import {HZ,angle,distance,facing,horizontal} from '../../../sector-11/sim/tuning.js';

export function deliberate(sim,aspect) {
  const s=sim.state;
  let last,pressed=-Infinity,fixated=0;
  const checked=new Set();
  function consider(use) {
    const eye=sim.camera(aspect);
    const aligned=use && Math.abs(angle(facing(eye,use)-s.player.yaw))<.221 &&
      Math.abs(Math.atan2(use.y-eye.y,horizontal(eye,use))-s.player.pitch)<.219;
    // An empty plinth still has to be faced from within interaction range.
    // Doors can be used on the move once the handle prompt is stable.
    const aiming=use && (use.type==='stand'?aligned:s.focus?.id===use.id&&s.focus.available);
    if(aiming&&last===use.id)fixated++;
    else fixated=aiming?1:0;
    last=use?.id;
    if(fixated<Math.ceil(HZ*(use?.type==='stand'?.3:.2)))return false;
    if(use.type==='stand')checked.add(use.id);
    if(s.focus?.id!==use.id||!s.focus.available||s.tick-pressed<HZ*.25)return false;
    pressed=s.tick;
    return true;
  }
  function dash(threat) {
    // Keep the sprint for an actual sighting, a nearby footfall or the
    // escape. No use of future turns or positions of unseen hunters.
    return s.escape || !!threat && distance(s.player,threat)<6.11;
  }
  return {consider,dash,checked};
}
