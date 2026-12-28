import * as T from '/billiards/vendor/three.module.min.js';
import {obstacles} from './floor.js';

export function seeded(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function grain() {
  const bytes=new Uint8Array(256*256*4),random=seeded(3113);
  for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(random()*256);
  const tex=new T.DataTexture(bytes,256,256);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
export function occlusion(){
  // Bake a contact falloff once, touching only texels near each footprint.
  // A full-canvas Gaussian blur per display stalls mobile canvas backends.
  const N=512, texels=new Uint8Array(N*N).fill(255);
  for(const f of obstacles) {
    const x=(16+f.x)*16,z=(16-f.z)*16,w=f.w*8,d=f.d*8;
    const maxX=Math.min(N,x+w+21),maxZ=Math.min(N,z+d+21);
    for(let j=Math.max(0,Math.floor(z-d-21));j<maxZ;j++){
      const dz=Math.max(0,Math.abs(j-z)-d);
      for(let i=Math.max(0,Math.floor(x-w-21));i<maxX;i++){
        const dx=Math.max(0,Math.abs(i-x)-w);
        const dist=Math.sqrt(dx*dx+dz*dz);
        texels[j*N+i]*=1-.44*Math.exp(-dist*.19)-.48*Math.exp(-dist*.88);
      }
    }
  }
  const t=new T.DataTexture(texels,N,N,T.RedFormat);
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
