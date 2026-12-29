// Compare the broad phase with a flat list of the very same moving
// members. Include grazing rays, the full projected silhouette, ignored
// occluders and the exact query order on either side of the bars.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {gateShape, grilleShapes, fitGrille} from '../../../sector-11/sim/shapes.js';
import {trace} from '../../../sector-11/sim/spatial.js';
import {randomStream, STATUE, PLAYER} from '../../../sector-11/sim/tuning.js';
import {createSpace} from '../../../sector-11/sim/space.js';

const rand = randomStream(4319), map = buildMap();
const moving = [], flat = [], before = createSpace(map,flat), after = createSpace(map,moving);
const rows = [];
for (const gate of map.gates) {
  const body = gateShape(gate);
  const members = grilleShapes(gate);
  const group = { solid:false, opaque:true, members };
  flat.push(body,...members);
  moving.push(body);
  if (members.length) {
    assert(members.every(o=>!o.solid && o.opaque));
    moving.push(group);
  }
  rows.push({gate,body,group});
}
const counts = {gates:rows.length, parts:flat.length-rows.length, hits:0, gaps:0, bundles:0, contacts:0, rays:0};
const a=[],b=[];
for (let k=0; k<=40; k++) {
  const stage = k/40;
  for (const {gate,body,group} of rows) {
    gateShape(gate,stage,body);
    if (group.members.length) fitGrille(group,body);
  }
  for (const {gate,body,group} of rows) {
    for (const member of group.members) {
      for (const axis of ['x','y','z']) {
        assert(member[axis+'0']>=group[axis+'0'] && member[axis+'1']<=group[axis+'1']);
      }
    }
    for (let i=0; i<64; i++) {
      const bar = group.members[i%group.members.length];
      const point = (u,y,v) => ({x:body.x+body.c*u+body.s*v, y, z:body.z-body.s*u+body.c*v});
      const side = i%2?1:-1;
      const u = i%4===1 && bar ? bar.offset+(bar.r||bar.u) : (rand()-.5)*(gate.w+1.5);
      const y = i%5===0 && bar ? bar.y0 : body.y+rand()*(gate.h+.7)-.35;
      const eye = point(u,y,side*(.5+3*rand()));
      const target = point(u+(i%3?(rand()-.5)*3:0),y+(i%4?(rand()-.5)*2.5:0),-side*(.5+3*rand()));
      const ignore = i%6===0 ? (bar||body) : null;
      for (const solid of [false,true]) {
        const old = trace([],flat,eye,target,solid,ignore);
        const got = trace([],moving,eye,target,solid,ignore);
        assert.equal(got,old,gate.id+' member changed at '+stage);
        counts.rays++;
        if (!solid) counts[got?'hits':'gaps']++;
      }
      a.length=b.length=0;
      const w=rand()*.8,h=rand()*1.2,d=rand()*.8;
      trace([],flat,eye,target,false,ignore,a,w,h,d);
      trace([],moving,eye,target,false,ignore,b,w,h,d);
      assert.equal(a.length,b.length);
      for (let j=0;j<a.length;j++) assert.equal(a[j],b[j]);
      counts.bundles++;
      for (const profile of [PLAYER,STATUE]) {
        const p=point(u,body.y+rand()*.3,rand()-.5);
        assert.equal(before.collision(p.x,p.y,p.z,profile),after.collision(p.x,p.y,p.z,profile));
        counts.contacts++;
      }
    }
  }
}
assert(counts.hits>2000 && counts.gaps>2000);
console.log('PASS all lifted gate members, sightlines and body stops',counts);
