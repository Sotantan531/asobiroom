import {PI,TAU,span,cos,sin,hypot,abs,add,min,max,mix,unit,circle,rand} from '../engine/mason.js';
import {base} from '../engine/yard.js';
import {pointed,archMesh,piers} from './tracery.js';
import {newel,spindle} from '../world/rails.js';
import {coping,crest} from './coping.js';
import {jambRadius} from '../world/reveals.js';
import {window} from './glass.js';
import {vaults} from './vault.js';
import {lightwell} from './lightwell.js';
import {chancel} from './chancel.js';
import {memorials} from './memorial.js';
import {oakWall} from './cells.js';
import {crossing} from './cosmati.js';

function paving(m,p){
  const {x,y,z,w,d,material,tiles,thickness}=p;
  const timber=material==='wood', l=x-w/2, b=z-d/2, r=x+w/2, f=z+d/2;
  const mat=tiles==='check'?'check':material==='wet'?'wet':'flags';
  const rnd=rand(Math.round(7+abs(x*z)*301));
  if(timber){
    m.paint('heart').box(x,y-thickness,z,w,thickness-(m.far?.003:.03),d);
    const n=Math.max(1,Math.round(w/.274)), width=w/n;
    for(let k=0;k<n;k++){
      const n2=Math.floor(d/3)+1, depth=d/n2;
      const offset=(rnd()-.5)*depth*.76;
      for(let j=0;j<n2;j++){
        const a=j?b+depth*j+offset:b;
        const c=j+1===n2?f:b+depth*(j+1)+offset;
        m.paint('wood',.76+rnd()*.41);
        const mid=l+(k+.5)*width;
        // The underside of a board sits in the joist. At a distance
        // keep its individual grain, length, tone and dark joint. The
        // bevel is a few millimetres wide and lies on the top edge.
        if(!m.far)m.box(mid,y-.043,(a+c)/2,width-.002,.043,c-a-.002,.004,true);
        else{
          const left=mid-width/2+.002,right=mid+width/2-.002;
          const front=c-.002,back=a+.002;
          m.face([left,y,front],[right,y,front],[right,y,back],[left,y,back],
            [[left,front],[right,front],[right,back],[left,back]],[0,1,0]);
        }
      }
    }
    return;
  }
  m.paint('stone',.73).box(x,y-thickness,z,w,thickness-.017,d);
  // A single unbroken UV lattice across every slab and room threshold.
  const pts=[[l,y,f],[r,y,f],[r,y,b],[l,y,b]];
  const s=Math.SQRT1_2;
  m.paint(mat).face(...pts,pts.map(([u,_,v])=>tiles==='check'?[(u+v)*s,(u-v)*s]:[u,v]));
  if(y===.6){
    m.paint('course').box(x,0,z,w,.41,d);
    m.paint('mould').box(x,.389,z,w+.06,.187,d+.06,.022);
  }
}
function carpet(m,p){
  const {x,y,z,w,d}=p;
  const rnd=rand(Math.floor(abs(z*45)+41));
  const n=Math.ceil(d/.21);
  const roll=span(0,n,n).map((_,i)=>{
    const v=i/n, dy=.009+sin(i*.271)*.001;
    return [
      [x-w*.5+(rnd()-.5)*.015,y+dy+rnd()*.006,z+(v-.5)*d],
      [x+w*.5+(rnd()-.5)*.015,y+dy+rnd()*.006,z+(v-.5)*d]
    ];
  });
  m.paint('runner');
  for(let i=0;i<n;i++){
    const a=roll[i], b=roll[i+1], v=(a[0][2]-z)/w,t=(b[0][2]-z)/w;
    m.face(b[0],b[1],a[1],a[0],[[0,t],[1,t],[1,v],[0,v]]);
  }
  for(const sign of [-1,1]){
    m.paint('velvet').tube(roll.map(q=>q[sign===-1?0:1]),.009,5);
    for(let i=0;i<n*.47;i++){
      const j=Math.floor(rnd()*n),p=roll[j][sign===-1?0:1];
      m.paint(i%2?'linen':'velvet',.69).face(p,add(p,[0,0,.017]),add(p,[sign*(.015+rnd()*.041),-.003,(rnd()-.5)*.083]));
    }
  }
}
function blocks(m,o){
  const {axis,fix,y,top,lo,hi,d,pieces,finish}=o, mat=finish==='damp'?'damp':'course';
  if(finish==='oak')return oakWall(m,o);
  if(finish==='wood'){
    m.paint('wood');
    for(const a of pieces)m.box(axis==='x'?a.x:a.z,a.y,0,a.w,a.h,a.d);
    return;
  }
  m.paint(mat);
  for(const a of pieces){
    const x=axis==='x'?a.x:a.z;
    m.paint(mat).box(x,a.y,0,a.w,a.h,a.d);
    if(abs(a.y-y)<.02&&a.h>.5){
      m.paint('shade').box(x,y+.008,0,a.w,.133,d+.122);
      m.paint('stone',.82).box(x,y+.115,0,a.w,.179,d+.078);
      m.paint('mould',.8).box(x,y+.262,0,a.w,.076,d+.126,.012);
      if(top-y>6.5){
        m.paint('shade').box(x,y+.319,0,a.w,.172,d+.056);
        m.paint('mould').box(x,y+.489,0,a.w,.058,d+.105);
      }
    }
  }
  if(top-y>3.4){
    m.paint('shade').box((lo+hi)/2,top-.199,0,hi-lo,.115,d+.094);
    m.paint('mould',.86).box((lo+hi)/2,top-.095,0,hi-lo,.095,d+.139);
  }
}
// The opening, jamb, archivolt and spandrel all use the same spring line
// as the visibility model and moving door. No rectangular wall behind them.
function jamb(m,c,damp){
  const {w,h,rise,d,type}=c;
  const mat=damp?'stone':'mould';
  const r=jambRadius(type,w);
  const z=.5*d;
  if(type==='door')for(const s of [-1,1])m.paint('heart').box(s*(.5*w-.0075),0,0,.0151,h,.09);
  const n=m.far?6:14;
  const profile=pointed(0,h,0,w,rise,n);
  if(rise>.016)for(let i=0;i<profile.length-1;i++){
    const a=profile[i],b=profile[i+1];
    const l=[a[0],h+rise,0],k=[b[0],h+rise,0];
    m.paint(damp?'damp':'course');
    for(const s of [-1,1]){
      const q=[a,b,k,l].map(([u,v])=>[u,v,z*s]);
      if(i===n-1)q.splice(2,1);
      if(i===n)q.pop();
      if(s===-1)q.reverse();
      const uv=q.map(([x,y])=>[x+c.at,y+c.y]);
      if(q.length===4)m.face(...q,uv);
      else m.face(...q,null,uv);
    }
    m.paint('shade').face([a[0],a[1],-z],[b[0],b[1],-z],[b[0],b[1],z],[a[0],a[1],z]);
  }
  for(const s of [-1,1]){
    const depth=s*(z+.018);
    for(const sign of [-1,1]){
      const a=sign*(w*.5+r*.79);
      m.paint(mat,.93).lathe(a,0,depth,[[0,r*1.28],[.13,r*1.4],[.23,r],[h-.24,r],[h-.19,1.19*r],
        [h-.11,1.28*r],[h,1.52*r]],m.far?8:9);
      if(!m.far){
        m.paint('shade').lathe(a+sign*r*1.15,0,depth,[[0,r*.814],[h,r*.814]],8);
        m.paint(mat).lathe(a+sign*r*1.86,0,depth,[[0,r*.46],[h,r*.46]],7);
      }
    }
    if(rise>.012){
      m.paint(mat).tube(pointed(0,h,depth,w+r*1.58,rise+r*.88,n),r,m.far?5:10);
      if(!m.far){
        m.paint('shade').tube(pointed(0,h,depth,w+r*3.78,rise+r*1.87,n),r*.853,7);
        m.paint(mat).tube(pointed(0,h,depth,w+r*5.21,rise+r*2.78,n),r*.51,7);
        m.paint('mould').box(0,h+rise+r*.45,depth,2*r,2.42*r,r*2.65,r*.32);
      }
    }
  }
  if(type==='glass'||type==='grille'){
    m.paint('shade').box(0,-.21,0,w+r*5.21,.193,d+.21,.023);
    m.paint('mould').box(0,-.087,0,w+r*5.98,.094,d+.34,.018);
  }
}
export function balustrade(m,w,h,n,style) {
  const timber=style==='wood', mat=timber?'oak':'stone', trim=timber?'brass':'mould';
  const step=w/n;
  m.paint(timber?'wood':'shade').box(0,.005,0,w,.117,.194,.014);
  m.paint(mat).box(0,.117,0,w,.04,.21,.009);
  m.paint(mat).box(0,h-.144,0,w,.043,.186,.009);
  if(timber){
    m.paint('wood').box(0,h-.104,0,w,.115,.21,.021);
    m.paint(trim,.86).box(0,h-.067,0,w,.026,.229,.006);
  }else coping(m,w,h,n);
  const v=h-.264,profile=spindle(h,timber,m.far);
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*w;
    m.paint(mat).lathe(x,.143,0,profile,m.far?timber?4:6:7);
    if(!timber&&i<n){
      const rib=pointed(x+step*.5,.14+v*.713,0,step,v*.254,m.far?3:6);
      const top=h-.122,g=.048;
      for(let j=1;j<rib.length;j++){
        const [a,y]=rib[j-1],[b,t]=rib[j];
        m.paint('stone',.73);
        m.face([a,y,g],[b,t,g],[b,top,g],[a,top,g],
          [[a,y],[b,t],[b,top],[a,top]],null,[.92,.92,.61,.61]);
        m.face([b,t,-g],[a,y,-g],[a,top,-g],[b,top,-g],
          [[b,t],[a,y],[a,top],[b,top]],null,[.92,.92,.61,.61]);
        m.paint('shade').face([a,y,-g],[b,t,-g],[b,t,g],[a,y,g]);
      }
      m.paint('mould').tube(rib,.047,m.far?4:7);
      if(!m.far&&h>.95){
        for(const s of [-1,1])m.paint('shade').tube(pointed(x+step*.5,.14+v*.69,s*.048,step,.262*v,6),.018,5);
      }
    }
    if(newel(i,n,w,h)){
      m.paint(mat).box(x,0,0,.172,h+.104,.224,.014);
      m.paint(trim).box(x,h+.072,0,.226,.053,.258,.009);
      if(timber)m.paint('oak').ball(x,h+.201,0,.084,.085,.084,8,5);
      else crest(m,x,h);
    }
  }
}
export function* masonry(yard,map){
  let built=0;
  const total=map.walls.length+map.arcades.length+map.piers.length+map.rails.length;
  const part=()=>.035+.355*(++built/total);
  const groups={};
  for(const f of map.floors)(groups[f.room]??=[]).push(f);
  for(const [room,fl] of Object.entries(groups)){
    const deck=fl.some(p=>p.material==='wood');
    const id=yard.design('floor/'+room,m=>{
      for(const p of fl)paving(m,p);
      if(room==='nave')crossing(m);
      for(const p of map.rugs)if(room===p.room)carpet(m,p);
    },deck);
    yard.put(id,base(room),{shadow:false,near:6.9});
    yield .035;
  }
  for(const wall of map.walls){
    const X=wall.axis==='x';
    const p={room:wall.room,rot:wall.rot,x:X?0:wall.fix,y:0,z:X?wall.fix:0};
    yard.static(p,m=>blocks(m,wall));
    for(const c of wall.cuts){
      const id=['jamb',c.type,c.d,c.w,c.h,c.rise,wall.finish].join('/');
      if(c.type!=='rose')yard.put(yard.design(id,m=>jamb(m,c,wall.finish==='damp')),c,{near:11});
      window(yard,c);
    }
    yield part();
  }
  for(const p of map.piers){
    const id=['pillar',p.style,p.r,p.h].join('/');
    yard.put(yard.design(id,m=>piers(m,p.r,p.h,p.style)),p,{near:p.style==='nave'?14:8});
    yield part();
  }
  const arcs=new Set();
  for(const a of map.arcades){
    const {x1,z1,x2,z2,room,y,rise,radius,style}=a;
    const key=[x1,z1,x2,z2,y].join(' ');
    yield part();
    if(arcs.has(key))continue;
    arcs.add(key);
    const w=hypot(x2-x1,z2-z1);
    const id=['rib',w.toFixed(3),rise,radius,style].join('/');
    yard.put(yard.design(id,m=>archMesh(m,w,rise,radius,style)),
      {room,x:(x1+x2)/2,y,z:(z1+z2)/2,rot:-Math.atan2(z2-z1,x2-x1)},{near:10});
  }
  for(const p of map.rails){
    yield part();
    const id=['rail',p.w.toFixed(3),p.h,p.style].join('/');
    yard.put(yard.design(id,m=>balustrade(m,p.w,p.h,p.n,p.style)),p,{near:8});
  }
  for(const q of map.boxes){
    if(q.kind==='spine'){
      yard.static(q,m=>m.paint('basalt').box(0,0,0,q.w,q.h,q.d));
    }
    if(['wellSide','wellEnd','apseBase','retaining'].includes(q.kind)){
      // Set the facing of the stair cheeks 9 mm proud of the adjacent
      // pavement and vault soffit. They used to share a vertical plane.
      const w=q.kind==='wellSide'?q.w+.018:q.w;
      yard.static(q,m=>m.paint('course').box(0,0,0,w,q.h,q.d));
    }
  }
  memorials(yard,map);
  yield .392;
  chancel(yard);
  lightwell(yard);
  yield .4;
  vaults(yard,map);
}
