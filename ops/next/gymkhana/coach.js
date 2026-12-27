import {clamp} from './port.js';
import {command} from './physics.js';

// Look ahead along a smooth arc through the centre of each pair of gates.
// Used in the unscored school and offline QA, never as a race entry.
export function line(spec,z){
  const g=spec.gates;
  let a=0,from=7;
  for(const gate of g){
    if(z<gate.z){
      const u=clamp((z-from)/(gate.z-from),0,1);
      return a+(gate.x-a)*u*u*(3-2*u);
    }
    a=gate.x;from=gate.z;
  }
  return g.at(-1).x;
}
export function coach(s){
  const z=s.z+12;
  const x=line(s.spec,z);
  const desired=Math.atan2(x-(s.x+.18*s.vx),10);
  const err=desired-s.heading-.24*s.yaw;
  return command(clamp((err*3.4)/1.02,-1,1));
}
