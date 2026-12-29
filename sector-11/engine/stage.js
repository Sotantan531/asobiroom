import * as T from './three.js';
import {resources,yieldTask} from './resources.js';
import {apertures} from './apertures.js';
import {textures} from './textures.js';
import {materials} from './shade.js';
import {Film} from './develop.js';
import {HandheldFilm,handheldShader} from './handheld.js';
import {halfGrid} from './raster.js';
import {Yard} from './yard.js';
import {sun} from './sun.js';
import {wingUniforms} from './wingShadows.js';
import {architecture,assemble} from './assembly.js';
import {air} from '../scene/air.js';
import {workshop} from '../scene/workshop.js';
import {fire} from '../scene/fire.js';
import {roomSelection} from '../scene/rooms.js';

export async function stage(canvas,map,options={}){
  const pool=resources(options.signal);
  try { return await prepare(canvas,map,options,pool); }
  catch(error) {
    pool.dispose();
    throw error;
  }
}

async function prepare(canvas,map,options,pool){
  const {own,check,dispose,signal}=pool;
  check();
  const renderer=own(new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false}));
  // Three normally logs a failed link and keeps rendering the other
  // batches. In a visibility game an omitted mesh could change the rules.
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    if(gl.isContextLost())return;
    const reason=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)];
    throw new Error('WebGL shader link failed. '+reason.filter(Boolean).join(' '));
  };
  renderer.info.autoReset=false;
  renderer.setClearColor(0x10192c,0);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.035,120);
  const mobile=!!options.handheld;
  const yard=own(new Yard(scene,null,mobile));
  const film=own(mobile?new HandheldFilm(renderer):new Film(renderer,map));
  // Interleave masonry with fetch and image decode. The entire shell can be
  // assembled before the first GLB arrives, with no dependency on materials.
  async function build(builder){
    let last=performance.now();
    for(;;){
      check();
      const chunk=builder.next();
      if(chunk.done)return chunk.value;
      if(performance.now()-last<=12)continue;
      progress(2,chunk.value);
      await yieldTask();
      last=performance.now();
    }
  }
  const loading=[0,0,0],progress=(slot,n)=>{
    check();
    loading[slot]=n;
    options.progress?.(loading[0]*.24+loading[1]*.37+loading[2]*.39);
  };
  const workshopLoad=workshop(yard,x=>progress(1,x),signal);
  const mason=()=>build(architecture(yard,map));
  const [maps,geometry,secret]=await Promise.all([
    textures(map,options.compact,x=>progress(0,x),pool,mobile),workshopLoad,
    mobile?workshopLoad.then(mason):mason(),
  ]);
  check();
  if(!mobile)maps.apertures=film.u.apertures.value=own(apertures(map,maps.leadlight));
  const {solid,glazing,uniforms:u}=materials(maps,mobile?handheldShader:undefined);
  // Both shading and in-scattered light see the same cached shell and
  // moving silhouettes, including on the first frame after restoration.
  if(!mobile)for(const k of ['uShadow','uMovingShadow','uSun','uShadowEnable',...wingUniforms])film.u[k]=u[k];
  own(solid);own(glazing);
  yard.material=solid;yard.translucent=glazing;
  const {events,updateMachines,updateHunters,updateDoors,updateSites}=await build(assemble(yard,map,maps,u,secret));
  check();
  const visible=roomSelection(map);
  const atmosphere=own(air(scene,camera,u,mobile));
  const key=mobile?null:own(sun(renderer,scene,yard,u));
  const candles=own(fire(scene,yard));
  pool.watchLoss(canvas,scene,film,...(key?[key]:[]));
  const grid=halfGrid(renderer.getContext());
  let level=2,width=0,height=0;
  progress(2,1);
  function resize(w,h,quality){
    w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));
    if(level===quality&&width===w&&height===h)return;
    width=w;height=h;level=quality;
    u.uRaster.value.set(w*grid,h*grid);
    renderer.setSize(w,h,false);
    film.size(w,h,quality);
  }
  function render(s,eye,time,fx={}){
    renderer.info.reset();
    camera.fov=eye.fov;camera.aspect=eye.aspect??width/height;
    camera.updateProjectionMatrix();
    camera.position.set(eye.x,eye.y,eye.z);
    camera.rotation.set(eye.pitch,-eye.yaw,eye.roll??0,'YXZ');
    camera.updateMatrixWorld();
    const sparks=events.draw(s,time,fx);
    u.uHalf.value=film.hdr&&level>=2;
    u.uTime.value=time; u.uMoon.value=fx.moon??1;
    u.uThunder.value=fx.thunder??0;
    u.uSeal.value=s.found===5?1:0;
    updateHunters(s);
    updateDoors(s,fx);
    updateSites(s);
    updateMachines(s,time,fx);
    const rooms=visible(eye.room??s.player.room,camera,s);
    key?.render(time,level,camera,rooms,s);
    yard.select(camera,mobile?(s.outcome==='caught'?1:0):[.54,.77,1,1.36][level],false,rooms);
    atmosphere.draw(level,height,fx);
    candles.draw(time,height,sparks);
    film.draw(scene,camera,fx.brightness??1,time,u.uMoon.value*(1+u.uThunder.value));
  }
  function restore(){
    key?.invalidate();
    return maps.restore();
  }
  return {resize,render,dispose,geometry,renderer,camera,event:events.event,restore};
}
