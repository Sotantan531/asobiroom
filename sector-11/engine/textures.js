import * as T from './three.js';
import {yieldTask} from './resources.js';
import {lettering} from '../scene/inscriptions.js';
import {puddles} from '../scene/seepage.js';
import {stones} from './surface.js';
import {clusters,emitters} from '../scene/lamps.js';

async function bitmap(name,{signal,check}){
  check();
  const res=await fetch(new URL('../surfaces/'+name+'.webp',import.meta.url),{signal});
  if(!res.ok)throw Error(name+' '+res.status);
  const blob=await res.blob();
  check();
  if(typeof createImageBitmap==='function')return createImageBitmap(blob);
  const url=URL.createObjectURL(blob),img=new Image();
  img.src=url;
  try { await img.decode(); } finally { URL.revokeObjectURL(url); }
  return img;
}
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
async function arrays(n,advance,pool){
  const ctx=surface(n);
  const size=n*n*4;
  const data=new Uint8Array(size*stones.length*2);
  const names=stones.concat(stones.map(s=>s+'-n'));
  // Allocate the upload only once. At most three decoded layers are live,
  // even if every response has already arrived in the browser cache.
  let next=0,last=performance.now();
  async function load(){
    while(next<names.length){
      const k=next++,image=await bitmap(names[k],pool);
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
  const t=pool.own(tile(new T.DataArrayTexture(data,n,n,names.length)));
  t.anisotropy=4;
  return t;
}
function closeTexture(t){
  t.dispose();
  t.image?.close?.();
}
async function texture(name,pool){
  const img=await bitmap(name,pool);
  const t=pool.own(tile(new T.Texture(img)),closeTexture);
  t.anisotropy=4;
  return t;
}
async function irradiance(pool){
  const x=240,z=222,y=96,ctx=surface(x,z);
  const bytes=new Uint8Array(x*z*y*4);
  const img=await bitmap('irradiance',pool);
  try {
    let last=performance.now();
    for(let j=0;j<y;j++){
      pool.check();
      ctx.drawImage(img,j%12*x,Math.floor(j/12)*z,x,z,0,0,x,z);
      bytes.set(ctx.getImageData(0,0,x,z).data,j*x*z*4);
      if(performance.now()-last>10){
        await yieldTask();
        last=performance.now();
      }
    }
    pool.check();
  } finally { img.close?.(); }
  const t=pool.own(new T.Data3DTexture(bytes,x,z,y));
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
export async function textures(map,compact,progress,pool){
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
  const advance=()=>progress?.(++loaded/(stones.length*2+5));
  const resolved=t=>{advance();return t;};
  const [layers,glass,bake,contact,type,leadlight]=await Promise.all([
    arrays(compact?512:1024,advance,pool),texture('glass',pool).then(resolved),
    irradiance(pool).then(resolved),texture('contact',pool).then(resolved),
    lettering(map).then(t=>pool.own(t)).then(resolved),
    texture('leadlight',pool).then(resolved),
  ]);
  pool.check();
  const pools=pool.own(puddles(map));
  return {layers,glass,bake,index,lights,contact,type,leadlight,lamps,pools,
    setLevel(i,k){
      const l=lamps[i];
      lightArray[i*4+7]=l.power*k;
      lights.needsUpdate=true;
    }
  };
}
