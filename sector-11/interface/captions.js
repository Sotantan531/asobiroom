import {radius,surfaces,listenerPoint,relative,barrier,wallLoss,stoneLevel} from '../audio/hearing.js';

const bearings=['正面','右前','右','右後ろ','背後','左後ろ','左','左前'];

// Sample only an actual impact. Keep the words as heard at that instant.
// No actor identity, future movement, position or distance is displayed.
export function footfall(p,source,blocked){
  const ear=listenerPoint(p),h=.31;
  const sound=relative(ear,source,h);
  if(sound.gap>=radius||Math.hypot(source.x-p.x,source.y-p.y,source.z-p.z)>radius)return;
  const loss=barrier(ear,source,h,sound.gap,blocked)?wallLoss:1;
  const power=stoneLevel(1-sound.gap/radius)*loss*(surfaces[source.material]||surfaces.stone).contact;
  if(power<.193)return;
  const x=source.x-p.x,z=source.z-p.z;
  const side=x*ear.left+z*ear.turn,front=x*ear.turn-z*ear.left;
  const sector=(Math.round(Math.atan2(side,front)*4/Math.PI)+8)%8;
  const dy=source.y-p.y;
  const level=dy>2.15?'上方':dy< -2.15?'下方':'';
  const direction=level&&Math.hypot(side,front)<2.75?level:bearings[sector]+level;
  return {power,text:direction+'　石の足音'};
}

export function captions(el,prefs,blocked) {
  let until=0,level=0;
  function reset(){
    until=level=0;
    el.hidden=true;
    el.textContent='';
  }
  function step(p,source,time){
    if(!prefs.captions)return;
    const cue=footfall(p,source,blocked);
    if(!cue)return;
    // Two near-simultaneous steps share a single subtitle. Keep the
    // louder one and never animate the indicator towards the pursuer.
    if(time<until-.31&&cue.power<level)return;
    level=cue.power;
    until=time+.63;
    if(el.textContent!==cue.text)el.textContent=cue.text;
    el.hidden=false;
  }
  function update(s){
    if(!el.hidden&&(s.time>=until||!prefs.captions))reset();
  }
  return {step,reset,update};
}
