import {meter,clamp} from './mission.js';
import {palm} from './art.js';

const tau=2*Math.PI;
const channel=['#f4cf88','#a4d6ff','#bfaeff'];
const random=s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
const clamp01=x=>clamp(x,0,1);
const signalColor=(v)=>{
  if(v<.144)return [118,191,236];
  if(v<.29)return [33,109,215];
  if(v<.4)return [48,52,160];
  if(v<.51)return [86,36,134];
  if(v<.62)return [161,43,105];
  if(v<.75)return [221,78,56];
  if(v<.86)return [252,138,64];
  return [255,216,132];
};
function lattice(c,w,h,col){
  c.strokeStyle=col;
  c.lineWidth=1;
  c.beginPath();
  for(let i=0;i<=w;i+=48){c.moveTo(i,0);c.lineTo(i,h);}
  for(let j=0;j<=h;j+=40){c.moveTo(0,j);c.lineTo(w,j);}
  c.stroke();
}
function echo(c,w,h,strength,site){
  const active=strength===100;
  c.fillStyle='#11191e';c.fillRect(0,0,w,h);
  lattice(c,w,h,'#af93622e');
  c.lineWidth=2;c.strokeStyle='#9f805e';
  c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  c.strokeStyle=channel[0];
  c.beginPath();
  const count=site.reading;
  for(let x=0;x<w;x++){
    const t=x/w;
    let y=(Math.sin(927*t+1.31)+Math.cos(303*t+site.frequency))*2;
    if(active){
      for(let j=1;j<=count;j++){
        const delta=t-j/(count+1);
        if(delta>-.017&&delta<.095)
          y+=Math.exp(-Math.max(delta,0)*32)*Math.sin(delta*515)*Math.min(1,1+delta/.017)*h*.409;
      }
    }else y+=Math.sin(308*t)*Math.cos(23*t)*strength*.28;
    c.lineTo(x,h/2+y);
  }
  c.stroke();
  if(active){
    c.fillStyle=channel[0];
    for(let i=1;i<=count;i++)c.fillRect(i*w/(count+1)-4,16,8,9);
  }
}
function thermal(c,w,h,strength,site){
  // A low resolution thermogram is generated from the measured hot rods
  // and coolant returns, then scaled with nearest-neighbour sampling.
  const n=144,m=48;
  const grid=document.createElement('canvas');grid.width=n;grid.height=m;
  const surface=grid.getContext('2d');
  const image=surface.createImageData(n,m);
  const rnd=random(site.frequency);
  const centers=[];
  if(strength===100)for(let i=1;i<=site.reading;i++)centers.push([i*n/(site.reading+1),m*.5+Math.sin(i*3.83)*6.4]);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const x=i/n,y=j/m;
    const base=strength===100?.749:.532;
    let t=base+.114*Math.cos(x*7.3+y*1.56)+.044*Math.cos(y*12.2+x*5.8)+.033*rnd();
    for(const [u,v] of centers){
      const r=(i-u)**2+(j-v)**2;
      t-=.916*Math.exp(-r/87);
    }
    const k=4*(i+n*j);
    image.data.set(signalColor(clamp01(t)),k);image.data[k+3]=255;
  }
  surface.putImageData(image,0,0);
  c.imageSmoothingEnabled=false;
  c.drawImage(grid,0,0,w,h);
  c.lineWidth=2;c.strokeStyle='#bedaff';
  for(const [u,v] of centers){
    c.beginPath();c.arc((u+.5)*w/n,(v+.5)*h/m,54,0,tau);c.stroke();
  }
}
function ultraviolet(c,w,h,strength,site){
  const rnd=random(site.mark*179);
  const light=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.62);
  light.addColorStop(0,'#40366c');light.addColorStop(1,'#100e24');
  c.fillStyle=light;c.fillRect(0,0,w,h);
  for(let k=0;k<1370;k++){
    c.fillStyle=k%5?'#ad9cce22':'#e6f9ff73';
    const x=rnd()*w,y=rnd()*h;
    c.fillRect(x,y,2+4*rnd(),2+2*rnd());
  }
  if(strength===100){
    for(let j=1;j<=site.reading;j++){
      const x=w*j/(site.reading+1),y=h*.53+Math.cos(j*2.21)*24;
      palm(c,x,y,Math.min(128,w/(site.reading+2)),Math.sin(j*2.54)*.44,'#bcecff',false);
    }
  }
}

export function detector(canvas,site,k) {
  const strength=meter(site,k.tool,k.dial);
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.save();
  [echo,thermal,ultraviolet][k.tool](c,w,h,strength,site);
  c.strokeStyle=channel[k.tool];
  c.lineWidth=3;
  c.beginPath();
  for(let j=0;j<=28;j++){
    c.moveTo(w*j/28,h);c.lineTo(w*j/28,h-(j%4?7:18));
  }
  c.stroke();c.restore();
  return strength;
}
export function plate(canvas,site) {
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const gradient=c.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#312628');gradient.addColorStop(.5,'#533933');gradient.addColorStop(1,'#1d1a21');
  c.fillStyle=gradient;c.fillRect(0,0,w,h);
  c.lineWidth=2;c.strokeStyle='#856746';c.strokeRect(6,6,w-12,h-12);
  for(let i=0;i<5;i++){
    const x=w*(i+1)/6,y=h/2,r=h*.274;
    const mark=i<site.mark;
    const g=c.createRadialGradient(x-r*.24,y-r*.38,2,x,y,r);
    g.addColorStop(0,mark?'#fff8d3':'#342b2a');g.addColorStop(.76,mark?'#dea45c':'#191318');
    g.addColorStop(1,mark?'#58311c':'#57483c');
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=g;c.fill();c.stroke();
    if(mark){
      c.beginPath();c.moveTo(x-r*.4,y+r*.27);c.lineTo(x+r*.4,y-r*.27);c.strokeStyle='#80613d';
      c.lineWidth=4;c.stroke();
    }
  }
}
export function memoryPicture(camera,canvas) {
  const ctx=canvas.getContext('2d');
  const height=camera.height,width=camera.width;
  const crop=Math.min(height,width*.72);
  if(crop<1)return;
  const w=canvas.width,h=canvas.height;
  ctx.fillStyle='#090710';ctx.fillRect(0,0,w,h);
  const scale=Math.min(w/width,h/height);
  ctx.drawImage(camera,(w-width*scale)*.5,(h-height*scale)*.5,width*scale,height*scale);
}
