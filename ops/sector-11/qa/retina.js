// Loopback-only independent pixel oracle. A pixel is a sufficient witness of
// visibility. Zero pixels (aliasing, LOD, geometry deliberately ignored by
// optics) is NOT evidence that a statue should move. No readback in the game.
import * as T from './engine/three.js';
import {stage} from './engine/stage.js';
import {halfGrid,raster} from './engine/raster.js';
import {buildMap} from './world/map.js';
import {setbacks} from './world/moon.js';
import {createSimulation,prewarm} from './sim/index.js';
import {createSpace} from './sim/space.js';
import {createNavigation} from './sim/navigation.js';
import {createVision} from './sim/vision.js';
import {doorShape,gateShape,grilleShapes,alignGrille} from './sim/shapes.js';
import {facing,horizontal,distance,randomStream,PLAYER,STATUE} from './sim/tuning.js';
import {palette} from './engine/surface.js';

const map=buildMap(),view=await stage(document.querySelector('canvas'),map,{compact:true,handheld:location.search==='?phone=1'});
for(const _ of prewarm(map,view.geometry)){}
const {yard,scene,visible,prepare,renderer,camera}=view.qa;
const sim=createSimulation(map,{geometry:view.geometry,seed:571});
const s=sim.state,space=createSpace(map),nav=createNavigation(map,space);
const sight=createVision(space,view.geometry), movingSight=createVision(space,view.geometry);
let revision=0;
const candidates=nav.points.filter(p=>nav.home[p.id]>=0);
const grid=halfGrid(renderer.getContext());
const pass=new T.ShaderMaterial({
  uniforms:{uRaster:{value:new T.Vector2(innerWidth*grid,innerHeight*grid)}},
  vertexShader:raster+`
    attribute vec4 finish;
    flat varying float id;
    varying float depth;
    void main(){
      id=finish.w*255.;
      mat4 w=modelMatrix;
      #ifdef USE_INSTANCING
        w*=instanceMatrix;
      #endif
      vec4 p=w*vec4(position,1.);
      gl_Position=projectSurface(p,int(id+.5));
      depth=gl_Position.w;
    }`,
  fragmentShader:`
    flat varying float id;
    varying float depth;
    void main(){
      float z=floor(depth*512.+.5);
      gl_FragColor=vec4(abs(id-${palette.hunter.id}.0)<.25?1.:0.,floor(z/256.)/255.,mod(z,256.)/255.,1.);
    }`, side:T.DoubleSide,
});
const W=innerWidth,H=innerHeight,aspect=W/H;
const target=new T.WebGLRenderTarget(W,H);
const output=new Uint8Array(W*H*4);
scene.overrideMaterial=pass;
renderer.setRenderTarget(target);
renderer.setClearColor(0,0);
camera.layers.set(0);
camera.aspect=aspect;
const auxiliaries=[];
for(const b of yard.batches)for(const t of b.items)
  if(t.p===map.hunters[1]||t.p===map.hunters[2])auxiliaries.push(t);
if(auxiliaries.length!==16)throw Error('Invalid control sample');
const doors=s.doors.map(d=>doorShape(d)),gates=s.gates.map(g=>gateShape(g));
const bars=s.gates.map(g=>grilleShapes(g));
space.dynamic.push(...doors,...gates,...bars.flat());
function devices(angles,progress){
  for(const [i,d] of s.doors.entries())doorShape(d,d.angle=angles[i],doors[i]);
  for(const [i,g] of s.gates.entries())alignGrille(bars[i],gateShape(g,g.progress=progress[i],gates[i]));
}
const ray=new T.Vector3();
function check({eye,h,angles,progress,level}){
  Object.assign(s.hunters[0],h);
  devices(angles,progress);
  sight.setCamera(eye,aspect);
  movingSight.setCamera(eye,aspect,++revision);
  const frozen=movingSight.visible(h);
  if(frozen!==sight.visible(h))throw Error('Cached gaze mismatch '+JSON.stringify({eye,h,angles,progress}));
  camera.fov=eye.fov;
  camera.updateProjectionMatrix();
  camera.position.set(eye.x,eye.y,eye.z);
  camera.rotation.set(eye.pitch,-eye.yaw,0,'YXZ');
  camera.updateMatrixWorld();
  prepare(s,eye);
  for(const handle of auxiliaries)handle.active=false;
  const region=visible(eye.room,camera,s);
  // Keep the same frustum, room and occlusion culling and near/far choices
  // as the shipped scene. Glass, rain and flame are not opaque occluders.
  yard.select(camera,yard.handheld?0:[.54,.77,1,1.36][level],false,region);
  for(const o of scene.children)if(o.material?.transparent)o.visible=false;
  renderer.info.reset();
  renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,W,H,output);
  let pixels=0,blockers=[];
  for(let j=0;j<output.length;j+=4){
    if(output[j]!==255)continue;
    pixels++;
    if(!frozen&&blockers.length<5){
      const i=j/4,px=i%W,py=Math.floor(i/W);
      const depth=(output[j+1]*256+output[j+2])/512;
      ray.set((px+.5)*2/W-1,(py+.5)*2/H-1,.2).applyMatrix4(camera.projectionMatrixInverse);
      ray.multiplyScalar(-depth/ray.z).applyMatrix4(camera.matrixWorld);
      const b=space.hit(eye,ray);
      if(!blockers.some(t=>t.block===b))blockers.push({px,py,y:ray.y,block:b});
    }
  }
  return {frozen,pixels,blockers,triangles:renderer.info.render.triangles};
}
let random,focus,balcony;
const screens=[
  ...map.piers,...map.doors,...map.gates,...map.stacks,...map.rails,...map.benches,
  ...map.props.filter(p=>['fountain','hearth','gears','tree','booth','tomb','bones','chair','table','organ','wardrobe',
    'desk','pedestal','crate','collapse','ladder','wheel'].includes(p.id)),
];
const choose=a=>a[Math.floor(random()*a.length)];
function valid(type){
  for(let i=0;i<1000;i++){
    const p=choose(candidates);
    if(!space.collision(p.x,p.y,p.z,type))return space.describe({...p});
  }
  throw Error('No reachable point');
}
// Aim through the corners of actual piers, furniture, stalls and doors,
// with controls on both sides of their projected contour.
function around(o){
  const r=o.rot??0;
  const center=o.angle!=null||map.doors.includes(o)?o.w*.5:0;
  const near=(a,t,u,h,profile)=>{
    const x=o.x+Math.cos(r)*center+Math.cos(a)*t+Math.sin(a)*u;
    const z=o.z-Math.sin(r)*center-Math.sin(a)*t+Math.cos(a)*u;
    const p=nav.points[nav.cell({x,y:o.y+h,z},true)];
    if(!p||Math.hypot(x-p.x,z-p.z)>1.57||space.collision(p.x,p.y,p.z,profile))return null;
    return space.describe({...p});
  };
  for(let i=0;i<16;i++){
    const a=r+(random()-.5)*Math.PI*.97;
    const t=(o.r??(o.w??1.2)*.5)*(random()*2.22-1.11);
    const s=random()<.5?-1:1;
    const high=choose([0,0,0,0,0,0,0,0,6,-6,4,-4]);
    const p=near(a,t,s*(1+random()*4.75),high,PLAYER);
    if(!p)continue;
    const q=near(a,t+(random()-.5)*.86,-s*(1+random()*5.63),0,STATUE);
    if(q&&horizontal(p,q)>1.06)return [p,q];
  }
}
// Direct the line from upper galleries through a range of slits, posts
// and coping stones to the nave, then repeat with the actors reversed.
function crossGallery(k){
  const below=k%2===0;
  const stand=(x,y,z,type)=>{
    const p=nav.points[nav.cell({x,y,z},true)];
    if(!p||nav.home[p.id]<0||Math.abs(p.y-y)>.35||
       Math.hypot(p.x-x,p.z-z)>.46||space.collision(p.x,p.y,p.z,type))return null;
    return space.describe({...p});
  };
  for(let i=0;i<128;i++){
    const side=choose([-1,0,0,1]),d=.49+random()*1.67;
    const along=(random()-.5)*(side?25:10.3);
    const inset=side===-1&&setbacks.starts.some(t=>along>t+setbacks.end&&along<t+setbacks.length-setbacks.end);
    const r=inset?.044-setbacks.lip:side===-1&&along>6.58&&along<11.42?5.27:6.94;
    const a=stand(side?side*(r+d):along,6,side?along:18+d,below?STATUE:PLAYER);
    if(!a||!['eastLoft','westLoft','choir'].includes(a.room))continue;
    const x=side?(random()-.5)*3.14:along*.43;
    const z=side?along+random()*5-2.5:17.-d*(3.22+6*random());
    const b=stand(x,0,z,below?PLAYER:STATUE);
    if(b&&b.room==='nave')return below?[b,a]:[a,b];
  }
  throw Error('Insufficient gallery controls');
}
function generate(k){
  const angles=doors.map(()=>choose([0,0,.12,-.063,.35,-.71,1.4,Math.PI/2,-Math.PI/2]));
  const progress=gates.map(()=>choose([0,0,.31,.6,1]));
  devices(angles,progress);
  let p,q;
  const o=focus?screens[k%screens.length]:null;
  if(balcony)[p,q]=crossGallery(k);
  else if(o)[p,q]=around(o)??[];
  if(!p){
    p=valid(PLAYER);
    const range=choose([6,10,16,19,20,29]);
    do{q=valid(STATUE);}while(horizontal(p,q)<1||distance(p,q)>range);
  }
  const h={x:q.x,y:q.y,z:q.z,room:q.room,pose:k%4,expression:(k>>2)%4,yaw:random()*Math.PI*2};
  const fov=choose([68,68,70.4,81]);
  const edge=Math.atan(Math.tan(fov*Math.PI/360)*aspect);
  const yaw=facing(p,q)+(k%5===0?(random()<.5?-1:1)*(edge+random()*.1-.05):(random()-.5)*.72);
  const pitch=Math.atan2(q.y+1.1-p.y-PLAYER.eye,horizontal(p,q))+(random()-.5)*.22;
  const eye={x:p.x,y:p.y+PLAYER.eye,z:p.z,room:p.room,yaw,pitch,fov,near:.035,far:120};
  return {eye,h,angles,progress,level:(k>>4)%4,focus:o?.id??o?.style};
}
window.reset=([seed,targeted,loft])=>{random=randomStream(seed);focus=targeted;balcony=loft;return candidates.length;};
window.replay=check;
window.batch=(start,count)=>{
  const records=[];
  for(let j=start;j<start+count;j++){
    const input=generate(j),result=check(input);
    records.push({j,...result,...input});
  }
  return records;
};
window.ready=true;
