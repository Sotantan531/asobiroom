// node --experimental-vm-modules ops/next/table-labs/test-tower.mjs PRIVATE_REFRESH_JSON
import assert from 'node:assert/strict';
import {fixtures,modules} from '../table-core/test-map.mjs';
import {tower} from './tower.js';
import {decode} from './tower-state.js';
import {examples} from './tower-book.js';
import {decide,stack} from './tower-kernel.js';
import {history,replay,valid} from './record.js';

const C=await modules(fixtures(process.argv[2]))('bowling/cannon-es.js');
const start=tower.initial();
assert.equal(tower.actions(start).length,51);
assert.equal(tower.play(start,[51,0]),null);
assert.equal(tower.play(start,[60,1]),null);
assert.equal(tower.play(start,['1',0]),null);
assert.equal(tower.play(start,[1,4]),null);
assert.equal(decide(C,start,-1),null);
assert.ok(tower.risk(start,25).margin>tower.risk(start,24).margin);
assert.ok(tower.allowed(start,tower.think(start).rows[0].action[0]));

let count=0,largest=0,bytes=0;
for(const lesson of examples){
  const doc=history(tower,{},start,lesson.proof,lesson.frames);
  const item=doc.record('study');
  assert.ok(valid(item));
  const copy=replay(tower,item);
  assert.deepEqual(doc.path,copy.path);
  for(let i=1;i<=doc.max;i++){
    const p=doc.path[i];
    assert.equal(new Set(p.slots).size,54);
    assert.equal(decode(p.frame,p.slots).length,54);
    assert.equal(stack(C,p).bodies.length,54);
    assert.ok(Number.isFinite(tower.measure(p)));
    count++;largest=Math.max(largest,p.frame.length);bytes+=p.frame.length;
  }
  const bad=structuredClone(item);bad.frames[0]='aAAAA';
  assert.throws(()=>replay(tower,bad));
  bad.frames=[];assert.equal(valid(bad),false);
  copy.seek(1);copy.put(tower.actions(copy.position)[0],true);
  copy.revert();assert.deepEqual(copy.path,doc.path);
}

// Recompute the collapse exercise from the saved, quantized checkpoint of
// each turn. Chunking and presentation must not affect any of the 54 poses.
const last=examples.at(-1);
let p=start;
for(let n=0;n<last.proof.length;n++){
  const [index]=last.proof[n];
  const before=structuredClone(p);
  const {action,frame}=decide(C,p,index);
  assert.deepEqual(p,before);
  assert.deepEqual(action,last.proof[n]);
  assert.equal(frame,last.frames[n]);
  p={...tower.play(p,action),frame};
}
assert.equal(p.win,2);
console.log('PASS 54 rigid bodies / 120 Hz / replay / undo / corrupt data / save / collapse',
  {lessons:examples.length,count,largest,bytes});
