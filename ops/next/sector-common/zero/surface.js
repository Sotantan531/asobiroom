import {equipment,spindleY} from './hardware.js';
import {walkout,tank} from './depth.js';
import {pi,angle,sector,wrap,turn} from './art.js';
import {next} from './case.js';

const cap=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=t=>{const v=cap(t);return v*v*(3-2*v);};
const size=(canvas,scale)=>{
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
  const ratio=Math.min(window.devicePixelRatio||1,1.7,Math.sqrt(1100000/(w*h)))*scale;
  return {w,h,x:Math.round(w*ratio)||1,y:Math.round(h*ratio)||1};
};

function lab(canvas,T,{meshTools,disposeModel},fail){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(58,1,.037,23);
  renderer.setClearColor(0x061516);
  scene.fog=new T.FogExp2(0x071717,.076);
  const kit=equipment(T,scene,meshTools(T));
  const gate=walkout(T,kit),water=tank(T,renderer,scene,kit);
  const head=new T.PointLight(0xffdfa9,11,6.1,2);
  const fill=new T.PointLight(0x85ccd0,4,5,2);
  const key=new T.DirectionalLight(0x9cbfbe,.89);
  scene.add(head,fill,key,new T.HemisphereLight(0xb0c9cc,0x68544a,.83));
  const behind=new T.PointLight(0xffd78b,1.6,4.9,2);
  scene.add(behind);
  const centre=new T.Vector3(),end=new T.Vector3();
  const keypoints={x:.5,y:.76,r:.15};
  const loss=e=>{e.preventDefault();fail();};
  canvas.addEventListener('webglcontextlost',loss);
  let dirty=true;
  function resize(scale) {
    const {w,h,x,y}=size(canvas,scale);
    if(canvas.width!==x||canvas.height!==y)renderer.setSize(x,y,false);
    camera.aspect=w/h;
    camera.fov=cap(56+Math.max(0,1-w/h)*34,56,77);
    camera.updateProjectionMatrix();
    dirty=true;
  }
  function draw(run,p) {
    const {phase,slot}=run;
    const {yaw,t,final,pulse,reduced}=p;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const progress=ease((final-.23)/.77);
    const reach=5.44*progress;
    camera.position.set(s*reach,1.59+.23*progress, -c*reach);
    camera.rotation.set(.063*Math.sin(progress*pi),-yaw,0,'YXZ');
    camera.updateMatrixWorld();
    const d=phase===4;
    head.position.set(s*(reach+1.42)-c*.53,2.86-progress,-c*(reach+1.42)-s*.53);
    head.intensity=(10.5+.73*pulse)*(1-.947*progress);
    head.color.setHex(d?0xbceacb:0xffd7aa);
    fill.position.set(s*(reach+.96)+c*1.41,.86+.51*progress,-c*(reach+.96)+s*1.41);
    fill.intensity=4.71*(1-.89*progress);
    key.position.set(c*3+s,4.7,s*3-c);
    behind.position.set(s*8.3,2.47,-c*8.3);
    behind.color.setHex(d?0x82ecd8:0xffa361);
    behind.intensity=1.6+progress*3;
    const half=Math.atan(Math.tan(camera.fov*pi/360)*camera.aspect)+sector*.71;
    for(const [i,rig] of kit.slots.entries()){
      rig.root.visible=i===slot||final<.59&&Math.abs(wrap(i*sector-yaw))<half;
      if(!rig.root.visible)continue;
      rig.mark(phase>=2);
      rig.pivot.rotation.y=i===slot?-1.88*ease(final/.411):0;
      rig.needle.rotation.z=-p.pointers[i]+(i===slot?.13*pulse:0);
      rig.wheel.rotation.z=-p.wheels[i];
      for(let j=0;j<2;j++){
        const fluid=p.levels[j?next(i):i];
        const tube=rig.water[j];
        tube.scale.y=.032+fluid*.119;
        tube.position.y=.903+.745*tube.scale.y;
        const green=Math.abs(fluid-4)<.11;
        tube.material.color.setHex(green?0x58b88d:0x5fa8b6);
        tube.material.emissive.setHex(green?0x367b63:0x19374e);
        rig.cogs[j].rotation.z=(j?1:-1)*(.18*t-p.wheels[i]*.74+fluid*.25);
      }
      const lit=phase===0?run.water[i]===4:phase===1?(run.heard&(1<<i)):i===slot;
      rig.jewel.emissive.setHex(i===slot&&pulse>.33?0xffedb0:lit?0x55e2af:0x752416);
    }
    gate(slot,phase,final);
    scene.updateMatrixWorld();
    if(final<.1) {
      const rig=kit.slots[slot].root;
      centre.set(0,spindleY,.705);end.set(.4,spindleY,.705);
      centre.applyMatrix4(rig.matrixWorld).project(camera);end.applyMatrix4(rig.matrixWorld).project(camera);
      keypoints.x=.5+.5*centre.x;keypoints.y=.5-.5*centre.y;
      keypoints.r=.5*Math.abs(centre.x-end.x);
    }
    water.render(camera,t,yaw,final<.41,dirty||reduced);
    renderer.render(scene,camera);dirty=false;
  }
  function dispose(){
    canvas.removeEventListener('webglcontextlost',loss);
    water.dispose();disposeModel(scene);
    renderer.dispose();
    if(!gl.isContextLost())renderer.forceContextLoss();
  }
  return {resize,draw,dispose,keypoints,engine:'three'};
}

export function surface(finder,options) {
  let renderer=null,run=options.run,raf=0,destroyed=false,hidden=false;
  const canvas=()=>{
    const el=document.createElement('canvas');
    el.setAttribute('aria-hidden','true');finder.prepend(el);return el;
  };
  let panel=canvas();
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const snaps=()=>run.water.map((v,i)=>angle(run.phase>=2?run.digits[i]:v,run.phase>=2));
  const p={yaw:run.slot*sector,t:0,pointers:snaps(),wheels:run.water.map(v=>v*.24),
    levels:run.water.slice(),pulse:0,reduced,final:run.phase>=3?1:0};
  let angles=snaps(),targets=p.wheels.slice(),previous=0,pulseStart=-1000;
  let phase=run.phase,scale=1,elapsed=0,samples=0;
  let previousSlot=run.slot,entry=0,turns=0,dirty=true;
  function motion(now){
    raf=0;
    if(hidden||document.hidden||destroyed||!renderer)return;
    const diff=previous?Math.max(0,now-previous):0;
    const delta=Math.min(120,diff)/1000;
    const finish=run.phase>=3;
    const aim=run.slot*sector;
    const moving=Math.abs(wrap(aim-p.yaw))>.002||turns>0||finish&&p.final<1;
    const interval=moving?15:scale<.84?63:38;
    if(!dirty&&diff<interval&&previous){raf=requestAnimationFrame(motion);return;}
    previous=now;dirty=false;
    if(!reduced&&diff>0&&diff<3500){
      elapsed+=diff;samples++;
      if(samples>=16){
        const ms=elapsed/samples;
        const adjust=cap(scale+(ms>73?-.11:ms<29?.06:0),.69,1);
        if(Math.abs(adjust-scale)>.01){scale=adjust;renderer.resize(scale);}
        elapsed=samples=0;
      }
    }
    const amount=reduced||!diff?1:1-Math.exp(-delta*11.5);
    p.yaw+=wrap(aim-p.yaw)*amount;
    if(Math.abs(aim-p.yaw)>turn)p.yaw=aim+wrap(p.yaw-aim);
    p.t+=reduced?0:delta;
    for(let i=0;i<5;i++){
      p.levels[i]+=(run.water[i]-p.levels[i])*amount;
      p.wheels[i]+=(targets[i]-p.wheels[i])*amount;
      p.pointers[i]+=wrap(angles[i]-p.pointers[i])*amount;
    }
    p.pulse=reduced?0:Math.exp(-Math.max(0,now-pulseStart)/113);
    if(finish)p.final=reduced?1:Math.max(p.final,cap((now-entry)/3900));
    turns=Math.max(0,turns-delta);
    try{renderer.draw(run,p);}
    catch{if(renderer.engine==='three')return fallback();}
    if(!reduced&&(!finish||p.final<1))raf=requestAnimationFrame(motion);
  }
  function refresh(){
    dirty=true;
    if(!raf&&!destroyed&&!hidden&&renderer)raf=requestAnimationFrame(motion);
  }
  function resize() {if(renderer&&!destroyed){renderer.resize(scale);refresh();}}
  const layout=new ResizeObserver(resize);
  layout.observe(finder);
  function visible() {
    previous=0;
    if(document.hidden||hidden){cancelAnimationFrame(raf);raf=0;}
    else refresh();
  }
  document.addEventListener('visibilitychange',visible);
  function use(view) {
    if(destroyed){view.dispose();return;}
    renderer=view;
    finder.dataset.chamberEngine=view.engine;
    resize();options.ready(view.engine);
  }
  async function fallback(){
    if(destroyed||renderer?.engine==='ink')return;
    const old=renderer;renderer=null;
    old?.dispose();panel.remove();panel=canvas();
    try{
      const {illustration}=await import('./ink.js');
      if(!destroyed)use(illustration(panel));
    }catch{if(!destroyed){finder.dataset.chamberEngine='none';options.ready('none');}}
  }
  async function load() {
    try{
      if(!window.WebGL2RenderingContext)return fallback();
      const [T,builder]=await Promise.all([import(options.three),import(options.mesh)]);
      if(destroyed)return;
      use(lab(panel,T,builder,fallback));
    }catch{fallback();}
  }
  load();
  return {
    update(value,rotation=0) {
      if(destroyed)return;
      run=value;
      if(phase!==run.phase){
        phase=run.phase;
        if(phase>=3)entry=performance.now();
        p.final=0;
      }
      if(rotation){targets[run.slot]+=rotation*pi/3;turns=.54;}
      if(run.slot!==previousSlot){turns=.61;previousSlot=run.slot;}
      angles=snaps();refresh();
    },
    get wheel(){return renderer?.keypoints;},
    strike(){pulseStart=performance.now();refresh();},
    hold(on){hidden=on;visible();},
    skip(){p.final=1;refresh();},
    dispose(){
      if(destroyed)return;
      destroyed=true;
      document.removeEventListener('visibilitychange',visible);
      layout.disconnect();cancelAnimationFrame(raf);
      renderer?.dispose();renderer=null;panel.remove();
    },
  };
}
