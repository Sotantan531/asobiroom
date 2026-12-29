import {PI,span,cos,sin,hypot,abs,add,min,max,mix,unit,circle} from '../engine/mason.js';
import {foil} from './tracery.js';
import {triforium} from './triforium.js';
import {insetBay} from '../world/moon.js';

// A bay is two intersecting pointed barrels. Their ridges rise towards the
// keystone. The diagonal groins meet the adjacent bays at the same impost.
function groin(m,w,d,h,r,ratio,style){
  const timber=style==='wood', dark=style==='crypt';
  const stone=timber?'wood':dark?'stone':'mould';
  const H=t=>Math.sqrt(max(0,1-abs(t)**1.57));
  function vault(x,z){
    const a=abs(x),b=abs(z);
    return h*(ratio*H(min(a,b))+(1-ratio)*H(max(a,b)));
  }
  const n=m.far?6:14;
  const uv=(i)=>Math.sin((i/n-.5)*PI);
  m.paint(dark?'damp':timber?'heart':'vault',dark?.91:.84);
  m.grid(n,n,(u,v,i,j)=>{
    const a=uv(i),b=uv(j),x=a*w*.5,z=b*d*.5;
    const e=.002;
    const t=vault(a,b);
    const norm=unit([(vault(a+e,b)-vault(a-e,b))/(e*w),-1,(vault(a,b+e)-vault(a,b-e))/(e*d)]);
    m.vert(x,t,z,...norm,x+.19*t,z-.17*t,.56+.37*t/h);
  });
  const samples=span(-PI*.5,PI*.5,n+2).map(sin);
  for(const s of [-1,1]){
    const path=samples.map(t=>[t*w*.5,h*H(t)-r*.24,s*t*d*.5]);
    m.paint(stone,.88).tube(path,r,m.far?5:9);
    if(!m.far){
      const dx=r*d/hypot(w,d),dz=-s*r*w/hypot(w,d);
      for(const k of [-1,1])m.paint(stone,1.13).tube(path.map(p=>add(p,[k*dx,r*.24,k*dz])),r*.43,7);
    }
  }
  for(const side of [-1,1]){
    const p=samples.map(t=>[w*.5*t,h*H(t)*ratio,d*.5*side]);
    const q=samples.map(t=>[w*.5*side,h*H(t)*ratio,d*.5*t]);
    m.paint(stone).tube(p,r*.97,m.far?5:8);
    m.tube(q,r*.96,m.far?5:8);
  }
  if(!m.far||w>6){
    m.paint(stone).lathe(0,h,0,[[-r*2.51,.66*r],[-1.8*r,1.13*r],[-1.54*r,1.89*r],[-r,2*r],[-.6*r,1.78*r],[-.43*r,1.83*r],[r,1.59*r]],m.far?6:12);
    if(!m.far)m.at(0,h-1.66*r,0,0,()=>m.paint(timber?'brass':'mould').tube(foil(0,0,0,2.15*r,8,40),.36*r,6),PI/2);
  }
}
export function vaults(yard,map){
  const bay=(room,x,z,w,d,y,h,r=.11,ratio=.86,style='stone')=>{
    const id='bay'+[w,d,h,r,ratio,style].map(v=>typeof v==='number'?v.toFixed(3):v).join('/');
    yard.put(yard.design(id,m=>groin(m,w,d,h,r,ratio,style)),{room,x,y,z},{near:w>8?23:9,shadow:false});
  };
  function rows(room,x0,z0,w,d,nx,nz,y,h,r,ratio,style){
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      bay(room,x0+(i+.5)*w/nx,z0+(j+.5)*d/nz,w/nx,d/nz,y,h,r,ratio,style);
    }
  }
  const slab=(room,x1,z1,x2,z2,y,material='vault')=>{
    const mat=material==='wood'?'wood':material==='damp'?'damp':'vault';
    const p={x:(x1+x2)/2,y,z:(z1+z2)/2,room};
    const w=x2-x1,d=z2-z1;
    yard.static(p,m=>{
      m.paint(mat,.71).box(0,0,0,w,.18,d);
      if(material==='wood'){
        const n=Math.ceil(d/2.57);
        for(let i=0;i<n;i++)m.paint('heart').box(0,-.22,((i+.5)/n-.5)*d,w,.23,.18,.017);
        for(const a of [-.36,.36])m.paint('wood').box(w*a,-.3,0,.28,.28,d,.017);
      }
    },{shadow:false});
  };
  for(const {x,y,z,w,d,material,room} of map.ceilings)slab(room,x-w/2,z-d/2,x+w/2,z+d/2,y,material);
  slab('nave',-11,-24,11,24,20.98);
  slab('entry',-17,24,17,31,10.96);
  for(const s of [-1,1]){
    const west=s<0;
    slab('entry',west?-17:11,19,west?-11:17,24,10.95);
    rows(west?'westLoft':'eastLoft',west?-11:6.9,-24,4.1,48,1,8,14.56,5.85,.136,.63);
    for(let k=-24;k<18;k+=6)if(!west||!insetBay(k))
      bay('nave',west?-8.95:8.95,k+3,4.1,6,3.61,2.08,.102,.94);
  }
  triforium(yard);
  rows('nave',-6.9,-24,13.8,48,1,8,13.26,7.67,.183,.776);
  rows('entry',-17,24,34,7,4,1,8.32,2.58,.131,.91);
  rows('apse',-17,-29,33,5,6,1,3.61,1.89,.102,.89);
  rows('procession',-17,-17,6,36,1,9,3.21,2.55,.141,.91);
  rows('cloister',-36,-17,5,36,1,9,3.14,2.56,.128,.92);
  slab('procession',-17,-17,-11,19,5.76);
  slab('cloister',-36,-17,-31,19,5.74);
  rows('confession',-36,19,19,12,3,2,3.82,1.91,.13,.92);
  rows('vespers',-17,-24,6,7,1,1,3.48,2.21);
  rows('library',22.07,-14,8.79,17,1,4,9.18,4.08,.152,.814);
  rows('library',19,-19,15,5,2,1,9.55,3.58,.133,.74);
  rows('library',19,3,15,4,2,1,9.55,3.58,.133,.74);
  for(const x of [19,30.86])rows('library',x,-14,3.14,17,1,4,9.71,3.52,.119,.77);
  slab('library',19,-19,34,7,13.34);
  slab('library',16,-19,19,-14.95,5.78);
  slab('library',16,1.5,19,7,5.77);
  rows('refectory',16,7,10,17,2,3,3.9,1.77,.105,.86,'wood');
  rows('abbot',11.14,-23.896,4.72,4.792,1,1,9.25,2.48,.127,.878);
  rows('archive',16,-29,8.5,10,1,2,3.83,1.84,.125,.92);
  rows('scriptorium',24.5,-29,9.5,10,1,2,3.93,1.81);
  // The lower passages have actual slab soffits. Keep the four open stair
  // wells and the depressed chapel free. None of these slabs span a stair.
  for(const q of [['ossuary',-7,-8,4,24],['ossuary',4,4,11,24],
    ['undercroft',-36,-1,-7,5],['undercroft',-25,-8,-15,-1],
    ['undercroft',-7,-25,-1.38,-8],['undercroft',1.38,-25,4,-8],['undercroft',-1.38,-16.24,1.38,-8],
    ['undercroft',4,-15.78,9,-10.18],
    ['works',11,6,22,24],['seal',-9,-34,9,-25],['escape',9,-33,34,-9],['escape',21,-9,27,5.63]]){
    slab(...q,-.233,'damp');
  }
  const low=(room,x,z,w,d,nx,nz)=>rows(room,x,z,w,d,nx,nz,-1.74,1.44,.094,.91,'crypt');
  low('ossuary',-3.48,.46,7.78,22.51,1,4);
  // The northern burial aisle opens into the raised chapel landing.
  // Carry the vault over that aperture, between the two actual arcades.
  rows('ossuary',-3.48,-8,7.48,8.46,1,1,-1.47,1.17,.094,.91,'crypt');
  low('ossuary',4.3,6.08,4.95,16.89,1,3);
  low('ossuary',-7,-8,3.52,32,1,6);
  low('undercroft',-36,-1,29,6,5,1);
  low('undercroft',-25,-8,10,7,2,1);
  low('undercroft',-7,-25,5,17,1,3);
  low('undercroft',-2,-16,6,8,1,2);
  low('undercroft',4,-15.78,9,5.6,2,1);
  // One continuous pointed barrel at each gate. Splitting it halfway
  // along Z would drop a joint through the head of the east grille.
  for(const x of [-9,2.07])low('seal',x,-34,6.93,9,1,1);
  low('seal',-2.07,-34,4.14,9,1,1);
  low('escape',9,-33,25,7,4,1);
  // Centre the postern on the last western bay, with its spring just
  // north of the end of the rock, clear of the moving ironwork.
  low('escape',13,-26,7,10,1,2);
  low('escape',13,-16,7,7,1,1);
  low('escape',28,-26,6,12,1,2);
  low('escape',20,-14,14,5,2,1);
  low('escape',21,-9,6,14.6,1,3);
  rows('chapel',4,-8,3,8.46,1,1,-1.64,1.24,.093,.94,'crypt');
  rows('chapel',4,.46,3,3.54,1,1,-1.64,1.24,.093,.94,'crypt');
  rows('chapel',7,-8,10,12,2,3,-3.51,1.48,.093,.96,'crypt');
}
