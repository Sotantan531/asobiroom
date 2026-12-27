// node ops/next/sector-01/test.mjs [authorized-local-DEV-source.json]
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { apply } from './apply.mjs';
import { newShift } from './shift.js';
import { arc,cell,createPlant,fits,gap,heading,line,nodes,pitch,route,start } from './corridor.js';
import { inspector } from './inspector.js';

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
