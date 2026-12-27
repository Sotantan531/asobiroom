import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {apply} from './apply.mjs';

const raw=JSON.parse(readFileSync(process.argv[2],'utf8'));
const main='labs/sector-04/route.js';
const original=raw[main];
const absent={...raw},duplicate={...raw};
delete absent[main];duplicate[main]+=original;
for(const map of [absent,duplicate]){
  const before=JSON.stringify(map);
  assert.throws(()=>apply(map),/Missing or ambiguous/);
  assert.equal(JSON.stringify(map),before);
}
apply(raw);
assert.throws(()=>apply(raw),/Missing or ambiguous/);
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const file=name=>raw['next/sector-04/'+name+'.js'];
const {limiter,preset,cap}=await import(uri(file('quality')));
for(const bad of ['2',null,NaN,-1,5,.6,[]])assert.equal(preset(bad),0);
for(const rate of [30,60,90,120,144]){
  for(const [index,hz] of [120,30,60,60,120].entries()){
    const clock=limiter();
    clock.set(index);
    let frames=0;
    for(let i=0;i<rate*20;i++)frames+=Number(clock.draw(Math.floor(i*120/rate)*1000/120));
    assert.ok(Math.abs(frames-Math.min(rate,hz)*20)<2,JSON.stringify({rate,hz,frames}));
    clock.reset();assert.equal(clock.draw(0),true);
  }
}
assert.ok(cap(4,390,844,3,true)>cap(2,390,844,3,true));
assert.ok(cap(1,390,844,3,true)<cap(2,390,844,3,true));
console.log('PASS presentation caps on simulated 30, 60, 90, 120 and 144 Hz displays');
const T=await import(uri(raw['billiards/vendor/three.core.min.js']));
const {meshTools}=await import(uri(raw['asobi-mesh.js']));
const {distanceDetail}=await import(uri(file('detail')));
const {behindWall}=await import(uri(file('equipment').replace('/dev/refresh/asobi-mesh.js',uri(raw['asobi-mesh.js']))));
{
  let rays=0,bypass=0;
  for(const left of [false,true])for(let i=0;i<30;i++)for(let j=-39;j<41;j++){
    const r={left,z:30},door=left?5:10,cam={x:5.01+i/6,z:30+j*.5};
    for(const box of [[1.52,.9,3.90,.09],[3.908,.134,2,2],[1.52,.071,3.88,.049]]){
      const [d,w,z,h]=box;
      const culled=behindWall(cam,r,...box);
      for(const a of [-1,-.5,0,.5,1])for(const b of [-1,-.5,0,.5,1]){
        const ray=(door-cam.x)/(door-cam.x+(left?-1:1)*(d+w*a));
        const y=cam.z-r.z+(r.z+z+h*b-cam.z)*ray;
        if(y>=0&&y<=4)assert.equal(culled,false);
        rays++;
      }
      if(culled)bypass++;
    }
  }
  assert.ok(bypass>8000);
  console.log('PASS',rays,'aperture probes with',bypass,'fully occluded hardware groups');
}
{
  const root=new T.Group(),figure=new T.Group();
  const {Batch,actor}=distanceDetail(T,meshTools(T),root);
  const b=new Batch();
  b.add(new T.SphereGeometry(1,18,13));
  b.tube(0xbb1155,[[0,0,0],[0,2,0],[0,4,0]],.035,8,12);
  const mesh=b.mesh(figure,new T.MeshPhongMaterial());
  const high=mesh.geometry;
  const lod=actor(figure);
  lod(48);assert.equal(mesh.geometry,high);
  lod(38);
  const low=mesh.geometry;
  assert.ok(low.index.count<high.index.count*.65);
  const a=low.attributes;
  const v=(src,i)=>new T.Vector3().fromBufferAttribute(src,i);
  for(let i=0;i<low.index.count;i+=3){
    const [ia,ib,ic]=low.index.array.slice(i,i+3);
    const A=v(a.position,ia),B=v(a.position,ib),C=v(a.position,ic);
    assert.ok(B.sub(A).cross(C.sub(A)).dot(v(a.normal,ia))>0,'inverted face');
  }
  lod(44);assert.equal(mesh.geometry,low);
  lod(53);assert.equal(mesh.geometry,high);
  const disposed=new Set();
  root.traverse(p=>disposed.add(p.geometry));
  assert.ok(disposed.has(high)&&disposed.has(low));
}
console.log('PASS near / distant grids, outward normals, hysteresis and disposal references');
const boardURI=uri(file('circuits')),pursuitURI=uri(file('pursuit'));
const board=await import(boardURI),pursuit=await import(pursuitURI);
const trialURI=uri(file('trial').replace('./circuits.js',boardURI).replace('./pursuit.js',pursuitURI));
const trial=await import(trialURI);
const logs=await import(uri(file('logbook').replace('./trial.js',trialURI)));
const old=await import(uri(original)),route=await import(uri(raw[main]));
const {stream}=board;
function replay(source,level,seed){
  const events=[];
  const g=source.mission(level,(k,g)=>events.push([k,g.time]),stream(seed));
  for(let i=0;i<3000&&!g.end;i++){
    g.tick(1/60,i<145?.72:0,i<195?-.76:0,i%237===2?1:0);
  }
  const {tick,...state}=g;
  return {state,events,direction:source.direction(g),bearing:source.steering(g)};
}
const levels=Object.keys(route.configs);
for(const level of levels)for(let k=1;k<=30;k++)assert.deepEqual(replay(route,level,k),replay(old,level,k));
console.log('PASS 90 classic state and event replays');

function repair(p,send){
  let steps=0;
  while(!board.test(p)){
    const next=board.hint(p);
    assert(next&&send(next.index,next.sign));
    assert(++steps<29);
  }
}
const darkPatterns=new Set();
for(let seed=10;seed<1510;seed++) {
  const tasks=board.circuits(seed*34327);
  for(const p of tasks) {
    assert(!board.test(p));
    if(p.station===6){
      assert.equal((p.current.toString(2).match(/1/g)||[]).length,3);
      darkPatterns.add(p.current);
    }
    const before=structuredClone(p.current);
    assert(!board.switchAt(p,13));
    repair(p,(i,sign)=>board.switchAt(p,i,sign));
    board.reset(p);
    assert.deepEqual(p.current,before);
  }
}
assert(darkPatterns.size>=12);
console.log('PASS 4500 board layouts, reset, 3 dark circuits, reachability; masks',darkPatterns.size);

const launch=(level,seed,data)=>{
  const events=[];
  const order=trial.ticket(level,seed,data);
  const g=route.mission(level,(type,state,e)=>events.push([type,state.time,e?.role]),order.random,order);
  return {g,q:g.shift,op:g.operator,events};
};
function to(g,x,z){
  const p=g.player;
  let frames=0;
  while(!g.end && Math.hypot(p.x-x,p.z-z)>.042) {
    if(frames++>520)throw Error('Blocked '+JSON.stringify({x,z,p}));
    g.yaw=Math.atan2(p.x-x,p.z-z);
    g.tick(1/60,1,0);
    assert(route.open(p.x,p.z));
  }
  assert(g.end!=='caught','caught at '+JSON.stringify({x,z,p}));
}
function dawn(g,first=false){
  if(first&&g.time-g.cycle.start<1.36)return;
  const old=g.cycle;
  let n=0;
  while(g.cycle===old||g.power.dark){
    g.tick(1/30);
    if(n++>550)throw Error('power');
  }
}
function run(level,seed,kind,restore){
  const {g,q,op,events}=launch(level,seed,restore);
  const snapshots=[];
  let refilled=true;
  for(let i=g.room.index;i<=10;i++){
    const r=g.room,target=route.rooms[i];
    assert.equal(r?.index,i);
    if(board.clippings.includes(i)&&kind==='chapel'){
      assert(op.inspect());
      assert(!op.inspect());
    }
    if(board.stations.includes(i)&&!trial.solved(q,i)){
      assert.equal(trial.required(q),i);
      const p=op.current();
      repair(p,(index,sign)=>op.touch(index,sign));
      assert(op.verify());
      assert(!op.verify());assert.deepEqual(op.current(),null);
      const point=op.snapshot();
      assert(trial.valid(point));snapshots.push(point);
      refilled=true;
    }
    if(i===10&&kind!=='block'){
      assert(op.transmit());assert(!op.transmit());
      refilled=true;
    }
    to(g,r.left?4.85:10.15,r.z+3.41);
    dawn(g,refilled);
    refilled=false;
    to(g,r.left?5.42:9.58,r.z+3.41);
    if(target){
      to(g,target.left?5.4:9.6,target.z+.56);
      to(g,target.left?4.84:10.16,target.z+.56);
    }else to(g,7.5,110.54);
  }
  assert.equal(g.end,'clear');
  assert.equal(trial.ending(q),kind);
  assert.equal(g.visited.size,10);
  assert.equal(q.done,7);assert.equal(!!restore,q.resumed);
  assert.equal(events.filter(([name])=>name==='clear').length,1);
  return {snapshots,time:g.time,cuts:g.cuts};
}
for(const level of levels){
  let max=0;
  for(let seed=1;seed<=30;seed++)for(const kind of ['block','return','chapel']){
    const run1=run(level,seed*737,kind);
    max=Math.max(max,run1.time);
    if(seed===1&&kind==='chapel')for(const saved of run1.snapshots)run(level,seed*737,kind,saved);
  }
  console.log('PASS 90 crossings + 3 checkpoint routes',level,'max seconds',Math.ceil(max));
}
// Accessible route using only the compass and forward input. The full
// browser run sends the equivalent keys to the existing controller.
for(const level of levels)for(let seed=1;seed<=40;seed++){
  const {g,q,op}=launch(level,seed*15371);
  for(let i=0;i<10&&!g.end;i++){
    const room=g.room,p=op.current();
    assert.equal(room?.index,i+1);
    if(p){
      repair(p,op.touch);
      assert(op.verify());
    }
    if(i>0)dawn(g);
    for(let frame=0;frame<390&&!g.end&&(!g.room||g.room===room);frame++){
      if(frame%15===0)g.yaw+=route.steering(g);
      g.tick(1/60,1,0);
    }
  }
  assert.equal(g.end,'clear');
  assert.equal(q.done,7);
}
console.log('PASS 120 compass-only input routes');

{
  const {g,q,op}=launch('normal',101);
  assert(!op.current()&&!op.whistle()&&!op.transmit());
  assert(!trial.valid(op.snapshot()));
  for(const v of [null,[],{version:2},{version:1,index:9,seed:-8},'{}'])assert(!trial.valid(v));
  const place=n=>{
    const r=g.room=route.rooms[n-1];
    Object.assign(g.player,{x:r.left?3:12,z:r.z+1});g.visited.add(n);
  };
  place(6);
  assert(!op.current()&&!op.verify());
  place(3);
  assert(!op.verify());assert.equal(q.misses,1);
  assert(op.help());assert(q.assisted);
  repair(op.current(),op.touch);
  assert(op.verify());
  const saved=op.snapshot();
  assert(trial.valid(saved));assert(!trial.valid({...saved,level:'all'}));
  assert.throws(()=>trial.ticket('hard',101,saved));
  place(10);assert(!op.transmit());
  g.room=null;g.player={x:7.5,z:110.5};
  assert.equal(route.direction(g).room,6);
  op.gate(true);assert(!g.end&&q.blocked);
}
console.log('PASS lock order, assisted tracking, bad checkpoints, reverse compass');

{
  const {g,q,op}=launch('hard',82);
  g.room=null;g.power.dark=true;
  Object.assign(g.player,{x:7.5,z:24});
  const [watch,listener,blocker,last]=g.enemies;
  for(const e of g.enemies)Object.assign(e,{x:7.5,z:15,heading:0,home:{x:7.5,z:15}});
  g.moving=true;
  assert(op.tiptoe());
  op.afterMove(.035);
  assert.equal(listener.mood,'listen');assert.equal(blocker.mood,'cut');
  assert.equal(watch.mood,'watch');assert.equal(last.mood,'scan');
  for(let i=0;i<38;i++)op.afterMove(.01);
  assert.equal(watch.mood,'hunt');assert(watch.seen);
  op.tiptoe();op.afterMove(.01);
  assert.equal(listener.mood,'hunt');assert.equal(last.mood,'hunt');
  assert(op.whistle());assert(!op.whistle());
  op.afterMove(.02);
  assert.equal(listener.mood,'lure');assert.equal(watch.mood,'lure');
  assert.equal(last.mood,'hunt');assert.equal(q.calls,1);
  g.room=route.rooms[1];
  for(let i=0;i<400;i++)op.afterMove(.0125);
  assert(!g.end&&!q.lure&&!q.quiet);
  op.disperse();
  assert(q.charge);
  assert(g.enemies.every(e=>route.dist(e,g.player)>7.9&&route.isHall(e.x,e.z)));
  g.room=null;Object.assign(g.enemies[0],g.player);op.afterMove(.0125);
  assert.equal(g.end,'caught');
}
console.log('PASS vision, quiet movement, hearing, intercept, pursuit, lure, refuge and capture');

{
  const db=new Map(),prefix='asobiroom.sector.dev.v1.04.pause.';
  globalThis.localStorage=globalThis.sessionStorage={
    getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),
  };
  const record=logs.preserve(key=>({save:value=>{db.set(key,JSON.stringify(value));return true;}}),'ledger');
  const ledger={easy:{attempts:7,cleared:4,fastest:30000,furthest:100}};
  const current={easy:{attempts:13,cleared:8,fastest:24000,furthest:100,note:'keep'},other:19};
  db.set('ledger',JSON.stringify(current));
  assert(record.finish(ledger,'easy',true));
  assert.deepEqual(JSON.parse(db.get('ledger')),{...current,easy:{...current.easy,attempts:14,cleared:9}});
  for(const value of ['{broken','[]','null','{"easy":"bad"}']){
    db.set('ledger',value);
    assert(!record.finish(ledger,'easy',false));
    assert.equal(db.get('ledger'),value);
  }
  const points=run('easy',53,'chapel').snapshots;
  db.set(prefix+'easy','bad');
  assert(!logs.shelter(points[0]));assert.equal(db.get(prefix+'easy'),'bad');
  assert.deepEqual(logs.checkpoint('easy'),points[0]);
  db.set(prefix+'easy',JSON.stringify(points[1]));
  assert(logs.shelter(points[2]));
  assert(!logs.shelter(points[0]));assert.deepEqual(JSON.parse(db.get(prefix+'easy')),points[2]);
}
console.log('PASS stale tab merge, unknown, malformed and checkpoint retention');
