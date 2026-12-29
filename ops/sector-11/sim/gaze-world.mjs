// Independent fixed-seed witnesses from the actual GLB triangle surfaces.
// A visible witness is sufficient evidence that the full detector must
// freeze. Absent samples are never used to justify movement.
import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { createVision } from '../../../sector-11/sim/vision.js';
import { intersection, shape, doorShape, gateShape, grilleShapes, alignGrille } from '../../../sector-11/sim/shapes.js';
import { facing, distance, horizontal, randomStream, PLAYER, STATUE } from '../../../sector-11/sim/tuning.js';
import { geometry } from './packed.mjs';
import { terrain } from '../../../sector-11/sim/terrain.js';
import { PerspectiveCamera, Vector3, Matrix4 } from '../../../sector-11/engine/three.js';

const map = buildMap();
const roll = randomStream(0xc471ed);
const choose = a => a[Math.floor(roll()*a.length)];
const dynamic = [
  ...map.doors.map(d => doorShape(d,choose([0,0.18,-0.32,1.1,1.57]))),
  ...map.gates.flatMap(g => {
    const o = gateShape(g,choose([0,0.42,1]));
    return [o, ...alignGrille(grilleShapes(g),o)];
  }),
];
const space = createSpace(map,dynamic);
const nav = createNavigation(map,space);
const view = createVision(space,geometry), active=createVision(space,geometry);
const surfaces = space.bins;
const solids = [];
for (let z=surfaces.z0;z<=surfaces.z1;z+=2) for(let x=surfaces.x0;x<=surfaces.x1;x+=2)
  solids.push(...surfaces.at(x,z).bodies);
const all = new Set([...solids,...dynamic].filter(o=>o.solid));
const optical = [...map.boxes.map(shape),...map.cylinders.map(shape),...terrain(map).slabs,...dynamic]
  .filter(o=>o.opaque);

// Compare the acceleration structure against a direct scan, including
// grazing directions with one or two exactly parallel axes.
const at = () => {
  const p = choose(nav.points);
  return { x:p.x,y:p.y+roll()*1.95,z:p.z };
};
for (let i=0;i<3000;i++) {
  const a=at(), b=at();
  if (i%3===0) b.x=a.x;
  if (i%5===0) b.y=a.y;
  if (i%7===0) b.z=a.z;
  let blocked=false;
  for (const o of all) if (intersection(o,a,b) <= 1) { blocked=true; break; }
  assert.equal(!!space.hit(a,b,true),blocked,'ray index ' + i);
  blocked=false;
  for (const o of optical) if (intersection(o,a,b) <= 1) { blocked=true; break; }
  assert.equal(!!space.hit(a,b),blocked,'optical index ' + i);
}
const edge = shape({ x:0,y:0,z:0,w:4,d:0.6,h:2 });
for (const x of [-2,2]) {
  const a = { x,y:1,z:-3 }, b = { x,y:1,z:3 };
  const isolated = createSpace({ floors:[{x:0,z:0,y:0,w:10,d:10}] },[edge]);
  assert.equal(isolated.hit(a,b),edge);
}
console.log('PASS 3000 direct map geometry scans per channel (physical, optical) and coplanar edge cases');

function witness(camera,aspect,h) {
  const cy=Math.cos(camera.yaw), sy=Math.sin(camera.yaw);
  const cp=Math.cos(camera.pitch), sp=Math.sin(camera.pitch);
  const th=Math.tan(camera.fov*Math.PI/360);
  const c=Math.cos(h.yaw), s=Math.sin(h.yaw);
  const probes=['head'+h.expression,'pose'+h.pose,'smallhead'+h.expression,'smallpose'+h.pose];
  for (const key of probes) {
    const {index,vertices:v}=geometry(key);
    for(let j=0; j<90; j++) {
      const i=3*Math.floor(roll()*index.length/3);
      const a=index[i]*3,b=index[i+1]*3,d=index[i+2]*3;
      const u=roll(), w=roll()*(1-u);
      const x=v[a]*(1-u-w)+v[b]*u+v[d]*w;
      const y=v[a+1]*(1-u-w)+v[b+1]*u+v[d+1]*w;
      const z=v[a+2]*(1-u-w)+v[b+2]*u+v[d+2]*w;
      const world = { x:h.x+x*c-z*s, y:h.y+y, z:h.z+x*s+z*c };
      const dx=world.x-camera.x,dy=world.y-camera.y,dz=world.z-camera.z;
      const right=cy*dx+sy*dz, forward=sy*dx-cy*dz;
      const depth=cp*forward+sp*dy, up=cp*dy-sp*forward;
      if (depth<camera.near || depth>camera.far ||
          Math.abs(right)>depth*th*aspect || Math.abs(up)>depth*th) continue;
      if (!space.hit(camera,world)) return world;
    }
  }
  return null;
}

// In a thin sliver, 90 surface samples per mesh may all miss the exposed
// patch. For those cases also use Three's own projection and the complete
// vertex buffer. No renderer, culling, WebGL, or GPU readback is involved.
function vertexWitness(eye,aspect,h) {
  const lens=new PerspectiveCamera(eye.fov,aspect,eye.near,eye.far);
  lens.position.set(eye.x,eye.y,eye.z);
  lens.rotation.set(eye.pitch,-eye.yaw,0,'YXZ');
  lens.updateMatrixWorld();
  const model=new Matrix4().makeRotationY(-h.yaw).setPosition(h.x,h.y,h.z);
  const world=new Vector3(), clip=new Vector3();
  for(const part of ['head'+h.expression,'pose'+h.pose,'smallhead'+h.expression,'smallpose'+h.pose]) {
    const {vertices,index}=geometry(part);
    for(let j=0;j<index.length;j++) {
      world.fromArray(vertices,index[j]*3).applyMatrix4(model);
      clip.copy(world).project(lens);
      if(Math.max(Math.abs(clip.x),Math.abs(clip.y),Math.abs(clip.z))>1)continue;
      if (!space.hit(eye,world))return true;
    }
  }
  return false;
}
let witnesses=0, vertices=0, visible=0, hidden=0, floors=0;
for(let k=0;k<2400;k++){
  let p=choose(nav.points), q=choose(nav.points);
  for(let attempt=0;attempt<100;attempt++){
    if(distance(p,q)<22 && horizontal(p,q)>1 && !space.collision(p.x,p.y,p.z,PLAYER) &&
       !space.collision(q.x,q.y,q.z,STATUE))break;
    p=choose(nav.points);
    q=choose(nav.points);
  }
  if (horizontal(p,q)<1) continue;
  const h={ ...q, yaw:roll()*Math.PI*2, pose:k%4, expression:(k>>2)%4 };
  const aspect=choose([667/375,844/390,1024/768,1920/1080,0.55]);
  const fov=choose([68,70.4,81]);
  const edgeAngle=Math.atan(Math.tan(fov*Math.PI/360)*aspect);
  const delta=k%3===1 ? (roll()<0.5?1:-1)*(edgeAngle+roll()*0.12-0.06) : (roll()-0.5)*0.9;
  const eye={ x:p.x, y:p.y+PLAYER.eye, z:p.z, yaw:facing(p,h)+delta,
    pitch: Math.atan2(h.y+1.1-p.y-PLAYER.eye,horizontal(p,h))+(roll()-0.5)*0.25,
    fov, near:0.035, far:120 };
  view.setCamera(eye,aspect);
  active.setCamera(eye,aspect,k);
  const shown=active.visible({...h,id:k%3}), actual=witness(eye,aspect,h);
  assert.equal(shown,view.visible(h),'direct / pursuit '+k);
  for(const t of [.5,1,.75,.875,.8125]) {
    const test={...h,id:undefined,x:h.x+.058*t,z:h.z-.024*t,yaw:h.yaw+.2*t};
    assert.equal(active.visible(test),view.visible(test),'bisection '+k+' '+t);
  }
  if (actual) {
    witnesses++;
    assert(shown,'missed GLB witness ' + JSON.stringify({k,eye,aspect,h,actual}));
  }
  if (shown) {
    visible++;
    if(!actual && vertexWitness(eye,aspect,h))vertices++;
    if(Math.abs(h.y-p.y)>2.5) floors++;
  } else hidden++;
}
assert(witnesses>180 && hidden>1000 && floors>12);
console.log('PASS GLB sight witnesses', {
  witnesses,vertices,visible,hidden,acrossFloors:floors,unresolved:visible-witnesses-vertices,
});
