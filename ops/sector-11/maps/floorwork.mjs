import { C,circle,line,poly,diamond,translate,group,path,rect,tint,trace,tether,badge,ellipse } from './ink.mjs';
import { levelOf, decks, metres } from './atlas-data.mjs';
import { unit,X,Z,point,radial,rot,meta } from './symbols.mjs';
import { along } from './survey.mjs';

export const isCut=(q,level)=>{
  const cut=decks[level].base+1.54;
  return q.y<cut&&q.y+q.h>cut;
};
export const masonry=new Set(['wall','wellSide','wellEnd','altarSide','apseBase','retaining']);
export const inserts=new Set(['entry','glass','rose','grille','jamb']);
export const furniture=new Set(['pedestal','pew','reliquary','organ','stool','benchGarden','collapse',
  'barrel','crate','panel','screen','velvet','shelf','desk','chair','ladder','table','hearth','wardrobe',
  'bed','cart','mill','tomb','bones','altar','dial']);

function floor(q,ghost=false) {
  const x=X(q.x),z=Z(q.z),w=q.w*unit,d=q.d*unit;
  const base=ghost?'#18262e':tint(q.room);
  const pattern=ghost?'shadow':q.room==='procession'?'chess':q.material==='wood'?'parquet':'slabs';
  return translate(rect(-w/2,-d/2,w,d,base,base,.54)+rect(-w/2,-d/2,w,d,'url(#'+pattern+')'),
    x,z,0,1,ghost?'':meta('slab',q.room,q)+` data-w="${q.w}" data-d="${q.d}"`);
}
function runner(q) {
  const w=q.w*unit,d=q.d*unit;
  let s=rect(-w/2,-d/2,w,d,C.carpet,'#98705f',1.3);
  if(d>8&&w>8)s+=rect(-w/2+3,-d/2+3,w-6,d-6,'none','#a48565',.85);
  for(let i=-Math.floor((d-15)/32);i<=Math.floor((d-15)/32);i++)
    s+=diamond(0,16*i,Math.min(w/6,5),'none','#b1795c',.85);
  return translate(s,X(q.x),Z(q.z),rot(q));
}
function water(q) {
  const w=q.w*unit/2,d=q.d*unit/2;
  return translate(ellipse(0,0,w,d,'#233f4b','#38606a',.85)+ellipse(0,0,w,d,'url(#water)'),X(q.x),Z(q.z));
}
function stationary(q) {
  const r=unit*q.r;
  if(q.kind==='tree'){
    let v=circle(0,0,r,'#604739',C.timber,1.2);
    for(let i=0;i<6;i++)v+=translate(path(`M0 0Q-3 -9 1 -15L-3 ${-21-4*(i%3)}M1 -15L6 -21`,'none','#877e65',1.5),0,0,i*61+q.x*2);
    return translate(v,X(q.x),Z(q.z));
  }
  const fill=q.kind==='fountain'?'#1b3c47':'#ad9a79';
  let s=circle(0,0,r,fill,C.cut,1.2);
  if(q.kind==='fountain')s+=circle(0,0,r-5,'url(#water)',C.edge,1.6)+circle(0,0,r*.53,'none',C.trace,1.5);
  return translate(s,X(q.x),Z(q.z));
}
function furnishing(q) {
  const w=q.w*unit,d=q.d*unit,x=-w/2,z=-d/2;
  const stone=['altar','dial','mill','tomb','bones','collapse','pedestal','reliquary','hearth'].includes(q.kind);
  const fill=stone?'#4b5555':'#4b3d39',edge=stone?'#acaa97':'#ae8d6a',hi=stone?'#c2bca2':'#bd9c78';
  let s=rect(x,z,w,d,fill,edge,1.2);
  if(q.kind==='barrel')s=circle(0,0,w/2,fill,edge,1.3)+circle(0,0,w/2-2,'none',hi,.75);
  if(q.kind==='crate')s+=line(x,z,-x,-z,edge)+line(x,-z,-x,z,edge);
  if(q.kind==='pew'||q.kind==='chair'||q.kind==='benchGarden')
    s+=rect(x,z,w,2.7,edge)+line(x+2,z,x+2,-z,edge,1.9)+line(-x-2,z,-x-2,-z,edge,1.9);
  if(q.kind==='tomb'||q.kind==='altar'||q.kind==='pedestal'||q.kind==='hearth')s+=rect(x+3,z+3,w-6,d-6,'none',edge,1);
  if(q.kind==='tomb')s+=line(0,z*.64,0,-z*.64,hi,2)+line(x*.51,z*.3,-x*.51,z*.3,hi,2);
  if(q.kind==='organ'||q.kind==='shelf'||q.kind==='bones'||q.kind==='ladder'){
    for(let i=x+4;i<-x-1;i+=4)s+=line(i,z+1,i,-z-1,edge,1);
    s+=line(x,0,-x,0,edge,1.5);
  }
  if(q.kind==='bed')s+=rect(x+3,z+3,w-6,d*.23,edge)+line(x,z+d*.39,-x,z+d*.39,hi,1.1);
  if(q.kind==='wardrobe'||q.kind==='desk')s+=line(x/2,z,x/2,-z,edge,1.2)+line(-x/2,z,-x/2,-z,edge,1.2);
  if(q.kind==='mill'){
    for(const i of [-1,0,1])s+=circle(i*w*.29,0,Math.min(w*.117,d*.38),'none',edge,1.2)+circle(i*w*.29,0,2.25,edge);
  }
  return translate(s,X(q.x),Z(q.z),rot(q));
}
function wall(q) {
  const w=q.w*unit,d=q.d*unit;
  const s=rect(-w/2,-d/2,w,d,C.cut,'#f2dfbc',.85)+rect(-w/2,-d/2,w,d,'url(#hatch)');
  return translate(s,X(q.x),Z(q.z),rot(q));
}
function window(q) {
  const half=q.w*unit/2;
  let s=line(-half,0,half,0,C.ink,7.5)+line(-half,0,half,0,C.ice,1.7)+line(-half,-3,half,-3,C.trace,1)+line(-half,3,half,3,C.trace,1);
  if(q.kind==='entry')s+=rect(-half,-3,2*half,6,C.timber);
  if(q.kind==='grille'||q.kind==='glass') {
    for(let i=-half+6;i<half;i+=10)s+=line(i,-3,i,3,C.ice,.96);
  }
  return translate(s,X(q.x),Z(q.z),rot(q));
}
function rail(q) {
  const half=q.w*unit/2;
  let s=line(-half,0,half,0,C.edge,2.1);
  for(let i=0;i<=q.n;i+=2)s+=circle(half*(2*i/q.n-1),0,1.9,C.label);
  return translate(s,X(q.x),Z(q.z),rot(q));
}
function pier(q) {
  const r=q.r*unit;
  let s=circle(0,0,r*.94,C.cut,C.edge,1.35);
  if(r>=9.5) {
    for(const i of [0,1,2,3])s+=circle(...radial(0,0,r*.66,Math.PI*.5*i),r*.37,C.cut,C.edge,.9);
  }
  s+=circle(0,0,r*.55,'url(#hatch)',C.rule,.94);
  return translate(s,X(q.x),Z(q.z));
}
const stairColor='#609986';
export function stairPoint(f,t,side=0) {
  if(f.arc!==undefined) {
    const r=(f.inner+f.outer)/2+side*(f.outer-f.inner);
    return radial(f.x,f.z,r,f.start+f.arc*t);
  }
  const [x,z]=along(f,t),a=Math.atan2(f.z2-f.z1,f.x2-f.x1);
  return [x-f.w*side*Math.sin(a),z+f.w*side*Math.cos(a)];
}
export function tread(f,i) {
  const a=i/f.steps,b=(i+1)/f.steps;
  return [stairPoint(f,a,-.5),stairPoint(f,b,-.5),stairPoint(f,b,.5),stairPoint(f,a,.5)];
}
function staircase(f) {
  const lineAt=(a,b,offset=0)=>{
    const steps=f.arc?48:1;
    return Array.from({length:steps+1},(_,i)=>point(stairPoint(f,a+i*(b-a)/steps,offset)));
  };
  let s='';
  for(let i=0;i<f.steps;i++)
    s+=poly(tread(f,i).map(point),i%2?'#18323b':'#19353b',stairColor,1);
  for(const k of [-.5,.5])s+=trace(lineAt(0,1,k),C.jade,1.8);
  const offset=f.code==='I'?-.29:-.17;
  const stroke=lineAt(.11,.83,offset);
  const [x,z]=stroke.at(-1),[a,b]=stroke.at(-2);
  s+=trace(stroke,C.ink,4.9)+trace(stroke,C.jade,2.4)+
    translate(poly([[5,0],[-8,-5],[-5,0],[-8,5]],C.jade,C.ink,.92),x,z,Math.atan2(z-b,x-a)*180/Math.PI);
  const caption=`${f.code}　${f.name}　${metres(f.y1)} → ${metres(f.y2)} m　${f.steps} 段`;
  const ctl=([x,z],side)=>circle(X(x),Z(z),.18,C.jade,undefined,1,`data-end="${side}"`);
  return tether(caption,s+ctl(f.low,'low')+ctl(f.high,'high'),`data-flight="${f.code}" data-steps="${f.steps}"`);
}
export function stairBadge(f) {
  const [x,z]=point(f.arc?[f.x,f.z]:stairPoint(f,.5,f.code==='I'?.34:.134));
  return badge(x,z,f.code,15.1,C.jade);
}
export function floorwork(data,level) {
  const {m,flights}=data;
  const here=q=>levelOf(q.y)===level;
  const cut=q=>isCut(q,level);
  let v='';
  if(level===1) {
    const below=['nave','altar','entry','library','tower','east'];
    v+=group(m.floors.filter(f=>levelOf(f.y)===0&&below.includes(f.room)).map(f=>floor(f,true)).join(''),'opacity=".62"');
    v+=group(m.boxes.filter(f=>levelOf(f.y)===0&&['pew','table','shelf'].includes(f.kind)&&below.includes(f.room)).map(furnishing).join(''),'opacity=".24"');
  }
  v+=m.floors.filter(here).map(f=>floor(f)).join('');
  v+=m.rugs.filter(here).map(runner).join('');
  v+=m.water.filter(here).map(water).join('');
  v+=m.boxes.filter(q=>furniture.has(q.kind)&&here(q)).map(furnishing).join('');
  v+=m.cylinders.filter(q=>here(q)&&['jet','fountain','figure','tree','rope'].includes(q.kind)).map(stationary).join('');
  v+=flights.filter(f=>f.levels.includes(level)&&!(level===0&&f.code==='H')).map(staircase).join('');
  v+=m.rails.filter(here).map(rail).join('');
  v+=m.boxes.filter(q=>masonry.has(q.kind)&&cut(q)).map(wall).join('');
  v+=m.boxes.filter(q=>inserts.has(q.kind)&&cut(q)).map(window).join('');
  v+=m.piers.filter(cut).map(pier).join('');
  if(level===0){
    const hidden=flights.find(f=>f.code==='H');
    const outline=[stairPoint(hidden,0,-.5),stairPoint(hidden,0,.5),stairPoint(hidden,1,.5),stairPoint(hidden,1,-.5)];
    v+=poly(outline.map(point),C.ink,C.jade,1.8,'fill-opacity=".35" stroke-dasharray="7 4"');
    v+=group(staircase(hidden),'opacity=".51"');
  }
  return v;
}
