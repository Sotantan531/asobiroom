// Run with node test-shooting-profile.mjs. No browser, storage or network.
import assert from 'node:assert/strict';
import { groups, presets, gloveColors, normalizeForm, formFor, timingFor, randomForm } from './shooting-profile.js?v=kyudo20261227';
import { appearance, restoreRoster } from './roster.js?v=kyudo20261227';
import { randomStream } from './athletes.js?v=kyudo20261227';
import { T, vec } from './engine.js?v=kyudo20261227';
import { DEFAULTS, TEMPO, COLLEGE_PRESETS, solveRelease } from './flight.js?v=kyudo20261227';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261227';
import { timeline } from './form-stage.js?v=kyudo20261227';
import { shootingForm, carryForm } from './form.js?v=kyudo20261227';
import { prepTime, readyAt, arrowKind } from './yatsugae.js?v=kyudo20261227';
import { LENGTH, NOCK_X, NOCK_Y, BRACE } from './anchor.js?v=kyudo20261227';
import { RIGHT_SLOT } from './hands.js?v=kyudo20261227';

const old={...DEFAULTS};
restoreRoster(old,{roster:[{name:'旧データ',kg:18}],tieArrows:1});
assert.equal(old.roster[0].name,'旧データ');
assert.deepEqual(old.roster[0].shooting,{});
assert.equal(old.tieArrows,1);
restoreRoster(old);
assert.equal(old.tieArrows,2);
const invalid={glove:5,color:'constructor',__proto__:{extra:1},speed:9,twist:-23,hold:NaN,stance:Infinity,early:'.32',weight:40};
assert.deepEqual(normalizeForm(invalid),{speed:1,twist:-1});
assert.deepEqual(appearance('test','male','varied'),appearance('test','male','varied'));
const {lineup:[a]}=buildArchers(new T.Scene(),true,1,1);
const uniform=()=>COLLEGE_PRESETS.H;
const z={x:0,y:0};
function outfit(shooting,style='shomen'){
  const f=formFor({shooting});
  const cfg={...DEFAULTS,college:'H',height:1.68+.14*f.stature,build:1+.1*f.build,shooting,style};
  dress(a,cfg,uniform);
  return cfg;
}
const controlKeys=Object.values(groups).flatMap(group=>Object.keys(group)).filter(k=>k!=='glove'&&k!=='color');
function trace(shooting){
  const cfg=outfit(shooting);
  const result=Object.values(timingFor(cfg));
  function take(phase,age,extra={}){
    poseOther(a,age,{phase,age,kind:'haya',...extra});
    for (const v of [a.handL,a.handR,a.elbowL,a.elbowR,a.shoulderR,a.shoulderL,a.feet[0].rotation,a.feet[0].position,
      a.head.quaternion,a.head.position,a.right.quaternion,a.left.quaternion,a.body.scale,a.body.position,a.yumi.position,a.yumi.quaternion])
      result.push(v.x,v.y,v.z);
    result.push(...a.right.morphTargetInfluences,...a.left.morphTargetInfluences);
  }
  for(const age of [.91,1.9,3.6,5.6])take('prep',readyAt('haya')+age);
  take('breathe',.1);
  for(const x of [.18,.7,1])take('uchi',TEMPO.uchi*x);
  for(const x of [.32,.52,.68,.81,.97])take('hiki',TEMPO.hiki*x);
  take('kai',1.9);
  for(const t of [.044,.077,.14,.185,.36])take('zanshin',t,{since:t,turn:Math.PI});
  take('lower',.6,{since:1.75,progress:.73});
  assert.ok(result.every(Number.isFinite));
  return result;
}
// Test each end stop in isolation. A switch that only changed a label or
// a storage key could not change this sample of bones, timing and morphs.
const inert=[];
for(const key of controlKeys){
  const lo=trace({[key]:-1}),hi=trace({[key]:1});
  if(lo.every((x,i)=>Math.abs(x-hi[i])<1e-8)) inert.push(key);
}
assert.deepEqual(inert,[]);
const models=new Set();
for(const glove of [3,4])for(const color of Object.keys(gloveColors)){
  outfit({glove,color});
  models.add(a.right.userData.batch.geometry);
}
assert.equal(models.size,10);
const extremes=[1,-1].map((v,i)=>({...Object.fromEntries(controlKeys.map(k=>[k,v])),glove:i?3:4}));
const rng=randomStream('form profiles');
const profiles=[...Object.values(presets),...extremes,...Array.from({length:24},()=>randomForm(rng))];
let count=0;
for(const shooting of profiles)for(const style of ['shomen','shamen']){
  const cfg=outfit(shooting,style);
  const pose=shootingForm(cfg,'kai',2.2,0,0,z,z,0,100);
  assert.equal(pose.stretch,1);
  const shot=solveRelease(cfg,pose,z,0,100,2.2,z,()=>.5);
  assert.ok(Number.isFinite(shot.contactTime)&&shot.contactTime>0);
  assert.equal(shot.speed,pose.load.speed);
  const p=carryForm(JSON.parse(JSON.stringify(pose)));
  assert.ok(p.rotation.angleTo(pose.rotation)<1e-6);
  assert.ok(p.nock.distanceTo(pose.nock)<1e-9);
  const t=timeline(cfg,'haya');
  for(const x of Object.values(t.marks))assert.ok(x>=0&&x<t.end&&t.sample(x).phase);
  for(let i=0;i<=360;i++){
    const u=i/360;
    const phase=u<.33?'uchi':u<.8?'hiki':'zanshin';
    const age=phase==='uchi'?u/.33*TEMPO.uchi:phase==='hiki'?(u-.33)/.47*TEMPO.hiki:(u-.8)*2.5;
    poseOther(a,u,{phase,age,kind:'haya',since:phase==='zanshin'?age:undefined});
    for (const v of [a.elbowL,a.elbowR,a.handL,a.handR,a.yumi.position,a.spare.position])
      assert.ok(Number.isFinite(v.lengthSq()));
    for (const bone of [a.right,a.left,...a.segments])assert.ok(Math.abs(bone.quaternion.length()-1)<1e-6);
    count++;
  }
}
// Sample the full four arrows for both kinds of glove. The two-stage
// release of the spare must never change which shaft is being nocked.
let worst=0;
for(const height of [1.52,1.68,1.93])for(const glove of [3,4]){
  const cfg=outfit({glove,twist:glove===3?1:-1});
  dress(a,{...cfg,height},uniform);
  let carried;
  for(let row=0;row<4;row++){
    const kind=arrowKind(row,4);
    let last;
    for(let frame=0;frame<=Math.floor(120*prepTime(kind));frame++){
      const age=frame/120;
      poseOther(a,age,{phase:'prep',age,kind});
      assert.ok(a.shaft.visible);
      assert.equal(a.spare.visible,kind==='haya');
      if(!frame&&carried) assert.ok(carried.distanceTo(a.shaft.position)<1e-7);
      const points=[a.right.position,a.elbowR,a.shaft.position,a.spare.position];
      if(last)points.forEach((p,i)=>{worst=Math.max(worst,last[i].distanceTo(p))});
      last=points.map(x=>x.clone());
      if(age>=(kind==='haya'?10.6:8.0) && age<=readyAt(kind)){
        const site=vec(NOCK_X,NOCK_Y,BRACE).applyQuaternion(a.yumi.quaternion).add(a.yumi.position);
        assert.ok(site.distanceTo(a.shaft.position)<1e-6);
      }
      if(kind==='haya'&&age>=(glove===3?10.5:10.98)){
        const pad=vec(...RIGHT_SLOT).applyQuaternion(a.right.quaternion).add(a.right.position);
        const point=vec(0,0,-LENGTH+(glove===3?.028:.115)).applyQuaternion(a.spare.quaternion).add(a.spare.position);
        assert.ok(point.distanceTo(pad)<1e-6);
      }
      count++;
    }
    poseOther(a,0,{phase:'lower',since:2.1,progress:1,kind});
    carried=a.spare.visible?a.spare.position.clone():null;
  }
}
assert.ok(worst<.018,'nocking jump at 120 Hz '+worst);
console.log('PASS',controlKeys.length,'controls,',models.size,'glove/colour combinations,',profiles.length,'profiles,',count,'poses, max preparation step',worst);
