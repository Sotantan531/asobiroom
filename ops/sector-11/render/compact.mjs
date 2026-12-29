// Derive the phone's material set from the workshop WebPs. Run after bake,
// leadlight, quarry and brocade. The published pages only read the result.
// Node + sharp 0.35.5. No resizing, no colour space transforms at run time.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {stones} from '../../../sector-11/engine/surface.js';
import {lightGrid, portable} from '../../../sector-11/engine/material-size.js';

const require=createRequire(import.meta.url);
const sharp=require(process.env.SHARP_MODULE ? resolve(process.env.SHARP_MODULE) : 'sharp');
const root=fileURLToPath(new URL('../../../sector-11/surfaces/',import.meta.url));
const dest=resolve(root,'handheld');
const verify=process.argv.includes('--verify');
const original=lightGrid(false), small=lightGrid(true);
// Pixels in one slice are ordered by Z then X. The slices tile a WebP by
// increasing Y. Resizing that WebP as an image bleeds light between floors.
function offset({x,z,cols},i,j,k){
  return ((Math.floor(k/cols)*z+j)*cols*x+(k%cols)*x+i)*3;
}
function resample(data){
  const {x,z,y}=small;
  assert.equal(data.length,original.x*original.y*original.z*3);
  const out=Buffer.alloc(x*z*y*3);
  // World-space texel centres match the linear sampler used in GLSL.
  // Work on the encoded AO, sqrt(candle), sqrt(sky) exactly as the GPU does.
  function axis(size,n){
    return Array.from({length:n},(_,i)=>{
      const src=(i+.5)*size/n-.5, low=Math.floor(src);
      assert(low>=0&&low+1<size);
      return [low,src-low];
    });
  }
  const X=axis(original.x,x),Z=axis(original.z,z),Y=axis(original.y,y);
  for(let k=0;k<y;k++)for(let j=0;j<z;j++)for(let i=0;i<x;i++){
    const [ix,u]=X[i], [iz,v]=Z[j], [iy,w]=Y[k];
    const outAt=offset(small,i,j,k);
    const a=offset(original,ix,iz,iy),b=offset(original,ix,iz,iy+1);
    const stride=original.x*original.cols*3;
    for(let c=0;c<3;c++){
      const va=(data[a+c]*(1-u)+data[a+c+3]*u)*(1-v)
              +(data[a+c+stride]*(1-u)+data[a+c+stride+3]*u)*v;
      const vb=(data[b+c]*(1-u)+data[b+c+3]*u)*(1-v)
              +(data[b+c+stride]*(1-u)+data[b+c+stride+3]*u)*v;
      out[outAt+c]=Math.round(va*(1-w)+vb*w);
    }
  }
  return out;
}
const atlas=({x,z,y,cols})=>[x*cols,z*y/cols];
const sources={...Object.fromEntries(stones.map(k=>[k,[portable.tile,portable.tile]])),
  glass:portable.glass,leadlight:portable.leadlight,contact:portable.contact,irradiance:atlas(small)};
if(!verify)await mkdir(dest,{recursive:true});
let old=0,size=0;
for(const [name,[width,height]] of Object.entries(sources)){
  const file=name+'.webp',source=await readFile(resolve(root,file));
  old+=source.length;
  const im=sharp(source);
  const meta=await im.metadata();
  assert.equal(meta.channels,3);
  assert(!meta.hasProfile);
  const light=name==='irradiance', ao=name==='contact';
  if(light)assert.deepEqual([meta.width,meta.height],atlas(original));
  else assert.equal(meta.width*height,meta.height*width);
  const pixels=light?resample(await im.raw().toBuffer()):
    await im.resize(width,height,{kernel:'lanczos3',fastShrinkOnLoad:false}).raw().toBuffer();
  const raw={width,height,channels:3};
  const decoration=name==='leadlight'||name==='glass'||name==='runner';
  const options=light||ao?{lossless:true,effort:5}:
    {quality:decoration?91:88,effort:5,smartSubsample:true};
  const baked=await sharp(pixels,{raw}).webp(options).toBuffer();
  const output=resolve(dest,file);
  if(verify)assert(baked.equals(await readFile(output)),file+' requires rebuild');
  const decoded=await sharp(baked).raw().toBuffer({resolveWithObject:true});
  assert.equal(decoded.info.width,width);
  assert.equal(decoded.info.height,height);
  const actual=decoded.data;
  let err=0;
  for(let i=0;i<actual.length;i++)err+=(actual[i]-pixels[i])**2;
  const rmse=Math.sqrt(err/actual.length);
  assert(light||ao?rmse===0:rmse<15,name+' conversion error '+rmse);
  if(!verify){
    await writeFile(output+'.tmp',baked);
    await rename(output+'.tmp',output);
  }
  size+=baked.length;
  console.log(name,width,height,baked.length,rmse.toFixed(2));
}
console.log({old,size,reduction:old-size});
