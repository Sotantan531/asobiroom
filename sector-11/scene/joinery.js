import {PI,TAU,span,cos,sin,hypot,min,max,mix,unit,circle,rand} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
import {pointed,foil} from './tracery.js';

function pull(m,x,y,z,R,k){
  m.at(x,y,z,k,()=>{
    m.paint('iron').box(0,-.16*R,0,.164*R,.336*R,.023,.009);
    m.paint('brass').tube(foil(0,0,.027,.116*R,6,30,.36),.012*R,6);
    m.paint('brass').ball(0,0,.042,.053*R,.053*R,.061*R,10,6);
    m.paint('brass').tube(circle(0,-.073*R,.1,.061*R,15,1.22),.012*R,6);
    if(!m.far){
      m.paint('heart').ball(0,-.093*R,.012,.014*R,.019*R,.009,7,4);
      for(const u of [-1,1])for(const v of [-1,1])
        m.paint('steel').ball(u*.059*R,v*.139*R,.016,.008,.008,.009,6,4);
    }
  });
}
// Origin at the hinge, closed leaf along +X. A door and its hardware use
// precisely the same rotation as the moving rectangle in the simulation.
export function leafDoor(m,w,h,d,double=false){
  const rnd=rand(42+Math.floor(h*1836));
  const n=Math.ceil(w/.168);
  m.paint('heart',.38).box(w*.5,0,0,w,h,d);
  for(let j=0;j<n;j++){
    const t=(j+.5)/n;
    m.paint(j%3?'wood':'oak',.781+.19*rnd()).box(w*t,.011,0,w/n-.004,h-.014,d*1.063,.006);
  }
  const R=double?1.73:1;
  for(const s of [-1,1]){
    const f=s*d*.47;
    for(const u of [.06*R,w-.06*R])m.paint('oak',.82).box(u,.034,f,.115*R,h-.072,.033,.006);
    for(const y of [.103*R,h-.176*R,h*.46]){
      m.paint('wood').box(w*.5,y,f,w-.092,.115*R,.041,.011);
    }
    for(let k=0;k<2;k++){
      const x=w*(.279+k*.442);
      const size=w*.377;
      const start=h*.519, peak=h*.824;
      m.paint('heart').tube(pointed(x,peak,f+s*.027,size,h*.101,m.far?4:10),.023*R,6);
      for(const v of [-1,1]){
        m.box(x+size*.5*v,start,f+s*.024,.054*R,peak-start,.041,.005);
      }
      if(!m.far){
        m.paint('oak').tube(foil(x,start+.152*h,f+s*.017,w*.127,4,24),R*.015,6);
        m.paint('brass',.69).tube(foil(x,start+.152*h,f+s*.022,w*.091,4,24),R*.008,5);
      }
    }
    for(const v of [.093,.476,.875]){
      const y=v*h,a=s*(d*.56+.018);
      m.paint('iron').box(w*.41,y-.052*R,a,w*.819,.104*R,.026,.005);
      m.paint('iron').lathe(.029,y,a,[[-.124*R,.033*R],[-.096*R,.043*R],[.089*R,.043*R],[.122*R,.033*R]],8);
      if(m.far)continue;
      for(const k of [-1,1]){
        const curl=span(0,1,18).map(t=>[w*(.695+t*.166-.129*sin(t*4.23)),y+k*.098*R*(1.-cos(t*5.312)),a]);
        m.paint('iron').tube(curl,.022*R,6);
      }
      for(let i=0;i<6;i++)m.paint('steel',.71).ball((i+.43)*w*.129,y,a+s*.012,.018*R,.018*R,.016,7,4);
      m.paint('brass',.74).box(w*.824,y-.038*R,a,.092*R,.076*R,.024,.007);
    }
    pull(m,w-.214*R,Math.min(h*.424,1.12*R),f+s*.061,R,s===1?0:PI);
  }
}
function ironGate(m,g){
  const {bars:n,w,h}=g;
  const r=g.barRadius||.025;
  for(let i=1;i<=n;i++){
    const x=w*(i/(n+1)-.5);
    m.paint('iron').lathe(x,0,0,[[0,r],[h-.133,r],[h-.087,r*1.59],[h,r]],8);
    if(!m.far){
      for(const f of [.24,.73])m.paint('brass',.48).lathe(x,h*f,0,[[0,.043],[.019,.05],[.033,.043]],7);
    }
  }
  for(const y of [.056,h*.24,h*.73,h-.104])m.paint('iron',.84).box(0,y-.036,0,w,.072,.075,.009);
  for(const s of [-1,1])m.paint('iron').box(s*(w*.5-.049),0,0,.089,h,.139,.009);
}
function slabDoor(m,g){
  const {w,h,d}=g;
  m.paint('basalt').box(0,0,0,w,h,d);
  for(const s of [-1,1]){
    m.at(0,0,0,s<0?PI:0,()=>{
      const z=d*.5+.008;
      m.paint('stone',.88).box(0,.02,z,w-.04,h-.04,.057,.016);
      m.paint('shade').box(0,.21,z+.031,w-.41,h-.42,.045,.01);
      m.paint('iron').box(0,h*.391,z+.067,w-.12,.055,.071);
      for(let j=0;j<7;j++){
        const x=(j-3)*.324;
        m.paint(j%2?'mould':'stone').box(x,.26,z+.067,.292,h-.481,.052,.014);
        m.paint('brass',.73).tube(pointed(x,h-.544,z+.097,.274,.245,5),.019,5);
      }
      for(const r of [.608,.528,.412])m.paint(r>.6?'iron':'brass').tube(circle(0,2.212,z+.123,r,m.far?18:40),.03,6);
      m.paint('brass').tube(foil(0,2.212,z+.138,.512,5,40,.437),.028,6);
      for(let k=0;k<5;k++){
        m.at(0,2.212,z+.122,0,()=>{
          m.paint('iron').box(0,.037,0,.059,.315,.051,.009);
          m.paint('brass').ball(0,.369,0,.041,.056,.056,7,5);
        },0,k*TAU/5);
      }
    });
  }
  m.paint('shade').box(0,0,0,w+.08,.13,d+.04);
}
function finalGate(m,g){
  const {w,h,d}=g;
  for(const s of [-1,1]){
    m.at(s*w*.5,0,0,s<0?0:PI,()=>leafDoor(m,w*.5,h,d,true));
    for(let j=0;j<4;j++){
      const x=s*(.127+j*w*.12);
      m.paint('iron').box(x,0,0,.091,h,d+.106,.021);
    }
  }
  for(const y of [.483,2.793])m.paint('iron').box(0,y,0,w,.17,d+.139,.023);
}
export function* doors(yard,map,secret,mensa){
  const panels=[],gates=[];
  for(const p of map.doors){
    const id=['door',p.w,p.h,p.d].join('/');
    panels.push(yard.put(yard.design(id,m=>leafDoor(m,p.w,p.h,p.d)),p,{dynamic:true,near:8}));
    yield .85+.023*panels.length/map.doors.length;
  }
  for(const p of map.gates){
    if(p.style==='books')gates.push(secret);
    else if(p.style==='altar')gates.push(mensa);
    else{
      const id='gate:'+p.id;
      gates.push(yard.put(yard.design(id,m=>p.style==='iron'?ironGate(m,p):p.style==='exit'?finalGate(m,p):slabDoor(m,p)),
        p,{dynamic:true,near:10}));
    }
    yield .873+.022*gates.length/map.gates.length;
  }
  const entry=map.walls.flatMap(w=>w.cuts).find(p=>p.type==='entry');
  const front=yard.design('great doors',m=>leafDoor(m,entry.w*.5,entry.h,.219,true));
  const leaves=[-1,1].map(s=>yard.put(front,{room:'entry',x:s*entry.w/2,y:0,z:entry.z},{dynamic:true,near:13}));
  return (s,fx)=>{
    for(let j=0;j<panels.length;j++){
      const q=s.doors[j];
      orient(panels[j].matrix,q.x,q.y,q.z,q.rot+q.angle);
    }
    for(let j=0;j<gates.length;j++){
      const q=s.gates[j],p=q.id==='lastDoor'?(1.-(fx.slamming??0))*q.progress:q.progress;
      orient(gates[j].matrix,q.x+q.dx*p,q.y+q.dy*p,q.z+q.dz*p,q.rot);
      gates[j].active=p<.998||q.dy===0;
    }
    const a=1.29*(fx.open??0);
    orient(leaves[0].matrix,-entry.w/2,0,entry.z,a);
    orient(leaves[1].matrix, entry.w/2,0,entry.z,PI-a);
  };
}
