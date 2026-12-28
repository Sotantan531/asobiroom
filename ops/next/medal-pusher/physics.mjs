// Compare the real table tick by tick and measure CPU time separately from
// wall time. JS timestamps are diagnostic values, not real-device FPS.
import assert from 'node:assert/strict';
import {get,prior,C,base,ext} from './fixture.mjs';
const before=await prior(base+'physics.js'),after=await get(base+'physics.js');
const {engine}=await get(base+'engine.js');
const {optimise}=await get(ext+'projection.js');
const {cup,crew,stream,validate,verify,signals,section,delay,finish}=await get(ext+'signals.js');
const time=()=>[performance.now(),process.cpuUsage()];
function measured([t,c]){
  const usage=process.cpuUsage(c);
  return {wallMs:Math.round(performance.now()-t),cpuMs:Math.round((usage.user+usage.system)/1000)};
}
function projections(){
  const random=stream(192);
  const ball=new C.Cylinder(.215,.215,.075,16);
  const panel=new C.Box(new C.Vec3(1.035,.125,.137));
  const patch=optimise(C);
  const v=()=>new C.Vec3(random()-.5,random()-.5,random()-.5);
  const q=()=>new C.Quaternion().setFromEuler(random()*3,random()*6,random()*3);
  const stock=C.ConvexPolyhedron.prototype.findSeparatingAxis;
  let hits=0;
  for(let i=0;i<3500;i++){
    const first=i%2?patch(ball):patch(panel).convexPolyhedronRepresentation;
    const a=v(),b=v(),r=q(),s=q();
    if(i%10===0){a.setZero();b.setZero()}
    if(i%7===0){r.set(0,0,0,1);s.setFromEuler(0,i*Math.PI/16,0)}
    if(i%13===0){r.setFromEuler(1e-13,0,0);s.setFromEuler(0,0,1e-13)}
    const left=new C.Vec3(),right=new C.Vec3();
    const orig=stock.call(first,ball,a,r,b,s,left);
    const next=first.findSeparatingAxis(ball,a,r,b,s,right);
    assert.equal(next,orig);
    if(orig){assert.deepEqual(left,right);hits++}
  }
  console.log('axes and contact normals',hits,'of 3500 were touching');
}
function history(entry,seed,ticks){
  const events=[];
  const start=time();
  const world=entry.table(C,(type,n,at)=>events.push({type,n,at}),stream(seed));
  const startup=measured(start);
  const state=[];
  const sample=time();
  for(let t=0;t<ticks;t++){
    if(t%74===0){
      const i=Math.round(t/74)%2;
      world.angle(i,((t*47)%71)-35);world.drop(i);
    }
    if(t===140)world.refill();
    if(t===210)world.launchers[0].held=true;
    if(t===344)world.launchers[0].held=false;
    world.tick();
    const bank=[...world.coins,...world.balls];
    const current=new Float64Array(bank.length*14);
    let n=0;
    for(const {kind,b} of bank){
      current[n++]=kind;
      for(const v of [b.position,b.velocity,b.angularVelocity,b.quaternion]){
        current[n++]=v.x;current[n++]=v.y;current[n++]=v.z;
      }
      current[n++]=b.quaternion.w;
    }
    state.push(current);
  }
  const simulation=measured(sample);
  console.log(entry===before?'legacy':'updated',{seed,ticks,startup,simulation});
  const info=world.summary();
  world.dispose();
  return {events,state,info};
}
function compare(seed,count,reverse=false){
  const a=history(reverse?after:before,seed,count);
  const b=history(reverse?before:after,seed,count);
  assert.deepEqual(a.events,b.events);
  assert.deepEqual(a.info,b.info);
  for(let i=0;i<count;i++)assert.deepEqual(a.state[i],b.state[i],'unequal tick '+i);
  console.log('matched',count,'world states and',a.events.length,'events');
}
function parade(mode,seed,rebuild=null){
  const exec=engine(C),score=signals(seed),start=time();
  let [frame]=exec({reset:true,buffers:[],parade:{mode,seed,rebuild}});
  const saved=[];
  const events=[];
  for(let t=0;t<finish;){
    const steps=Math.min(finish-t,t%6+1),inputs=[];
    for(let n=t;n<t+steps;n++){
      if(n<(rebuild?.proof.t||0)||n%270!==0&&n%270!==110)continue;
      const act=score[section(n+delay)];
      if(act)for(const i of n%270?[0]:[0,1]){
        inputs.push({command:'angle',i,at:n/90,value:act.light[i]},{command:'tap',i,at:n/90});
        inputs.push({command:'tap',i,at:n/90},{command:'fill',at:n/90});
      }
    }
    const frames=exec({steps,inputs,buffers:[frame.body.buffer]});
    for(const result of frames){
      frame=result;t++;
      const v=frame.parade;
      assert.equal(v.proof.t,t);
      if(t%37===0)assert.equal(validate(mode,seed,v.proof,true).score,v.score);
      if([372,1302].includes(t))saved.push(v);
      for(const e of frame.events)if(['stock','glow','checker','launch'].includes(e.type))events.push([t,e.type,e.n]);
    }
  }
  const {proof,score:points,uncertain,reserve}=frame.parade;
  assert.ok(!uncertain);
  assert.ok(verify(mode,seed,proof,points));
  assert.equal(reserve,0);
  assert.equal(frame.info.refills,0);assert.equal(frame.info.used,18);
  assert.equal(events.filter(([,k])=>k==='stock').length,6);
  assert.ok(events.filter(([,k])=>k==='glow').length>0);
  const last=exec({steps:2,inputs:[],buffers:[]}).at(-1);
  assert.deepEqual(last.parade,frame.parade);
  assert.deepEqual(last.body,frame.body);
  console.log(mode,seed,points,measured(start),rebuild?'resume '+rebuild.proof.t:'full',JSON.stringify(proof));
  return {proof,saved,events};
}
const jobs=process.argv.slice(3);
if(!jobs.length||jobs.includes('normal')){
  projections();
  compare(202612,420);compare(13,420,true);
}
if(!jobs.length||jobs.includes('parade')){
  const run=parade(cup,202612);
  for(const save of run.saved){
    const next=parade(cup,202612,save);
    assert.deepEqual(next.proof,run.proof);
    assert.deepEqual(next.events,run.events);
  }
  parade(crew,2147483647);
}
console.log('PASS physical checks',jobs);
