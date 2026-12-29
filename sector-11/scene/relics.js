import {PI,TAU,span,cos,sin,hypot,min,max,mix,circle,rand,add} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
import {foil} from './tracery.js';

const sector=TAU/5;
const arm=(r,a,z=0)=>[r*sin(a),r*cos(a),z];
function edge(maker,theta,r,z,side){
  const rnd=rand(1773+maker%5);
  return span(0,1,10).map((v,i)=>{
    const a=theta+(i>0&&i<10?(rnd()-.5)*.135:0)+side*.004;
    return arm(r*(.009+.991*v),a,z);
  });
}
// Five complementary fractures. A common fracture seed on either side of
// each seam lets the five physical pieces fit their original circular socket.
export function insignia(m,j,r=.296){
  const t=sector/2;
  const top=.036,bottom=-.03;
  const a=edge(j,-t,r,top,1),b=edge(j+1,t,r,top,-1);
  const arc=span(-t+.004,t-.004,18).map(q=>arm(r,q,top));
  const pts=[...a,...arc.slice(1,-1),...b.reverse()];
  const centre=[0,r*.57,top],base=[0,r*.57,bottom];
  const uv=([x,y])=>[x,y];
  for(let i=0;i<pts.length;i++){
    const p=pts[i],q=pts[(i+1)%pts.length];
    const u=[p[0],p[1],bottom],v=[q[0],q[1],bottom];
    m.paint('seal').face(centre,q,p,null,[uv(centre),uv(q),uv(p)]);
    m.paint('shade').face(base,u,v,null,[uv(base),uv(u),uv(v)]);
    m.paint(i>=10&&i<28?'brass':'stone').face(p,q,v,u);
  }
  const gold=(p,radius)=>m.paint('inlay').tube(p,radius,6);
  for(const r0 of [.25,.792,.928])gold(span(-t+.014,t-.014,18).map(q=>arm(r*r0,q,.039)),.005);
  const l=r*.614,depth=.047;
  for(const s of [-1,1]){
    const blade=[[0,r*.14,depth],[s*.044,r*.41,depth],[s*.039,l,depth],[0,r*.79,depth]];
    gold(blade,.005);
    m.paint('brass').face(blade[0],blade[1],blade[2],blade[3]);
    gold(span(0,1,15).map(q=>[s*(.035+.031*q+.015*sin(q*6)),r*(.42+.239*q),.044]),.005);
    for(const a of [.41,.465])m.paint('gild').ball(...arm(.258,s*a,.046),.008,.008,.008,6,4);
  }
  m.paint('inlay').tube(foil(0,l,.05,.028,4,24,.27),.006,6);
  m.paint('seal',.86).ball(0,l,.051,.017,.017,.016,8,6);
  for(let i=0;i<=j;i++){
    const d=(i-j*.5)*.053;
    gold([arm(r*.842,d,depth),arm(r*.897,d,depth)],.003);
  }
}
export function script(m,length=.33,width=.256,record=true){
  const rnd=rand(Math.floor(length*1443));
  const w=length*.5,d=width*.5;
  const edge=(x,z)=>.002+.033*(Math.abs(x/w)**7)*(.76+.21*sin(21*z));
  m.paint(record?'vellum':'paper');
  m.grid(13,4,(u,v)=>{
    const x=w*(2*u-1),z=d*(1-2*v);
    const dx=(edge(x+.001,z)-edge(x-.001,z))/.002;
    const s=1/hypot(1,dx);
    m.vert(x,edge(x,z),z,-dx*s,s,0,x,z);
  });
  for(const side of [-1,1]){
    m.paint('paper').tube(span(-d,d,8).map(z=>[side*w,edge(w,z),z]),.009,6,true);
  }
  for(let k=0;k<8;k++){
    const z=width*(-.35+.085*k),a=length*(.13+.19*rnd());
    const xy=span(-w*.731,a,19).map(x=>[x,edge(x,z)+.0022,z+.006*(rnd()-.5)]);
    m.paint('ink',1.3).tube(xy,.00142,3);
  }
  if(record){
    m.paint('velvet',1.43).lathe(w*.48,.003,d*.58,[[0,.021],[.004,.025],[.01,.023],[.012,.017]],10);
    m.at(w*.48,.015,d*.58,0,()=>m.paint('brass').tube(foil(0,0,0,.016,5,20),.0016,5),-PI*.5);
  }
}
const shardLean=-.151,shardFoot=.0286;
function tray(m){
  m.paint('brass').box(0,0,0,.324,.026,.129,.009);
  for(const s of [-1,1]){
    m.paint('iron').tube([[s*.149,.008,0],[s*.107,.053,.032],[s*.071,.104,.043]],.008,6,true);
    m.paint('brass').ball(s*.071,.104,.043,.013);
  }
  // The backplate follows the fractured slab. The two lips on its face
  // sit 0.4 mm behind the flush back so that the support never pierces it.
  m.at(0,shardFoot,0,0,()=>{
    m.paint('iron').box(0,-.001,-.0435,.027,.142,.021,.0032);
    for(const y of [.024,.112])m.paint('brass').box(0,y,-.035,.045,.014,.0092,.0026);
  },shardLean);
}
// The spare wheel hangs by its bored hub. A fork meant for fragments
// would cut across the fine teeth or leave the shaft suspended in space.
const wheelTilt=-.132;
function axle(m){
  m.paint('brass',.65).box(0,0,-.049,.305,.018,.246,.006);
  m.paint('iron').box(0,.018,-.049,.269,.012,.219,.004);
  m.paint('brass',.79).lathe(0,.028,-.101,[[0,.069],[.012,.071],[.018,.06],[.026,.058],
    [.053,.035],[.137,.023],[.168,.024],[.192,.035],[.199,.032],[.217,.029],[.264,.034]],16);
  for(const side of [-1,1]){
    const brace=span(0,1,8).map(t=>[side*(.117-.113*t),.034+.192*t*t,-.104]);
    m.paint('iron').tube(brace,.011,7);
    m.paint('brass').ball(.109*side,.033,.021,.01,.006,.01,9,5);
    m.paint('brass').ball(.112*side,.033,-.114,.012,.008,.012,9,5);
  }
  m.at(0,.31,0,0,()=>{
    m.paint('iron').lathe(0,-.133,0,[[0,.035],[.004,.049],[.016,.056],
      [.052,.055],[.061,.051],[.069,.039],[.071,.027]],16);
    m.paint('brass').lathe(0,-.073,0,[[0,.032],[.032,.032],[.036,.0216],
      [.118,.0216],[.123,.019],[.126,.012]],18);
  },PI*.5+wheelTilt);
}
function lockBook(m){
  m.paint('wood').box(-.021,-.34,-.151,.53,.72,.279,.016);
  for(const sign of [-1,1]){
    const x=sign*.161;
    m.paint('leather').box(x,-.3,.016,.134,.57,.174,.006);
    m.paint('brass').box(x,.175,.104,.13,.03,.012,.003);
  }
  m.paint('inlay').box(0,-.305,.087,.155,.622,.165,.015);
  for(const y of [-.224,.206])m.paint('iron').box(0,y,.165,.17,.033,.027,.004);
  m.paint('brass').tube(foil(0,0,.174,.059,4,20),.012,6);
}

export function relics(yard,map,u){
  const placed=[],insets=[],stand=yard.design('shard cradles',m=>tray(m),false);
  const support=yard.design('spare wheel axle',axle,false);
  const plate=map.gates.find(g=>g.style==='altar');
  for(let j=0;j<5;j++){
    const id=yard.design('fragment'+j,m=>insignia(m,j),false);
    const p={room:'altar',x:plate.x,y:plate.y+.57,z:plate.z+.63};
    insets.push(yard.put(id,p,{dynamic:true}));
  }
  const note=yard.design('monastic letter',m=>script(m),false);
  const secret=yard.design('secret volume',m=>lockBook(m),false);
  for(const p of map.sites){
    let t;
    if(p.type==='shard'){
      const b={...p,y:p.y-.215};
      yard.put(stand,b);
      t=yard.put('fragment'+p.group,{...p,y:b.y+shardFoot,tilt:shardLean});
    }
    if(p.type==='key'){
      t=yard.put('key',{...p,tilt:-PI/2,rot:-.32,y:p.y-.04745,scale:1.41});
    }
    if(p.type==='gear'){
      t=yard.put('gear',{...p,scale:.258,tilt:wheelTilt});
      yard.put(support,{...p,y:p.y-.31});
    }
    if(p.type==='record'){
      const q={...p,y:Math.floor((p.y+.16)*.5)*2+.0002};
      if(p.id==='sketch')q.y=6.0134; // runner in the abbot's office
      if(p.id==='fountain')q.y=.493;
      if(p.id==='epitaph')q.y=-4.821;
      t=yard.put(note,q);
    }
    if(p.type==='secret')t=yard.put(secret,p);
    if(t)placed.push({p,t});
  }
  return s=>{
    const g=s.gates.find(q=>q.style==='altar');
    for(let j=0;j<insets.length;j++){
      const t=insets[j];
      t.active=s.fragments.has(j);
      if(t.active){
        const depth=s.altar?.637:.593;
        orient(t.matrix,g.x+g.dx*g.progress,g.y+.57,g.z+depth,0,1,0,-sector*j);
      }
    }
    let closest=2.87;
    const spot=u.uRelic.value;
    spot.w=0;
    for(const {p,t} of placed){
      const q=s.sites.find(q=>q.id===p.id);
      t.active=!!q&&!q.taken;
      if(!t.active)continue;
      const dist=hypot(p.x-s.player.x,p.z-s.player.z,p.y-s.player.y-1);
      if(dist<closest){
        spot.set(p.x,p.y,p.z,s.focus?.id===p.id?1.81:1.-dist/2.87);
        closest=dist;
      }
    }
  };
}
