import { C,n,circle,line,poly,diamond,lat,translate,path,rect,lockColor,trace,escape,tether } from './ink.mjs';
import { roman,pointName,lockNames } from './atlas-data.mjs';

export const unit=22;
export const X=x=>902+x*unit;
export const Z=z=>958+z*unit;
export const point=([x,z])=>[X(x),Z(z)];
export const radial=(x,z,r,a)=>[x+r*Math.cos(a),z+r*Math.sin(a)];
const coordinate=({x,y,z})=>'X '+n(x)+'　Y '+n(y)+'　Z '+n(z)+' m';
export const meta=(type,code,{x,y,z})=>`data-${type}="${escape(code)}" data-x="${x}" data-y="${y}" data-z="${z}"`;
export const rot=q=>-(q.rot||0)*180/Math.PI;
export function plate(symbol,sgn=1,scale=1) {
  const stroke=C.soft;
  if(symbol==='spawn')return poly([[-10,10],[0,-15],[10,10],[0,5]],C.ivory,C.ink,2.4);
  if(symbol==='hunter')return path('M0 -14L12 -7L10 6L0 14L-10 6L-12 -7Z',C.ink,C.coral,1.8)+
    path('M0 -8L7 -4L6 2L3 2L3 7L-3 7L-3 2L-6 2L-7 -4Z',C.coral)+path('M-5 -2L-1 1L-5 1ZM5 -2L1 1L5 1Z',C.ink);
  if(symbol==='shard')return diamond(0,0,18,C.ink,C.gold,2)+diamond(0,0,14,C.gold)+lat(0,.7,roman[sgn],15,'#2c231a','middle',-.65,'font-weight="bold"');
  const paths={
    record:'M-6 -8H3L7 -4V8H-6ZM3 -8V-4H7M-3 0H4M-3 4H4',
    key:'M-1 -1A4.5 4.5 0 1 0 -7 -7A4.5 4.5 0 0 0 -1 -1L8 8M3 3L6 0M6 6L9 3',
    gear:'M5 -6L8 -5L7 -2L10 0L8 3L6 3L6 7L2 8L0 6L-3 9L-6 6L-6 3L-9 2L-9 -2L-6 -3L-7 -6L-3 -8L-1 -6L1 -9L5 -8ZM-3 0A3 3 0 1 1 3 0A3 3 0 1 1 -3 0',
    lever:'M-8 8H8M-6 8V4H5V8M-3 4L4 -6M5 -5A2.2 2.2 0 1 0 3 -7A2.2 2.2 0 0 0 5 -5',
    bell:'M-8 5Q-5 2 -5 -2Q-5 -7 0 -7Q5 -7 5 -2Q5 2 8 5ZM-2 8H2M0 -9V-7',
    secret:'M0 -5Q-3 -8 -9 -7V6Q-5 5 0 8Q5 5 9 6V-7Q3 -8 0 -5V8',
    altar:'M-8 0H8V3H-8ZM-5 3V8M5 3V8M-7 8H7M0 0V-9M-4 -6H4',
    dial:'M-8 0A8 8 0 1 1 8 0A8 8 0 1 1 -8 0ZM0 -8V8M-8 0H8M5 -5L-5 5M-5 -5L5 5',
    exit:'M2 -7V-9H-8V9H2V7M-4 0H9M5 -4L9 0L5 4',
  };
  const hue={record:C.ice,key:C.gold,gear:C.jade,lever:C.jade,bell:C.ivory,secret:C.ice,altar:C.violet,dial:C.coral,exit:C.coral}[symbol]||stroke;
  return translate(circle(0,0,14,C.ink,hue,1.8)+path(paths[symbol],'none',hue,1.8,'stroke-linecap="round"'),0,0,0,scale);
}
export function marker(p) {
  const icon=plate(p.type,p.group);
  let leader='',dx=0,dz=0;
  if(p.type==='altar'){ dx=56;dz=-5; }
  if(p.type==='secret'){ dx=-12;dz=17; }
  if(p.type==='gear'){ dz=10; }
  if(p.type==='dial'){ dz=13; }
  if(dx||dz)leader=line(0,0,dx,dz,C.ivory,1.4)+circle(0,0,2.75,C.ivory,C.ink,1.2);
  const cap=p.type==='hunter'?'石像の初期位置 '+p.number:pointName(p);
  return translate(tether(cap+'　'+coordinate(p),leader+translate(icon,dx,dz),
    `data-name="${escape(cap)}"`),X(p.x),Z(p.z),0,1,meta('point',p.id,p));
}

export function hinge(w,lock) {
  const r=n(w),tone=lockColor[lock]||C.ice;
  const symbol=path(`M0 0 H${r} A${r} ${r} 0 0 0 0 -${r}Z`,C.ink,undefined,0,'opacity=".47"')+
    path(`M${r} 0A${r} ${r} 0 0 0 0 -${r}`,'none',tone,1.8,'stroke-dasharray="4 2"')+
    rect(-1.8,-r,3.6,r,tone,C.ink,.8)+line(0,0,r,0,tone,2.8)+circle(0,0,3.6,tone,C.ink,1.2);
  return symbol+(lock?diamond(r/2,0,8.5,C.ink,tone,2)+circle(r/2,0,2.6,tone):'');
}
export function door(d) {
  const cap=d.lock?'施錠扉　'+lockNames[d.lock]:'開閉扉';
  return translate(tether(cap+'　'+coordinate(d),hinge(unit*d.w,d.lock)),X(d.x),Z(d.z),rot(d),1,
    meta('door',d.id,d)+` data-width="${d.w}" data-angle="${d.rot}"`);
}
export function grille(w,d,tone,bars=0) {
  const v=Math.max(6,d),cap=rect(-w/2,-v/2,w,v,C.ink,tone,1.5);
  let s=cap;
  if (bars) {
    for(let i=0;i<bars;i++) {
      const x=-w/2+w*(i+.5)/bars;
      s+=line(x,-v/2-2,x,v/2+2,tone,1.6);
    }
  } else s+=line(-w/2,0,w/2,0,tone,1.6);
  return s+diamond(0,0,8.5,C.ink,tone,2)+circle(0,0,2.6,tone);
}
export function gate(g) {
  const cap={altar:'祭壇',stone:'石扉',books:'書棚',iron:'鉄格子',exit:'脱出扉'}[g.style];
  return translate(tether(cap+'　'+lockNames[g.lock]+'　'+coordinate(g),
    grille(unit*g.w,unit*g.d,lockColor[g.lock],g.bars)),X(g.x),Z(g.z),rot(g),1,
    meta('gate',g.id,g)+` data-lock="${g.lock}"`);
}

// One-metre black and brass divisions. The same length means the same
// distance on all three floor plates, even on the shorter crypt sheet.
export function scale(x,y,ppm=unit) {
  let v='';
  for(let i=0;i<10;i++){
    v+=rect(x+ppm*i,y,ppm,10,i<5 ? (i%2?C.ink:C.label):C.ink,C.label,1);
    if(i>=5)v+=rect(x+ppm*i,y+5,ppm,5,C.label);
  }
  for(const i of [0,5,10])v+=lat(x+i*ppm,y-15,i+(i===10?' m':''),18,C.label,'middle',.2);
  return v;
}
export function walkTrace(pts) {
  let s=trace(pts,C.ink,5.6,'opacity=".85"')+
    trace(pts,C.ice,3,'stroke-dasharray="10 6" stroke-linecap="round"');
  let dist=84;
  for(let i=1;i<pts.length;i++) {
    const [x,z]=pts[i],[a,b]=pts[i-1],d=Math.hypot(a-x,b-z);
    dist+=d;
    if(dist<=194)continue;
    const q=pts[Math.min(i+2,pts.length-1)],p=pts[Math.max(i-2,0)];
    s+=translate(poly([[-8,-6],[7,0],[-8,6],[-3,0]],C.ice,C.ink,1.3),x,z,Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI);
    dist=0;
  }
  return s;
}
