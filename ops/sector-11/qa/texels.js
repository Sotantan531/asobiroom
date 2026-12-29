// Test-only entry. The actual browser decoder, Three upload paths and mip
// filters are used. No network request is allowed after the first pass.
import * as T from './engine/three.js';
import {textures} from './engine/textures.js';
import {resources} from './engine/resources.js';
import {buildMap} from './world/map.js';
const pool=resources();
const renderer=pool.own(new T.WebGLRenderer({canvas:document.querySelector('canvas')}));
const gl=renderer.getContext(),camera=new T.Camera(),scene=new T.Scene();
const mobile=location.search==='?handheld';
const maps=await textures(buildMap(),innerWidth<640,null,pool,mobile);
const w=480,h=360;
renderer.setSize(w,h,false);
const names=['layers','glass','bake','contact','leadlight'];
const mat=pool.own(new T.ShaderMaterial({
  uniforms:Object.fromEntries(names.map(name=>[name,{value:maps[name]}])),
  depthTest:false,depthWrite:false,
  vertexShader:`
  varying vec2 tc;
  void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
  varying vec2 tc;
  uniform highp sampler3D bake;
  uniform highp sampler2DArray layers;
  uniform sampler2D glass,contact,leadlight;
  void main(){
    vec2 uv=fract(tc*vec2(6.,4.));
    float zone=floor(tc.x*6.)+floor(tc.y*4.)*6.;
    if(zone<16.)gl_FragColor=textureLod(layers,vec3(uv,mod(zone,float(textureSize(layers,0).z))),uv.y*3.3);
    else if(zone<17.)gl_FragColor=textureLod(glass,uv,uv.x*3.);
    else if(zone<18.)gl_FragColor=textureLod(contact,uv,0.);
    else if(zone<19.)gl_FragColor=textureLod(leadlight,uv,1.);
    else gl_FragColor=texture(bake,vec3(uv,(zone-19.)/6.));
  }`
}));
const obj=new T.Mesh(pool.own(new T.PlaneGeometry(2,2)),mat);
obj.frustumCulled=false;
scene.add(obj);
pool.watchLoss(renderer.domElement,scene);
async function hash(data){
  const digest=await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
function imageBytes(tex){
  const image=tex.image;
  if(image.data)return image.data;
  if(!image.width||!image.height||!(image instanceof HTMLImageElement||
      (typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)))return;
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  canvas.width=canvas.height=1;
  return data;
}
window.stocktake=async()=>{
  const sizes={},hashes={};
  for(const name of names){
    const p=imageBytes(maps[name]);
    sizes[name]=p?.byteLength||0;
    if(p)hashes[name]=await hash(p);
  }
  return {sizes,hashes,total:Object.values(sizes).reduce((a,b)=>a+b,0)};
};
window.paint=async()=>{
  const frame=new Uint8Array(w*h*4);
  renderer.render(scene,camera);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,frame);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Texture sampling error');
  if(new Set(frame).size<150)throw Error('Flat frame');
  return hash(frame);
};
window.rebuild=async()=>{
  const event=name=>new Promise(resolve=>renderer.domElement.addEventListener(name,
    e=>{e.preventDefault();resolve();},{once:true}));
  const ext=gl.getExtension('WEBGL_lose_context');
  const lost=event('webglcontextlost');
  ext.loseContext();await lost;
  const back=event('webglcontextrestored');
  await new Promise(resolve=>setTimeout(resolve,125));
  ext.restoreContext();await back;
  const p=maps.restore();
  if(p!==maps.restore())throw Error('A second restore request allocated another copy');
  await p;
  return stocktake();
};
window.done=()=>{pool.dispose();return gl.getError();};
window.ready=true;
