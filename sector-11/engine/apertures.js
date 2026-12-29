import * as T from './three.js';
import {beam} from '../world/moon.js';
import {rand} from './mason.js';

const W=88,H=224;
const {sin,cos,abs,floor,sqrt,min,max}=Math;
const fract=t=>t-floor(t);
const edge=(a,b,x)=>{
  const t=max(0,min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
function fields(seed,extent){
  // Uneven silver stain on each row of quarries. Integrate a few narrow
  // seams into larger clear panes. These are metres at the west wall.
  const r=rand(seed),strips=[];
  for(let i=0;i<14;i++)strips.push({
    y:(i+.2+.67*r())*extent/14,drift:(r()-.5)*.19,
    size:extent*(.0063+.0147*r()),density:.44+.78*r(),
  });
  return (x,y)=>{
    let strength=.296;
    for(const s of strips){
      const d=abs(y-s.y+x*s.drift)/s.size;
      if(d<1.64)strength+=s.density*(1-edge(.06,1.64,d));
    }
    return strength;
  };
}
// Groups of clearer quarries along the diagonals of the lead work.
// Keep their scale in metres. Only light travelling through the actual
// lancet can form a shaft, even when the camera sees the glass edge on.
function lozenge(k,x,y){
  const a=y-x*(k%2?.86:.625);
  const b=y+x*.694;
  const line=(t,w)=>1-edge(w*.24,w,abs(t));
  const group=t=>1.68*line(t,.247)+.95*line(t-.46,.113)+.63*line(t+.69,.152);
  const bar=group(a-1.16-.18*(k%3))+.84*group(a-4.437+.14*(k%2));
  return bar+.29*line(b-2.87,.382)+.77*line(b-6.62,.39);
}
function trace(pane,k,glass,data){
  const high=k<6,span=pane.w,rise=high?beam.rise:pane.rise,extent=pane.h+rise;
  const cols=high?4:3,straight=pane.h-span/cols*.45,bars=Math.max(1,Math.round(pane.h/.91));
  const rows=fields(47822+k*73,extent);
  const scale=high?(.89+.306*cos(pane.z*.479+.83)):1.;
  for(let j=0;j<H;j++){
    const b=(j+.5)/H,y=b*extent;
    const saddle=fract(y/(straight/bars)+.5);
    const strip=y<straight+.11?.34+.66*edge(.013,.106,abs(saddle-.5)):1;
    for(let i=0;i<W;i++){
      const a=(i+.5)/W,x=(a-.5)*span;
      const curve=cos(1.203)+abs(2*a-1)*(1-cos(1.203));
      const arch=pane.h+rise*sqrt(max(0,1-curve*curve))/sin(1.203);
      if(y>=arch)continue;
      const q=a*cols,col=fract(q);
      if(!high){
        // Clear glass with the same diamond lead work as the window shader.
        const u=q*2.96,v=y*cols/(span*1.28)*2.54;
        const seam=max(abs(fract(u+v)-.5),abs(fract(u-v)-.5));
        const lead=.387+.613*(1-edge(.446,.496,seam));
        const mask=edge(.025,.132,min(col,1-col))*edge(.014,.214,y)*(1-edge(arch-.29,arch,y));
        const flux=rows(x,y)*strip*lead*mask*(k===6?144:103);
        const n=4*(k*W*H+j*W+i);
        data[n]=min(255,flux*.821);
        data[n+1]=min(255,flux*.974);
        data[n+2]=min(255,flux*1.063);
        data[n+3]=255;
        continue;
      }
      const panel=q>1&&q<3?1:0;
      const lead=.16+.84*edge(.018,.134,min(col,1-col));
      const head=(1-edge(arch-.441,arch,y))*edge(.0,.514,y);
      const width=1-edge(.332,.5,abs(a-.5));
      const t=4*(j*2*W+floor((panel+.009+col*.982)*W));
      const r=glass[t]/255,g=glass[t+1]/255,c=glass[t+2]/255;
      const silver=.198+.802*(r*r+.76*g*g+.38*c*c);
      const patina=.853+.184*cos(y*8.43+.64*sin(x*4.3)+k*.9)+.124*sin(x*5.25-y*3.54);
      const light=scale*(rows(x,y)*.57+lozenge(k,x,y))*head*width*strip*lead*silver*patina;
      const n=4*(k*W*H+j*W+i);
      const strength=light*139;
      data[n]=min(255,strength*(.628+.671*r));
      data[n+1]=min(255,strength*(.703+.553*g));
      data[n+2]=min(255,strength*(.731+.364*c));
      data[n+3]=255;
    }
  }
}
// Derive finite angular spread from the actual glazing on load. The
// detailed glass is still used for the floor and the full-size windows.
// Here the mip levels describe an increasing penumbra away from the wall.
export function apertures(map,glass){
  const canvas=document.createElement('canvas');
  canvas.width=2*W;canvas.height=H;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';
  g.drawImage(glass.image,0,0,2*W,H);
  const pigment=g.getImageData(0,0,W*2,H).data;
  const n=map.shafts.length;
  const data=new Uint8Array(W*H*4*n);
  for(let i=0;i<n;i++)trace(map.shafts[i],i,pigment,data);
  canvas.width=canvas.height=1;
  const mask=new T.DataArrayTexture(data,W,H,n);
  mask.minFilter=T.LinearMipmapLinearFilter;
  mask.magFilter=T.LinearFilter;
  mask.generateMipmaps=mask.needsUpdate=true;
  return mask;
}
