import {illustrate} from './flat.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function water(host,onQuality){
  const fallback=host.querySelector('canvas');
  const clock=window.AsobiRoom?.clock||window;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const budget=(navigator.deviceMemory||8)<=3||navigator.connection?.saveData;
  let active=false,dirty=true,frameId=0,last=-1,loading=false,gl,failed=false,stage,mode='auto';
  let pointer=null,age=0,transition=1,scale=budget?1:1.55;
  let view={zone:0,kind:'menu',pan:0,focus:0,angle:-.28,ship:0,transition:1};
  let points=[],size={width:1,height:1},pending=0,changed=false;
  let start=0,frames=0,locked=false;
  const current=()=>gl?.canvas||fallback;
  function request(update=false){
    dirty=dirty||update;
    if(!frameId&&active&&!document.hidden)frameId=clock.requestAnimationFrame(()=>draw(clock.performance.now()));
  }
  function stop(){
    clock.cancelAnimationFrame(frameId);frameId=0;
  }
  function release(){
    stage?.release();stage=null;
    if(gl){
      const prior=gl;gl=null;
      prior.canvas.remove();
      prior.renderer.dispose();
      if(!prior.context.isContextLost())prior.renderer.forceContextLoss();
    }
    fallback.hidden=false;changed=true;
  }
  function drop(){
    failed=true;release();request(true);onQuality('2D');
  }
  async function load(){
    if(gl||loading||failed||!active||mode==='flat'||locked)return;
    let context;
    try{
      loading=true;
      const canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      context=canvas.getContext('webgl2',{antialias:!budget,alpha:false,powerPreference:'low-power'});
      if(!context){drop();return;}
      const [T,{habitat}]=await Promise.all([import('../vendor/three-0.160.1.js'),import('./habitat.js')]);
      if(!active||mode==='flat')return;
      const renderer=new T.WebGLRenderer({canvas,context});
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        if(gl?.canvas===canvas)drop();
      },{once:true});
      gl={renderer,context,canvas,habitat};
      changed=true;host.appendChild(canvas);
      canvas.hidden=true;
      request(true);
    }catch{drop();}
    finally{
      if(context&&context!==gl?.context)context.getExtension('WEBGL_lose_context')?.loseContext();
      loading=false;
    }
  }
  function render(){
    const rect=host.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(w<=4||h<=4)return;
    const d=Math.min(devicePixelRatio||1,scale,Math.sqrt((budget?520000:920000)/(w*h)));
    size.width=Math.round(w*d);size.height=Math.round(h*d);
    if(gl){
      try{
        if(changed||!stage){
          stage?.release();stage=null;
          stage=gl.habitat(gl.renderer,view,!!budget||mode==='eco');
          changed=false;frames=0;
        }
        points=stage.frame(view,age,size);
        if(gl.canvas.hidden){
          fallback.hidden=true;gl.canvas.hidden=false;
          onQuality(mode==='eco'?'3D 省電力':'3D');
        }
      }catch{drop();}
    }
    if(!gl)points=illustrate(fallback,view,age,size);
  }
  function draw(now){
    frameId=0;
    if(!active||document.hidden)return;
    const delay=1000/(mode==='eco'?24:view.kind==='photo'||pointer?60:30);
    const delta=last<0?0:Math.max(0,now-last);
    if(dirty||delta>=delay-1.6||last<0){
      const advance=!motion.matches&&!locked;
      if(advance)age+=Math.min(.095,delta/1000);
      transition=advance?Math.min(1,transition+Math.min(.16,delta/850)):1;
      view.transition=transition;
      render();
      if(!frames)start=now;
      if(gl&&++frames>26&&now>start){
        const fps=1000*(frames-1)/(now-start);
        if(fps<19)scale=Math.max(.68,scale*.86);
        else if(fps>28&&!budget&&mode!=='eco')scale=Math.min(1.65,scale+.085);
        frames=0;
      }
      dirty=false;last=now;
    }
    if(!motion.matches&&!locked)request();
  }
  const observer=new ResizeObserver(()=>request(true));
  observer.observe(host);
  document.addEventListener('visibilitychange',()=>{
    last=-1;frames=0;
    if(document.hidden)stop();else request(true);
  });
  motion.addEventListener?.('change',()=>request(true));
  const close=()=>{
    active=false;pointer=null;last=-1;frames=0;locked=false;stop();
    globalThis.clearTimeout(pending);
    pending=globalThis.setTimeout(release,2000);
  };
  window.addEventListener('pagehide',()=>{stop();release();});
  window.addEventListener('pageshow',()=>{if(active){request(true);void load();}});
  function update(next){
    if(!active){
      clearTimeout(pending);
      active=true;request(true);
    }
    const voyage=view.zone!==next.zone;
    if(view.ship!==next.ship||voyage)changed=true;
    if(voyage&&next.kind==='play')transition=0;
    else if(next.kind!=='play')transition=1;
    if(view.kind!==next.kind||view.focus!==next.focus)next.angle=-.28;
    Object.assign(view,next);locked=false;
    request(true);void load();
  }
  return {
    update,close,
    quality(next){
      if(next===mode)return;
      mode=next;scale=mode==='eco'?1:budget?1:1.55;
      changed=true;
      if(mode==='flat'){release();onQuality('2D');}
      else {
        failed=false;
        if(gl)onQuality(mode==='eco'?'3D 省電力':'3D');
        else void load();
      }
      request(true);
    },
    rotate(delta){view.angle+=delta;request(true);},
    target(i){return points[i];},
    expose(x,y){
      if(!active||view.kind!=='photo'||locked)return;
      // Re-render the last displayed pose in this turn. WebGL's drawing
      // buffer is discardable between frames. Never request a persistent one.
      render();
      const r=host.getBoundingClientRect();
      const metric=(v,i)=>({i,miss:Math.hypot(r.width*(x-v.x),r.height*(y-v.y))/
        Math.min(r.width*.62,r.height)});
      const nearest=points.map(metric).sort((a,b)=>a.miss-b.miss)[0];
      if(!nearest||nearest.miss>.245)return;
      const grade=nearest.miss<.064?3:nearest.miss<.14?2:1;
      const image=document.createElement('canvas');
      image.width=size.width;image.height=size.height;
      image.getContext('2d').drawImage(current(),0,0);
      locked=true;stop();
      return {...nearest,grade,image};
    },
    pointer(e){
      const r=host.getBoundingClientRect();
      return {x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)};
    },
    drag(on){pointer=on;request(true);}
  };
}
