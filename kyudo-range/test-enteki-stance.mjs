// Resolve the toe tips from the actual rendered tabi, in world space.
// A centre-line test using only the lane coordinates would miss a swapped
// left and right foot, a second yaw on the bow, or a stale archer root.
import assert from 'node:assert/strict';
import { T,vec } from './engine.js?v=kyudo20261229';
import { buildArchers,dress,poseOther } from './archers.js?v=kyudo20261229';
import { poseShooter } from './shooter.js?v=kyudo20261229';
import { shootingForm } from './form.js?v=kyudo20261229';
import { positionOnLine,entekiYaw } from './footwork.js?v=kyudo20261229';
import { entekiLaneX,entekiTargetX,ENTEKI } from './targets.js?v=kyudo20261229';
import { DEFAULTS,COLLEGE_PRESETS,TEMPO,solveRelease } from './flight.js?v=kyudo20261229';
import { BRACE,POWER_STROKE,NOCK_X,NOCK_Y } from './anchor.js?v=kyudo20261229';
import { prepTime } from './yatsugae.js?v=kyudo20261229';

const {human,lineup}=buildArchers(new T.Scene(),true,3,2);
const gear={bow:new T.Group(),spareArrow:new T.Group(),draw(){},fade(){}};
const zero={x:0,y:0},uniform=()=>COLLEGE_PRESETS.N;
const footTip=foot=>{
  const positions=foot.userData.batch.geometry.attributes.position;
  const p=vec(Infinity,0,0);
  for(let i=0;i<positions.count;i++) if(positions.getX(i)<p.x)p.fromBufferAttribute(positions,i);
  return p.applyMatrix4(foot.matrixWorld);
};
let checks=0,largest=0;
function check(a,lane,target){
  a.g.updateMatrixWorld(true);
  const [left,right]=a.feet.map(footTip);
  const dx=left.x-right.x;
  assert.ok(left.z<right.z);
  if(lane===1)assert.ok(Math.abs(dx)<1e-7);
  else assert.ok((lane===0? -1 : 1)*dx>0,'stance at wrong angle');
  const x=right.x+dx*(-ENTEKI.range-right.z)/(left.z-right.z);
  largest=Math.max(largest,Math.abs(x-target));
  assert.ok(Math.abs(x-target)<1e-6,'toe line misses target by '+(x-target));
  checks++;
}
for(const v of [-1,0,1])for(const a of lineup){
  const {lane,field}=a;
  const target=entekiTargetX(field,3),x=entekiLaneX(lane,field,3);
  const yaw=entekiYaw(x,target);
  const cfg={...DEFAULTS,mode:'enteki',target:'enteki',height:1.68+.14*v,build:1+.1*v,
    shooting:{stance:v,toes:v,build:v,stature:v,glove:4}};
  for(const actor of [human,a])dress(actor,cfg,uniform);
  human.g.position.set(x,0,0);
  for(const [phase,age] of [['prep',5],['prep',10.85],['prep',prepTime('haya')],['breathe',0],
    ['uchi',.45],['hiki',TEMPO.daisan],['hiki',TEMPO.hiki],['kai',1]]){
    const pose=shootingForm(cfg,phase,age,x,0,zero,zero,0,100,target);
    const shown=poseShooter({human,gear,pose,phase,kind:'haya',age,clock:age,blend:0});
    check(human,lane,target);
    const motion={phase,age,kind:'haya',direction:phase==='kai'?pose.dir:undefined};
    positionOnLine(a,motion,x,0,yaw);
    poseOther(a,age,motion);
    check(a,lane,target);
    assert.ok(human.g.localToWorld(human.handL.clone()).distanceTo(gear.bow.position)<1e-7,'grip detached');
    const palm=human.left.position.clone().sub(human.handL).applyQuaternion(human.yumi.quaternion.clone().invert());
    assert.ok(Math.abs(palm.y)<.052 && Math.hypot(palm.x,palm.z)<.017,'palm off grip '+palm.toArray());
    if(phase==='prep'&&age<10.6)continue;
    const serving=vec(NOCK_X,NOCK_Y,BRACE+shown.stretch*POWER_STROKE)
      .applyQuaternion(gear.bow.quaternion).add(gear.bow.position);
    assert.ok(serving.distanceTo(shown.nock)<1e-6,'string misses nock');
    if(phase!=='kai')continue;
    const shot=solveRelease(cfg,pose,zero,0,100,3,zero,()=>.5,{x:target,y:ENTEKI.height,z:-ENTEKI.range});
    assert.ok(shot.error<1e-6,'neutral launch misses target');
    const dir=vec(0,0,-1).transformDirection(a.shaft.matrixWorld);
    assert.ok(dir.distanceTo(pose.dir)<1e-7,'spectator arrow has a second yaw');
  }
}
console.log('PASS',checks,'stance checks in both fields, largest projected toe deviation',largest,'m');
