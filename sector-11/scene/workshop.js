import {loadPack} from '../art/load.js';
import {orient} from '../engine/yard.js';

export const packs=['mourners','abbey','choir','vestry','reredos','crypt','mourner0','mourner1','mourner2','mourner3',
  'works','processionA','processionB','processionC','ossuary','scriptorium','refectory'];
const ranges={pew:6.2,chandelier:12,lantern:5.1,candlestand:6.3,hanging:7.1,organ:14,
  candles:5.6,candle:3.6,reliquary:6.2,reredos:18,altar:12,tomb:8.4,bones:8.3,bones2:8.3};
export async function workshop(yard,progress){
  const shapes={};
  const queue=packs.slice();
  let count=0;
  async function load(){
    while(queue.length){
      const name=queue.shift();
      const models=await loadPack(name);
      const enemy=name.startsWith('mourner');
      for(const [id,model] of Object.entries(models)){
        if(enemy){
          const g=model.parts[0].geometry;
          shapes[id]={vertices:g.attributes.position.array,index:g.index.array,stride:3};
        }
        const tinted=model.parts.filter(p=>p.material==='crystal');
        if(tinted.length){
          yard.model(id+'Clear',{parts:tinted,wicks:[]});
          model.parts=model.parts.filter(p=>p.material!=='crystal');
        }
        yard.model(id,model,enemy);
      }
      progress?.(++count/packs.length);
    }
  }
  await Promise.all(Array.from({length:4},load));
  for(const part of ['pose','head'])for(let j=0;j<4;j++){
    const id=part+j;
    yard.templates.set(id+'Far',yard.templates.get('small'+id));
  }
  return key=>shapes[key];
}

export function furnishing(yard,map){
  const hanging=[], lights=new Map(),others=[];
  let ossuary=0;
  for(const p of map.props){
    const id=p.id==='bones'&&(ossuary++%2)?'bones2':p.id;
    if(!yard.templates.has(id)){others.push(p);continue;}
    const swings=['hanging','chandelier','bell'].includes(id);
    const t=yard.put(id,p,{near:ranges[id]??8,dynamic:swings});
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
