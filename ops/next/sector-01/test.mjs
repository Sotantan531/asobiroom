// node ops/next/sector-01/test.mjs [authorized-local-DEV-source.json]
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { apply } from './apply.mjs';
import { newShift } from './shift.js';
import { arc,cell,createPlant,fits,gap,heading,line,nodes,pitch,route,start } from './corridor.js';
import { inspector } from './inspector.js';
import { sweep,scan,order,checkpoint,resume,keep,recover,validPoint,finalMessage,verdict,decode,tile } from './pump-radio.js';
import { rule,validMove } from '../arena/rules.mjs';
import { cadence,output,profiles,validQuality } from './pump-video.js';

if(process.argv[2]){
  const files=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const anchor='    detector: scanner(switches),';
  const before=files['sector-01/index.html'];
  const damaged={...files,'sector-01/simulation.js':files['sector-01/simulation.js']+anchor};
  assert.throws(()=>apply(damaged),/ambiguous/);
  assert.equal(damaged['sector-01/index.html'],before);
  apply(files);
  assert.throws(()=>apply(files),/ambiguous/);
  assert.ok(files['sector-01/game.js'].includes("const activityId = 'sector-09'"));
  assert.ok(files['sector-01/index.html'].includes('noindex'));
  console.log('PASS DEV overlay, strict anchors, legacy id, noindex');
}

for(const p of nodes){
  const path=route(start,p);
  assert.ok(path.length>=2);
  assert.ok(gap(path.at(-1),p)<.01);
}
const layouts=new Set();
for(const [mode,spec] of Object.entries(profiles)){
  assert.ok(validQuality(mode));
  const timing=cadence(mode);
  for(const hz of [30,50,60,90,120,144,240]){
    timing.reset();
    let count=0;
    for(let frame=0;frame<10*hz;frame++)if(timing.ready(frame*1000/hz))count++;
    assert.ok(Math.abs(count-10*Math.min(hz,spec.fps))<=1,mode+' '+hz+' '+count);
  }
  const buffer=output(mode);
  for(const [w,h,dpr] of [[320,518,1],[390,794,3],[1366,716,2],[1920,1024,2],[3840,2100,1]]){
    const top=buffer.size(w,h,dpr);
    assert.ok(top<=spec.dpr&&top<=dpr&&w*h*top*top<=spec.pixels+.001);
    let min=top,t=2;
    for(let i=0;i<120;i++)min=buffer.update(t+=220);
    if(mode==='auto'&&top>.84)assert.ok(min<top&&min>=.52);
    else if(mode!=='auto')assert.equal(min,top);
    for(let i=0;i<1900;i++)buffer.update(t+=12);
    assert.equal(buffer.update(t+16),top);
  }
}
assert.equal(validQuality('__proto__'),false);
assert.equal(validQuality('constructor'),false);
console.log('PASS five presets, seven display rates, pixel limits and automatic recovery');
for(let i=1;i<=300;i++) {
  const {g}=newShift({seed:i*5743});
  const slots=g.objects.filter(o=>o.kind==='fuse');
  layouts.add(slots.map(o=>o.x+','+o.z).join(';'));
  for(const item of g.objects){
    const centre=cell(Math.round(item.x/pitch),Math.round(item.z/pitch));
    assert.ok(gap(item,centre)<2.1);
    assert.ok(fits(g,centre.x,centre.z));
    assert.ok(line(g,centre,item));
  }
}
assert.equal(layouts.size,9);
assert.deepEqual(newShift({seed:11,mode:'time'}).g,newShift({seed:87,mode:'time'}).g);
console.log('PASS',nodes.length,'navigable cells, 9 reachable layouts, 300 seeds, fixed time attack');

const wait=(sim,n)=>{ for(let i=0;i<n;i++)sim.step(); };
function nextControl(sim,id) {
  const {g,step,act,turn}=sim;
  const o=g.objects.find(q=>q.kind===id||q.tag===id);
  const goal=cell(Math.round(o.x/pitch),Math.round(o.z/pitch));
  const path=route(g.player,goal);
  for(const p of path){
    let ticks=0;
    while(gap(g.player,p)>.11 && !g.outcome) {
      turn(arc(heading(g.player,p),g.player.yaw),0);
      if(sim.nearby()?.kind==='door')act('use');
      step({forward:1});
      assert.ok(++ticks<550,'stuck towards '+id);
    }
  }
  turn(arc(heading(g.player,o),g.player.yaw),0);
  wait(sim,11);
  assert.equal(sim.nearby(),o);
  act('use');
  if(g.pending)assert.equal(sim.operator('stamp',g.pending.code),true);
}

for(const mode of ['field','time','red']) for(const pair of [false,true]) {
  let awards=0;
  const sim=newShift({mode,pair,seed:18},type=>{if(type==='finish')awards++;});
  sim.act('light');
  for(const id of ['B','A','panel','exit'])nextControl(sim,id);
  assert.equal(sim.g.outcome,'lone');
  assert.equal(sim.g.chases,0);
  sim.act('use');wait(sim,120);
  assert.equal(awards,1);
  assert.equal(sim.operator('pulse',0),false);
}
for(const left of [false,true]) {
  const sim=newShift({mode:'tour',pair:true,seed:1,wax:left});
  for(const id of ['log','A','B','tape','panel','panel','valve','exit'])nextControl(sim,id);
  assert.equal(sim.g.outcome,left?'still':'broadcast');
}
console.log('PASS 8 continuous navigation runs with actual movement and interactions, three endings and duplicate finish guard');

{
  const sim=newShift({mode:'field',seed:4});
  const {g}=sim,h=g.enemy;
  Object.assign(h,cell(6,7),{yaw:Math.PI});
  const door=g.doors[2];
  assert.ok(!fits(g,door.x,door.z));
  assert.ok(line(g,h,g.player));
  assert.ok(!line(g,{...h,x:h.x+.32},{...g.player,x:g.player.x+.32}));
  wait(sim,36);
  assert.equal(h.mode,'pursue');
  const last={...h.target};
  Object.assign(g.player,cell(1,9));
  wait(sim,4);
  assert.ok(gap(last,h.target)<.15);
  for(let i=0;i<650&&h.mode==='pursue';i++)sim.step();
  assert.equal(h.mode,'search');
}
{
  const sim=newShift({mode:'field',seed:4}),g=sim.g;
  const patrol=inspector(g,()=>{},()=>.02);
  Object.assign(g.enemy,cell(6,6));
  assert.equal(patrol.hear(g.player,3.15),false);
  assert.equal(patrol.hear(g.player,16.5),true);
  assert.equal(g.enemy.mode,'listen');
  assert.ok(gap(g.enemy.target,g.player)<.01);
}
{
  const sim=newShift({mode:'field',seed:18,pair:true});
  sim.act('toss');
  assert.equal(sim.g.coins,2);
  wait(sim,90);
  assert.equal(sim.g.throwing,null);
  assert.equal(sim.operator('pulse',3),true);
  assert.equal(sim.operator('pulse',2),false);
  assert.equal(sim.operator('stamp',3),false);
  assert.equal(sim.operator('stamp',3.14),false);
}
{
  const sim=newShift({mode:'field',seed:3});
  Object.assign(sim.g.enemy,cell(3,5),{yaw:0});
  Object.assign(sim.g.player,cell(3,3),{yaw:Math.PI/2});
  sim.act('use');
  assert.ok(sim.g.hidden);
  assert.equal(sim.g.enemy.mode,'inspect');
  wait(sim,650);
  assert.equal(sim.g.outcome,'caught');
}
console.log('PASS real door gap, pursuit, last sighting, search, hearing, decoy, signal throttling, observed hiding');

{
  const store=new Map([['sector09-controls','legacy'],['asobiroom.sector.dev.v1.01.log','malformed']]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)
  }});
  const r=await import('../sector-common/records.js');
  assert.equal(r.clearCase('01',true),true);
  assert.equal(r.stamp('clear.01'),null);
  assert.equal(r.clearCase('01'),false);
  assert.equal(r.grant('01.log'),true);
  assert.equal(r.transient(),true);
  assert.equal(store.get('asobiroom.sector.dev.v1.01.log'),'malformed');
  assert.equal(store.get('sector09-controls'),'legacy');
  assert.equal(r.setTime('pump.time',61.21),true);
  assert.equal(r.setTime('pump.time',62.18),false);
  assert.equal(r.fastest('pump.time'),61.21);
  assert.equal(r.setTime('pump.time',NaN),false);
  console.log('PASS legacy + malformed records preserved, no invented historical date, best times idempotent');
}

{
  const store=new Map();
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)
  }});
  const bounds=rule('sector-01','monitor');
  assert.ok(bounds.volatile&&bounds.cooperative);
  for(const p of nodes)assert.deepEqual(decode(tile(p)),{x:p.x,z:p.z});
  let count=0;
  for(const mode of ['field','red','time'])for(let seed=411;seed<911;seed++){
    const sim=newShift({mode,seed,pair:true,linked:true,wax:true}),g=sim.g;
    const target=nodes[seed%nodes.length];
    sim.act('light');
    const m=sweep(g,42,true,{until:12,id:tile(target)});
    assert.ok(validMove(bounds,m));
    const first=scan(m,seed);
    assert.equal(tile(first.target),tile(target));
    assert.equal(first.garden.mode,mode);
    assert.equal(first.garden.objects.at(-1).code,g.objects.at(-1).code);
    assert.equal(sim.operator('door',2),true);
    assert.equal(sim.operator('door',2),false);
    assert.equal(sim.operator('door',3),false);
    const fuse=g.objects.at(-1);
    wait(sim,12);
    Object.assign(g.player,decode(tile(fuse)),{yaw:heading(decode(tile(fuse)),fuse)});
    sim.act('use');
    const sample=sweep(g,42,true,null),second=scan(sample,seed,first);
    assert.ok(validMove(bounds,sample));
    assert.equal(second.a,2);assert.equal(second.s,1);assert.equal(second.fuse.code,fuse.code);
    assert.equal(scan(m,seed,second),undefined);
    for(const bad of [{t:-1},{p:3.14},{y:700},{g:0},{d:4},{s:0},{b:13},{r:192},{u:4},{a:3},{h:-1}]){
      assert.equal(scan({...sample,...bad},seed),undefined);
    }
    const payload={n:2,e:42,k:0,i:second.fuse.code,s:1,t:second.t};
    assert.ok(validMove(bounds,payload));
    for(const bad of [{e:1},{t:g.tick+1},{s:2},{k:3},{i:-1},{i:4},{n:4}]){
      assert.equal(order({...payload,...bad},g,42),undefined);
    }
    assert.equal(sim.operator(...order(payload,g,42)),true);
    assert.equal(order(payload,g,42),undefined);
    assert.equal(g.pending,null);assert.equal(fuse.done,true);
    const saved=checkpoint(seed,g);
    assert.ok(keep(saved));assert.deepEqual(resume(seed),saved);
    assert.equal(resume(seed+1),undefined);
    const rerun=newShift({mode,seed,pair:true,linked:true}).g;
    assert.equal(recover(rerun,saved),true);
    assert.equal(rerun.objects.at(-1).done,true);
    assert.equal(rerun.resumed,true);
    assert.equal(rerun.wax,true);
    assert.equal(rerun.tick,g.tick);
    assert.equal(rerun.light,g.light);
    for(const broken of [{v:2},{mode:'tour'},{seed:0},{c:0},{d:47},{light:'false'},{done:{}}]){
      assert.equal(validPoint({...saved,...broken}),false);
      assert.equal(keep({...saved,...broken}),false);
    }
    g.outcome='caught';
    const end=finalMessage(g);
    assert.equal(verdict(end).score,0);
    assert.equal(verdict({...end,score:1}),undefined);
    assert.equal(verdict({...end,score:1,w:1}),undefined);
    assert.ok(keep(checkpoint(seed,g)));
    count++;
  }
  const entry=[...store.keys()][0],point=resume(910);
  store.set(entry,'damaged');
  assert.equal(keep(point),false);assert.equal(store.get(entry),'damaged');
  console.log('PASS',count,'two-terminal sensor sweeps, fuses, remote doors, command expiry, checkpoint validation');
}
