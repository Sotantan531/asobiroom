import assert from 'node:assert/strict';
import { T,vec } from './engine.js?v=kyudo20261229';
import { buildArchers,dress,poseOther } from './archers.js?v=kyudo20261229';
import { COLLEGE_PRESETS,DEFAULTS,solveRelease,TARGET } from './flight.js?v=kyudo20261229';
import { prepTime,readyAt,nockingCue } from './yatsugae.js?v=kyudo20261229';
import { shootingForm } from './form.js?v=kyudo20261229';
import { dropArrow,letDown,lowering } from './shitsu.js?v=kyudo20261229';
import { startDraw,tickDraw,dragDraw,drawForm } from './draw-control.js?v=kyudo20261229';

const {lineup:[a]}=buildArchers(new T.Scene(),true,1,1);
const head = () => vec(0,0,-1).applyQuaternion(a.head.quaternion);
const zero={x:0,y:0};
const near=(p,q)=>assert.ok(p.distanceTo(q)<1e-6);
for (const style of ['shomen','shamen']) for (const kind of ['haya','otoya','single']) {
  const cfg={...DEFAULTS,style,college:'N'};
  dress(a,cfg,()=>COLLEGE_PRESETS.N);
  const act = s => poseOther(a,s,{phase:'prep',age:readyAt(kind)+s,kind});
  act(0);
  const feet=a.feet.map(f=>f.position.clone());
  let last, beforeTurn;
  const cues=new Set();
  for(let i=0;i<=846;i++) {
    const t=i/120;
    act(t);
    cues.add(nockingCue(kind,t+readyAt(kind),style)[0]);
    assert.equal(a.spare.visible,kind==='haya');
    const left=a.left.morphTargetInfluences,right=a.right.morphTargetInfluences;
    // The otoya is retained independently in the last two fingertips.
    // That additive morph cannot contribute to closing the first three.
    assert.ok(right[10]>=0 && right[10]<=1);
    if(kind!=='haya')assert.equal(right[10],0);
    for (const row of [left,right.slice(0,10)]) {
      assert.ok(row.every(w=>w>=0) && row.reduce((x,y)=>x+y)<=1.000001);
    }
    if (i===172) assert.ok(right[1]===1 && right[2]===0);
    if (i===247) assert.ok(right[1]===0 && right[2]===1);
    if (t>2.6) assert.ok(right.slice(0,10).every(w=>w===0));
    if (i===360) assert.equal(left[1],1);
    if (t>4.3) assert.equal(left[1],0);
    if(t>1.42) {
      near(a.handR,a.shaft.position);
      const thumb=vec(0,0,-1).applyQuaternion(a.right.quaternion);
      const string=vec(0,1,0).applyQuaternion(a.yumi.quaternion);
      assert.ok(Math.abs(thumb.dot(string))<1e-6,'thumb not perpendicular');
    }
    if (t<4.95) assert.ok(head().x>0.92,'monomi before grip settled');
    if (t>6.58) assert.ok(head().z<-.98);
    if (t>=4.95) {
      beforeTurn ??= [a.handL.clone(),a.handR.clone()];
      near(beforeTurn[0],a.handL); near(beforeTurn[1],a.handR);
      assert.ok(Math.abs(a.shoulderL.y-a.shoulderR.y)<1e-5);
    }
    feet.forEach((p,j)=>near(p,a.feet[j].position));
    if(last) assert.ok(a.right.quaternion.angleTo(last)<0.035);
    last=a.right.quaternion.clone();
  }
  assert.deepEqual([...cues],['取り懸け','手の内','物見']);
  assert.ok(Math.abs(readyAt(kind)+7.05-prepTime(kind))<1e-8);
  const end=a.shaft.position.clone();
  poseOther(a,7.05,{phase:'breathe',kind,age:0});
  near(a.shaft.position,end);
  assert.ok(a.right.quaternion.angleTo(last)<1e-5);

  for(const [phase,age] of [['uchi',0.1],['uchi',1.3],['hiki',1.03]]) {
    const form=shootingForm(cfg,phase,age,3.4,0.16,zero,zero,0,0);
    const arrow=new T.Object3D();
    for(let i=0;i<=264;i++) {
      const t=i/120, p=letDown(a,form,t,lowering(t));
      dropArrow(arrow,form,t);
      if(i===0){near(arrow.position,form.nock);near(p.palm,form.nock)}
      const tip=vec(0,0,-.995).applyQuaternion(arrow.quaternion).add(arrow.position);
      assert.ok(Math.min(tip.y,arrow.position.y)>=.1789);
      assert.ok(Math.abs(tip.z)<1.8,'dropped arrow must stay at the line');
      assert.equal(p.nocked,0);
      if(i===264) {
        assert.equal(p.stretch,0);
        assert.ok(Math.abs(tip.y-.179)<1e-6 && Math.abs(arrow.position.y-.179)<1e-6);
      }
    }
  }
}

const idle=new Set();
function trace(side,rate,tilt=0,level=0,width=1,rush=-1) {
  const g=startDraw(390,844,side===1?90:300,650,false);
  const parts=[[side*tilt*g.span,-g.lift,1.4],[side*.62*g.span,level*g.span,.85],
    [side*.49*g.span*width,g.lift*.69*(width===0?1/.85:1),1.75]];
  for (const [part,[dx,dy,duration]] of parts.entries()) {
    const elapsed=part===rush ? .1 : duration, frames=Math.max(1,Math.round(elapsed*rate));
    for(let i=0;i<frames;i++) {
      tickDraw(g,elapsed/frames,idle);
      dragDraw(g,dx/frames,dy/frames);
    }
    assert.equal(g.part,part+1);
    if (g.fault!=null) break;
  }
  assert.equal(g.fault,rush===-1?null:rush);
  return drawForm(g);
}
const form=shootingForm(DEFAULTS,'kai',5,TARGET.x,0,zero,zero,0,100);
const launch=quality=>solveRelease(DEFAULTS,{...form,drawForm:quality},zero,0,100,5,zero,()=>.5);
const reference=launch();
for(const side of [-1,1]) for(const rate of [12,24,60,120]) {
  for(const rush of [0,1,2]) trace(side,rate,0,0,1,rush);
  assert.deepEqual(launch(trace(side,rate)),reference);
  for (const sign of [-1,1]) {
    const lateral=launch(trace(side,rate,sign*.36));
    const vertical=launch(trace(side,rate,0,sign*.31));
    assert.ok((reference.offset.x-lateral.offset.x)*sign>.16);
    assert.ok((reference.offset.y-vertical.offset.y)*sign>.16);
  }
  const weak=launch(trace(side,rate,0,0,0));
  assert.ok(weak.speed<reference.speed && weak.offset.y<reference.offset.y-.12);
}
console.log('PASS yugamae, drop, mirrored draws, timing and form. At the same aim (cm):',
  [[],[.36],[0,.31],[0,0,0]].map(args=>{
    const {speed,offset}=launch(trace(-1,60,...args));
    return [speed,offset.x*100,offset.y*100].map(n=>+n.toFixed(2));
  }));
