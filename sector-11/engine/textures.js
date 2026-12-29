import * as T from './three.js';
import {sourceBank} from './source.js';
import {yieldTask} from './resources.js';
import {lettering} from '../scene/inscriptions.js';
import {puddles} from '../scene/seepage.js';
import {lightGrid,portable} from './material-size.js';
import {stones} from './surface.js';
import {clusters,emitters} from '../scene/lamps.js';

function surface(w,h=w){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el.getContext('2d',{willReadFrequently:true});
}
function tile(t){
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;
  t.flipY=false;
  t.needsUpdate=true;
  return t;
}
async function arrays(n,advance,pool,bitmap,mobile){
  const ctx=surface(n);
  const size=n*n*4;
  const names=mobile?stones:stones.concat(stones.map(s=>s+'-n'));
  const data=new Uint8Array(size*names.length);
  // Allocate the upload only once. At most three decoded layers are live,
  // even if every response has already arrived in the browser cache.
  let next=0,last=performance.now();
  async function load(){
    while(next<names.length){
      const k=next++,image=await bitmap(names[k]);
      try {
        pool.check();
        ctx.drawImage(image,0,0,n,n);
        data.set(ctx.getImageData(0,0,n,n).data,k*size);
        advance();
      } finally { image.close?.(); }
      if(performance.now()-last>10){
        await yieldTask();
        last=performance.now();
      }
    }
  }
  await Promise.all(Array.from({length:n===512?2:3},load));
  pool.check();
  ctx.canvas.width=ctx.canvas.height=1;
  return data;
}
function layerStack(data,n){
  const t=tile(new T.DataArrayTexture(data,n,n,data.length/(n*n*4)));
  t.anisotropy=data.length===n*n*4*stones.length?1:4;
  return t;
}
async function texture(name,bank){
  const read=()=>bank.bitmap(name);
  const t=bank.track(tile(new T.Texture(await read())),read);
  t.anisotropy=4;
  return t;
}
async function irradiance(pool,bitmap,grid){
  const {x,z,y,cols}=grid,ctx=surface(x,z);
  const bytes=new Uint8Array(x*z*y*4);
  const img=await bitmap('irradiance');
  try {
    if(img.width!==cols*x||img.height!==y/cols*z)throw Error('Wrong light volume dimensions');
    let last=performance.now();
    for(let j=0;j<y;j++){
      pool.check();
      ctx.drawImage(img,j%cols*x,Math.floor(j/cols)*z,x,z,0,0,x,z);
      bytes.set(ctx.getImageData(0,0,x,z).data,j*x*z*4);
      if(performance.now()-last>10){
        await yieldTask();
        last=performance.now();
      }
    }
    pool.check();
  } finally { img.close?.();ctx.canvas.width=ctx.canvas.height=1; }
  return bytes;
}
function volume(bytes,{x,y,z}){
  const t=new T.Data3DTexture(bytes,x,z,y);
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
export async function textures(map,compact,progress,pool,mobile=false){
  const lamps=emitters(map);
  const {ids,w,h,d}=clusters(lamps);
  const index=pool.own(new T.Data3DTexture(ids,w,h,d));
  index.format=T.RGBAIntegerFormat;
  index.type=T.UnsignedShortType;
  index.internalFormat='RGBA16UI';
  index.needsUpdate=true;
  const lightArray=new Float32Array((lamps.length+1)*4);
  const lights=pool.own(new T.DataTexture(lightArray,lamps.length+1,1,T.RGBAFormat,T.FloatType));
  for(let i=0;i<lamps.length;i++){
    const l=lamps[i];
    lightArray.set([l.x,l.y,l.z,l.power],(i+1)*4);
  }
  lights.needsUpdate=true;
  let loaded=0;
  const advance=()=>progress?.(++loaded/(stones.length*(mobile?1:2)+5));
  const resolved=t=>{advance();return t;};
  const bank=sourceBank(pool,mobile),n=mobile?portable.tile:compact?512:1024;
  const grid=lightGrid(mobile);
  const recoverLayers=()=>arrays(n,()=>{},pool,bank.bitmap,mobile);
  const recoverLight=()=>irradiance(pool,bank.bitmap,grid);
  const [layers,glass,bake,contact,type,leadlight]=await Promise.all([
    arrays(n,advance,pool,bank.bitmap,mobile).then(bytes=>bank.track(layerStack(bytes,n),recoverLayers)),
    texture('glass',bank).then(resolved),
    recoverLight().then(bytes=>bank.track(volume(bytes,grid),recoverLight)).then(resolved),
    texture('contact',bank).then(resolved),
    lettering(map).then(t=>pool.own(t)).then(resolved),
    texture('leadlight',bank).then(resolved),
  ]);
  pool.check();
  const pools=mobile?null:pool.own(puddles(map));
  return {layers,glass,bake,index,lights,contact,type,leadlight,lamps,pools,restore:bank.restore,
    setLevel(i,k){
      const l=lamps[i];
      lightArray[i*4+7]=l.power*k;
      lights.needsUpdate=true;
    }
  };
}
