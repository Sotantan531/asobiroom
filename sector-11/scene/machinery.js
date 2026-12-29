import {PI,TAU,cos,sin,min,max,abs,span,circle,local} from '../engine/mason.js';
import {fitting} from '../world/anchors.js';
import {orient} from '../engine/yard.js';
import {Matrix4} from '../engine/three.js';
import {pitch,guide,crankX,guideZ,upper,lower,gearPlane,links as count,linkPitch,roll,hoist,follower} from './train.js';
import {pointed,foil} from './tracery.js';
import {clamp,smooth} from '../sim/tuning.js';

const q=(p,x,y,z,s=1,rot=0)=>{
  const [a,b,c]=local(p,x*p.scale,y*p.scale,z*p.scale);
  return {room:p.room,x:a,y:b,z:c,scale:s*p.scale,rot:p.rot+rot};
};
const at=(t,p,tilt=0,roll=0)=>orient(t.matrix,p.x,p.y,p.z,p.rot,p.scale,tilt,roll);

function links(m,height,thick=1){
  const count=Math.ceil(height/(.103*thick)),gap=height/count;
  m.paint('iron',.82);
  if(m.far){
    m.tube([[0,0,0],[0,height,0]],.021*thick,5,true);
    return;
  }
  const path=span(0,TAU,10).map(t=>[cos(t)*gap*.303,sin(t)*gap*.641,0]);
  for(let j=0;j<count;j++){
    const t=(j+.5)*gap;
    const pts=path.map(([x,y])=>j%2?[0,t+y,x]:[x,t+y,0]);
    m.tube(pts,.102*gap,4);
  }
}
function beam(m,p){
  const timber=p.moving==='mill'?'wood':'heart';
  m.paint('basalt').box(0,0,0,5.92,.196,1.46,.036);
  m.paint('iron').box(0,.17,0,5.72,.182,1.37,.024);
  for(const x of [-2.776,2.776]){
    m.paint(timber).box(x,.32,-.16,.24,2.87,.86,.031);
    for(const y of [.49,1.33,2.62]){
      m.paint('iron').box(x,y,-.16,.304,.193,.912,.016);
      m.paint('steel').ball(x,y+.09,.288,.057);
    }
  }
  m.paint(timber).box(0,3.06,-.08,5.92,.35,.91,.044);
  m.paint('iron').box(0,1.376,-.29,5.86,.581,.53,.025);
  // Bearing blocks and through-shafts, not a gear glued on a wall.
  for(let i=-1;i<=1;i++){
    const x=i*pitch;
    m.paint('wood').box(x,.248,-.48,.38,2.91,.245,.03);
    m.paint('iron').box(x,1.33,-.61,.739,.658,.201,.05);
    m.at(x,1.657,-.57,0,()=>{
      m.paint('steel').lathe(0,0,0,[[0,.197],[.57,.197],[.67,.082],[1.05,.082],[1.07,.154],[1.113,.154]],12);
    },PI/2);
    m.paint('brass').tube(circle(x,1.657,.523,.177,17),.025,6);
  }
}
function headstock(m){
  for(const y of [lower,upper]){
    const low=y===lower;
    m.paint('wood').box(0,low?.246:y-.085,.057,.314,low?.54:.521,.405,.012);
    m.paint('iron').box(0,y-.113,.273,.339,.23,.082,.012);
    m.at(0,y,.286,0,()=>{
      m.paint('steel').lathe(0,0,0,[[0,.093],[.145,.093],[.172,.034],
        [.446,.034],[.464,.071],[.473,.065]],10);
    },PI*.5);
    for(const x of [-.129,.129]){
      m.paint('brass',.75).ball(x,y,.318,.018,.018,.016,6,4);
    }
  }
}
function balance(m){
  // Two halves bolted on either side of a channel for the chain.
  for(const s of [-1,1]){
    m.paint('damp',.864).box(.104*s,-.242,0,.117,.484,.189,.016);
    m.paint('stone',.685).box(0,-.242,.071*s,.114,.484,.05,.006);
  }
  for(const y of [-.234,-.159,.111,.201]){
    m.paint('iron').box(0,y,.105,.345,.047,.033,.006);
    for(const s of [-1,1]){
      m.box(.163*s,y,0,.026,.047,.206,.006);
      m.paint('brass').ball(.137*s,y+.023,.122,.012,.012,.012,5,3);
    }
  }
  m.paint('brass').tube(foil(0,0,.101,.091,4,16),.014,5);
  m.paint('steel').tube([[0,0,-.116],[0,0,.132]],.011,6,true);
  m.paint('brass').ball(0,0,.134,.021,.021,.016,6,4);
}
const twist=new Matrix4().makeRotationY(PI*.5);
function loop(yard,p,sign){
  const x=sign*crankX;
  yard.put(yard.design('headstock',headstock),q(p,x,0,0));
  const rear=yard.put('pulley',q(p,x,upper,guideZ),{dynamic:true});
  const front=yard.put('pulley',q(p,x,lower,guideZ),{dynamic:true});
  const weight=yard.put(yard.design('counterweight',balance),q(p,x+sign*guide,0,guideZ),{dynamic:true});
  const scale=p.scale*linkPitch/.103;
  const u=q(p,x,0,guideZ);
  const a=cos(p.rot)*p.scale,b=sin(p.rot)*p.scale;
  const chain=Array.from({length:count},(_,i)=>{
    const [dx,dy]=follower(i,0,sign);
    return yard.put('link',{x:u.x+a*dx,y:u.y+p.scale*dy,z:u.z-b*dx,room:u.room,scale,rot:p.rot},
      {near:4.9,shadow:false});
  });
  const geometry=yard.templates.get('link').g;
  let last=null;
  return lift=>{
    if(lift===last)return;
    last=lift;
    at(rear,rear.p,0,sign*lift/guide);
    at(front,front.p,0,sign*lift/guide);
    at(weight,{...weight.p,y:u.y+p.scale*follower(4,lift,sign)[1]});
    for(let i=0;i<count;i++){
      const [dx,dy,angle]=follower(i,lift,sign);
      const link=chain[i];
      orient(link.matrix,u.x+a*dx,u.y+p.scale*dy,u.z-b*dx,p.rot,scale,0,angle);
      if(i%2)link.matrix.multiply(twist);
      // Reuse the bounds between winding strokes. Culling still acts on
      // every link independently, even while the machine is stationary.
      yard.updateBounds(link,geometry);
    }
  };
}
function mill(yard,p){
  yard.put(yard.design('trestle-'+p.moving,m=>beam(m,p)),p);
  const gears=[-1,0,1].map(i=>yard.put('gear',q(p,i*pitch,1.657,gearPlane),{dynamic:true,near:8}));
  const lifts=[loop(yard,p,-1),loop(yard,p,1)];
  return (s,pulse)=>{
    const age=s.time-(p.moving==='mill'?s.leverAt:s.escapeAt);
    const {turn,lift}=hoist(age,pulse);
    for(let i=0;i<gears.length;i++)at(gears[i],gears[i].p,0,roll(i,turn));
    for(const drive of lifts)drive(lift);
  };
}
function wheel(m){
  m.at(0,0,0,0,()=>{
    m.paint('stone').lathe(0,0,0,[[-.174,1.345],[-.081,1.383],[.027,1.372],[.062,1.241],[.093,1.177],[.113,1.13]],48);
  },PI*.5);
  for(const r of [.348,.713,.927,1.238]){
    m.paint('brass').tube(circle(0,0,.108,r,48),.031,7);
    m.paint('shade').tube(circle(0,0,.109,r-.061,48),.024,6);
  }
  for(let i=0;i<24;i++){
    m.at(0,0,0,0,()=>{
      m.paint('iron').box(0,.936,.124,.023,.243,.025);
      m.paint(i%3?'brass':'gild').ball(0,1.24,.123,.036,.069,.052,7,4);
      if(i%2)return;
      m.paint('inlay').tube([[-.098,1.076,.129],[0,1.139,.137],[.089,1.016,.126]],.019,6);
      m.paint('shade').tube(foil(0,.511,.149,.177,4,24,.36),.029,6);
    },0,i*TAU/24);
  }
  for(let i=0;i<3;i++){
    m.at(0,0,0,0,()=>{
      m.paint('brass').tube([[-.074,.288,.191],[0,.88,.19],[.082,.286,.191]],.027,6);
      m.paint('iron').ball(0,.781,.222,.089,.107,.114,8,6);
      m.paint('gild').ball(0,.795,.339,.064,.076,.038,8,6);
    },0,i*TAU/3);
  }
  m.paint('brass').ball(0,0,.176,.288,.288,.121,14,7);
  m.paint('iron').tube(foil(0,0,.285,.217,5,30),.024,7);
}
function stoneWheel(yard,p){
  yard.static(p,m=>{
    m.paint('basalt').box(0,-1.45,-.516,3.4,3.02,.81,.086);
    for(const s of [-1,1]){
      m.paint('stone').lathe(s*1.562,-1.45,0,[[0,.176],[.18,.216],[.231,.16],[2.71,.16],[2.791,.193],[2.883,.232],[3.009,.206]],10);
      m.paint('brass').box(s*1.494,1.29,.151,.187,.23,.164,.019);
    }
    m.paint('gild').tube([[-.076,1.48,.119],[0,1.311,.155],[.076,1.48,.119]],.032,7);
  });
  const disk=yard.put(yard.design('lunar lock',wheel,false),p,{dynamic:true});
  return s=>{
    const drive=clamp((s.time-s.turnAt)/.47);
    const angle=(s.turns-1+smooth(drive))*TAU/3;
    at(disk,p,0,angle);
  };
}
function bellFrame(yard,p){
  yard.static(p,m=>{
    for(const s of [-1,1]){
      const x=s*1.532;
      m.paint('heart').box(x,0,.03,.348,5.83,.572,.048);
      for(const y of [.34,2.61,5.15]){
        m.paint('iron').box(x,y,.03,.403,.231,.616,.008);
        m.paint('brass').ball(x,y+.125,.334,.066);
      }
      m.paint('wood').box(x,0,0,.48,.228,2.728,.046);
      for(const sign of [-1,1]){
        m.at(x,1.237,sign*.671,0,()=>m.paint('wood').box(0,-1.34,0,.204,2.68,.228,.038),-.504*sign);
      }
    }
    m.paint('heart').box(0,5.727,0,4.07,.286,.71,.032);
    m.paint('steel').tube([[-1.858,5.392,0],[1.858,5.392,0]],.096,10,true);
    m.paint('iron').box(1.384,5.206,.354,.28,.41,1.018,.027);
  });
  const pulley=yard.put('pulley',q(p,1.38,5.136,.733),{dynamic:true});
  const rope=yard.put(yard.design('handrope',m=>{
    m.paint('oak').lathe(0,.652,0,[[0,.092],[.167,.06],[.325,.093],[.421,.049],[4.547,.049]],8);
    if(!m.far)for(let j=0;j<3;j++){
      const a=j*TAU/3;
      m.paint('linen',.661).tube(span(1.047,5.135,196).map(y=>[sin(y*51+a)*.037,y,cos(y*51+a)*.037]),.017,5);
    }
    m.paint('brass').lathe(0,.98,0,[[0,.062],[.074,.077],[.139,.059]],9);
  }),q(p,1.17,0,.733),{dynamic:true});
  return (s,pulse,bell)=>{
    const tilt=bell;
    at(pulley,pulley.p,0,tilt*2.86);
    at(rope,{...rope.p,y:rope.p.y-.205*clamp(tilt+.11,0,1)});
  };
}
function cabinet(m){
  // Axle posts bolted straight through the shared stone base.
  m.paint('basalt').box(.2,-1.08,.39,1.24,.193,1.02,.026);
  m.paint('iron').box(.2,-.91,.39,1.208,.124,1.031,.019);
  for(const s of [-1,1]){
    m.paint('wood').box(.2+s*.443,-.784,-.135,.141,1.107,.257,.012);
    m.paint('brass').box(.2+s*.443,-.416,.009,.155,.069,.029,.004);
    m.paint('iron').box(.2+s*.443,-.799,.059,.19,.166,.494,.016);
    m.at(.2+s*.443,-.773,.313,0,()=>{
      m.paint('iron').box(0,0,0,.087,.552,.077,.01);
    },-.595);
    for(const y of [-.693,.17])m.paint('steel').ball(.2+.443*s,y,.02,.026,.026,.026,7,4);
  }
  m.paint('heart').box(.2,-.779,-.071,1.058,1.116,.144,.012);
  m.paint('brass').box(.2,.312,-.032,1.121,.041,.179,.007);
  for(const y of [-.666,-.575])m.paint('iron').box(.2,y,.017,.979,.048,.087);
  // The empty bearing is also the outline of the missing gear.
  const x=.444,y=.127;
  m.paint('iron').tube(circle(x,y,.011,.249,29),.026,6);
  m.paint('brass').tube(circle(x,y,.017,.167,25),.009,6);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    m.paint('brass').ball(x+.249*sin(a),y+.249*cos(a),.034,.012,.012,.012,6,3);
  }
  m.at(x,y,0,0,()=>{
    m.paint('iron').lathe(0,0,0,[[0,.071],[.048,.056],[.067,.022],[.126,.022]],12);
  },PI/2);
}
function ratchet(yard,map){
  const p=map.sites.find(s=>s.type==='lever');
  const a={room:p.room,x:p.x,y:p.y,z:p.z-.338};
  yard.static(a,cabinet);
  const b={...a,z:a.z+.195};
  yard.put('leverbase',a);
  const pull=yard.put('lever',b,{dynamic:true});
  const spare=yard.put('gear',{...a,x:p.x+.444,y:p.y+.127,z:a.z+.089,scale:.258},{dynamic:true});
  return s=>{
    const turn=smooth(clamp((s.time-s.leverAt)/.63));
    at(pull,b,.53+1.843*turn);
    spare.active=s.lever;
    if(spare.active)at(spare,spare.p,0,hoist(s.time-s.leverAt).turn*3.88);
  };
}
export function machinery(yard,map,props){
  const actions=[ratchet(yard,map)];
  for(const p of props.others){
    if(p.id==='gears')actions.push(mill(yard,p));
    if(p.id==='wheel')actions.push(stoneWheel(yard,p));
    if(p.id==='bellworks')actions.push(bellFrame(yard,p));
    if(p.id==='chainDoor'){
      const bound=yard.static(p,m=>{
        for(const sign of [-1,1]){
          const path=span(-2.321,2.321,48).map(x=>[x,1.74+.14*x*x+sign*x*.231,.112]);
          m.paint('iron').tube(path,.033,6);
          for(let i=0;i<path.length;i++){
            const [x,y,z]=path[i];
            m.at(x,y,z,0,()=>m.tube(circle(0,0,0,.064,9,.607),.018,5),i%2*1.57,.2*x);
          }
        }
        m.paint('brass').box(0,1.56,.126,.336,.364,.176,.043);
      },{dynamic:true});
      actions.push((s,pulse,bell,fx)=>{
        const k=fx.chain??1;
        bound.active=k>0;at(bound,{...p,y:4.01*(1.-k)});
      });
    }
  }
  for(const h of props.hanging){
    const p=h.p;
    if(p.id==='bell')continue;
    const height=(fitting(p)??((p.chain??2.64)+.342)*1000)*.001;
    if(height>.069)yard.put(yard.design('chain/'+p.id+'/'+height.toFixed(3),m=>links(m,height,p.id==='chandelier'?1.08:.68)),
      {...p,scale:1},{near:p.id==='chandelier'?8:5});
  }
  return (s,time,fx)=>{
    const strike=max(s.bellAt,s.escapeAt+1.3);
    const age=s.time-strike;
    const bell=age>0&&age<25?.65*sin(age*2.65)*Math.exp(-age*(s.escape?.082:.271)):0;
    const pulse=fx.machine||0;
    for(const action of actions)action(s,pulse,bell,fx);
    for(const h of props.hanging){
      const p=h.p;
      if(p.id==='bell'){
        at(h,p,bell);continue;
      }
      const sway=(.011+.049*(fx.swing||0))*sin(time*1.441+p.z);
      at(h,p,sway*.476,sway);
    }
  };
}
