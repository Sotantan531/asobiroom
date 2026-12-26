// Exercise the rendered hand meshes, independently of cameras and frame
// history. Run with node test-hand-chain.mjs. Distances are in metres.
import assert from 'node:assert/strict';
import { T,vec } from './engine.js?v=kyudo20261227';
import { buildArchers,dress,poseOther } from './archers.js?v=kyudo20261227';
import { handLandmarks,hands,HAYA_SLOT,RIGHT_SLOT } from './hands.js?v=kyudo20261227';
import { COLLEGE_PRESETS,DEFAULTS,TEMPO } from './flight.js?v=kyudo20261227';
import { readyAt } from './interval.js?v=kyudo20261227';
import { leftKnee } from './stance.js?v=kyudo20261227';
import { yumiPath } from './yumi.js?v=kyudo20261227';
import { bowFor,BRACE,POWER_STROKE } from './bows.js?v=kyudo20261227';

const {lineup:[a]}=buildArchers(new T.Scene(),true,1,1);
const forward=vec(0,0,-1);
const stats={samples:0,maxThumbGap:0,minFloor:Infinity,maxGrooveError:0,minDorsal:1,maxElbowStep:0};
const frame=(phase,age,o={})=>poseOther(a,age,{kind:'haya',row:0,goal:4,phase,age,...o});
function shape(hand) {
  const g=hand.userData.batch.geometry,p=g.attributes.position;
  const base=vec(),delta=vec();
  const vertices=Array.from({length:p.count},(_,i)=>{
    base.fromBufferAttribute(p,i);
    const v=base.clone();
    hand.morphTargetInfluences.forEach((w,j)=>{
      if(w)v.addScaledVector(delta.fromBufferAttribute(g.morphAttributes.position[j],i).sub(base),w);
    });
    return v.applyQuaternion(hand.quaternion).add(hand.position);
  });
  return {vertices,indices:g.index.array,digits:g.userData.digits};
}

// Distance from a shaft axis to a named fingertip's actual triangles.
function gap(mesh,digit,shaft) {
  const [start,n,steps]=mesh.digits[digit],end=start+n*(steps+1);
  const axis=forward.clone().applyQuaternion(shaft.quaternion);
  const tri=new T.Triangle(),hit=vec(),ray=new T.Ray(shaft.position,axis);
  let best=Infinity;
  for(let j=0;j<mesh.indices.length;j+=3) {
    const id=mesh.indices[j];
    if(id<start||id>=end)continue;
    tri.setFromPointsAndIndices(mesh.vertices,id,mesh.indices[j+1],mesh.indices[j+2]);
    // The second pass cups the open end of the nock. Extending the
    // shaft backwards past it would register a spurious collision.
    if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))return 0;
    best=Math.min(best,tri.closestPointToPoint(shaft.position,hit).distanceToSquared(shaft.position),
      ray.distanceSqToSegment(tri.a,tri.b),ray.distanceSqToSegment(tri.b,tri.c),
      ray.distanceSqToSegment(tri.c,tri.a));
  }
  return Math.sqrt(best);
}

for(const detail of [false,true]) {
  const pair=hands(detail);
  for(const glove of [3,4])for(const height of [1.52,1.68,1.93]) {
    let prior=-1;
    for(const twist of [-1,-.5,0,.5,1]) {
      const shooting={glove,twist,thumb:twist,index:twist,ringGrip:twist,middleGrip:-twist,pinky:twist};
      const cfg={...DEFAULTS,height,build:height/1.68,gender:height===1.52?'female':'male',college:'H',shooting};
      dress(a,cfg,()=>COLLEGE_PRESETS.H);
      // The same skeleton normally drives the coarse tachi LOD. Rebind
      // just the rendered meshes to cover the featured hand in Node too.
      a.left.userData.batch.geometry=pair.hand;
      a.right.userData.batch.geometry=glove===4?pair.drawHand4:pair.drawHand;
      assert.ok(Number.isFinite(leftKnee(a).x));
      for(const [phase,t] of [['prep',readyAt('haya')+2.65],['hiki',TEMPO.daisan],['kai',2],['flight',.074],['flight',.128]]) {
        frame(phase,t,{since:phase==='flight'?t:undefined});
        const {left,right}=handLandmarks(a);
        stats.samples++;
        stats.maxThumbGap=Math.max(stats.maxThumbGap,left.thumbMiddleGap);
        assert.ok(left.thumbMiddleGap<.00055,'thumb lost the middle pad in '+phase+' '+left.thumbMiddleGap);
        for(const h of [left,right]) {
          assert.ok(Math.abs(h.normal.length()-1)<1e-6);
          assert.ok(Math.abs(h.dorsal.length()-1)<1e-6);
          assert.equal(Object.keys(h.fingers).length,5);
        }
        if(phase==='flight')continue;
        const draw=(a.handR.clone().sub(a.handL).applyQuaternion(a.yumi.quaternion.clone().invert()).z-BRACE)/POWER_STROKE;
        const path=yumiPath(bowFor(cfg),draw);
        const tip=vec().copy(path.lower.tip).applyQuaternion(a.yumi.quaternion).add(a.handL);
        const contact=new T.Line3(a.handR,tip).closestPointToPoint(right.groove,true,vec());
        stats.maxGrooveError=Math.max(stats.maxGrooveError,contact.distanceTo(right.groove));
        assert.ok(contact.distanceTo(right.groove)<.00015,'unseated groove');
        if(phase==='kai'){
          stats.minDorsal=Math.min(stats.minDorsal,right.dorsal.y);
          assert.ok(right.dorsal.y>.52 && right.dorsal.y>prior,'pronation must be progressive');
          prior=right.dorsal.y;
        }
      }
    }
    frame('prep',2.26,{row:2});
    const crouch=a.body.quaternion.clone();
    frame('prep',2.26,{row:2});
    assert.ok(a.body.quaternion.angleTo(crouch)<1e-6,'held frame accumulates lean');
    frame('prep',2.79,{row:2});
    const floor=shape(a.right);
    for(const v of floor.vertices)stats.minFloor=Math.min(stats.minFloor,v.y);
    assert.ok(stats.minFloor>=0,'finger below deck');
    assert.ok(a.right.localToWorld(vec(...RIGHT_SLOT)).distanceTo(a.handR)<1e-6,'floor pickup pivot');
    for(const [name,index] of [['ring',2],['little',3]]) {
      const d=gap(floor,name,a.quiver[index]);
      assert.ok(d>.0044 && d<.0053,'plate contact '+d);
    }
    let last;
    for(let i=0;i<=4.45*120;i++) {
      frame('prep',i/120);
      if(last)stats.maxElbowStep=Math.max(stats.maxElbowStep,last.distanceTo(a.elbowL));
      last=a.elbowL.clone();
    }
    assert.ok(stats.maxElbowStep<.011,'left elbow discontinuity on pickup');
    let firstPass;
    for(const t of [9.31,10.31,11.16]) {
      frame('prep',t);
      const line=new T.Line3(a.shaft.position,forward.clone().applyQuaternion(a.shaft.quaternion).add(a.shaft.position));
      const grip=vec(...HAYA_SLOT).applyQuaternion(a.left.quaternion).add(a.left.position);
      assert.ok(line.closestPointToPoint(grip,true,vec()).distanceTo(grip)<1e-6,'left grip misses shaft');
      if(t===9.31||t===10.31) {
        const hand=shape(a.right);
        if(t===9.31)firstPass=a.right.quaternion.clone();
        else assert.ok(a.right.quaternion.angleTo(firstPass)>.15,'cup must turn across the nock');
        for(const finger of ['thumb','index','middle']){
          const d=gap(hand,finger,a.shaft);
          assert.ok(d>.00445 && d<.0058,'three-finger guide '+finger+' '+d);
        }
      }
    }
  }
}
console.log('PASS hand-chain contact and pronation',stats);
