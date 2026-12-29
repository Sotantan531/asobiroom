// Appended to a second, local-only bundle. The production entry point
// does not expose a test object. Replays use the real collision, AI,
// event, save, audio, camera and inventory code. Only the clock is driven.
const verifies=(a,b,path='')=>{
  if(Array.isArray(b)||typeof b==='object'&&b!==null){
    for(const [k,v] of Object.entries(b))verifies(a[k],v,path+'.'+k);
  }else if(a!==b&&!(typeof b==='number'&&typeof a==='number'&&Math.abs(a-b)<2e-7)){
    throw Error('Replay diverged at '+path+' got '+a+', expected '+b);
  }
};
let checked=0;
const evidence=()=>{
  const s=sim.state,{x,y,z,yaw,pitch,room}=s.player;
  return {
    tick:s.tick,x,y,z,yaw,pitch,room,found:s.found,
    key:s.key,gear:s.gear,lever:s.lever,altar:s.altar,turns:s.turns,escape:s.escape,
    hunters:s.hunters.map(h=>[h.x,h.y,h.z,h.yaw,h.pose,h.expression,h.frozen]),
  };
};
const renderAt=(eye,s,fx,t)=>{
  const a=now();
  view.render(s,eye,t,fx);
  const b=now();
  const r=view.renderer.info;
  return {eye,submitMs:b-a,triangles:r.render.triangles,calls:r.render.calls,geometry:r.memory.geometries};
};
window.studies={
  set(input){
    if(phase!=='menu'||Math.abs(input.aspect-size.aspect)>1e-6)throw Error('Wrong aspect or phase');
    replay=input;
  },
  front(){
    if(phase!=='menu')throw Error('Not on the title screen');
    const fx={brightness:ux.prefs.brightness,reduce:ux.prefs.reduce};
    const eye=frontispiece(elapsed,size.aspect,fx.reduce);
    return renderAt({...eye,aspect:size.aspect},sim.state,fx,elapsed);
  },
  advance(tick,paint=true){
    const s=sim.state;
    if(phase!=='play'||tick>replay.frames.length||tick<s.tick)throw Error('Invalid replay time '+phase+'/'+tick);
    for(let i=s.tick;i<tick;i++){
      const [dx,dy,commands,x,y,use,direct]=replay.frames[i];
      if(dx!==null)sim.look(dx,dy);
      for(const kind of commands)sim.act(kind);
      sim.step({x,y,use,direct},replay.aspect);
      ux.trace(s);
      if(s.tick!==i+1)throw Error('Early end at '+s.tick);
      const ck=replay.checkpoints[checked];
      if(ck&&ck.tick===s.tick){verifies(evidence(),ck,'at tick '+s.tick);checked++;}
      if(s.outcome){
        if(s.outcome!==replay.outcome||s.tick!==replay.frames.length)throw Error('Unexpected outcome');
        switchTo(s.outcome);break;
      }
    }
    const eye=sim.camera(size.aspect);
    eye.aspect=size.aspect;
    if(phase==='play')ux.update(s);
    const shot=paint?renderAt(eye,s,{brightness:ux.prefs.brightness},s.time):null;
    return {time:s.time,outcome:s.outcome,checked,exploration:s.exploration,notes:s.records.size,...evidence(),shot};
  },
  film(t){
    if(!cut)throw Error('Not in cutscene');
    const s=sim.state;
    const eye=sim.camera(size.aspect);
    eye.aspect=size.aspect;
    const fx={brightness:ux.prefs.brightness,reduce:ux.prefs.reduce};
    const done=cut(eye,t,fx);
    renderAt(eye,s,fx,s.time+t);
    if(done)switchTo(phase==='intro'?'play':'end');
    return phase;
  }
};
