import {illustrate} from './stage-flat.js';

// The lightweight drawing appears immediately, while the optional WebGL
// stage compiles in the background. Both respond to the same physical event.
export function stage(host,rush) {
  const canvas=host.querySelector('canvas');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const clock=window.AsobiRoom?.clock||window;
  let size={width:0,height:0},live=false,raf=0,disposeTimer,started=false,mesh,failed=false;
  let last=0,dirty=true;
  const state={rush,steps:0,fever:false,side:0,mode:'lobby',signal:null,seat:0,selected:0,filled:[],progress:0};
  function draw(now){
    raf=0;
    if(!live||document.hidden)return;
    const delay=state.signal||state.mode==='play'?1000/45:1000/24;
    const t=motion.matches?1:state.signal?Math.min(1,(now-state.signal.at)/760):1;
    if(dirty||now-last>=delay||t===1&&state.signal){
      const r=host.getBoundingClientRect();
      if(r.width>5&&r.height>5){
        const scale=Math.min(devicePixelRatio||1,1.7,Math.sqrt(820000/(r.width*r.height)));
        size={width:Math.round(r.width*scale),height:Math.round(r.height*scale)};
        const position=motion.matches&&state.signal?.ok===false?.07:t;
        if(mesh)mesh.draw(state,size,motion.matches?0:now/1000,position);
        else {
          if(canvas.width!==size.width||canvas.height!==size.height)Object.assign(canvas,size);
          illustrate(canvas,state,motion.matches?0:now/1000,position);
        }
      }
      last=now;dirty=false;
      if(state.signal&&t>=1)state.signal=null;
    }
    if(!motion.matches&&live)request();
  }
  function request(change=false){
    dirty=dirty||change;
    if(live&&!document.hidden&&!raf)raf=clock.requestAnimationFrame(()=>draw(clock.performance.now()));
  }
  function lose(){
    mesh?.dispose();mesh=null;
    canvas.hidden=false;request(true);
  }
  async function load(){
    if(started||failed||mesh||!live)return;
    started=true;
    try{
      const surface=document.createElement('canvas');
      const context=surface.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'});
      if(!context){failed=true;return;}
      const {buildStage}=await import('./stage-mesh.js');
      if(!live){context.getExtension('WEBGL_lose_context')?.loseContext();return;}
      mesh=buildStage(surface,context,rush);
      surface.addEventListener('webglcontextlost',e=>{e.preventDefault();if(mesh?.surface===surface){failed=true;lose();}},{once:true});
      host.append(surface);
      canvas.hidden=true;
      request(true);
    }catch{failed=true;lose();}
    finally{started=false;}
  }
  const observer=new ResizeObserver(()=>request(true));
  observer.observe(host);
  document.addEventListener('visibilitychange',()=>request(true));
  motion.addEventListener?.('change',()=>request(true));
  const close=()=>{
    live=false;
    clock.cancelAnimationFrame(raf);raf=0;
    clearTimeout(disposeTimer);
    disposeTimer=setTimeout(lose,3000);
  };
  window.addEventListener('pagehide',()=>{close();lose();});
  return {
    update(update){
      if(!live){clearTimeout(disposeTimer);live=true;void load();}
      Object.assign(state,update);request(true);
    },
    hit(side,ok,fever){
      const before=state.side;
      state.steps++;
      state.fever=!!fever;state.side=side;
      state.signal={at:clock.performance.now(),ok,side,before};request(true);
    },
    close
  };
}
