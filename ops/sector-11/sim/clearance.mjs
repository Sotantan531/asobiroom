import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { doorShape, gateShape, shape, intersection } from '../../../sector-11/sim/shapes.js';
import { overlap } from './interference.mjs';

const map = buildMap();
const fixed = [...map.boxes,...map.cylinders].filter(b=>b.solid!==false);
const architecture = new Set(['wall','jamb','glass','window','rose','grille','entry','pier','cap','foot','rail','buttress','respond',
  'panel','screen','velvet','canopy','apseBase','altarSide','wellSide','wellEnd','retaining']);
const furniture = fixed.filter(q=>!architecture.has(q.kind));
const overlaps = new Map();
let mounted = 0;
const id = o=>[o.kind||o.id,...[o.x,o.y,o.z].map(x=>+x.toFixed(2))].join('/');
function record(a,b,value) {
  if (value<.001 || !Number.isFinite(value)) return;
  const k=id(a)+' with '+id(b);
  overlaps.set(k,Math.max(value,overlaps.get(k)||0));
}
for(const a of furniture) for(const b of fixed) {
  if(a===b || (!architecture.has(b.kind) && id(a)<id(b)))continue;
  const depth=overlap(a,b);
  if(depth<.001)continue;
  // These colliders are intentionally joined in the authored geometry:
  // masonry rubble, the winch frame on its supports, the relief inside the
  // wall, the lower altar backed by a retaining wall, the recessed hearth.
  const joints={'collapse':.28,'mill':.16,'dial':.12,'altar':.15,'hearth':.01};
  if(architecture.has(b.kind) && depth < (joints[a.kind]||0)) { mounted++;continue; }
  record(a,b,depth);
}

const opened=[];
let angles=0;
for(const d of map.doors) {
  const all=[];
  for(let j=-90;j<=90;j++) {
    const angle=j*Math.PI/180, o=doorShape(d,angle);
    const leaf={...d,x:o.x,z:o.z,rot:d.rot+angle};
    all.push(leaf);
    angles++;
    for(const b of fixed) {
      const gap = Math.hypot(b.x-d.x,b.z-d.z);
      const r = b.r || Math.hypot(b.w,b.d)/2;
      if (gap-r>d.w+.1) continue;
      const depth=overlap(leaf,b);
      if(depth<.001)continue;
      if (['jamb','wall'].includes(b.kind)) {
        // A leaf rotates inside its hinge reveal. Permit only the contact
        // at that edge of the original opening, to half a board thickness.
        const hinge = {x:d.x,y:d.y,z:d.z,r:d.d/2+.001,h:d.h};
        const max = b.kind==='wall' ? d.d/2-.015 : d.d/2;
        if (overlap(hinge,b)>0 && depth<=max+.0001) continue;
        // At the opposite strike, a square corner sweeps fractionally
        // beyond the leaf's width. The rounded bevel fits the real jamb.
        const strike = {x:d.x+Math.cos(d.rot)*d.w, y:d.y, z:d.z-Math.sin(d.rot)*d.w,
          r:.016, h:d.h};
        if (b.kind==='jamb' && overlap(strike,b)>0 &&
            depth<=Math.hypot(d.w,d.d/2)-d.w+.0001) continue;
      }
      record(d,b,depth);
    }
  }
  for(const old of opened) {
    if(Math.abs(old.d.y-d.y)>2.85 || Math.hypot(old.d.x-d.x,old.d.z-d.z)>old.d.w+d.w+.2) continue;
    for(const first of all) for(const other of old.all) record(d,old.d,overlap(first,other));
  }
  opened.push({all,d});
}

for(const g of map.gates) {
  for(let i=0;i<=100;i++) {
    const o=gateShape(g,i/100);
    const block={...g,x:o.x,y:o.y,z:o.z};
    for (const b of furniture) record(g,b,overlap(block,b));
  }
}

// Isolate the wall's opening profile from the incidental furniture in front
// of it. Cast a line through each solid interval and each authored cut.
let wallSamples=0, cuts=0, glass=0;
for(const wall of map.walls) {
  const along = wall.axis==='x';
  const line = (u,y,w)=>along ? {x:u,y,z:wall.fix+w} : {x:wall.fix+w,y,z:u};
  const blocks = wall.pieces.map(shape);
  function through(u,y) {
    const a=line(u,y,-wall.d), b=line(u,y,wall.d);
    return blocks.some(o=>intersection(o,a,b)<=1);
  }
  for(const o of wall.pieces) for(const du of [-.47,0,.47]) for(const dh of [.02,.5,.98]) {
    const spot=(along?o.x:o.z)+du*o.w;
    assert(through(spot,o.y+dh*o.h),'wall seam '+[wall.room,spot]);
    wallSamples++;
  }
  for(const cut of wall.cuts) {
    for(const dx of [-.45,0,.45]) for(const t of [.08,.55,.92]) {
      const spot=cut.at+dx*cut.w, level=cut.y+t*cut.h;
      assert(!through(spot,level),'filled opening '+[wall.room,spot]);
      cuts++;
    }
    if(['glass','window','grille','rose'].includes(cut.type)) {
      const pane=map.boxes.find(q=>q.kind===cut.type && q.x===cut.x && q.y===cut.y && q.z===cut.z);
      assert(pane && !pane.opaque && pane.solid!==false,'invalid transparent barrier');
      glass++;
    }
  }
}

// The passage is solid to a capsule. Only the individual handrail, sill
// and balusters can obstruct vision through it.
let posts=0, slots=0;
for(const r of map.rails) {
  const c=Math.cos(r.rot), s=Math.sin(r.rot);
  const point=(u,h,w)=>({x:r.x+c*u+s*w,y:r.y+h,z:r.z-s*u+c*w});
  const boxes=map.boxes.filter(o=>['coping','sill','rail'].includes(o.kind) && o.x===r.x && o.z===r.z &&
    o.y>=r.y-1e-6 && o.y<=r.y+r.h && o.rot===r.rot);
  const cylinders=map.cylinders.filter(o=>o.kind==='baluster' && o.room===r.room &&
    o.y>=r.y && o.y+o.h<=r.y+r.h && o.y<r.y+r.h/2 && o.y+o.h>r.y+r.h/2 &&
    Math.abs((o.x-r.x)*s+(o.z-r.z)*c)<1e-6 && Math.abs((o.x-r.x)*c-(o.z-r.z)*s)<=r.w/2+1e-6);
  const local=createSpace({floors:map.floors,boxes,cylinders});
  const through=(u,h,solid=false)=>local.hit(point(u,h,-.24),point(u,h,.24),solid);
  for(let i=0;i<r.n;i++) {
    const post=r.w*(i/r.n-.5), middle=post+r.w/(2*r.n);
    assert(through(post,r.h/2),'baluster '+[r.room,r.x,r.z,i]);
    assert(through(middle,r.h-.065) && through(middle,.06),'coping or sill');
    assert(through(middle,r.h/2,true),'walk through rail');
    if(r.w/r.n > (r.style==='wood'?.064:.116)) {
      assert(!through(middle,r.h/2),'opaque rail gap '+[r.room,r.x,r.z,i]);
      slots++;
    }
    posts++;
  }
}
console.log({walls:map.walls.length,wallSamples,cuts,glass,rails:map.rails.length,posts,slots,
  doors:map.doors.length,angles,gates:map.gates.length,furniture:furniture.length,mounted});
if(overlaps.size) {
  console.table([...overlaps].sort((a,b)=>b[1]-a[1]).map(([pair,depth])=>({pair,depth:+depth.toFixed(3)})));
}
assert.equal(overlaps.size,0,'free-standing fixtures intersect');
console.log('PASS wall sections, openings, transparent barriers, railings, door sweep and freestanding furniture');
