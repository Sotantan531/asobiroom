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
// The finished top is 76.3 cm deep. Begin the overhang on its
// front lip and roll the threads around the arris before they hang free.
function runner(m){
  const n=m.far?14:34, bend=m.far?2:5;
  function point(u,t){
    const a=.5*PI*Math.min(1,Math.max(0,t/.03));
    const d=Math.max(0,t-.03);
    const pleat=sin(27.61*u+4.*t)+.48*sin(62.37*u-3.68*t);
    const fold=.004+.007*(1.+.65*pleat);
    const x=.49*(u-.5)+d*.012*sin(u*17.)+.008*t;
    const y=fold*cos(a)-.015*(1.-cos(a))-d*(1.+.014*pleat);
    const z=Math.min(0,t)+(.015+fold)*sin(a)+d*(.047+.056*pleat);
    return [x,y,z];
  }
  const cuts=[...span(-.67,0,m.far?3:8),...span(0,.03,bend).slice(1),...span(.03,.494,m.far?4:9).slice(1)];
  m.paint('linen',.92);
  for(let j=1;j<cuts.length;j++)for(let i=0;i<n;i++){
    const a=cuts[j-1],b=cuts[j],x=i/n,y=(i+1)/n;
    m.face(point(x,b),point(y,b),point(y,a),point(x,a),[[x,b],[y,b],[y,a],[x,a]]);
  }
  for(const t of [.411,.426,.469]){
    m.paint('velvet',.749).tube(span(0,1,n).map(u=>add(point(u,t),[0,0,.004])),.004,4);
  }
  if(!m.far)for(const u of span(.014,.986,28)){
    const p=point(u,.494);
    m.paint('linen',.784).tube([p,add(p,[.002,-.014+.007*sin(69.*u),.002])],.0022,4);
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
export function brocade(yard,others){
  monastic(yard,others);
  for(const p of others){
    if(p.id==='curtain'||p.id==='tapestry'){
      const wall=p.id==='tapestry';
      const id=yard.design(p.id+(p.width||''),m=>curtain(m,p.width??1.17,p.height??2.241,wall));
      yard.put(id,p,{near:10});
    }
    if(p.id==='cloth'){
      yard.put(p.hem?yard.design('linen runner',runner):yard.design('shroud',sheet),p);
    }
    if(p.id==='paper')yard.put(yard.design('dry ink',m=>script(m,.264,.187,false),false),p,{limit:13,shadow:false});
  }
}
