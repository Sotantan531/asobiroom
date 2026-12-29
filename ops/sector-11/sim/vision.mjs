import assert from 'node:assert/strict';
import { geometry } from './sculpture.mjs';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createVision } from '../../../sector-11/sim/vision.js';
import { projector } from '../../../sector-11/sim/shadow.js';
import { shape, intersection, doorShape } from '../../../sector-11/sim/shapes.js';
import { randomStream } from '../../../sector-11/sim/tuning.js';

const h = {x: 0, y: 0, z: -8, yaw: Math.PI, pose: 1, expression: 1};
const eye = {x: 0, y: 1.62, z: 0, yaw: 0, pitch: 0, fov: 68, near: 0.03, far: 120};
const floor = {x: 0, y: 0, z: -4, w: 24, d: 24};
const shutter = {x: 0, y: -1, z: -4, w: 10, h: 4, d: 0.1};
const doorway = gap => [-1, 1].map(side => ({ ...shutter, x: side * (3 + gap / 2), w: 6 }));
function sight(boxes, cylinders = [], dynamic = [], floors = [floor], camera = eye, model = geometry) {
  const space = createSpace({floors, boxes, cylinders}, dynamic);
  const view = createVision(space, model);
  view.setCamera(camera, 16 / 9);
  return view;
}
const visible = (boxes, cylinders, dynamic, floors, camera) =>
  sight(boxes, cylinders, dynamic, floors, camera).visible(h);
assert(visible([]));
assert(!visible([shutter]));
assert(visible([{...shutter, opaque:false}]));
for (const gap of [1, 0.2, 0.1, 0.01, 0.001, 0.00001, 0, -0.001]) {
  const view = sight(doorway(gap));
  assert.equal(view.visible(h), gap > 0, 'gap ' + gap);
}
const bars = Array.from({length:19}, (_,i) => ({
  x: (i-9)*0.07, y:-1, z:-4, r:0.022, h:4, solid:false,
}));
assert(visible([], bars));
assert(!visible([], [{x:0,y:0,z:-4,r:0.5,h:3}]));
assert(visible([], [{x:0,y:0,z:-4,r:0.19,h:3}]), 'only a sleeve around the column');
const door = { x:-0.8, y:0, z:-4, w:1.6, h:2.5, d:0.08 };
assert(!visible([], [], [doorShape(door, 0)]));
assert(visible([], [], [doorShape(door, 1.34)]));
assert(visible([{...shutter,h:2}]), 'pew hides only the legs');
assert(visible([{...shutter,y:0.88}]), 'feet under the pew');
assert(!visible([{...shutter,y:0.76}]));
const upperEye = {...eye,y:7.62,pitch:-0.68};
const upperFloor = {...floor,y:6};
assert(!visible([],[],[],[floor,upperFloor],upperEye));
assert(visible([],[],[],[floor,{...upperFloor,z:5,d:10}],upperEye));
const fromBelow = sight([], [], [], [floor,{...upperFloor,z:-13,d:10}], {...eye,pitch:0.65});
assert(fromBelow.visible({...h,y:6}));
assert(!sight([], [], [], [floor,upperFloor], {...eye,pitch:0.65}).visible({...h,y:6}));

// A sub-centimetre aperture with no statue vertices behind it still shows
// the middle of a triangle. It closes completely when the two halves meet.
const triangle = {vertices:[-1,0,0,1,0,0,0,2,0],index:[0,1,2],stride:3};
for (const gap of [0,0.0001]) {
  const blocks = doorway(gap).map(b=>({...b,x:b.x+0.05,d:0.0001}));
  const view = sight(blocks,[],[],[floor],eye,()=>triangle);
  assert.equal(view.visible(h),gap>0);
}

// Property check: an analytic world ray and the transformed local-space
// shadow half-spaces must agree, including arbitrary slope, roll-free yaw
// and partially open leaves. Keep camera-outside cases only.
const rng = randomStream(743), R = () => rng()*8-4, point = () => ({x:R(),y:R(),z:R()});
const project = projector(), planes = [];
let rays = 0;
for(let i=0;i<3000;i++){
  const actor=point(), e=point(), yaw=R(), c=Math.cos(yaw), s=Math.sin(yaw);
  const o=shape({...point(),h:1+2*rng(), d:rng()*3,w:rng()*3,rot:R(),rise:rng()*1.2-.6});
  if(!project(planes,o,e,actor,c,s))continue;
  for(let j=0;j<100;j++){
    const aim=point(),x=aim.x-actor.x,z=aim.z-actor.z;
    const local={x:x*c+z*s,y:aim.y-actor.y,z:z*c-x*s};
    const inside=intersection(o,e,aim)<Infinity;
    let masked=true;
    for(let k=0;k<planes.length;k+=4)
      if(planes[k]*local.x+planes[k+1]*local.y+planes[k+2]*local.z+planes[k+3]<0) masked=false;
    assert.equal(inside,masked);
    rays++;
  }
}
console.log('PASS actual statue slivers, open door, barred window, glazing, pew, column, upper/lower floors,',rays,'shadow-volume reference rays');

// Curved piers use exact eye tangents and a 48-segment cap. An optical
// shadow must be a subset of the true cylinder and include its inscribed
// circle. This also validates the fast two-plane test for tall columns.
let pierRays = 0;
const bound = { x:0, y:1, z:0, w:0.55, h:1, d:0.7 };
for (let i = 0; i < 2500; i++) {
  const actor = point(), e = point(), yaw = R(), c = Math.cos(yaw), s = Math.sin(yaw);
  const v = rng();
  const o = shape({
    x: e.x + (actor.x-e.x) * v + R() * 0.32,
    z: e.z + (actor.z-e.z) * v + R() * 0.32,
    r: 0.02 + rng() * 0.95, y: i%2 ? -6 : R(), h: i%2 ? 12 : 0.3 + 6 * rng(),
  });
  if (intersection(o,e,e) === 0) continue;
  const inner = { ...o, r: o.r * Math.cos(Math.PI / 48) };
  project(planes,o,e,actor,c,s,bound);
  for (let j = 0; j < 48; j++) {
    const x = R() * bound.w / 4, y = bound.y + R() / 4, z = R() * bound.d / 4;
    const target = { x:actor.x + x*c - z*s, y:actor.y+y, z:actor.z + z*c + x*s };
    let masked = planes.length > 0;
    for (let k=0; k<planes.length; k+=4)
      if (planes[k]*x + planes[k+1]*y + planes[k+2]*z + planes[k+3] < 0) {
        masked = false;
        break;
      }
    if (masked) assert(intersection(o,e,target) < Infinity, 'mask beyond cylinder');
    if (!masked) assert.equal(intersection(inner,e,target), Infinity, 'miss inside inscribed circle');
    pierRays++;
  }
}
console.log('PASS',pierRays,'curved shadow comparisons');

// The observer and the base of the sculpture can both lie outside a
// post's height. At halfway the entire silhouette still crosses between
// caps. Moving the top a little lower should reveal a strip of stone.
const cutEye={...eye,y:4};
const chordStone={x:0,y:0,z:-8};
const middle={x:0,y:1,z:-4,r:0.58,h:2.3};
project(planes,shape(middle),cutEye,chordStone,1,0,{...bound,d:.08});
assert.equal(planes.length,8);
assert(!sight([], [middle], [], [floor], {...cutEye,pitch:-.35},()=>triangle).visible(h));
assert(sight([], [{...middle,h:1.68}], [], [floor], {...cutEye,pitch:-.35},()=>triangle).visible(h));

// Extreme partitions and repeated Morton codes must never omit the last
// three vertices or split recursively into a child of the same size.
for (const k of [1,127,298]) {
  const vertices=[-1,0,0,1,0,0,0,2,0, -2,0,0,-2,1,0,-1,1,0];
  const index=Array.from({length:300},(_,i)=>i===k?[0,1,2]:[3,4,5]).flat();
  const corners=doorway(.0005).map(b=>({...b,x:b.x+.09,d:.0001}));
  assert(sight(corners,[],[],[floor],eye,()=>({vertices,index,stride:3})).visible(h));
}
console.log('PASS chord-height shadows and highly unbalanced sculpture partitions');

const triangleView = sight([],[],[],[floor],eye,()=>triangle);
const edge = Math.tan(eye.fov * Math.PI / 360) * 16 / 9 * 8;
for (const dx of [0.999999,1.000001]) for (const side of [1,-1]) {
  assert.equal(triangleView.visible({...h,x:side*(edge+dx)}),dx<1,'frustum silhouette at screen edge');
}

const moving = [doorShape(door,0)];
const memo = sight([],[],moving);
const stationary = { ...h, id:0 };
for (let i = 0; i < 4; i++) {
  doorShape(door,i%2 ? 1.45 : 0,moving[0]);
  memo.setCamera(eye,16/9,i);
  assert.equal(memo.visible(stationary),!!(i%2));
  assert.equal(memo.visible(stationary),!!(i%2));
}
console.log('PASS screen-edge slivers and stationary observer with moving door');

// Stair rails do not behave like opaque side walls. Intersect the axis of
// each spindle, then look through its neighbouring gap at the same height.
const straight = createSpace({
  floors:[floor],
  ramps:[{x1:0,z1:0,y1:0,x2:0,z2:6,y2:3,w:2,steps:18,rails:'both'}],
});
for(let i=1;i<11;i++) {
  const cross = (t,dy) => {
    const y=3*t+3/18*0.39*(1-t)+dy, z=6*t;
    return straight.hit({x:0.42,y,z},{x:1.5,y,z});
  };
  assert(cross(i/12,0.44));
  assert(!cross((i+0.5)/12,0.44));
  assert(cross((i+0.5)/12,1.007));
}
for(const sign of [-1,1]) {
  const helix = { x:0,z:0,inner:0.94,outer:2.85,y1:0,y2:6,start:-1.1,arc:sign*Math.PI*1.64,steps:36 };
  const curve = createSpace({ floors:[floor], spirals:[helix] });
  for(let i=1;i<35;i++) {
    const cross = (t,dy) => {
      const a=helix.start+helix.arc*t, y=t*6+6/36*0.36+dy;
      const at = r => ({ x:r*Math.cos(a), y, z:r*Math.sin(a) });
      return curve.hit(at(2.42),at(3.2));
    };
    assert(cross(i/36,0.44));
    assert(!cross((i+0.5)/36,0.44));
    assert(cross((i+0.5)/36,1.007));
  }
}
console.log('PASS straight and spiral sight through balusters and handrail contacts');

let treadRays=0;
for(let i=0;i<1300;i++){
  const o=shape({...point(),h:1+rng(), d:0.6+rng()*2,w:rng()*2,rot:R(),flare:rng()*.26,solid:false});
  const viewer=point(),actor=point(),yaw=R(),c=Math.cos(yaw),s=Math.sin(yaw);
  if(!project(planes,o,viewer,actor,c,s)) continue;
  for(let j=0;j<80;j++){
    const target=point(),x=target.x-actor.x,z=target.z-actor.z;
    const local={x:x*c+z*s,y:target.y-actor.y,z:z*c-x*s};
    let visible=true;
    for(let k=0;k<planes.length;k+=4)
      if(planes[k]*local.x+planes[k+1]*local.y+planes[k+2]*local.z+planes[k+3]<0)visible=false;
    assert.equal(visible,intersection(o,viewer,target)<Infinity);
    treadRays++;
  }
}
console.log('PASS',treadRays,'trapezoidal tread rays');

// An inscribed cylinder loses the arris and a circumscribed cylinder
// hides gaps alongside the flats. Check both, including turned shafts.
let facetedRays=0;
for(const sides of [10,12]){
  for(const rot of [0,.731,-2.13]){
    const o=shape({x:0,y:0,z:0,r:1,h:3,sides,rot});
    const cut=(a,r)=>{
      const normal=a+rot,u=Math.sin(normal),v=Math.cos(normal);
      const at=t=>({x:r*u+v*t,y:1,z:r*v-u*t});
      return intersection(o,at(-2),at(2))<Infinity;
    };
    assert(cut(0,.99999));
    assert(!cut(0,1.00001));
    const a=Math.PI/sides;
    assert(cut(a,Math.cos(a)-.00001));
    assert(!cut(a,Math.cos(a)+.00001));
  }
  for(let i=0;i<1250;i++){
    const actor=point(),e=point(),yaw=R(),c=Math.cos(yaw),s=Math.sin(yaw),v=rng();
    const o=shape({
      x:e.x+(actor.x-e.x)*v+R()*.26,z:e.z+(actor.z-e.z)*v+R()*.26,
      y:i%2?-6:R(),r:.02+rng()*.98,h:i%2?12:.3+6*rng(),rot:R(),sides,
    });
    if(intersection(o,e,e)===0)continue;
    project(planes,o,e,actor,c,s,i%4<2?bound:undefined);
    for(let j=0;j<48;j++){
      const x=R()*bound.w/4,y=bound.y+R()*bound.h/4,z=R()*bound.d/4;
      const target={x:actor.x+x*c-z*s,y:actor.y+y,z:actor.z+z*c+x*s};
      let masked=planes.length>0;
      for(let k=0;masked&&k<planes.length;k+=4)
        masked=planes[k]*x+planes[k+1]*y+planes[k+2]*z+planes[k+3]>=0;
      assert.equal(masked,intersection(o,e,target)<Infinity,'polygon silhouette');
      facetedRays++;
    }
  }
}
console.log('PASS',facetedRays,'turned polygon shafts with and without bounds');
