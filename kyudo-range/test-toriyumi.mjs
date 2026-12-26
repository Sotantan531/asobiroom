import { hornDepth,toriyumi } from './toriyumi.js?v=kyudo20261227';
import { prepTime } from './yatsugae.js?v=kyudo20261227';
// Exercise the same meshes, arrow pivots and camera transforms as the game.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261227';
import { MODELS } from './bows.js?v=kyudo20261227';
import { COLLEGE_PRESETS, DEFAULTS } from './flight.js?v=kyudo20261227';
import { LENGTH } from './anchor.js?v=kyudo20261227';
import { UPPER, LOWER, HORN, crossSection, yumiPath } from './yumi.js?v=kyudo20261227';
import { positionOnLine, ENTRY_TIME, LINE_TIME } from './footwork.js?v=kyudo20261227';
import { cameraRig } from './lens.js?v=kyudo20261227';
import { shootingForm } from './form.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';

const { human, lineup: [a] } = buildArchers(new T.Scene(), true, 1, 1);
const x = 4.38, floor = 0.16, zero = { x: 0, y: 0 };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b);
const uniform = () => COLLEGE_PRESETS.N;
const along = o => vec(0,0,-1).applyQuaternion(o.quaternion);
function end(path, s) {
  const { y, z } = crossSection(path, s);
  return vec(0, y, z).applyQuaternion(a.yumi.quaternion).add(a.yumi.position);
}
function checkArrow(inGlove = true) {
  const shaft = new T.Line3(a.shaft.position, along(a.shaft).multiplyScalar(LENGTH).add(a.shaft.position));
  if (inGlove) near(shaft.closestPointToPoint(a.handR, true, vec()).distanceTo(a.handR), 0);
  const wrist = vec(0.018,-0.044,0.102).applyQuaternion(a.right.quaternion).add(a.handR);
  for (let i = 0; i <= 6; i++) {
    const p = wrist.clone().lerp(a.elbowR, i/6);
    assert.ok(shaft.closestPointToPoint(p,true,vec()).distanceTo(p) > 0.037, 'arrow crosses the drawing arm');
  }
}

const framesPrep = Math.round(prepTime('single') * 120);
let samples = 0;
for (const model of Object.values(MODELS)) {
  const path = yumiPath(model, 0, 0, 0);
  for (const [height,build,gender] of [[1.52,0.88,'female'],[1.68,1,'male'],[1.93,1.14,'male']]) {
    dress(a,{height,build,gender,college:'N',model:model.id},uniform);
    for (const phase of ['enter','exit']) {
      const frames = (phase === 'enter' ? ENTRY_TIME : LINE_TIME) * 120;
      for (let i = 0; i <= frames; i++) {
        const motion = {phase,progress:i/frames};
        positionOnLine(a,motion,x,floor);
        poseOther(a,i/120,motion);
        const tip = end(path, UPPER + HORN);
        near(tip.y, 0.1);
        near(tip.z, 0);
        assert.ok(tip.x > 0.9 && end(path,-LOWER-HORN).x < a.handL.x);
        assert.ok(vec(0,0,1).applyQuaternion(a.yumi.quaternion).z < -0.9, 'string faces out');
        near(a.handL.y,a.handR.y);
        near(a.handL.z,-a.handR.z);
        near(a.handL.x,a.handR.x);
        near(a.shoulderL.y,a.shoulderR.y);
        assert.ok(a.elbowL.z < a.handL.z && a.elbowR.z > a.handR.z, 'elbows close against waist');
        assert.equal(a.shaft.visible, phase === 'enter');
        if (a.shaft.visible) {
          checkArrow();
          near(along(a.shaft).dot(tip.clone().sub(a.handR).normalize()),1);
          near(tip.distanceTo(a.shaft.position),tip.distanceTo(end(path,-LOWER-HORN)));
        }
        if (motion.salute === 1) assert.ok(a.body.rotation.z < -0.14 && a.head.position.x > -0.06);
        if (motion.step > 0.2 && motion.step < 0.35 && phase === 'enter') assert.ok(along(a.head).z < -0.96);
        if (motion.step > 0.67 && motion.step < 0.76 && phase === 'enter') assert.ok(along(a.head).y < -0.45);
        samples++;
      }
    }
    positionOnLine(a,null,x,floor);
    for (let i = 0; i <= framesPrep; i++) {
      const age = i / 120;
      poseOther(a,age,{phase:'prep',age});
      // Both hands touch the shaft during the first transfer. The bow
      // hand then holds it alone while the glove returns to the hip.
      checkArrow(age<=6 || (age>=6.52&&age<=6.99) || (age>=7.48&&age<=8.8) ||
        age>=prepTime('single')-.79);
      const gap=end(path,UPPER+HORN).y-hornDepth(toriyumi(a).upper,a.yumi.quaternion);
      assert.ok(gap>=-1e-7 && end(path,-LOWER-HORN).y>.09);
      if(age>=.75 && age<=3)near(gap,0);
    }
    near(a.handR.distanceTo(a.shaft.position),0);
    poseOther(a,4,{phase:'waiting',hasArrow:false});
    assert.ok(!a.shaft.visible);
  }
}

// The human and line models swap at entry and after review. Positions must
// agree on a raised floor, including before the arrow is on the string.
const gear = {bow:new T.Group(),draw(){},fade(){}};
human.g.position.set(x,floor,0);
for (const style of ['shomen','shamen']) {
  const cfg = { ...DEFAULTS, college:'N', model:'genpo', style, height:1.68 };
  for (const actor of [a,human]) dress(actor,cfg,uniform);
  for (let i = 0; i <= framesPrep; i++) {
    const age = i / 120;
    const pose = shootingForm(cfg,'prep',age,x,floor,zero,zero,0,100);
    const shown = poseShooter({human,gear,pose,phase:'prep',age,clock:age,blend:0});
    poseOther(a,age,{phase:'prep',age});
    near(a.shaft.getWorldPosition(vec()).distanceTo(shown.nock),0);
    near(a.yumi.getWorldPosition(vec()).distanceTo(gear.bow.position),0);
    near(a.yumi.quaternion.angleTo(gear.bow.quaternion),0);
    if (i === framesPrep) near(pose.nock.distanceTo(shown.nock),0);
  }
  const pose = shootingForm(cfg,'kai',4,x,floor,zero,zero,0,100);
  poseShooter({human,gear,pose,flight:{releasedAt:0},phase:'review',age:0,clock:3,blend:0});
  poseOther(a,3,{phase:'done'});
  near(a.yumi.getWorldPosition(vec()).distanceTo(gear.bow.position),0);
  near(a.yumi.quaternion.angleTo(gear.bow.quaternion),0);
  near(a.handR.distanceTo(human.handR),0);
}

for (const [width,screenHeight] of [[390,794],[844,340],[1280,750]]) {
  const camera = new T.PerspectiveCamera(45,width/screenHeight,0.01,80);
  const rig = cameraRig(camera);
  const path = yumiPath(MODELS.genpo,0,0,0);
  for (const phase of ['enter','exit']) for (let i = 0; i <= 120; i++) {
    const motion = {phase,progress:i/120};
    positionOnLine(a,motion,x,floor);
    poseOther(a,i/60,motion);
    rig({dt:1/60,mode:'school',state:'process',procession:motion,x,viewX:x,height:floor,width,screenHeight,tray:0});
    camera.updateMatrixWorld();
    a.g.updateMatrixWorld(true);
    const points = [end(path,UPPER+HORN),end(path,-LOWER-HORN),a.head.position.clone().add(vec(0,0.16,0)),
      a.feet[0].position.clone(),a.feet[1].position.clone()];
    if (a.shaft.visible) points.push(a.shaft.position.clone());
    for (const point of points) {
      const p = point.applyMatrix4(a.g.matrixWorld).project(camera);
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y)) < 0.94,'equipment outside frame');
    }
  }
}
console.log('PASS toriyumi',samples,'samples, 5 bow profiles, 3 builds, nocking, transfer, 3 camera frames');
