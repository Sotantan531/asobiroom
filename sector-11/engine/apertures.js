import * as T from './three.js';
import {beam} from '../world/moon.js';
import {rand} from './mason.js';

const W=88,H=224;
const {sin,cos,abs,floor,pow,sqrt,min,max}=Math;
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
function trace(pane,k,glass,data){
  const high=k<6,span=pane.w,rise=high?beam.rise:0,extent=pane.h+rise;
  const rows=fields(47822+k*73,extent);
  const scale=high?(.89+.306*cos(pane.z*.479+.83)):1.;
  for(let j=0;j<H;j++){
    const b=(j+.5)/H,y=b*extent;
    const saddle=fract(y/((pane.h-span*.1125)/8)+.5);
    const strip=high?.34+.66*edge(.013,.106,abs(saddle-.5)):.93;
    for(let i=0;i<W;i++){
      const a=(i+.5)/W,x=(a-.5)*span;
      const arch=pane.h+rise*sqrt(max(0,1-pow(abs(2*a-1),1.47)));
      if(y>=arch)continue;
      const q=(1-a)*4,col=fract(q);
      const panel=q>1&&q<3?1:0;
      const lead=.16+.84*edge(.018,.134,min(col,1-col));
      const head=(1-edge(arch-.441,arch,y))*edge(.0,.514,y);
      const width=1-edge(.332,.5,abs(a-.5));
      const t=4*(j*2*W+floor((panel+.009+col*.982)*W));
      const r=glass[t]/255,g=glass[t+1]/255,c=glass[t+2]/255;
      const silver=high?.198+.802*(r*r+.76*g*g+.38*c*c):
        .526+.251*c+.283*sin(x*7.64+y*3.38)**2;
      const patina=.853+.184*cos(y*8.43+.64*sin(x*4.3)+k*.9)+.124*sin(x*5.25-y*3.54);
      const light=scale*rows(x,y)*head*width*strip*lead*silver*patina;
      const n=4*(k*W*H+j*W+i);
      const strength=light*(high?82:73);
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
  const data=new Uint8Array(W*H*4*8);
  for(let i=0;i<8;i++)trace(map.shafts[i],i,pigment,data);
  canvas.width=canvas.height=1;
  const mask=new T.DataArrayTexture(data,W,H,8);
  mask.minFilter=T.LinearMipmapLinearFilter;
  mask.magFilter=T.LinearFilter;
  mask.generateMipmaps=mask.needsUpdate=true;
  return mask;
}
