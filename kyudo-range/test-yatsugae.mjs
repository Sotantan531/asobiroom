import assert from 'node:assert/strict';
import { cameraRig } from './lens.js?v=kyudo20261229';
import { T, vec } from './engine.js?v=kyudo20261229';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261229';
import { LENGTH, NOCK_X, NOCK_Y, BRACE } from './anchor.js?v=kyudo20261229';
import { COLLEGE_PRESETS, DEFAULTS, TEMPO } from './flight.js?v=kyudo20261229';
import { HAYA_SLOT, RIGHT_SLOT } from './hands.js?v=kyudo20261229';
import { arrowKind, nockingCue, prepTime } from './yatsugae.js?v=kyudo20261229';
import { shootingForm } from './form.js?v=kyudo20261229';
import { poseShooter } from './shooter.js?v=kyudo20261229';

const order = n => Array.from({length:n+1}, (_, i) => arrowKind(i,n));
assert.deepEqual(order(4), ['haya','otoya','haya','otoya','empty']);
assert.deepEqual(order(3), ['haya','otoya','single','empty']);
assert.deepEqual(order(1), ['single','empty']);
const {human,lineup:[a]} = buildArchers(new T.Scene(),true,1,1);
const along = shaft => vec(0,0,-1).applyQuaternion(shaft.quaternion);
const site = (hand, slot) => vec().fromArray(slot).applyQuaternion(hand.quaternion).add(hand.position);
const at = (shaft, d) => shaft.position.clone().addScaledVector(along(shaft),d);
const same = (x,y) => assert.ok(x.distanceTo(y)<1e-6, x.toArray()+' vs '+y.toArray());
const uniform = () => COLLEGE_PRESETS.N;
let minGap = Infinity, samples = 0;
function checkArm() {
  const arm = site(a.right,[0.018,-0.044,0.102]);
  for (const arrow of [a.shaft,a.spare]) {
    if (!arrow.visible) continue;
    const line = new T.Line3(arrow.position,at(arrow,LENGTH));
    for (let j=0;j<=10;j++) {
      const p = arm.clone().lerp(a.elbowR, j/10);
      minGap = Math.min(minGap, line.closestPointToPoint(p,true,vec()).distanceTo(p));
    }
  }
  samples++;
}
for (const [height,build,gender] of [[1.52,0.88,'female'],[1.68,1,'male'],[1.93,1.14,'male']]) {
  dress(a,{...DEFAULTS,height,build,gender,college:'N'},uniform);
  const kind='haya';
  poseOther(a,0,{phase:'enter',kind});
  assert.ok(a.shaft.visible && a.spare.visible);
  let last;
  for (let i=0;i<=Math.round(120*prepTime(kind));i++) {
    const age=i/120;
    poseOther(a,age,{phase:'prep',age,kind});
    checkArm();
    assert.ok(a.shaft.visible && a.spare.visible);
    const points = [a.right.position,a.elbowR,a.shaft.position,a.spare.position];
    if (last) points.forEach((p,j)=>assert.ok(p.distanceTo(last[j]) < (j<2 ? 0.013 : 0.018),'jump at '+age));
    last=points.map(p=>p.clone());
    if (age<=8.6) same(at(a.shaft,a.motion.tail),a.handR);
    if (age>=8.6 && age<=9.12) same(at(a.shaft,LENGTH-.148),site(a.left,HAYA_SLOT));
    if (age>=8.6 && age<=12.8) {
      assert.equal(a.motion.slots,1);
      const line=new T.Line3(a.shaft.position,at(a.shaft,LENGTH));
      same(line.closestPointToPoint(a.motion.guidePoint,true,vec()),a.motion.guidePoint);
    }
    if (age>=8.55) same(at(a.spare,LENGTH-.028),site(a.right,RIGHT_SLOT));
    if (age>=9.12 && age<=9.59) {
      assert.equal(a.motion.firstFeed,1);
      same(at(a.shaft,.408),a.handR);
      assert.ok(along(a.spare).y>.48);
    }
    if (age>=10.08 && age<=10.6) {
      assert.equal(a.motion.cup,1);
      same(a.shaft.position,a.handR);
    }
    if(age>=10.47 && age<=10.6) same(a.shaft.position,site(a.yumi,[NOCK_X*a.motion.locked,NOCK_Y,BRACE]));
    if (age>=10.6 && age<=12.8) {
      same(a.shaft.position,site(a.yumi,[NOCK_X,NOCK_Y,BRACE]));
      assert.ok(Math.abs(along(a.shaft).y)<1e-6);
    }
  }
  for (const phase of ['breathe','uchi','hiki','kai','zanshin','lower']) {
    for (let i=0;i<=180;i++) {
      const progress=i/180, age=(TEMPO[phase]||1)*progress;
      poseOther(a,age,{phase,kind,age,progress,since:phase==='zanshin'?age:phase==='lower'?1.05+progress*1.05:undefined});
      assert.ok(a.spare.visible);
      if (phase!=='lower') same(at(a.spare,LENGTH-0.028),site(a.right,RIGHT_SLOT));
      checkArm();
    }
  }
  const next = a.spare.position.clone(), dir = along(a.spare);
  for (const phase of ['waiting','prep']) {
    poseOther(a,TEMPO.lower||1,{phase,kind:'otoya',age:0});
    assert.ok(a.shaft.visible && !a.spare.visible);
    same(a.shaft.position,next);
    same(along(a.shaft),dir);
  }
  poseOther(a,0,{phase:'waiting',kind:'empty'});
  assert.ok(!a.shaft.visible && !a.spare.visible);
}
assert.ok(minGap>0.037,'forearm clearance '+minGap);

// The local player uses separate world-space meshes, including in a replay.
const gear={bow:new T.Group(),spareArrow:new T.Object3D(),draw(){},fade(){}};
const zero={x:0,y:0};
const cfg={...DEFAULTS,height:1.68,college:'N',build:1};
for (const actor of [a,human]) {
  dress(actor,cfg,uniform);
  actor.g.position.set(4.38,0.16,0);
}
for (const kind of ['haya','otoya','single']) {
  assert.ok(prepTime(kind)>10);
  for (let i=0;i<=Math.round(prepTime(kind)*30);i++) {
    const age=i/30;
    const pose=shootingForm(cfg,'prep',age,4.38,0.16,zero,zero,0,100);
    const p=poseShooter({human,gear,pose,phase:'prep',kind,age,clock:age,blend:0});
    poseOther(a,age,{phase:'prep',kind,age});
    same(p.nock,a.shaft.getWorldPosition(vec()));
    assert.equal(gear.spareArrow.visible,kind==='haya');
    if (kind==='haya') same(gear.spareArrow.position,a.spare.getWorldPosition(vec()));
    else assert.notEqual(nockingCue(kind,age)[0],'取り矢');
  }
}

// Frame both ends of the pair while the fingers are working. The wrist,
// plate and nock must all be visible to follow the exchange.
for (const [width,screenHeight] of [[390,794],[844,340],[1366,764]]) {
  const camera=new T.PerspectiveCamera(45,width/screenHeight,0.01,80);
  const compose=cameraRig(camera);
  let extent=0;
  for (let i=0; i<14.65*60; i++) {
    const t=i/60,kind='haya';
    poseOther(a,t,{phase:'prep',kind,age:t});
    compose({dt:1/60,mode:'school',state:'prep',nocking:{t,kind},x:4.38,height:0.16,width,screenHeight,tray:0});
    if (t<4.55 || t>12.8) continue;
    for (const shaft of [a.shaft,a.spare]) for (const d of [0,LENGTH]) {
      const p=at(shaft,d).add(a.g.position).project(camera);
      extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
    }
  }
  assert.ok(extent<0.99,'nocking frame '+width+' '+extent);
}
console.log('PASS yatsugae, toriya, release, handoff, single shots and 3 cameras', {samples,minGap});
