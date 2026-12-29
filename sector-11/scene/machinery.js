import {PI,TAU,cos,sin,min,max,abs,span,circle,local} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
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
    const x=i*1.84;
    m.paint('wood').box(x,.248,-.48,.38,2.91,.245,.03);
    m.paint('iron').box(x,1.33,-.61,.739,.658,.201,.05);
    m.at(x,1.657,-.57,0,()=>{
      m.paint('steel').lathe(0,0,0,[[0,.197],[.57,.197],[.67,.096],[1.05,.096],[1.07,.154],[1.113,.154]],12);
    },PI/2);
    m.paint('brass').tube(circle(x,1.657,.523,.177,17),.025,6);
  }
}
function mill(yard,p){
  const list=[];
  yard.put(yard.design('trestle-'+p.moving,m=>beam(m,p)),p);
  const gears=[];
  for(let i=-1;i<=1;i++){
    const u=q(p,i*1.84,1.657,.22);
    gears.push(yard.put('gear',u,{dynamic:true,near:8}));
  }
  for(const s of [-1,1]){
    const x=s*2.157;
    const wp=q(p,x,2.869,.393);
    const pulley=yard.put('pulley',wp,{dynamic:true});
    const weight=yard.put(yard.design('counterweight',m=>{
      m.paint('stone').box(0,-.257,0,.31,.516,.237,.038);
      for(const y of [-.205,.115])m.paint('iron').box(0,y,0,.341,.08,.277,.012);
      m.paint('iron').tube(circle(0,.269,0,.057,10,1.4),.019,5);
      m.paint('brass').tube(foil(0,0,.132,.091,4,16),.014,5);
    }),q(p,x+s*.204,.911,.534),{dynamic:true});
    const chains=[];
    for(const sign of [-1,1]){
      const t=yard.put(yard.design('winch run',m=>links(m,2.752,.846)),q(p,x+sign*.214,.175,.441),{dynamic:true,near:7});
      chains.push(t);
    }
    list.push({pulley,weight,s,chains});
  }
  return (s,pulse)=>{
    const age=s.time-(p.moving==='mill'?s.leverAt:s.escapeAt);
    const driving=Number.isFinite(age)?max(0,age):0;
    const run=driving<.56?driving*driving/.56:2*driving-.56;
    const turn=min(12,run)*.65+.071*max(0,run-12)+pulse;
    for(let i=0;i<gears.length;i++){
      const t=gears[i];
      at(t,t.p,0,i===1?turn+PI/24:-turn);
    }
    for(const {pulley,weight,chains,s:sign} of list){
      at(pulley,pulley.p,0,sign*turn*2.9);
      const dy=(.5-.5*cos(turn*.82))*1.29*p.scale;
      at(weight,{...weight.p,y:weight.p.y+dy});
      for(let k=0;k<2;k++){
        const t=chains[k],offset=sign*(k?1:-1)*(turn*5%.164)*p.scale;
        at(t,{...t.p,y:t.p.y+offset});
      }
    }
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
function ratchet(yard,map){
  const p=map.sites.find(s=>s.type==='lever');
  const a={room:p.room,x:p.x,y:p.y,z:p.z-.226};
  const b={...a,z:a.z+.195};
  yard.put('leverbase',a);
  const pull=yard.put('lever',b,{dynamic:true});
  const spare=yard.put('gear',{...b,x:p.x+.444,y:p.y+.283,scale:.258});
  return s=>{
    const turn=smooth(clamp((s.time-s.leverAt)/.63));
    at(pull,b,.53+1.843*turn);
    spare.active=s.lever;
    at(spare,spare.p,0,s.lever?-(s.time-s.leverAt)*1.18:0);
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
    const ceiling=p.room==='nave'?21.09:p.room==='library'?13.36:
      p.room==='entry'?10.98:p.room==='procession'?5.82:p.y+(p.chain??2.64)+.342;
    const height=ceiling-p.y;
    if(height>.069)yard.put(yard.design('chain/'+height.toFixed(2),m=>links(m,height,p.id==='chandelier'?1.08:.68)),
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
