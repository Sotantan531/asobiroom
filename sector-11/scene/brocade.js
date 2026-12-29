import {PI,TAU,span,hypot,sin,cos,rand,unit,circle,add,abs} from '../engine/mason.js';
import {foil} from './tracery.js';
import {script} from './relics.js';
import {monastic} from './cells.js';

function curtain(m,w,h,hanging=false){
  const n=m.far?48:79;
  // Hem depth varies with the gathered weight of the fabric. UV.y fixes
  // the upper seam to its rod in the wind vertex pass.
  const pattern=(u,v)=>.073*sin(u*44.6+v*.69)+.025*cos(u*87-v*.46)+.021*cos(61*u+v*3);
  const uv=(u,v)=>[(u-.5)*w*(1.-.085*v),v*h+.054+.023*sin(u*13.)-.045*v,pattern(u,v)+.059*(1.-v)**2];
  m.paint('curtain',hanging?'702a2b':'692b34');
  m.grid(n,m.far?6:18,(u,v)=>{
    const dx=(pattern(u+.847/n,v)-pattern(u-.847/n,v))*n/(w*1.694);
    const light=.81+.19*sin(u*45.+.13)*(.57+.43*v);
    m.vert(...uv(u,v),...unit([-dx,0,1]),u,v,light);
  });
  for(const y of [h+.007]){
    m.paint('oak').tube([[-.58*w,y,0],[.58*w,y,0]],.031,8,true);
    for(const s of [-1,1])m.paint('brass').ball(s*.583*w,y,0,.045,.056,.056,9,6);
    if(!m.far)for(let k=0;k<13;k++)m.at(w*(k/13-.455),y,0,PI/2,()=>m.paint('brass').tube(circle(0,0,0,.044,10),.007,5));
  }
}
function sheet(m){
  const point=(u,t)=>{
    const k=u-.5;
    const a=t>.558?(t-.558)/.442:0;
    const z=t>.558?.306+.025*sin(PI*a):-.456+t*1.367;
    const fold=.024*sin(u*18.48+t*1.252)+.015*sin(u*31.42)+.008*sin(14*t-u*9.6);
    return [k*(.917-.048*t),.017-a*.553+(1.-a)*fold+.061*k*k,z+a*fold*1.53];
  };
  m.paint('linen',.76);
  const n=m.far?10:22;
  for(let j=0;j<13;j++)for(let k=0;k<n;k++){
    const x=k/n,y=j/13;
    const p=point(x,y),q=point(x+1/n,y),a=point(x,y+1/13),b=point(x+1/n,y+1/13);
    m.face(a,b,q,p,[[x,y+1/13],[x+1/n,y+1/13],[x+1/n,y],[x,y]]);
  }
  for(const v of [.913,.955])m.paint('velvet').tube(span(0,1,n).map(u=>add(point(u,v),[0,0,.006])),.009,4);
}
function plan(m){
  m.paint('paper').box(0,.01,0,.657,.005,.44);
  const stroke=(x,z,u,v,r=.0019)=>m.paint('ink').tube([[x,.018,z],[u,.018,v]],r,4);
  function block(x,z,w,h){
    stroke(x,z,x+w,z);stroke(x+w,z,x+w,z+h);stroke(x+w,z+h,x,z+h);stroke(x,z+h,x,z);
  }
  block(-.301,-.2,.604,.4);
  block(-.291,-.186,.583,.372);
  block(-.237,-.139,.473,.282);
  block(-.064,-.139,.127,.282);
  block(-.197,-.093,.086,.191);
  block(.117,-.093,.097,.156);
  for(const side of [-1,1])for(let i=-3;i<=3;i++){
    const x=.048*side,z=.032*i;
    m.paint('ink').box(x,.017,z,.009,.004,.009);
  }
  for(let i=-7;i<=6;i++)stroke(.123,.011*i,.181,.011*i,.001);
  m.at(-.161,.021,.006,0,()=>m.paint('velvet').tube(circle(0,0,0,.024,16),.002,5),PI/2);
}
export function brocade(yard,others){
  monastic(yard,others);
  for(const p of others){
    if(p.id==='curtain'||p.id==='tapestry'){
      const wall=p.id==='tapestry';
      const id=yard.design(p.id+(p.width||''),m=>curtain(m,p.width??1.17,p.height??2.241,wall));
      yard.put(id,p,{near:10});
    }
    if(p.id==='cloth'){
      const q=p.room==='cellar'?p:{...p,rot:p.x<24?PI/2:-PI/2};
      yard.put(yard.design('shroud',sheet),q);
    }
    if(p.id==='paper')yard.put(yard.design('dry ink',m=>script(m,.264,.187,false),false),p,{limit:13,shadow:false});
    if(p.id==='plan')yard.put(yard.design('abbey drawing',plan,false),p,{limit:15,shadow:false});
  }
}
