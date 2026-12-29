import {smooth,clamp,angle} from '../sim/tuning.js';

const fade=(t,a,b)=>smooth(clamp((t-a)/(b-a)));
const blend=(a,b,t)=>a+(b-a)*t;

export function frontispiece(t,aspect,reduce) {
  const sway=reduce?0:Math.sin(t*.072);
  return {x:.53+sway*.23,y:1.06+.028*sway,z:9.1+sway*.63,
    pitch:.06+.005*sway,yaw:aspect<1?-.056:-.237-.009*sway,fov:57+clamp(1.39-aspect)*15,room:'nave'};
}

// Non-interactive time never advances the simulation. The last shot of the
// opening and the first frame of play are at exactly the same parameters.
function opening(eye,t,limited,fx) {
  fx.open=1.-fade(t,2.43,4.12);
  fx.chain=fade(t,4.22,5.12);
  fx.moon=blend(limited?.79:.4,1,fade(t,7.23,9.72));
  if(limited)return;
  const reveal=1.-fade(t,1.75,10.4);
  eye.pitch+=.123*reveal;
  eye.z+=.84*reveal;
  eye.y-=.137*reveal;
  eye.fov-=5*reveal;
  const impact=Math.max(0,t-4.08);
  eye.pitch+=.009*Math.sin(impact*40)*Math.exp(-impact*5.8);
}

// Move the eye, never the sculpture. Walk the short arc around the face
// from the angle at which it actually caught us. Stop in front of the nose.
export function caught(eye,h,t,limited) {
  const turn=fade(t,0,limited?.28:.183);
  const close=fade(t,.079,limited?.62:.446);
  const fall=limited?0:fade(t,.58,1.22);
  const dx=eye.x-h.x,dz=eye.z-h.z;
  const heading=Math.atan2(dx,-dz);
  const yaw=heading+angle(h.yaw-heading)*close;
  const d=blend(Math.hypot(dx,dz),limited?.589:.378,close);
  eye.x=h.x+Math.sin(yaw)*d;
  eye.z=h.z-Math.cos(yaw)*d;
  eye.y=blend(eye.y,h.y+1.771,close)-fall*.14;
  eye.yaw+=angle(yaw+Math.PI-eye.yaw)*turn;
  eye.pitch=blend(eye.pitch,.012+fall*.228,turn);
  eye.roll=limited?0:Math.sign(dx||1)*(.058*close+.291*fall);
}

export function sequence(phase,s,ux) {
  let point=0;
  const events=phase==='intro'?[
    [2.43,'hinge',{x:0,y:2.32,z:31}],
    [4.12,'impact',{x:0,y:1.5,z:31}],
    [4.34,'chain',{x:0,y:2,z:31}],
    [5.29,'quiet'],
    [7.38,'stone',s.hunters[0]],
  ]:phase==='escape'?[
    [.63,'exitDoor',{x:24,y:-2,z:-2.1}],
    [3.57,'stone'],
  ]:[];
  return (eye,t,fx)=>{
    const limited=ux.prefs.reduce;
    while(point<events.length && t>=events[point][0]){
      const [,cue,p]=events[point++];
      ux.event(cue,p??null,s);
    }
    if(phase==='intro'){
      opening(eye,t,limited,fx);
      ux.cinematic(1-fade(t,.56,3.78),fade(t,8.52,9.63)*(1.-fade(t,11.93,13.12)));
      return t>=13.22;
    }
    if(phase==='caught'){
      caught(eye,s.killer,t,limited);
      ux.cinematic(fade(t,limited?.48:.71,1.19));
      return t>=1.68;
    }
    fx.slamming=fade(t,0,.63);
    ux.cinematic(fade(t,.59,1.2));
    return t>=4.93;
  };
}
