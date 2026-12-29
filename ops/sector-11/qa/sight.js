// GPU comparison for the actual model stream. Use a simple opaque
// position pass to isolate holes from animated lights, SSR and noise.
import * as T from './engine/three.js';
import {stage} from './engine/stage.js';
import {halfGrid,raster} from './engine/raster.js';
import {buildMap} from './world/map.js';
import {createSimulation,prewarm} from './sim/index.js';

const view=await stage(document.querySelector('canvas'),window.map=buildMap(),{compact:true,handheld:location.search==='?phone=1'});
for(const p of prewarm(map,view.geometry)){}
const {yard,scene,visible,prepare,renderer,camera}=view.qa;
const grid=halfGrid(renderer.getContext());
const pass=new T.ShaderMaterial({
  uniforms:{uRaster:{value:new T.Vector2(innerWidth*grid,innerHeight*grid)}},
  vertexShader:raster+`
    attribute vec4 finish;
    varying vec3 v;
    void main(){
      mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m*=instanceMatrix;
      #endif
      vec4 p=m*vec4(position,1.);
      v=p.xyz;
      gl_Position=projectSurface(p,int(finish.w*255.+.5));
    }`,
  fragmentShader:`
    varying vec3 v;
    void main(){gl_FragColor=vec4(fract(v*.274),1.);}
  `,
  side:T.DoubleSide
});
const W=innerWidth,H=innerHeight;
let aspect=W/H,checkpoints;
const buffer=new T.WebGLRenderTarget(W,H);
const rgba=new Uint8Array(4*W*H);
const ref=new Uint8Array(4*W*H);
const baseline=new Uint8Array(4*W*H);
scene.overrideMaterial=pass;
renderer.setRenderTarget(buffer);
camera.layers.set(0);
function draw(filt,array){
  yard.select(camera,yard.handheld?0:1,false,filt);
  renderer.info.reset();
  renderer.render(scene,camera);
  renderer.readRenderTargetPixels(buffer,0,0,W,H,array);
  return [renderer.info.render.triangles,renderer.info.render.calls];
}
function delta(a,b){
  let changed=0,missing=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]&&!b[i+3])missing++;
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>3)changed++;
  }
  return {changed,missing};
}
let sim;
window.start=tape=>{
  window.frames=tape.frames;
  // A scaled target rounds its height. Keep the recorded CSS projection,
  // just as adaptiveSize does on a real phone with a fractional DPR.
  aspect=tape.aspect;
  checkpoints=new Map((tape.checkpoints||[]).map(c=>[c.tick,c]));
  sim=createSimulation(map,{...tape.options,geometry:view.geometry});
  window.state=sim.state;
};
window.advance=end=>{
  for(let i=state.tick;i<end;i++){
    const [dx,dy,commands,x,y,use,direct]=frames[i];
    if(dx!==null)sim.look(dx,dy);
    for(const command of commands)sim.act(command);
    sim.step({x,y,use,direct},aspect);
    const s=sim.state,c=checkpoints.get(s.tick),p=s.player;
    if(s.tick!==i+1||c&&(Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)>.0001||
        p.room!==c.room||s.found!==c.found||c.hunters.some(([x,y,z],k)=>{
          const h=s.hunters[k];
          return Math.hypot(x-h.x,y-h.y,z-h.z)>.0001;
        }))){
      throw Error('Recording no longer matches this simulation at '+(i+1)+' in '+p.room);
    }
  }
};
window.probe=(offset=0,custom=null)=>{
  const eye=custom||sim.camera(aspect);
  const room=eye.room??state.player.room;
  camera.fov=eye.fov;camera.aspect=aspect;
  camera.updateProjectionMatrix();
  camera.position.set(eye.x,eye.y,eye.z);
  camera.rotation.set(eye.pitch,-eye.yaw-offset,eye.roll??0,'YXZ');
  camera.updateMatrixWorld();
  // Floor samples inside the opened sanctuary should not put the eye
  // inside the closed retable. Keep the walking tape's simulation intact.
  const snapshot=eye.openAltar?{...state,gates:state.gates.map(g=>
    g.id==='predella'||g.id==='mensa'?{...g,progress:1}:g)}:state;
  prepare(snapshot,eye);
  const region=visible(room,camera,snapshot);
  const full=draw(null,ref);
  const culled=draw(region,rgba);
  const diff=delta(ref,rgba);
  if(diff.changed>1){
    draw({occluded:region.occluded,admits:()=>true},baseline);
    diff.occlusion=delta(ref,baseline);
    diff.rooms=[...region];
  }
  return {room,eye:diff.changed>1?eye:undefined,offset,full,culled,...diff};
};
window.save=()=>{
  const c=document.createElement('canvas');
  c.width=W*2;c.height=H;
  const g=c.getContext('2d');
  const image=g.getImageData(0,0,W*2,H);
  for(let i=0;i<H;i++){
    image.data.set(ref.subarray(i*W*4,(i+1)*W*4),(H-i-1)*W*8);
    image.data.set(rgba.subarray(i*W*4,(i+1)*W*4),(H-i-1)*W*8+W*4);
  }
  g.putImageData(image,0,0);
  return c.toDataURL();
};
window.ready=true;
