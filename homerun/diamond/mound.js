// Distances are in metres. Velocity is quoted at release, not a constant
// average. Keep a single plate crossing for the target, swing and replay.
import {clamp} from '../../homerun/atbat.js?v=stadium1228a';

export const arsenal=[
  ['ストレート',145,162, .045, .1, 2260,'直線を待って、球の下側へ'],
  ['カーブ',101,121,-.43,-.4,2520,'山を描いたあとに沈む。最後まで待つ'],
  ['スライダー',125,144,.69,-.1,2420,'右へ鋭く抜ける。手元の変化に注目'],
  ['フォーク',128,143,.035,-.69,1060,'打者の前で落下。少し低めに構える'],
  ['シンカー',135,150,-.47,-.34,1960,'左下へ滑る。引きつけて低く狙う'],
  ['チェンジアップ',109,129,-.125,-.21,1510,'直球と同じ腕の振り。リズムを遅らせる'],
  ['ナックル',88,113,0,0,74,'揺れを追わず、通過位置で待つ'],
];
const bases=['GREEN PARK','BAY FIELD','SKY DOME'];
export const parks=['classic','bay','dome'];
export const venue=i=>bases[i];
export function randomFor(seed,salt){
  let u=(seed+Math.imul(salt,0x9e3779b1))|0;
  return ()=>{
    let t=u=(u+0x6D2B79F5)|0;
    t=Math.imul(t^t>>>15,t|1);
    t^=t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
export const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
export function atMonth(now=Date.now()){
  const t=new Date(now+32400000);
  return 100*t.getUTCFullYear()+t.getUTCMonth()+1;
}
export function windFor({name,park,seed,cross,carry}){
  if(park===2)return {x:0,z:0}; // closed roof
  if(name==='lab')return {x:cross,z:-carry};
  if(name==='battle'||name==='rush')return {x:0,z:0};
  const rng=randomFor(seed,park+24);
  const x=(rng()<.5?-1:1)*(1+Math.floor(rng()*(park===1?7:3)));
  const z=Math.floor(rng()*(park===1?8:6))-(park===1?5:3);
  return {x,z};
}
// Use the original game integrator in the moving air frame. Restore field
// coordinates after each physical step so the forecast has the same wind as
// the visible ball. The field-level reading rises gradually to full speed.
export function withWind(integrator,p,v,spin,legacy,dt){
  const w=spin.air,gain=.43+.57*clamp(p.y/13,0,1);
  const x=gain*w.x,z=gain*w.z;
  v.x-=x;v.z-=z;
  integrator(p,v,spin,legacy,dt);
  v.x+=x;v.z+=z;
  p.x+=x*dt;p.z+=z*dt;
}
// The rubber is 18.44 m away. The arm releases .65 m in front of it.
export const releaseDistance=18.44-.65;
// Preserve pitch duration and the last part of the break. During the
// first few frames the ball is still being carried towards the plate.
export const releasePhase=.060;
export const releasePoint={x:-.416,y:1.896,z:-releaseDistance*(1-releasePhase*(1+.041*(1-releasePhase)))};
export const pitchDuration=speed=>releaseDistance*1.041/(speed/3.6);
export function pitchAt(spec,clock,index){
  const {kind,speed,x,y,flutter}=spec;
  const [name,,,bx,by,rpm]=arsenal[kind];
  const duration=pitchDuration(speed);
  return {kind,speed,x,y,flutter,duration,index,name,bx,by,rpm,
    start:clock+.9,rarity:'normal',inZone:Math.abs(x)<=.45&&y>=.5&&y<=1.55};
}
export function path(p,q){
  // q = 1 at the plate. Each curve starts on the pitcher's fingers and
  // returns to its called location with the pitch-specific tangent.
  q=clamp(q,0,1.45);
  const u=q*(1+.041*(1-q));
  const bow=u*(1-u);
  const late=[0,1,1.45,2,1.15,.65,0][p.kind];
  const bend=-bow*(1+late*u);
  const lift=p.kind===1?.29:p.kind===5?.07:0;
  const seam=p.kind===6?bow*.5:0;
  return {
    x:p.x*u+p.bx*bend+seam*Math.sin(12*u+p.flutter),
    y:1.75+(p.y-1.75)*u+bow*(4.905*p.duration**2*(p.kind===0?.36:.6)+lift)+
      p.by*bend+seam*.72*Math.cos(9*u-p.flutter),
    z:-releaseDistance*(1-u),
  };
}
// During the short assisted swing, approach impact along the pitch curve.
// A late swing cannot pull a passed ball back from behind the plate.
export function pitchedFrame(p,seconds,delta){
  if(seconds>=0&&seconds<p.duration*.62){
    const q=Math.max(releasePhase,seconds/p.duration);
    const a=path(p,q),begin=path(p,releasePhase),w=((.62-q)/(.62-releasePhase))**2;
    return {...a,x:a.x+(releasePoint.x-begin.x)*w,y:a.y+(releasePoint.y-begin.y)*w};
  }
  if(delta==null||delta>.07||seconds<=p.duration+delta-.07)return path(p,seconds/p.duration);
  const s=clamp(1+(seconds-p.duration-delta)/.07,0,1);
  const adjust=delta*s;
  const centre=path(p,(seconds-adjust)/p.duration);
  const edge=path(p,(seconds-.84*adjust)/p.duration);
  return {x:edge.x,y:edge.y,z:centre.z};
}
export function plan(match,n){
  const {name,seed}=match;
  const rng=randomFor(seed,100+n);
  const order=[0,1,2,3,4,5,6],shuffle=randomFor(seed,9);
  for(let i=6;i>0;i--){
    const j=Math.floor(shuffle()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  if(name==='lab')return {kind:match.kind,speed:match.speed,x:match.dx/100,y:match.dy/100,flutter:seed*.001};
  if(name==='rush')return {kind:0,speed:200,x:(rng()-.5)*.56,y:.735+rng()*.52,flutter:0};
  if(name==='battle')return duelPitch(match.offer,seed,n);
  const grade=match.node||0;
  const kind=name==='yard'?order[n]:name==='rookie'&&grade<7?
    [0,[0,5],[0,2,4],[0,1,3],[0,6,4],[2,3,4],[1,3,5]][grade]:null;
  const id=Array.isArray(kind)?kind[n%kind.length]:kind??order[n%7];
  const [,lo,hi]=arsenal[id];
  const radius=name==='rookie'&&grade<3?.16:.32;
  let x=(rng()-.5)*radius*2,y=.995+(rng()-.5)*radius*1.95;
  if(name==='clutch'&&rng()<.24){
    if(rng()>.5)x=(rng()<.5?-1:1)*(.51+rng()*.115);
    else y=rng()<.5?.41:1.65;
  }
  return {kind:id,speed:Math.round(lo+rng()*(hi-lo)),x,y,flutter:rng()*Math.PI*2};
}
export function duelPitch({kind,speed,col,row},seed,n){
  return {kind,speed,x:(col-1)*.294,y:1.31-.31*row,flutter:randomFor(seed,n+109)()*Math.PI*2};
}

// The roof mesh in openPark uses 20 equally spaced elliptical bands, radius
// 170 m at its spring and a z scale of .83. Match their piecewise-linear
// heights so the ball and every defensive forecast see the same roof.
const roofSamples=Array.from({length:21},(_,i)=>32+33*Math.sin(i*Math.PI/40));
const radial=p=>Math.hypot(p.x,(p.z+70)/.83);
const ring=r=>clamp((170-r)*20/(170*.99),0,20);
export function ceilingAt(p){
  const r=radial(p);
  if(r>170)return Infinity;
  const n=ring(r),i=Math.min(19,Math.floor(n));
  return roofSamples[i]+(n-i)*(roofSamples[i+1]-roofSamples[i]);
}
export function underDome(integrate,p,v,spin,legacy,dt){
  integrate(p,v,spin,legacy,dt);
  if(p.y<31.9)return false;
  const roof=ceilingAt(p)-.075;
  if(p.y<roof)return false;
  const r=radial(p),i=Math.min(19,Math.floor(ring(r)));
  const gradient=r<1.7?0:(roofSamples[i]-roofSamples[i+1])*20/(170*.99*r);
  const nx=gradient*p.x,nz=gradient*(p.z+70)/(.83*.83);
  const dot=(v.x*nx-v.y+v.z*nz)/(1+nx*nx+nz*nz);
  p.y=roof-.003;
  if(dot>=0)return false;
  // Coated underside. Lose energy on impact, keep spin and allow the
  // shortened flight to be caught. No change to normal/hard/practice.
  v.x=.78*v.x-1.05*dot*nx;
  v.y=.78*v.y+1.05*dot;
  v.z=.78*v.z-1.05*dot*nz;
  return true;
}
