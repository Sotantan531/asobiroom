// The same UI controller as the real game with a clock and a steering
// source driven by this local test. No page or network access.
import assert from 'node:assert/strict';
import {Trial} from './trial.js';
import {port,career,cup,duet,date,custom,draw,draft,tour} from './port.js';
import {read,createBook} from './logbook.js';
import {at,film,checkpoint,recover} from './recording.js';
import {coach} from './coach.js';
import {verified,drive,ready,tally} from './physics.js';

const store=()=>{const data=new Map();return {
  getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)
};};
if(!globalThis.navigator)Object.defineProperty(globalThis,'navigator',{value:{}});
globalThis.localStorage=store();globalThis.sessionStorage=store();
const nodes=new Map();
function node(){
  return {firstElementChild:{style:{}},style:{},classList:{toggle(){}},
    blur(){},replaceChildren(...list){this.children=list;}};
}
globalThis.document={createElement:node,getElementById:id=>{
  if(!nodes.has(id))nodes.set(id,node());
  return nodes.get(id);
}};
function driver(spec,options={}){
  const events=[];
  const app={book:read(),input:{read:()=>coach(app.run.state),clear(){}},
    view:{open(){},resize(){},paint(pose){
      assert(Number.isFinite(pose.x+pose.z+pose.ms+pose.steer));
    }},
    animate(fn){this.draw=fn;},
    api:{post(score,proof){events.push({score,proof});},finish({score}){events.push({score});}},
    results(run){events.push({result:run.state.score});},
    waiting(run,score){events.push({confirmed:score});}
  };
  const run=app.run=new Trial(app,spec,options);
  run.reset();
  return {app,run,events};
}
async function advance(test,rate,limit=Infinity){
  let n=0;
  while(!test.run.finishing&&test.run.state.tick<limit){
    test.app.draw(n*1000/rate);n++;
    if(n>(test.run.spec.limit+4)*rate)throw Error('Timed out');
  }
  for(let i=0;i<6;i++)await Promise.resolve();
  return test.run.state;
}

for(let i=1;i<=24;i++){
  const spec=port(career,i);
  let compare;
  for(const fps of [12,30,60,120]){
    const current=driver(spec);
    const s=await advance(current,fps);
    assert(s.finish);
    assert.equal(current.events.length,2);
    assert.equal(current.events[0].score,s.score);
    assert.equal(current.events[1].result,s.score);
    assert.equal(s.stars,3);
    const packed=JSON.stringify([s.score,s.rows,s.controls]);
    if(!compare)compare=packed;
    assert.equal(packed,compare);
    const frames=film(spec,s.controls);
    const i=frames.length*.31;
    const first=JSON.stringify(at(frames,i));
    at(frames,i*3);
    assert.equal(JSON.stringify(at(frames,i)),first);
  }
  const starts=read().starts;
  for(const options of [{school:true,gate:spec.gates.length-1},{visitor:true}]){
    const guest=driver(spec,options);
    await advance(guest,60);
    assert.equal(guest.events.length,1);
    assert.equal(read().starts,starts);
  }
}
assert.equal(read().starts,96);
console.log('24 courses at 12/30/60/120 Hz, precise seeks, gate drills and guest record exclusion PASS');
const seat={index:1,turn:5,seed:12345},spec=port(duet,seat.seed);
const old=driver(spec,{seat});
await advance(old,60,322);
checkpoint(old.run);
const before=old.run.state.controls;
const copy={...seat,resumed:true};
const reload=driver(spec,{seat:copy});
assert.equal(reload.run.id,old.run.id);
assert.equal(reload.run.state.controls,before);
const recovered=await advance(reload,30);
assert(recovered.finish);
assert(verified(duet,seat.seed,reload.events[0].proof,reload.events[0].score,true));
assert.equal(reload.events.length,3);
const already=driver(spec,{seat:{...copy,confirmed:recovered.score}});
assert.equal(already.events.length,1);
assert.equal(already.events[0].confirmed,recovered.score);
assert.equal(recover(spec,{...copy,turn:6}),null);
assert.equal(recover(spec,{...copy,index:2}),null);
console.log('Sprint rejoin, confirmed finish and stale checkpoints PASS');
const plan=port(custom,1,'1011iekni');
const rr=driver(plan);
assert((await advance(rr,30)).finish);
const seed=draw(420311);
let passed=0,clean=0;
for(let i=0;i<240;i++){
  let last=seed(9)-4;
  let layout='1'+seed(4)+seed(4)+seed(3)+String.fromCharCode(last+105);
  const count=seed(10)+3;
  for(let j=1;j<count;j++){
    last=Math.min(8,Math.max(-8,last+seed(17)-8));
    layout+=String.fromCharCode(last+105);
  }
  const model=ready(port(custom,1,layout));
  while(!model.done)drive(model,coach(model));
  if(model.finish)passed++;
  if(tally(model).clean===count)clean++;
}
assert.equal(passed,240);
console.log('240 user-generated layouts finished, clean laps',clean);
