// Node regression for both distance-shoot-off papers and the 60 m firing
// line. Raycast the actual batched meshes, not a duplicate collision proxy.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261229';
import { createRange, printTarget } from './range.js?v=kyudo20261229';
import { TARGETS, targetPoint, entekiLaneX, entekiTargetX, containsOffset } from './targets.js?v=kyudo20261229';
import { DEFAULTS, solveForOffset, shotVerdict } from './flight.js?v=kyudo20261229';
import { SEN, MAT_RADIUS, compareMetres, compareEnkin, groundMeasurements, distanceLabel, gapLabel } from './sen.js?v=kyudo20261229';

const close = (a, b, eps=1e-9) => assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b);
assert.equal(distanceLabel(.0324), '3.24 cm');
assert.equal(distanceLabel(.0331), '3.31 cm');
assert.equal(gapLabel(.0324,.0331), '差 0.7 mm');
assert.equal(gapLabel(.0324,.0324), '同距離');
assert.equal(gapLabel(.0324,.0324004), '差 0.1 mm 未満');
assert.equal(distanceLabel(.0324), distanceLabel(.0324004));
assert.equal(compareMetres(.0324,.0324004), -1);
assert.equal(compareMetres(.0324,.0324), 0);
for (const invalid of [null, Infinity, NaN, -1, undefined]) {
  assert.equal(compareMetres(invalid,null), 0);
  assert.equal(compareMetres(invalid,1), 1);
  assert.equal(compareMetres(1,invalid), -1);
  assert.equal(gapLabel(invalid,1), '');
}
const fault = { fault:true, distance:null, ground:true };
const short = { ground:true, distance:null, travel:17, groundDistance:11.05 };
const nearer = { ground:true, distance:null, travel:16.9, groundDistance:11.04 };
const beyond = { distance:MAT_RADIUS+0.00001 };
const edge = { distance:MAT_RADIUS };
for (const far of [false,true]) {
  assert.equal(compareEnkin(fault,fault,far),0);
  assert.ok(compareEnkin(short,fault,far)<0);
  assert.ok(compareEnkin(short,edge,far)>0);
  assert.ok(compareEnkin(fault,beyond,far)>0);
  assert.equal(compareEnkin(short,nearer,far),far?-1:1);
  assert.equal(compareEnkin(beyond,edge,far),far?0:1);
  assert.equal(compareEnkin(edge,{distance:.624999},far),1);
}
const ground = groundMeasurements({ground:true, contact:{x:2,y:0,z:-25}, target:{x:2,y:.27,z:-28}});
close(ground.groundDistance,Math.hypot(3,.27));
close(ground.travel,25);
assert.deepEqual(groundMeasurements({ground:false}),{});
const gradient = () => ({ addColorStop() {} });
const ctx = new Proxy({
  createLinearGradient: gradient, createRadialGradient: gradient,
  createImageData(w,h) { return {data: new Uint8ClampedArray(w*h*4)}; },
}, {get: (obj,key) => obj[key] ?? (()=>{})});
globalThis.document = {createElement: () => ({getContext: () => ctx})};
const scene = new T.Scene();
scene.background = new T.Color();
scene.fog = new T.Fog(0xffffff,32,82);
const range = createRange(scene,true,()=>0);
for (const [mode,type] of [['school','line'],['enteki','entekiLine']]) {
  const spec = TARGETS[type];
  const count = type === 'line' ? 18 : 50;
  const fills = [], rules = [];
  printTarget({
    save(){}, restore(){}, beginPath(){},
    arc(x,y,r){ assert.equal(x,0); assert.equal(y,0); this.r=r; },
    fill(){ fills.push([this.r,this.fillStyle]); },
    stroke(){ rules.push([this.r,this.lineWidth,this.strokeStyle]); },
  },type,spec.radius * 1000);
  assert.deepEqual(fills, [[count*10,SEN.paper],[2,SEN.ink]]);
  assert.equal(rules.length,count);
  for (const [i,[r,width,ink]] of rules.entries()) {
    close(r, (i+1)*10 - (i===count-1 ? .5 : 0));
    close(width,1);
    assert.equal(ink,SEN.ink);
  }
  range.switchTo(mode);
  range.reset(type);
  range.update(1,0,0,1);
  const skin = scene.getObjectByName('actual-target');
  assert.equal(skin.userData.paper,type);
  assert.equal(skin.count,1);
  const marks = scene.getObjectByName('shai-honza').geometry;
  marks.computeBoundingBox();
  close(marks.boundingBox.max.z + marks.boundingBox.min.z, mode==='enteki' ? 1.1 : 2, 1e-6);
  const m = range.stages[mode].userData.targets[0];
  close(m.rotation.x,-spec.tilt);
  const center = m.position;
  close(center.y, type === 'line' ? .27 : .97);
  close(center.z, type === 'line' ? -28 : -60);
  const cfg = {...DEFAULTS,mode,target:type};
  for (const [u,v] of [[0,0],[-.03,.012],[-.06,-.04],[spec.radius,0],[spec.radius+.01,.05]]) {
    const point = targetPoint(u,v,type,center);
    const impact = solveForOffset(cfg,u,v,1.05,{x:0,y:1.5,z:0},center);
    close(impact.error,Math.hypot(u,v));
    close(impact.offset.x,u);
    close(impact.offset.y,v);
    close(impact.impact.z,point.z);
    const verdict = shotVerdict(impact,4,100,1,cfg,false,false,type,{});
    assert.equal(verdict.hit,containsOffset(type,u,v));
    assert.equal(verdict.hit,Math.hypot(u,v)<=spec.radius);
  }
}
assert.equal(entekiTargetX(0,1,false),0);
assert.equal(entekiLaneX(0,0,1,false),0);
for (const type of ['entekiKasumi','enteki']) {
  range.reset(type);
  // Full trio on each field, split rosters, home or away only, full return.
  for (const [mask,lanes] of [[3,3],[3,2],[3,1],[1,3],[2,3],[3,3]]) {
    range.update(mask,-1,0,lanes);
    const field = range.stages.enteki;
    const skin = scene.getObjectByName('actual-target');
    const tape = scene.getObjectByName('shai-honza');
    const active = [0,1].filter(i => mask & (1<<i));
    assert.equal(skin.count,active.length);
    assert.equal(tape.count,active.length*lanes);
    for (const [i,side] of active.entries()) {
      const x = side===0 ? 5.1 : -5.1;
      close(x,entekiTargetX(side,lanes,true));
      close(x,skin.instanceMatrix.array[16*i+12],1e-6);
      for (const name of ['enteki-butt','enteki-stand','enteki-contact']) {
        const mesh = field.getObjectByName(name);
        assert.equal(mesh.count,active.length);
        close(x,mesh.instanceMatrix.array[16*i+12],1e-6);
      }
      // The left, right and centre lanes resolve identical offsets on
      // the same inclined plane, although the launches have different x.
      const target = {x,y:.97,z:-60,type};
      for (let lane=0; lane<lanes; lane++) {
        const start=entekiLaneX(lane,side,lanes,true);
        close(start,x+((lanes-1)/2-lane)*1.6);
        close(start,tape.instanceMatrix.array[16*(i*lanes+lane)+12],1e-6);
        const cfg={...DEFAULTS,mode:'enteki',target:type};
        const shot=solveForOffset(cfg,.03,-.04,0,{x:start,y:1.5,z:0},target);
        close(shot.impact.x,x+.03);
        close(shot.error,.05);
        const verdict=shotVerdict(shot,4,100,1,cfg,false,false,type,{});
        assert.equal(verdict.points,type==='enteki'?10:1);
        const p=vec(shot.impact.x,shot.impact.y,shot.impact.z);
        const dir=vec(shot.impact.vx,shot.impact.vy,shot.impact.vz).normalize();
        const tip=range.stick(p,dir);
        assert.ok(tip.distanceTo(p)>.14 && tip.distanceTo(p)<.15,'shaft seated in team mat');
      }
    }
    for (const obj of field.children.filter(o => o.userData.pennant)) assert.ok(Math.abs(obj.position.x)>7.45);
  }
}
range.update(1,0,0,1);
const butt = range.stages.enteki.getObjectByName('enteki-butt');
assert.equal(butt.count,1);
assert.equal(scene.getObjectByName('shai-honza').count,1);
assert.equal(butt.instanceMatrix.array[12],0);
assert.equal(range.stages.enteki.getObjectByName('enteki-streamer').position.x,-7.3);
delete globalThis.document;
console.log('PASS line papers, raw distance, invalid arrows, tilted flight and three shooting positions sharing one 60 m mat per field');
