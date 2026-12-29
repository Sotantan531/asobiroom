import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { mechanisms } from '../../../sector-11/sim/mechanisms.js';
import { cutoff } from '../../../sector-11/sim/cutoff.js';
import { tactics } from '../../../sector-11/sim/tactics.js';
import { distance } from '../../../sector-11/sim/tuning.js';

const map=buildMap(), space=createSpace(map), nav=createNavigation(map,space);
const s={level:'normal',time:50,tick:3000,seed:3,sites:map.sites,
  player:{...map.spawn,dirX:0,dirZ:-1,speed:0},found:4,lever:true};
mechanisms(map,s,space,nav,()=>{});
const gate=id=>s.gates.find(q=>q.id===id);
const wait=q=>nav.degree[q.id]>=7&&space.surfaces[q.floor].kind==='floor'&&
  s.doors.every(d=>distance(d,q)>=d.w+.65)&&s.gates.every(d=>distance(d,q)>=d.w/2+1);
const rows=[[-3,2],[-3,-4],[-14,1]].map(([x,z],id)=>({h:{x,y:-4,z,id},m:{lureUntil:-1},gap:20,path:20}));
const decide=cutoff(s,nav,wait);
assert.equal(decide(rows,rows[0]),null);
s.found=5;
let order;
for(let i=0;i<22&&!order;i++){
  if(i===1)nav.refresh(s.doors,s.gates);
  order=decide(rows,rows[0]);
}
assert.ok(order,'approach to the closed return grille exists');
assert.equal(order.row,rows[1],'choose the physically closer available support');
const {h}=order.row;
function sweep(room){
  const stations=new Set();
  for(let i=0;i<3;i++){
    const {goal:q}=order;
    stations.add(q.id);
    assert.equal(space.surfaces[q.floor].room,room);
    assert.ok(wait(q));
    assert.ok(nav.flood(nav.cell(h,true)).dist[q.id]>=0);
    Object.assign(h,{x:q.x,y:q.y,z:q.z,room});
    assert.ok(decide(rows,rows[0]).wait);
    s.time+=1.5;
    order=decide(rows,rows[0]);
    assert.ok(!order.wait);
    assert.notEqual(order.goal,q);
  }
  assert.ok(stations.size>=2);
}
sweep('ossuary');
gate('return').progress=1;
nav.refresh(s.doors,s.gates);
order=decide(rows,rows[0]);
sweep('undercroft');
rows[1].m.lureUntil=s.time+2;
assert.equal(decide(rows,rows[0]),null);
s.time+=3;
rows[1].gap=3;
rows[1].path=4;
assert.equal(decide(rows,rows[0]),null);
Object.assign(rows[1],{gap:14,path:17});
Object.assign(s,{escape:true,escapeAt:s.time});
gate('postern').progress=1;
nav.refresh(s.doors,s.gates);
order=decide(rows,rows[0]);
const fork=nav.cell(order.goal,true);
assert.equal(space.surfaces[nav.points[fork].floor].room,'escape');
assert.ok(nav.flood(nav.cell(h,true)).dist[fork]>=0);
Object.assign(h,{x:21,y:6,room:'reading'});
assert.ok(decide(rows,rows[0]),'longitude alone cannot finish the detour');
Object.assign(h,{x:17,y:-4,room:'escape'});
assert.equal(decide(rows,rows[0]),null);
s.level='easy';
assert.equal(cutoff(s,nav,wait)(rows,rows[0]),null);

// Exercise the integration with hand-offs using the ordinary assignments.
s.level='normal';
s.escape=false;
s.hunters=rows.map(r=>r.h);
Object.assign(h,{x:-3,y:-4,z:-4,room:'ossuary'});
const minds=rows.map(r=>({...r.m,roleAt:-1,until:-1,wait:0,force:0}));
const team=tactics(map,s,space,nav,minds);
let crossed=false;
for(let i=0;i<27;i++){
  team.update(true);
  assert.equal(s.hunters.filter(v=>v.role==='chase').length,1);
  const support=s.hunters.find(v=>v.mode==='intercept');
  if(support){
    assert.notEqual(support.role,'chase');
    crossed=true;
  }
  s.time+=.2;
}
assert.ok(crossed);
console.log('PASS physical detour, two waiting bays, both gates, levels, lures, close pursuit and lead hand-off');
