import { T, vec, smooth } from '../kyudo-range/engine.js?v=kyudo20261227';
import { flightAt, TARGET } from '../kyudo-range/flight.js?v=kyudo20261227';
import { buildGear, FORWARD, LENGTH } from '../kyudo-range/gear.js?v=kyudo20261227';
import { buildArchers, dress } from '../kyudo-range/archers.js?v=kyudo20261227';
import { createRange } from '../kyudo-range/range.js?v=kyudo20261227';
import { shootingForm } from '../kyudo-range/form.js?v=kyudo20261227';
import { poseShooter } from '../kyudo-range/shooter.js?v=kyudo20261227';
import { dropArrow } from '../kyudo-range/shitsu.js?v=kyudo20261227';
import { cameraRig, aimAngle, intoDraw, alignSight } from '../kyudo-range/lens.js?v=kyudo20261227';
import { CompatibilityRenderer } from '../kyudo-range/software.js?v=kyudo20261227';
import { makeInk } from '../kyudo-range/ink.js?v=kyudo20261227';
import { disposeModel } from '../asobi-mesh.js?v=20261220';
import { cfg } from './kyudo-round.mjs';

const x=TARGET.x;
const still={x:0,y:0};
const uniform=()=>({top:'#f2efe3',inner:'#202531',hakama:'#122039',patch:'#d5a04d',band:true});

export function rangeStage(ctx){
  const {canvas,ink,signal}=ctx;
  const scene=new T.Scene();
  scene.background=new T.Color(0xd2e4dc);
  scene.fog=new T.Fog(0xd2e4dc,32,82);
  const camera=new T.PerspectiveCamera(43,1,.03,145);
  const compose=cameraRig(camera);
  const floor=document.createElement('canvas');
  floor.className='sport-plane';
  canvas.after(floor);
  let renderer,soft,w=1,h=1,fov=18;
  const context=ctx.graphics(canvas);
  if(context){
    try{
      renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
      renderer.outputColorSpace=T.SRGBColorSpace;
    }catch{}
  }
  function fallback(enable){
    floor.hidden=!enable;
    soft=enable?new CompatibilityRenderer(floor):null;
    if(!enable)floor.width=floor.height=1;
  }
  fallback(!renderer);
  if(renderer){
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      fallback(true);ctx.resize();
      ctx.$('engineNote').textContent='互換3Dで表示中。';
    },{signal});
    canvas.addEventListener('webglcontextrestored',()=>{
      fallback(false);ctx.resize();
      ctx.$('engineNote').textContent='WebGL 2で表示中。';
    },{signal});
  }
  const sun=new T.DirectionalLight(0xfff0de,2.06);
  const rim=new T.DirectionalLight(0xfff3d2,1.06);
  sun.position.set(-5,12,-5);rim.position.set(10,2,2);
  scene.add(new T.HemisphereLight(0xfffaf4,0xc7c1c9,1.7),sun,rim);
  const ground=createRange(scene,!!soft,()=>x);
  const gear=buildGear(scene,!!soft);
  const actors=buildArchers(scene,!!soft,1,1);
  const human=actors.human;
  for(const actor of actors.lineup)actor.g.visible=false;
  human.g.position.set(x,0,0);
  dress(human,{college:'A',model:cfg.model,style:cfg.style,hair:'short',build:1},uniform);
  gear.set(cfg);
  ground.switchTo(cfg.mode);
  ground.reset(cfg.target);
  ground.update(1,0,0,1);
  const dust=makeInk(ink,false);
  const arrow=gear.arrowPool[0];
  const aimRing=ctx.$('arrowSight');
  let flight=null;
  function resize(width,height,ratio){
    w=width;h=height;camera.aspect=w/h;
    fov=aimAngle(w,h);
    dust.resize(w,h);
    if(soft){
      const scale=Math.min(ratio,1.5,1000/w,880/h,Math.sqrt(520000/(w*h)));
      soft.resizeSurface(w,h,scale);
    }else{
      renderer.setDrawingBufferSize(w,h,ratio);
      renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio);
    }
  }
  function release(result){
    const {aim,sway,wind,charge,phase,age,time}=result;
    const form=shootingForm(cfg,phase,age,x,0,aim,sway,wind,charge);
    flight={
      shot:result.shot,age:0,releasedAt:time,form,verdict:result,
      clean:result.perfect,early:result.early,turn:result.turn,
      snap:result.snap,fault:result.fault
    };
  }
  // Follow the solved arrow tip. A hit settles inside the actual paper;
  // misses continue into the earthen bank or ground if one was reached.
  function locate(t,age){
    const f=flight;
    if(f.fault){dropArrow(arrow,f.form,t);return null;}
    const end=f.shot.contactTime;
    f.age=Math.min(t,end);
    const p=flightAt(f.shot,f.age);
    const dir=vec(p.vx,p.vy,p.vz).normalize();
    const tip=vec(p.x,p.y,p.z);
    if(f.early&&t<.136){
      const k=1-smooth(t/.136);
      dir.lerp(f.form.dir,k).normalize();
      tip.addScaledVector(f.form.origin.clone().sub(f.shot.origin),k);
    }
    if(t>=end){
      if(!f.rest){
        const contact=f.verdict.hit?ground.stick(tip,dir,cfg.target):
          f.shot.ground?tip:ground.backstop(tip,dir);
        f.rest={contact,tip};
      }
      if(!f.rest.contact){arrow.visible=false;return null;}
      tip.copy(f.rest.contact);
      if(!ctx.quiet){
        dir.x+=Math.sin(81*age)*Math.exp(-10*age)*.026;
        dir.y+=Math.sin(97*age)*Math.exp(-13*age)*.017;
        dir.normalize();
      }
    }
    arrow.position.copy(tip).addScaledVector(dir,-LENGTH);
    arrow.quaternion.setFromUnitVectors(FORWARD,dir);
    return f.rest?.tip;
  }
  function render(data,dt){
    const {aim,sway=still,charge=0,phase,age,wind,clock,since=0}=data;
    const launched=phase==='flight'||phase==='aftermath';
    if(!launched)flight=null;
    const close=launched&&data.replay&&!ctx.quiet&&since<.105&&!flight.fault;
    const inspect=phase==='aftermath'&&!flight?.fault;
    const chase=phase==='flight'&&!flight.early&&!close;
    const blend=chase?1:intoDraw(phase,age);
    human.g.visible=gear.bow.visible=!(inspect||chase&&since>.1);
    const pose=flight?.form??shootingForm(cfg,phase,age,x,0,aim,sway,wind,charge);
    poseShooter({kind:'single',human,gear,pose,phase,age,clock,blend,flight,quiet:ctx.quiet});
    arrow.visible=true;
    const impact=launched?locate(since,age):null;
    if(!launched){
      arrow.position.copy(pose.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD,pose.dir);
    }
    compose({
      dt,mode:cfg.mode,state:phase,age:inspect?Math.min(.48,age):age,x,height:0,viewX:x,
      width:w,screenHeight:h,tray:0,flight,impact,replay:close,
      blend,quiet:ctx.quiet,aimAngle:fov
    });
    if(phase==='kai'){
      aimRing.hidden=false;
      alignSight(aimRing,{w,h},camera,aim,sway);
    }else aimRing.hidden=true;
    ground.air(clock,wind,!!soft||ctx.reduced||blend>.63||inspect,camera);
    actors.sync(camera);
    gear.sync();
    if(soft){
      // The stage controls frame cadence; invalidate a frozen pose on seek.
      soft.last=-1;
      soft.render(scene,camera,clock);
    }else if(!context.isContextLost())renderer.render(scene,camera);
    dust.draw(camera,phase,age,flight,ctx.reduced?null:impact);
  }
  function dispose(){
    floor.width=floor.height=1;
    floor.remove();
    disposeModel(scene);
    renderer?.dispose();renderer?.forceContextLoss();
  }
  return {resize,render,release,dispose};
}
