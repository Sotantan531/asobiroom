// Test the installed text planes, not the wall builder's nominal endpoints.
// A carved sign is only useful when the player can stand close to it and
// read both lines without a pier, bookcase or set of bars in front of them.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {PLAYER} from '../../../sector-11/sim/tuning.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {doorShape,gateShape} from '../../../sector-11/sim/shapes.js';
import {probes} from './probes.mjs';

const {map,cast,entries,dispose}=await probes();
const space=createSpace(map,[...map.doors.map(p=>doorShape(p)),...map.gates.map(p=>gateShape(p))]);
let bad=0;
for(const [i,p] of map.glyphs.entries()){
  const backing=entries.find(e=>e.p===p&&e.id==='cartouche');
  const letters=entries.find(e=>e.p===p&&e!==backing);
  assert.ok(backing&&letters);
  const samples=[];
  const matrix=letters.mesh.matrixWorld;
  for(const x of [-.531,-.42,-.297,-.163,0,.163,.297,.42,.531])
    for(const y of [-.131,-.075,0,.075,.131])samples.push(new T.Vector3(x,y,.079).applyMatrix4(matrix));
  const skip=o=>o.p===p||o.t.dynamic;
  const back=new T.Vector3(0,0,-1).transformDirection(matrix);
  const wall=cast(null,new T.Vector3(0,0,.54).applyMatrix4(matrix),back,1.2,skip)-.54*p.scale;
  const mount=cast(null,new T.Vector3(0,0,-.35).applyMatrix4(matrix),back.clone().negate(),.44,
    e=>e!==backing);
  assert.ok(Number.isFinite(mount),'no physical mounting point');
  const anchor=wall-(.35*p.scale-mount);
  const floor=p.y<0?-4:p.y>5?6:0;
  let most=-1,seenFrom;
  for(const d of [1.59,2.04,1.23,2.41]){
    for(const x of [0,-.378,.378,-.73,.73]){
      const start=new T.Vector3(x,0,d).applyMatrix4(matrix);
      start.y=floor;
      try{space.ground(start,PLAYER);}catch{continue;}
      start.y+=1.62;
      const seen=samples.filter(q=>{
        const v=q.clone().sub(start),r=v.length();
        return cast(null,start,v.normalize(),r-.0001,skip)===Infinity;
      }).length;
      if(seen>most){most=seen;seenFrom=start;}
      if(seen===samples.length)break;
    }
    if(most===samples.length)break;
  }
  const ok=anchor<=.002&&most===samples.length;
  console.log(i,p.room,p.text,most,Math.round(anchor*1000),seenFrom?.toArray().map(x=>+x.toFixed(3)),ok?'ok':'CHECK');
  if(!ok)bad++;
}
dispose();
assert.equal(bad,0,'unreadable or unanchored plaque');
