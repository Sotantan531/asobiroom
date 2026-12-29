import * as T from './three.js';
import {textures} from './textures.js';
import {materials} from './shade.js';
import {Film} from './develop.js';
import {Yard,orient} from './yard.js';
import {sun} from './sun.js';
import {markers} from '../scene/inscriptions.js';
import {brocade} from '../scene/brocade.js';
import {lapidary} from '../scene/lapidary.js';
import {echoes} from '../scene/echoes.js';
import {court} from '../scene/court.js';
import {air} from '../scene/air.js';
import {doors} from '../scene/joinery.js';
import {machinery} from '../scene/machinery.js';
import {relics} from '../scene/relics.js';
import {masonry} from '../scene/masonry.js';
import {bookcases} from '../scene/library.js';
import {stairs} from '../scene/stairs.js';
import {workshop,furnishing,hunters} from '../scene/workshop.js';
import {fire} from '../scene/fire.js';
import {roomSelection} from '../scene/rooms.js';

export async function stage(canvas,map,options={}){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false});
  renderer.info.autoReset=false;
  renderer.setClearColor(0x10192c,0);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.035,120);
  const yard=new Yard(scene,null);
  const film=new Film(renderer,map);
  const loading=[0,0,0],progress=(slot,n)=>{
    loading[slot]=n;
    options.progress?.(loading[0]*.32+loading[1]*.51+loading[2]*.17);
  };
  const [maps,geometry]=await Promise.all([
    textures(map,options.compact,x=>progress(0,x)),workshop(yard,x=>progress(1,x)),
  ]);
  const {solid,glazing,uniforms:u}=materials(maps);
  yard.material=solid;yard.translucent=glazing;
  masonry(yard,map);
  stairs(yard,map);
  const secret=bookcases(yard,map);
  const props=furnishing(yard,map);
  markers(yard,map);
  brocade(yard,props.others);
  court(yard,props.others);
  lapidary(yard,map,props.others);
  const events=echoes(yard,map,props,maps,u);
  const atmosphere=air(scene,camera,u);
  const updateMachines=machinery(yard,map,props);
  const updateHunters=hunters(yard,map,u);
  const mensa=yard.put('altar',map.gates[0],{dynamic:true});
  const updateDoors=doors(yard,map,secret,mensa);
  const updateSites=relics(yard,map,u);
  const visible=roomSelection(map);
  yard.commit();
  const key=sun(renderer,scene,yard,u);
  const candles=fire(scene,yard);
  let level=2,width=0,height=0;
  progress(2,1);
  function resize(w,h,quality){
    w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));
    if(level===quality&&width===w&&height===h)return;
    width=w;height=h;level=quality;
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
    u.uTime.value=time; u.uMoon.value=fx.moon??1;
    u.uThunder.value=fx.thunder??0;
    u.uSeal.value=s.found===5?1:0;
    updateHunters(s);
    updateDoors(s,fx);
    updateSites(s);
    updateMachines(s,time,fx);
    key.render(time,level,camera);
    yard.select(camera,[.54,.77,1,1.36][level],false,visible(eye.room??s.player.room,camera,s));
    atmosphere.draw(level,height,fx);
    candles.draw(time,height,sparks);
    film.draw(scene,camera,fx.brightness??1,time,u.uMoon.value*(1+u.uThunder.value));
  }
  function dispose(){
    yard.dispose();maps.dispose();solid.dispose();glazing.dispose();candles.dispose();film.dispose();
    atmosphere.dispose();key.dispose();renderer.dispose();
  }
  return {resize,render,dispose,geometry,renderer,camera,event:events.event};
}
