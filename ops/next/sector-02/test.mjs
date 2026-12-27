// node ops/next/sector-02/test.mjs REFRESH.json
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { apply } from './apply.mjs';
const files=JSON.parse(readFileSync(process.argv[2],'utf8'));
const clean=files['sector-02/rules.js'];
const from=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
const classic=await import(from(clean));
const absent={...files};
delete absent['sector-02/game.js'];
assert.throws(()=>apply(absent),/Missing or ambiguous/);
assert.equal(absent['sector-02/rules.js'],clean);
const duplicate={...files,'sector-02/index.html':files['sector-02/index.html']+'</head>'};
assert.throws(()=>apply(duplicate),/Missing or ambiguous/);
apply(files);
assert.throws(()=>apply(files),/Missing or ambiguous/);
const rules=await import(from(files['sector-02/rules.js'].replace('/dev/refresh/next/sector-02/roster.js',
  from(files['next/sector-02/roster.js']))));
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const step=(g,t)=>{for(let i=0;i<Math.round(t*300);i++)g.update(1/300);};

// Replay identical control and random streams in the protected and patched
// implementations. Compare every sampled state and complete event ordering.
function replay(impl,level,seed) {
  const events=[],states=[],next=random(seed+1000);
  const g=impl.createGame((...args)=>events.push(args),random(seed));
  g.start(level);
  for(let i=0;i<80;i++){
    if(i===40){g.pause();step(g,3);g.pause();}
    step(g,.21);
    const {duty,...other}=g.state;
    states.push(structuredClone(other));
    if(g.state.phase==='end')break;
    g.look(next()<.6?0:next()<.5?-1:1);
    g.charge(next()<.12);
    g.action(next()<.8?g.state.target:g.state.needle);
  }
  return {events,states};
}
for(const level of Object.keys(rules.LEVELS))for(let seed=1;seed<=24;seed++)
  assert.deepEqual(replay(rules,level,seed),replay(classic,level,seed));
console.log('PASS classic replay ×72');

function test(night,level='normal',seed=1) {
  const events=[];
  const g=rules.createGame((type,data)=>events.push({type,data}),random(seed));
  const s=g.start(level,night);
  return {g,s,events};
}
{
  const {g,s,events}=test(1);
  g.camera();
  assert(!s.duty.monitor);
  g.look(s.enemies[0].side);
  g.camera();
  step(g,.28);assert.equal(s.duty.photos,0);
  g.pause();step(g,4);
  assert.equal(s.duty.photos,0);
  assert(Math.abs(s.time-.28)<.001);
  g.pause();step(g,.11);
  assert.equal(s.duty.photos,1);
  assert(s.duty.power<95);
  step(g,3.5);
  assert.equal(s.duty.monitor,0);
  assert(events.some(v=>v.type==='acoustic'&&v.data.kind==='above'));
  g.backup();assert(!s.duty.reserve && s.duty.power===100);
  g.backup();assert(!s.duty.reserve);
  g.look(-s.enemies[0].side);
  assert(g.action());
  assert.equal(s.duty.repels,0);
  assert(!s.enemies[0].retreat);
  g.home();
  assert.equal(s.duty,null);
}
{
  const {g,s}=test(2);
  g.look(s.enemies[1].side);g.camera();step(g,.7);
  assert.equal(s.duty.photos,0);
  g.look(s.enemies[0].side);assert(!s.duty.monitor);
  g.camera();step(g,.5);
  assert.equal(s.duty.photos,1);
  step(g,3);
  g.look(s.enemies[1].side);g.camera();step(g,.39);
  assert.equal(s.duty.photos,3);
  assert(g.action());
  assert.equal(s.duty.repels,1);
  assert(!s.duty.monitor);
  assert(s.enemies[1].retreat && !s.enemies[0].retreat);
}
{
  const {g,s,events}=test(3,'easy',234);
  while(!s.duty.fault&&s.time<10)step(g,.05);
  assert(s.duty.fault>0);
  g.look(s.enemies[0].side);
  g.camera();assert(!s.duty.monitor);
  assert(g.action() && s.duty.repels===1);
  g.backup();
  assert(!s.duty.fault && !s.duty.reserve);
  assert(events.some(e=>e.type==='restore'));
  g.camera();assert(s.duty.monitor);
  g.charge(true);
  assert(!s.duty.monitor);
  assert(!g.action());
  const before=s.duty.power;
  step(g,.65);
  assert(s.duty.power>before);
}
{
  const a=test(4,'easy',962),b=test(4,'easy',962);
  step(a.g,1.8);step(b.g,1.8);
  a.g.look(a.s.enemies[1].side);a.g.camera();
  step(a.g,2);step(b.g,2);
  assert(a.s.enemies[1].remaining<b.s.enemies[1].remaining);
  assert.equal(a.s.enemies[0].remaining,b.s.enemies[0].remaining);
}
{
  const {g,s,events}=test(5,'easy',74);
  step(g,12.12);
  assert(events.some(e=>e.type==='duet'));
  assert(events.some(e=>e.data?.kind==='cane')&&events.some(e=>e.data?.kind==='boot'));
  while(!s.enemies.some(e=>e.stage===4)&&s.phase==='play')step(g,.02);
  g.look(s.enemies.find(e=>e.stage===4).side);
  assert(g.action());
  assert.equal(s.cause,'flash');
  step(g,1.3);
  assert.equal(s.phase,'end');
  assert(!s.success);
}
console.log('PASS five rosters, grid outage, recharge, backup, fake cues, simultaneous threat, attention, delayed camera and capture');

// Play using only the actual displayed needle, energy and acoustic cues.
// No direct state mutation, hidden actor positions or forced result.
function survive(level,n,seed) {
  const hears=new Map();
  const g=rules.createGame((event,v)=>{
    if(event==='acoustic'&&['boot','cane'].includes(v.kind))hears.set(v.side,v.stage);
    if(event==='repel')hears.delete(v);
  },random(seed));
  const s=g.start(level,n);
  const cap=rules.LEVELS[level].capacity;
  let cool=0;
  while(s.phase==='play' && s.time<101){
    g.update(1/60);
    if(cool>0){cool--;continue;}
    const target=[...hears.entries()].sort((a,b)=>b[1]-a[1])[0];
    if(target&&target[1]>=3 && s.energy>=1 && !s.flashCooldown) {
      g.charge(false);g.look(target[0]);g.action();cool=9;
    } else if(s.energy<1 || s.energy<cap && (!target || target[1]<3) && (s.lockCooldown>.1 || s.energy<cap-.42)) {
      g.look(0);g.charge(true);
    } else {
      g.look(0);g.charge(false);
      if(!s.lockCooldown && rules.circleDistance(s.needle,s.target)<rules.getLockWindow(level)*.18) {
        g.action();cool=8;
      }
    }
  }
  step(g,6);
  return s.success ? s.time : 0;
}
for(const level of Object.keys(rules.LEVELS)){
  for(let n=1;n<=5;n++) {
    const times=Array.from({length:21},(_,i)=>survive(level,n,5100+i)).filter(Boolean);
    console.log(level,n,times.length+'/21','average',(times.reduce((sum,t)=>sum+t,0)/times.length).toFixed(2));
    assert.equal(times.length,21,level+n+' lost an ideal-input route');
  }
}
