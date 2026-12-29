// Compare actual filtered light on the floor against changes in the two
// depth textures. Exercise cold, warm and restored caches with each wing
// as first tile. The test subject is spawned only in this test harness.
import * as T from './engine/three.js';
import {stage} from './engine/stage.js';
import {wingShadows} from './engine/wingShadows.js';
import {buildMap} from './world/map.js';
import {prewarm,createSimulation} from './sim/index.js';

const map=buildMap();
const {geometry,renderer,dispose,key,prep,u}=await stage(document.querySelector('canvas'),map,{compact:true});
for(const _ of prewarm(map,geometry)){}
const {state:s}=createSimulation(map,{geometry,seed:1});
const pixel=1/32;
const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const scene=new T.Scene(),rect=new T.PlaneGeometry(2,2);
const mask=new T.ShaderMaterial({
  uniforms:{...u,isCourt:{value:false}},
  vertexShader:`
    varying vec2 tc;
    void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
    varying vec2 tc;
    uniform bool isCourt;
    ${wingShadows}
    void main(){
      vec2 xz=isCourt?vec2(-17.,-17.)+tc*vec2(6.,36.):vec2(19.,-15.)+tc*vec2(15.,18.);
      vec3 p=vec3(xz.x,.077,xz.y);
      vec3 q=((isCourt?uCourtSun:uShelfSun)*vec4(p,1.)).xyz*.5+.5;
      q.y=q.y*.5+(isCourt?0.:.5);
      float stat=textureLod(uFixedWing,q.xy,0.).r;
      float live=textureLod(uLiveWing,q.xy,0.).r;
      gl_FragColor=vec4(wingLight(p,isCourt,false),stat,live,wingLight(p,isCourt,true));
    }
  `
});
scene.add(new T.Mesh(rect,mask));
const rooms=['procession','library'];
const places=[[-14.73,5.34],[23.1,-2.38]];
const actor=s.hunters[0];
function draw(i){
  const court=i===0;
  mask.uniforms.isCourt.value=court;
  const w=(court?6:15)/pixel,h=(court?36:18)/pixel;
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  const bytes=new Uint8Array(w*h*4);
  renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
  renderer.setRenderTarget(null);
  target.dispose();
  return bytes;
}
window.checkLight=()=>{
  const list=[];
  for(const q of [1,2,3]){
    const order=q%2?[0,1]:[1,0];
    for(const i of order){
      const room=rooms[i],other=rooms[1-i],p=places[i];
      let time=q*10;
      const render=(...ids)=>{
        renderer.info.reset();prep(s);
        key.render(time+=.13,q,null,new Set(ids),s);
      };
      Object.assign(actor,{x:0,y:0,z:-7,room:'nave'});
      render(room);
      const a=draw(i);
      render(other);
      render(room);
      const b=draw(i);
      key.invalidate();
      render(room,other);
      const c=draw(i);
      Object.assign(actor,{x:p[0],y:0,z:p[1],room});
      render(room);
      const d=draw(i);
      const n=a.length/4;
      let sky=0,bright=0,changed=0,restore=0,moved=0,samples=0;
      for(let k=0;k<a.length;k+=4){
        if(a[k+3]>128)sky++;
        if(a[k]>127)bright++;
        if(c[k+2]>d[k+2])moved++;
        if(c[k]>d[k]+7)samples++;
        for(let j=k;j<k+4;j++){
          if(a[j]!==b[j])changed++;
          if(a[j]!==c[j])restore++;
        }
      }
      const gl=renderer.getContext();
      list.push({q,room,n,sky,bright:bright/n,changed,restore,moved,samples,complete:gl.getError()===gl.NO_ERROR});
    }
  }
  mask.dispose();rect.dispose();dispose();
  return list;
};
