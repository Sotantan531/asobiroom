import assert from 'node:assert/strict';
import {presenter} from '../../../sector-11/engine/presentation.js';
import {adaptiveSize} from '../../../sector-11/engine/timing.js';

const pending=new Set();
let lost=false,status=0,tickets=0,broken=false;
const gl={
  WAIT_FAILED:-1,TIMEOUT_EXPIRED:0,CONDITION_SATISFIED:1,ALREADY_SIGNALED:2,
  SYNC_GPU_COMMANDS_COMPLETE:3,
  isContextLost:()=>lost,
  fenceSync(condition,flags) {
    assert.equal(condition,3);
    assert.equal(flags,0);
    if(broken)return null;
    pending.add(++tickets);
    assert(pending.size<=2);
    return tickets;
  },
  clientWaitSync(ticket,flags,timeout) {
    assert.equal(flags,0);
    assert.equal(timeout,0);
    assert.equal(ticket,pending.values().next().value);
    return status;
  },
  deleteSync(ticket){assert(!lost&&pending.delete(ticket));}
};
const pace=presenter({getContext:()=>gl});
function deliver(){
  let ready=pace.ready();
  if(ready)pace.mark();
  return ready;
}
assert(deliver()&&deliver());
for(let i=0;i<200;i++)assert(!deliver());
assert.equal(tickets,2);
for(let i=0;i<240;i++){
  status=i%2?gl.CONDITION_SATISFIED:gl.ALREADY_SIGNALED;
  assert(deliver());
}
assert.equal(tickets,242);
lost=true;
pending.clear();
pace.reset();
assert(!deliver());
lost=false;
assert(deliver()&&deliver());
status=gl.WAIT_FAILED;
assert(deliver()&&deliver()&&!pending.size);
pace.reset();
broken=true;
assert(deliver()&&!pending.size);
broken=false;
pace.reset();
assert(deliver()&&pending.size===1);
pace.reset();
assert.equal(pending.size,0);

// Starting a run must consume all old menu / end frames. A long GPU
// queue should fall back to one pose on touch and eventually probe two.
status=gl.TIMEOUT_EXPIRED;
assert(deliver()&&deliver()&&!pace.ready(true,true));
status=gl.ALREADY_SIGNALED;
assert(pace.ready(true,true));
assert.equal(pending.size,0);
pace.mark();
status=gl.TIMEOUT_EXPIRED;
assert(!pace.ready(true,true));
assert.equal(pending.size,1);
assert(pace.ready(false,true));pace.mark();
for(let i=0;i<2;i++)assert(!pace.ready(false,true));
status=gl.CONDITION_SATISFIED;
for(let i=0;i<16;i++){
  assert(pace.ready(false,true));
  pace.mark();
  assert.equal(pending.size,1);
}
assert(pace.ready(false,true));pace.mark();
assert.equal(pending.size,2);
// Chromium can withhold the RAF instead of reporting a fence timeout.
assert(pace.ready(false,true,88));pace.mark();
assert.equal(pending.size,1);
for(let i=0;i<29;i++){
  assert(pace.ready(false,true,88));pace.mark();
  assert.equal(pending.size,1);
}
pace.reset();

globalThis.matchMedia=()=>({matches:true});
globalThis.devicePixelRatio=3;
const prefs={quality:'auto'};
const size=adaptiveSize({clientWidth:844,clientHeight:390},prefs);
const original=size.measure();
assert.equal(size.handheld,true);
assert.deepEqual(original,[844,390,1]);
function sequence(n,ms,play=false) {
  let changed=0;
  for(let k=0;k<n;k++)changed+=Number(size.sampleFrame(ms,play));
  return changed;
}
assert.equal(sequence(300,1000/30),0);
assert.equal(sequence(1,292),0);
assert.equal(sequence(1,34),0);
assert.equal(sequence(2,140),0);
assert.equal(sequence(1,3000),0);
assert.equal(sequence(3,156),1);
const reduced=size.measure();
assert(reduced[0]<original[0]&&reduced[2]===0);
assert.equal(size.aspect,844/390);
assert.equal(sequence(3,140),1);
assert.equal(sequence(400,600),0);
assert(sequence(5000,16,true)>1);
assert.deepEqual(size.measure(),original);
for(const [tier,q] of ['low','medium','high','ultra'].entries()){
  prefs.quality=q;
  const before=size.measure();
  assert.equal(before[2],tier);
  assert.equal(size.handheld,tier<=1);
  assert.equal(sequence(240,175,true),0);
  assert.deepEqual(size.measure(),before);
}
console.log('PASS first pose, touch backlog, two pending fences, zero waits, restoration, four fixed budgets, compact automatic overload and recovery');
