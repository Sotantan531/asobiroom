import {buildMap} from './world/map.js';
import {createSimulation,prewarm,ticker} from './sim/index.js';
import {preloadGraph} from './sim/atlas.js';
import {createExperience} from './interface/experience.js';
import {portal} from './interface/portal.js';
import {stage} from './engine/stage.js';
import {presented,presenter} from './engine/presentation.js';
import {frontispiece,sequence} from './engine/sequence.js';
import {adaptiveSize} from './engine/timing.js';

const canvas=document.getElementById('world');
const restorePanel=document.getElementById('restoring');
const map=buildMap();
const lifetime=new AbortController();
const {signal}=lifetime;
const channel=portal(signal);
let view,pace,sim,cut,phase='boot',since=0,elapsed=0,lastTime=0;
let request=0,lost=false,suspended=document.hidden,dirty=true,guide=null;
const now=()=>performance.now();
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

const ux=createExperience({
  map,organ:{x:0,y:9.2,z:22.2},
  start,pause,resume,home,skip,leave:channel.leave,ranks:channel.ranks,achievements:channel.achievements,
  sync(){
    if(dirty)size.measure();
    if(phase==='play')clock.advance(now());
  },
  blocked:(a,b)=>sim?.blocked(a,b),
  act(kind){if(phase==='play')sim.act(kind);},
  look(dx,dy){if(phase==='play')sim.look(dx,dy);},
  change(key){
    sim?.configure(ux.prefs);
    if(key==='quality'||key==='brightness')invalidate();
  },
});
const size=adaptiveSize(canvas,ux.prefs);
const clock=ticker(()=>{
  if(phase!=='play')return false;
  sim.step(ux.input,size.aspect);
  ux.trace(sim.state);
  if(sim.state.outcome){switchTo(sim.state.outcome);return false;}
  return true;
},pause);

function event(kind,data,s) {
  channel.event?.(kind,data,s);
  ux.event(kind,data,s);
  view.event?.(kind,data,s);
}
function newRun() {
  return createSimulation(map,{...ux.prefs,geometry:view.geometry,emit:event});
}
function switchTo(next) {
  const prior=phase;
  phase=next;
  since=0;
  lastTime=now();
  const s=sim.state;
  cut=['intro','caught','escape'].includes(next)?sequence(next,s,ux):null;
  ux.show(next,s);
  if(next==='play'){
    clock.start(now());
    size.reset();
    if(prior!=='paused')channel.begin?.(s);
  }
  if(next==='caught'||next==='escape')channel.finish?.(s);
  invalidate();
}
function start() {
  const retry=phase==='end';
  sim=newRun();
  switchTo(retry?'play':'intro');
}
function skip(){if(phase==='intro'&&ux.seen)switchTo('play');}
function pause(){if(phase==='play')switchTo('paused');}
function resume(){
  if(phase==='paused'&&!suspended&&!lost)switchTo('play');
}
function home() {
  channel.cancel?.();
  sim=guide;
  switchTo('menu');
}
function queue() {
  if(!request&&!lost&&!suspended&&!signal.aborted&&phase!=='failed'&&phase!=='boot')request=requestAnimationFrame(frame);
}
function invalidate(){
  dirty=true;
  queue();
}
function frame(){
  request=0;
  if(lost||suspended||signal.aborted)return;
  try {
    const time=now(),ms=Math.max(0,time-lastTime);
    const menu=phase==='menu',still=phase==='paused'||phase==='end';
    if(menu&&!dirty&&ms<1000/30-1){queue();return;}
    if(!pace.ready()){queue();return;}
    lastTime=time;
    // Do not fast-forward a film through an entire audio cue on a slow
    // renderer. Gameplay has its own 60 Hz elapsed-time clock.
    const dt=still?0:Math.min(ms/1000,.24);
    since+=dt;
    elapsed+=phase==='play'?ms/1000:dt;
    if(!dirty&&!still&&size.sampleFrame(ms,phase==='play'))dirty=true;
    if(dirty){view.resize(...size.measure());dirty=false;}
    if(phase==='play')clock.advance(time);
    const s=sim.state,aspect=size.aspect;
    const eye=menu?frontispiece(elapsed,aspect,ux.prefs.reduce):sim.camera(aspect);
    const fx={brightness:ux.prefs.brightness,reduce:ux.prefs.reduce};
    const finished=cut?.(eye,since,fx);
    eye.aspect=aspect;
    if(phase==='play'||phase==='intro')ux.update(s);
    if(phase!=='end'){
      view.render(s,eye,elapsed,fx);
      pace.mark();
    }
    if(finished)switchTo(phase==='intro'?'play':'end');
    if(!still)queue();
  } catch(e){fail(e);}
}
function fail(error) {
  if(signal.aborted||phase==='failed')return;
  cancelAnimationFrame(request);
  request=0;
  console.error(error);
  phase='failed';
  channel.cancel?.();
  restorePanel.close();
  const webgl=/webgl|context/i.test(error.message||'');
  pace?.reset();
  view?.dispose();
  pace=view=guide=sim=cut=null;
  ux.fail(webgl?'3D 表示を開始できません。WebGL 2 に対応したブラウザで開き直してください。':undefined);
}
function away(){
  suspended=true;
  pause();
  ux.reset();
}
function back(){
  if(document.hidden||globalThis.AsobiRoom?.clock?.paused)return;
  lastTime=now();
  suspended=false;
  size.reset();
  invalidate();
}
function dispose() {
  if(signal.aborted)return;
  pace?.reset();
  lifetime.abort();
  cancelAnimationFrame(request);
  channel.cancel?.();
  ux.dispose();
  pace=view=guide=sim=cut=null;
}
document.addEventListener('visibilitychange',()=>document.hidden?away():back(),{signal});
document.addEventListener('asobi:pause',away,{signal});
document.addEventListener('asobi:resume',back,{signal});
window.addEventListener('blur',pause,{signal});
window.addEventListener('pagehide',e=>e.persisted?away():dispose(),{signal});
window.addEventListener('pageshow',back,{signal});
window.addEventListener('resize',invalidate,{signal});
window.visualViewport?.addEventListener('resize',invalidate,{signal});
// The browser may revoke a context under memory pressure. Preserve the
// run, drawing buffers, and simulation clock boundary until restoration.
let generation=0;
const delayButton=document.getElementById('resetWorld');
restorePanel.addEventListener('cancel',event=>event.preventDefault(),{signal});
delayButton.addEventListener('click',()=>location.reload(),{signal});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(phase==='failed')return;
  const ticket=++generation;
  lost=true;
  pace?.reset();
  cancelAnimationFrame(request);
  request=0;
  pause();
  ux.interrupt(true);
  delayButton.hidden=true;
  if(!restorePanel.open)restorePanel.showModal();
  setTimeout(()=>{
    if(ticket===generation&&lost&&!signal.aborted)delayButton.hidden=false;
  },12000);
},{signal});
async function restored(ticket) {
  // Let WebGLRenderer rebuild its internal state first.
  await nextFrame();
  const current=()=>!signal.aborted&&ticket===generation&&phase!=='failed';
  if(!current())return;
  size.reset();
  await view?.restore?.();
  if(!current())return;
  if(phase==='paused'){
    // Submit a complete frame with the exact pose we froze on. A user
    // can press resume as soon as the modal closes, even on a slow GPU.
    view.resize(...size.measure());
    const eye=sim.camera(size.aspect);
    view.render(sim.state,{...eye,aspect:size.aspect},elapsed,
      {brightness:ux.prefs.brightness,reduce:ux.prefs.reduce});
    await presented(view.renderer,signal);
    if(!current())return;
  }
  lost=false;
  restorePanel.close();
  ux.interrupt(false);
  lastTime=now();
  if(phase!=='paused'||suspended)invalidate();
}
canvas.addEventListener('webglcontextrestored',()=>restored(generation).catch(fail),{signal});

async function boot() {
  await nextFrame();
  if(signal.aborted)return;
  const grid=preloadGraph(map,signal,typeof __S11_GRID__==='string'?__S11_GRID__:null);
  view=await stage(canvas,map,{signal,compact:size.compact,progress:f=>ux.progress(f*.81)});
  if(signal.aborted)return;
  await grid;
  if(signal.aborted)return;
  let last=now();
  for(const p of prewarm(map,view.geometry)) {
    if(now()-last>13){
      ux.progress(.81+p*.14);
      await nextFrame();
      if(signal.aborted)return;
      last=now();
    }
  }
  pace=presenter(view.renderer);
  guide=sim=newRun();
  view.resize(...size.measure());
  ux.progress(.96);
  do { await nextFrame(); } while(lost&&!signal.aborted);
  if(signal.aborted)return;
  const eye=frontispiece(0,size.aspect,ux.prefs.reduce);
  view.render(sim.state,{...eye,aspect:size.aspect},0,{brightness:ux.prefs.brightness});
  ux.progress(.99);
  await presented(view.renderer,signal);
  if(signal.aborted)return;
  ux.progress(1);
  do { await nextFrame(); } while(lost&&!signal.aborted);
  if(!signal.aborted)switchTo('menu');
}
boot().catch(fail);
