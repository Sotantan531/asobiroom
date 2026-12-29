import {fitting} from '../world/anchors.js';
import {loadPack} from '../art/load.js';
import {orient} from '../engine/yard.js';
import {TAU,cos,sin,span} from '../engine/mason.js';

export const packs=['mourners','abbey','choir','vestry','reredos','crypt','mourner0','mourner1','mourner2','mourner3',
  'works','processionA','processionB','processionC','ossuary','scriptorium','refectory'];
const ranges={pew:6.2,chandelier:12,lantern:5.1,candlestand:6.3,hanging:7.1,organ:14,
  dresser:6.2,ironrail:5.45,scrolls:5.81,ewer:4.74,porringer:4.15,trencher:5.17,
  candles:5.6,candle:3.6,reliquary:6.2,reredos:18,altar:12,tomb:8.4,bones:8.3,bones2:8.3};
export async function workshop(yard,progress,signal){
  const shapes={};
  const queue=yard.handheld?['handheld/cloister','handheld/furnishings','handheld/carvings0','handheld/carvings1']:packs.slice();
  const total=queue.length;
  let count=0;
  async function load(){
    while(queue.length){
      const name=queue.shift();
      const models=await loadPack(name,signal);
      if(signal?.aborted)throw signal.reason;
      const enemy=name.startsWith('mourner')||name.startsWith('handheld/carvings');
      for(const [id,model] of Object.entries(models)){
        if(enemy){
          const g=model.parts[0].geometry;
          shapes[id]={vertices:g.attributes.position.array,index:g.index.array,stride:3};
        }
        if(name.startsWith('handheld/')){
          const bank=model.carved?yard.prefabricated:yard.templates;
          bank.set(id,{g:model.parts[0].geometry,wicks:model.wicks});
          continue;
        }
        const tinted=model.parts.filter(p=>p.material==='crystal');
        if(tinted.length){
          yard.model(id+'Clear',{parts:tinted,wicks:[]});
          model.parts=model.parts.filter(p=>p.material!=='crystal');
        }
        yard.model(id,model,enemy);
      }
      progress?.(++count/total);
    }
  }
  await Promise.all(Array.from({length:4},load));
  for(const part of ['pose','head'])for(let j=0;j<4;j++){
    const id=part+j;
    yard.templates.set(id+'Far',yard.templates.get('small'+id));
  }
  return key=>shapes[key];
}

// A chased iron neck connects the lamp's mounting plate to the nearest
// real wall, pier, wooden side board or stationary winch support.
function seat(m,depth){
  const k=depth*.001;
  m.paint('iron').box(0,.182,-k*.5,.066,.305,k+.006,.005);
  m.paint('brass',.71).box(0,.14,-.012,.083,.397,.024,.008);
  if(k>.064){
    m.paint('iron').box(0,.138,-k+.018,.115,.399,.04,.009);
    for(const y of [.225,.443]){
      m.paint('brass',.63).box(0,y,-k*.51,.088,.025,k,.004);
      if(!m.far)for(const s of [-1,1])m.paint('steel').ball(.043*s,y+.012,-k*.245,.007,.011,.011,6,4);
    }
  }
}
// An offering on a flat flagstone spreads sideways. Reserve the deep
// vertical wax sheets for the lip of a sarcophagus.
function drippings(m) {
  const drops=[[0,0,.183,.143,.012],[-.148,.083,.079,.045,.007],[.09,-.094,.057,.099,.009]];
  if(!m.far)drops.push([-.185,-.084,.034,.022,.004],[.01,-.143,.019,.017,.006]);
  const steps=m.far?15:41;
  for(const [x,z,w,d,h] of drops){
    const path=span(0,TAU,steps).map(a=>{
      const k=.96+.054*sin(7*a+11*x)+.12*sin(3*a+17*z)+.069*cos(13*a);
      return [w*k*sin(a),d*k*cos(a)];
    });
    const ring=(r,y)=>path.map(([u,v])=>[x+u*r,h*y,z+v*r]);
    const outer=ring(1,-.26),lip=ring(.928,.775),inner=ring(.58,1.06);
    m.paint('wax',.847);
    for(let j=0;j<steps;j++){
      const i=j+1;
      m.face(lip[j],outer[j],outer[i],lip[i],null,null,[.88,.36,.36,.94]);
      if(!m.far)m.face(inner[j],lip[j],lip[i],inner[i]);
      const edge=m.far?lip:inner;
      m.face([x,h*.767,z],edge[j],edge[i]);
    }
  }
}
export function furnishing(yard,map){
  yard.design('drippings',drippings);
  const hanging=[], lights=new Map(),others=[];
  let ossuary=0;
  for(const p of map.props){
    const id=p.id==='bones'&&(ossuary++%2)?'bones2':p.id;
    if(!yard.templates.has(id)){others.push(p);continue;}
    const swings=['hanging','chandelier','bell'].includes(id);
    const t=yard.put(id,p,{near:ranges[id]??8,dynamic:swings,limit:id==='drippings'?12:135});
    if(id==='lantern'){
      const depth=fitting(p)??100;
      if(depth>0)yard.put(yard.design('corbel/'+depth,m=>seat(m,depth)),
        {...p,y:p.y+.334*(p.scale-1),scale:1},{near:4});
    }
    if(swings)hanging.push(t);
    lights.set(p,t);
    if(yard.templates.has(id+'Clear'))yard.put(id+'Clear',p,{transparent:true,shadow:false,near:10,limit:18});
    if(id==='tomb'){
      const rz=p.rot+Math.PI*.5;
      yard.put('waxspill',{room:p.room,x:p.x+.51*Math.cos(p.rot)+.754*Math.sin(p.rot),y:p.y+.72,
        z:p.z+.754*Math.cos(p.rot)-.51*Math.sin(p.rot),rot:rz},{limit:13});
    }
  }
  return {hanging,lights,others};
}
export function hunters(yard,map,uniforms){
  const groups=map.hunters.map(h=>{
    const put=part=>Array.from({length:4},(_,j)=>yard.put(part+j,h,{near:6.4,always:true,dynamic:true}));
    return {bodies:put('pose'),heads:put('head')};
  });
  return (s)=>{
    for(let i=0;i<3;i++){
      const h=s.hunters[i];
      const {bodies,heads}=groups[i];
      for(let k=0;k<4;k++){
        bodies[k].active=h.pose===k;heads[k].active=h.expression===k;
        bodies[k].room=heads[k].room=h.room;
      }
      orient(bodies[h.pose].matrix,h.x,h.y,h.z,-h.yaw);
      heads[h.expression].matrix.copy(bodies[h.pose].matrix);
      uniforms.uActors.value[i].set(h.x,h.y,h.z,1);
    }
  };
}
