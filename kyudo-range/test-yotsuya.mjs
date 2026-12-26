// Node, using the same archers, posed joints, arrows and horn profiles as the renderer.
import assert from 'node:assert/strict';
import { T,vec } from './engine.js?v=kyudo20261227';
import { MODELS,visualBow } from './bows.js?v=kyudo20261227';
import { buildArchers,dress,poseOther } from './archers.js?v=kyudo20261227';
import { COLLEGE_PRESETS,DEFAULTS } from './flight.js?v=kyudo20261227';
import { LENGTH } from './anchor.js?v=kyudo20261227';
import { HAYA_SLOT,RIGHT_SLOT } from './hands.js?v=kyudo20261227';
import { arrowKind,readyAt,prepTime } from './interval.js?v=kyudo20261227';
import { toriyumi,hornDepth } from './toriyumi.js?v=kyudo20261227';
import { leftKnee } from './stance.js?v=kyudo20261227';
import { yumiPath,HORN,LOWER,UPPER } from './yumi.js?v=kyudo20261227';

const {lineup:[a]}=buildArchers(new T.Scene(),true,1,1);
const quiver=[...a.quiver];
assert.equal(new Set(quiver).size,4);
const site=(node,xyz)=>vec(...xyz).applyQuaternion(node.quaternion).add(node.position);
const axis=o=>vec(0,0,-1).applyQuaternion(o.quaternion);
const dist=(o,p)=>new T.Line3(o.position,site(o,[0,0,-LENGTH])).closestPointToPoint(p,true,vec()).distanceTo(p);
const labels=['serving','right','floor','shot'];
const zero=(d,tol=1e-6)=>assert.ok(Math.abs(d)<tol,String(d));
let frames=0,seeks=0,cases=0,maxStep=0;
const check=(row,goal,state)=>{
  poseOther(a,4,{kind:arrowKind(row,goal),row,goal,...state});
  const tally=[0,0,0,0];
  for(const [i,o] of quiver.entries()){
    assert.equal(o,a.quiver[i]);
    const k=o.userData.hold;
    assert.equal(o.visible,!['unused','shot'].includes(k));
    if(labels.includes(k))tally[labels.indexOf(k)]++;
    if(!o.visible)continue;
    assert.ok(Number.isFinite(o.position.length()));
    zero(o.quaternion.length()-1);
    assert.ok(Math.min(o.position.y,site(o,[0,0,-LENGTH]).y)>.0044,'shaft below floor');
  }
  frames++;
  return tally;
};
const prep=age=>({phase:'prep',age});
const end={phase:'lower',progress:1,since:2.1};
const front=vec(1,0,0);
const uniform=()=>COLLEGE_PRESETS.N;
for(const model of Object.keys(MODELS)) for(const bowSize of ['nami','nobi'])
for(const glove of [3,4]) for(const s of [-1,0,1]){
  const cfg={...DEFAULTS,model,bowSize,gender:s<0?'female':'male',height:[1.52,1.68,1.93][s+1],
    build:1+.12*s,shooting:{glove,stance:s,toes:s,hookSpeed:s,twist:s,reach:s,balance:s,setGrip:s}};
  dress(a,cfg,uniform);
  const path=yumiPath(visualBow(cfg),0);
  zero(path.upper.ds*path.upper.n+path.lower.ds*path.lower.n+2*HORN-(bowSize==='nobi'?2.27:2.21));
  assert.equal(UPPER+LOWER+2*HORN,2.21);
  const r=toriyumi(a);
  const tip=()=>site(a.yumi,r.upper.end.toArray());
  assert.deepEqual(check(0,4,{phase:'enter'}),[0,4,0,0]);
  zero(tip().distanceTo(a.shaft.position)-r.upper.end.distanceTo(r.unloaded.end));
  const ground=[];
  for(let row=0;row<4;row++){
    const kind=arrowKind(row,4),late=row%2===1;
    const at=age=>check(row,4,prep(age));
    const before=at(0);
    if(!row)assert.deepEqual(before,[0,4,0,0]);
    if(row===1||row===3)assert.deepEqual(before,[0,1,row===1?2:0,row]);
    if(row===2)assert.deepEqual(before,[0,0,2,2]);
    zero(tip().y-.1);
    zero(tip().z);
    for(const age of [.75,1,1.76,...(late?[]:[2.25,2.55,2.7,2.76,2.86,3.25,4.25]),4.96-(late?2.6:0),5.55-(late?2.6:0)]) {
      at(age);
      zero(tip().y-hornDepth(r.upper,a.yumi.quaternion));
      zero(tip().x-r.tip.x);zero(tip().z);
      if(row===0 && age===2.7)for(const o of quiver.slice(2))ground.push(o.position.clone());
      if((row===0&&age>=2.7)||row===1||(row===2&&age<=2.76)){
        for(let i=2;i<4;i++){
          const o=quiver[i],plate=site(o,[0,0,-LENGTH]);
          zero(o.position.distanceTo(ground[i-2]));
          zero(plate.z,.002);zero(plate.x-.15,.012);
          assert.ok(axis(o).z<-.999);
        }
      }
      if(row===2 && age===2.76) for(const o of quiver.slice(2))zero(dist(o,site(a.right,RIGHT_SLOT))-.008,.0002);
    }
    assert.ok(vec(0,0,1).applyQuaternion(a.yumi.quaternion).y<-.49);
    for(const t of [8.84,9.34,9.86,10.3,10.73,11.29,12.41,12.8]){
      at(t-(late?2.6:0));
      zero(dist(a.shaft,site(a.left,HAYA_SLOT)));
      if(t===9.34 || t===10.3) {
        zero(dist(a.shaft,a.handR));
        assert.ok(t===9.34?a.motion.firstFeed>.99:a.motion.cup>.99);
        if(!late)assert.ok(axis(a.spare).y>.45);
      }
    }
    const ready=readyAt(kind);
    const full=[1,+!late,row<2?2:0,row];
    assert.deepEqual(at(ready),full);
    const loaded=a.shaft.position.clone();
    zero(loaded.z);
    for(const dt of [0,.44,1.86,2.44]){
      at(ready+dt);
      const end=site(a.yumi,r.lowerHorn.end.toArray());
      end.x-=hornDepth(r.lowerHorn,a.yumi.quaternion,front);
      zero(end.distanceTo(leftKnee(a)));
      if(dt>=1.86)zero((a.shaft.position.z+a.handL.z)*.5);
    }
    for(const phase of ['uchi','hiki','kai'])assert.deepEqual(check(row,4,{phase,age:.81}),full);
    assert.deepEqual(check(row,4,end),[0,+!late,row<2?2:0,row+1]);
    if(!late) {
      const spare=a.spare.position.clone();
      check(row+1,4,prep(0));
      zero(spare.distanceTo(a.shaft.position));
    }
    assert.deepEqual(at(ready),full);
    zero(loaded.distanceTo(a.shaft.position));seeks++;
    if(model==='shiranagi') {
      let last=null;
      for(let i=0;i<=Math.floor(prepTime(kind)*120);i++){
        at(i/120);
        if(last)for(const [j,o] of quiver.entries())if(o.visible){
          const step=last[j].distanceTo(o.position);
          assert.ok(step<.023,'jump '+row+' '+i+' '+j+' '+step);
          maxStep=Math.max(step,maxStep);
        }
        last=quiver.map(o=>o.position.clone());
      }
    }
  }
  cases++;
}
for(const goal of [1,2,3,4,5,6,8,12,16,20]){
  for(let row=0;row<goal;row++){
    const count=Math.min(4,goal-row+row%4),slot=row%4,kind=arrowKind(row,goal);
    const floor=slot<2?Math.max(0,count-2):0;
    assert.deepEqual(check(row,goal,prep(readyAt(kind))),[1,+(kind==='haya'),floor,slot]);
    assert.deepEqual(check(row,goal,end),[0,+(kind==='haya'),floor,slot+1]);
  }
  check(goal,goal,{phase:'exit'});
  assert.ok(quiver.every(o=>!o.visible));
}
console.log('PASS yotsuya',{cases,frames,seeks,maxStep});
