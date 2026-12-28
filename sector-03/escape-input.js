export function controls({active,game,prefs,pause,map,signal}){
  const $=id=>document.getElementById(id);
  const keys=new Set();
  let gesture=null,thumb=null,sprint=null,sx=0,sy=0;
  const stick=$('stick'),look=$('world'),run=$('run');
  const bind=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const options={forward:0,strafe:0,turn:0,run:false};
  function poll() {
    options.forward=axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown')+sy;
    options.strafe=axis('KeyD','KeyA')+sx;
    options.turn=axis('ArrowRight','ArrowLeft')*prefs.sensitivity;
    options.run=sprint!==null||keys.has('ShiftLeft')||keys.has('ShiftRight');
    return options;
  }
  const actions={
    Escape:pause,KeyM:map,
  };
  const valid=new Set([...Object.keys(actions),'KeyW','KeyS','KeyD','KeyA','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
  bind(window,'keydown',e=>{
    if(!valid.has(e.code)||e.altKey||e.ctrlKey||e.metaKey||!active())return;
    if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return;
    e.preventDefault();
    if(e.repeat||keys.has(e.code))return;
    keys.add(e.code);actions[e.code]?.();
  });
  bind(window,'keyup',e=>keys.delete(e.code));
  function release(id) {
    if(gesture?.id===id)gesture=null;
    if(id===thumb){
      sx=sy=0;thumb=null;stick.firstElementChild.style.transform='';
    }
    if(id===sprint){sprint=null;run.classList.remove('down');}
  }
  function reset() {
    keys.clear();
    for(const [target,id] of [[look,gesture?.id],[stick,thumb],[run,sprint]]) {
      if(id==null)continue;
      if(target.hasPointerCapture(id))target.releasePointerCapture(id);
      release(id);
    }
  }
  for(const el of [look,stick,run]){
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])bind(el,ev,e=>release(e.pointerId));
    bind(el,'contextmenu',e=>e.preventDefault());
  }
  function walk(e){
    const rect=stick.getBoundingClientRect();
    const dx=e.clientX-rect.x-rect.width*.5,dy=e.clientY-rect.y-rect.height*.5;
    const r=rect.width*.33,d=Math.max(Math.hypot(dx,dy),r);
    sx=dx/d;sy=-dy/d;
    stick.firstElementChild.style.transform='translate('+sx*r+'px,'+(-sy*r)+'px)';
  }
  bind(stick,'pointerdown',e=>{
    if(!active()||thumb!==null)return;
    e.preventDefault();thumb=e.pointerId;stick.setPointerCapture(thumb);walk(e);
  });
  bind(stick,'pointermove',e=>{if(active()&&thumb===e.pointerId)walk(e);});
  bind(run,'pointerdown',e=>{
    if(!active()||sprint!==null)return;
    e.preventDefault();sprint=e.pointerId;run.setPointerCapture(sprint);run.classList.add('down');
    if(!gesture)gesture={id:sprint,x:e.clientX,y:e.clientY};
  });
  bind(look,'pointerdown',e=>{
    if(!active()||document.pointerLockElement||gesture||e.button!==0)return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
    look.setPointerCapture(e.pointerId);look.focus({preventScroll:true});
  });
  for(const surface of [run,look])bind(surface,'pointermove',e=>{
    if(!active()||e.pointerId!==gesture?.id)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    const scale=(e.pointerType==='mouse'?.007:6.4/Math.min(690,look.clientWidth))*prefs.sensitivity;
    game.look(dx*scale,-dy*scale*.61);
    gesture.x=e.clientX;gesture.y=e.clientY;
  });
  for(const [name,action] of [['pause',pause],['directory',map]]){
    bind($(name),'click',()=>{if(active())action();});
  }
  bind(window,'resize',reset);
  bind(document,'asobi:pause',reset);
  bind(document,'asobi:menuopen',reset);
  return {poll,reset};
}
