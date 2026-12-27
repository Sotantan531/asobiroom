// node ops/next/sector-03/test.mjs SOURCE.json
// Keep the authorized input asset map outside git.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {apply} from './apply.mjs';

const files=JSON.parse(readFileSync(process.argv[2],'utf8'));
const clean=files['sector-03/rules.js'];
const duplicate={...files};
duplicate['sector-03/index.html']+='</head>';
assert.throws(()=>apply(duplicate),/Missing or ambiguous/);
const absent={...files};
delete absent['sector-03/game.js'];
assert.throws(()=>apply(absent),/Missing or ambiguous/);
assert.equal(absent['sector-03/rules.js'],clean);
apply(files);
assert.throws(()=>apply(files),/Missing or ambiguous/);
const moduleURL=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
const mapURL=moduleURL(files['sector-03/floor.js']);
const floor=await import(mapURL);
const studioURL=moduleURL(files['next/sector-03/studio-floor.js']);
const studio=await import(studioURL);
const logicURL=moduleURL(files['next/sector-03/patrol.js'].replace('/dev/sector-03/floor.js',mapURL).replace('./studio-floor.js',studioURL));
const patrol=await import(logicURL);
const classic=await import(moduleURL(clean.replace('./floor.js',mapURL)));
const rules=await import(moduleURL(files['sector-03/rules.js'].replace('./floor.js',mapURL).replace('/dev/refresh/next/sector-03/patrol.js',logicURL)));
const dist=studio.gap;
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
function replay(impl,seed,level) {
  const events=[];
  const game=impl.createGame((...args)=>events.push(args),random(seed));
  const s=game.start(level);
  game.update(.97,{forward:1,strafe:0,run:false});
  game.use();
  game.look(-.38,.04);
  for(let i=0;i<370;i++){
    if(i===131||i===212)game.lamp();
    game.update(1/45,{forward:i<60?.9:0,strafe:0,turn:i>75&&i<113?.3:0});
  }
  const {shift,...state}=s;
  return {state,events};
}
for(const level of Object.keys(rules.LEVELS))for(let seed=2;seed<22;seed++)
  assert.deepEqual(replay(rules,seed,level),replay(classic,seed,level));
console.log('PASS 60 classic state and event replays');

const positions=new Set(),orders=new Set();
for(let seed=0;seed<600;seed++) {
  const badges=patrol.circuit(random(17*seed));
  positions.add(badges.map(b=>b.shop).join(','));
  const sequence=badges.map(b=>b.minute);
  assert.equal(new Set(sequence).size,3);
  orders.add(sequence.map(m=>sequence.slice().sort((a,b)=>a-b).indexOf(m)).join(','));
  for(const b of badges)assert.equal(floor.sector(b.x,b.z),b.shop);
}
assert.equal(positions.size,18);assert.equal(orders.size,6);
console.log('PASS 600 seeds, 18 tag locations × 6 recording orders');

function create(level,seed){
  const events=[];
  const game=rules.createGame((type,data)=>events.push({type,data}),random(seed));
  const s=game.start(level,true);
  const q=s.shift;
  return {s,q,game,events};
}
const gap=floor.distance;
const look=(g,point)=>g.look(rules.angleDelta(rules.bearing(g.state.player,point),g.state.player.yaw),-g.state.player.pitch);
{
  const {s,game:g,q}=create('normal',91);
  const e=s.enemies[0];
  s.player={x:0,z:9.93,yaw:0,pitch:0};
  look(g,e);g.use();
  const orig={x:e.x,z:e.z};
  for(let i=0;i<42;i++)g.update(.1);
  assert(gap(e,orig)<.01&&e.glass);
  g.look(Math.PI,0);
  for(let i=0;i<12;i++)g.update(.1);
  assert(gap(e,orig)>.32&&!e.glass);
  s.player={x:0,z:-13.54,yaw:0,pitch:0};
  assert.equal(g.target(),12);assert.equal(g.use(),false);assert(!q.upper);
  g.home();assert(!s.shift);
}
{
  const {s,game:g,q}=create('easy',277);
  for(const b of q.badges){b.picked=true;s.off|=1<<b.shop;}
  s.player={x:0,z:-13.42,yaw:0,pitch:0};g.use();g.update(.98);
  assert(q.upper);
  const wrong=(q.order[0]+1)%3,site=studio.sites[wrong];
  s.player={x:site.x-Math.sign(site.x)*1.25,z:site.z+(site.x?0:1.26),yaw:0,pitch:0};
  assert(!g.use());
  assert(q.mistakes===1&&!q.queue.length&&q.echo.wake);
  for(let i=0;i<40;i++)g.update(.1);
  assert(q.echo.step>1);
  assert(!studio.blocked(q.echo.x,q.echo.z));
  s.player={x:3.68,z:2.64,yaw:Math.PI,pitch:0};
  assert(!g.use()&&!q.choice);
  q.queue=q.order.slice();
  s.player.yaw=0;
  assert(!g.use()&&!q.choice);
  q.queue=[];
  s.player={x:4.69,z:1.52,yaw:1.57,pitch:-.17};
  assert(!g.use()&&!q.employee);
  g.lamp();assert(g.use()&&q.employee);
}
console.log('PASS observed stop, release, lift lock, wrong order, pursuit, console guard, lamp clue');

{
  const {s}=create('normal',44);
  const ai=patrol.closing(s,rules.LEVELS.normal,()=>{},random(80),()=>{});
  const listener=s.enemies[1],interceptor=s.enemies[2];
  Object.assign(s.player,{x:0,z:0});
  Object.assign(listener,{x:-7,z:0,wake:true});
  assert(!floor.blocked(listener.x,listener.z));
  s.pace=1;
  ai.sense(.1);
  const quiet=ai.speed(listener);
  s.run=true;
  ai.sense(.1);
  assert(ai.speed(listener)>quiet);
  s.run=false;
  ai.sense(2.7);
  assert(ai.speed(listener)>quiet);
  ai.sense(1);
  assert.equal(ai.speed(listener),quiet);
  Object.assign(interceptor,{x:4,z:0,wake:true});
  assert(!floor.blocked(interceptor.x,interceptor.z));
  s.off=255;s.count=8;
  ai.sense(.1);
  assert(ai.steer(interceptor,null,true,4).z>0);
  for(const b of s.shift.badges)b.picked=true;
  ai.sense(.1);
  assert(ai.steer(interceptor,null,true,4).z<0);
}
console.log('PASS hearing range, memory expiry, destination prediction reversal');

// Find routes through the same measured footprints as the game, then walk
// them using WASD-style vectors. Do not set positions, timers or de-spawn
// enemies in the following end-to-end runs.
function occupancy(up) {
  const N=up?63:127,mid=(N-1)/2;
  const position=i=>({x:(i%N-mid)*.25,z:(Math.floor(i/N)-mid)*.25});
  const slot=p=>Math.round(p.x*4)+mid+(Math.round(p.z*4)+mid)*N;
  const points=Array.from({length:N*N},(_,i)=>position(i));
  const open=points.map(p=>!(up?studio:floor).blocked(p.x,p.z,.4));
  return (p,end,reach)=>{
    const start=slot(p),queued=[start],from=new Int32Array(points.length);
    from.fill(-1);from[start]=start;
    for(let k=0;k<queued.length;k++){
      let i=queued[k];
      if(gap(points[i],end)<reach){
        const trace=[];
        while(i!==start){trace.unshift(points[i]);i=from[i];}
        return trace;
      }
      for(const inc of [1,-1,N,-N]){
        const next=i+inc;
        if(!open[next]||from[next]!==-1)continue;
        from[next]=i;queued.push(next);
      }
    }
    throw Error('No path to '+JSON.stringify(end));
  };
}
const sale=occupancy(false),archive=occupancy(true);
function travel(g,t,reach=1.31) {
  const s=g.state,q=s.shift,p=s.player;
  const path=(q.upper?archive:sale)(p,t,reach);
  let tick=0;
  for(const next of path){
    while(gap(p,next)>.115) {
      const d=gap(p,next);
      assert(s.phase==='play','Captured in transit to '+JSON.stringify({t,p,e:s.killer}));
      if(++tick>2200)throw Error('Obstruction '+JSON.stringify({p,next}));
      const e=s.nearest;
      const wary=e&&e.stun<.19&&e.delay<.25&&gap(p,e)<5.75&&!s.exhausted;
      look(g,wary?e:next);
      if(wary&&!s.light&&!s.exhausted)g.lamp();
      if(!wary&&s.light)g.lamp();
      const a=rules.angleDelta(rules.bearing(p,next),p.yaw),r=Math.min(1,d*6);
      g.update(1/30,{forward:r*Math.cos(a),strafe:r*Math.sin(a),run:wary||s.wind>.66});
      assert(!(q.upper?studio:floor).blocked(p.x,p.z));
    }
  }
  look(g,t);
}
function task(g,o,id) {
  travel(g,o);
  assert.equal(g.target(),id,JSON.stringify({p:g.state.player,o,id,actual:g.target()}));
  assert(g.use(),JSON.stringify({o,id}));
}
function route(level,seed,outcome) {
  const {game:g,s,q,events}=create(level,seed);
  if(outcome==='usual') {
    for(const i of [1,2,3,4,5,6,7,0])task(g,floor.panels[i],i);
    travel(g,floor.EXIT,2.08);
    for(let n=0;n<130&&s.opening>0;n++) {
      const e=s.nearest;
      if(e&&e.stun<=0){
        look(g,e);if(!s.light&&!s.exhausted)g.lamp();
      }
      g.update(1/30);
    }
    assert(g.use());assert(!q.upper);
  } else {
    for(const b of q.badges){
      task(g,b,b.id);
      task(g,floor.panels[b.shop],b.shop);
    }
    assert.equal(patrol.progress(s),3);
    task(g,patrol.lift,12);
    assert(q.upper);
    g.update(.93);
    if(outcome==='mother'){
      travel(g,studio.sites[5]);
      if(!s.light)g.lamp();
      assert(g.use()&&q.employee);
      g.lamp();
    }
    for(const i of q.order)task(g,studio.sites[i],20+i);
    assert.deepEqual(q.queue,q.order);
    const mixer=outcome==='erase'?3:4;
    task(g,studio.sites[mixer],20+mixer);
    assert.equal(q.choice,mixer===3?'erase':'voice');
    task(g,studio.sites[6],26);
  }
  for(let i=0;i<5;i++)g.update(1);
  assert(s.phase==='end'&&s.success);
  assert.equal(events.filter(e=>e.type==='result').length,1);
  return {seconds:s.time,hits:s.hits};
}
for(const level of ['easy','normal','hard']) {
  for(const name of ['erase','voice','mother']) {
    const runs=Array.from({length:12},(_,i)=>route(level,92+i*8141,name));
    console.log('PASS',level,name,runs.length,'runs, max seconds',Math.ceil(Math.max(...runs.map(r=>r.seconds))));
  }
}
console.log('PASS all eight departments',route('easy',327,'usual'));
