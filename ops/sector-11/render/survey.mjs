import {buildMap} from '../../../sector-11/world/map.js';
import {emitters} from '../../../sector-11/scene/lamps.js';
const m=buildMap();
const lights=emitters(m).map(({x,y,z,power})=>[x,y,z,power]);
const windows=m.walls.flatMap(o=>o.cuts.filter(c=>c.type==='glass'||c.type==='rose'));
const geometry=[...m.boxes,...m.cylinders].filter(a=>a.opaque!==false);
for(const a of m.floors) geometry.push({...a,y:a.y-a.thickness,h:a.thickness,kind:'slab'});
for(const a of m.ceilings)geometry.push({...a,h:.12,kind:'roof'});
for(const a of m.ramps){
  for(let i=0;i<a.steps;i++){
    const dx=(a.x2-a.x1)/a.steps,dy=(a.y2-a.y1)/a.steps,dz=(a.z2-a.z1)/a.steps;
    geometry.push({x:a.x1+dx*(i+.5),z:a.z1+dz*(i+.5),y:a.y1+dy*i-.19,w:a.w,d:Math.hypot(dx,dz),
      rot:Math.atan2(dx,dz),h:dy+.19,kind:'flight'});
  }
}
for(const a of m.props){
  if(['candlestand','pedestal','candles','fountain','altar','candle','reredos'].includes(a.id))
    geometry.push({...a,r:({candlestand:.18,candles:.201,candle:.037,fountain:1.83,reredos:1.4})[a.id]??.43,h:.17,kind:'support'});
}
console.log(JSON.stringify({geometry,lights,windows,props:m.props}));
