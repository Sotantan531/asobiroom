// Audit the static writing instruments themselves, including the ink
// reservoir, rolled parchment and covers of the closed volumes.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {collision} from './facets.mjs';
import {probes} from './probes.mjs';

const world=await probes(),{entries}=world;
const writing=new Set(['candle','tablelight','openbook','book','bookpile','quill',
  'scrolls','paper','hourglass','armillary','globe','plan','waxspill']);
const desks=entries.filter(e=>e.p.id==='desk');
const work=new T.Vector3(),hit=new T.Vector3();
let count=0,pairs=0;
const errors=[];
for(const desk of desks){
  const {x,y,z,room}=desk.p;
  const inverse=new T.Matrix4().copy(desk.t.matrix).invert();
  const on=entries.filter(e=>{
    if(!writing.has(e.p.id)||e.p.room!==room||e.t.dynamic)return false;
    const q=work.set(e.p.x,e.p.y,e.p.z).applyMatrix4(inverse);
    return Math.abs(q.x)<.91&&Math.abs(q.z)<.47&&Math.abs(q.y-.8)<.035;
  });
  count+=on.length;
  for(let i=0;i<on.length;i++)for(let j=0;j<i;j++){
    const a=on[i],b=on[j];
    // Melted wax can reach the foot of the very candlestick it ran off.
    const ids=[a.p.id,b.p.id].sort().join('/');
    if(ids==='tablelight/waxspill')continue;
    pairs++;
    if(collision(a,b,hit))errors.push({room,x,y,z,ids,at:hit.toArray().map(q=>+q.toFixed(4))});
  }
}
world.dispose();
if(errors.length)console.table(errors);
assert.equal(errors.length,0,'Desk object intersection');
assert(desks.length>=10&&count>=40&&pairs>=80);
console.log('PASS',{desks:desks.length,objects:count,pairs});
