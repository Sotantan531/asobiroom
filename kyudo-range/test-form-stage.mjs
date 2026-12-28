import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261229';
import { timeline, launch, impactFrame, setArrow } from './form-stage.js?v=kyudo20261229';
import { DEFAULTS, TARGETS, targetPoint, solveForOffset } from './flight.js?v=kyudo20261229';
import { LENGTH } from './anchor.js?v=kyudo20261229';
import { presets } from './shooting-profile.js?v=kyudo20261229';
import { arrowKind } from './interval.js?v=kyudo20261229';
import { motionTimeline } from './motion-lab.js?v=kyudo20261229';

const profiles=[...Object.values(presets),...[1,-1].map(s=>({setGrip:s,hookSpeed:s,wait:s,lower:s,linger:s}))];
let marks=0,frames=0;
for(const shooting of profiles)for(const style of ['shomen','shamen']){
  const cfg={...DEFAULTS,shooting,style};
  for(const goal of [1,2,3,4,7,8])for(let row=0;row<goal;row++){
    const kind=arrowKind(row,goal);
    const t=timeline(cfg,kind,{row,goal,kai:.35});
    for(const [name,at] of Object.entries(t.marks)){
      assert.equal(t.sample(at).label,name,JSON.stringify({name,kind,row,goal,shooting}));
      marks++;
    }
    assert.equal('持矢を置く' in t.marks,row%4===0&&goal-row>2);
    assert.equal('持矢を取る' in t.marks,row%4===2);
    assert.equal('乙矢の持ち替え' in t.marks,row%2===1);
    assert.equal('取矢' in t.marks,kind==='haya');
  }
  const lab=motionTimeline(cfg);
  for(const {start,end,row,id} of lab.phases.filter(p=>p.parent==='nock')){
    const kind=arrowKind(row,4);
    const t=timeline(cfg,kind,{row,goal:4,kai:3});
    const labels={feed1:'矢送り',switch:'筈への持ち替え',feed2:'筈を送る'};
    const age=lab.sample((start+end)/2).age;
    assert.ok(Math.abs(t.sample(t.marks[labels[id]]).age-age)<.045);
  }
}
// Impact framing uses actual contact points, never projected impact on a
// short shot. Check all paper types, including off-frame and ground misses.
for(const [target,face] of Object.entries(TARGETS)){
  const cfg={...DEFAULTS,target,mode:face.range?'enteki':'school'};
  const flight=launch(cfg);
  for(const [x,y] of [[0,0],[.14,-.01],[-.59,.45],[2,1],[0,-3]]){
    const shot=solveForOffset(cfg,x,y,0,flight.form.origin,flight.shot.target);
    const {center,point,span}=impactFrame(shot,target);
    const t=timeline(cfg,'single',{row:0,goal:1,shot,early:shot.ground,kai:1});
    assert.ok(Math.abs(t.marks['着弾']-t.release-shot.contactTime)<1e-10);
    assert.ok(t.end>t.marks['着弾']);
    assert.ok(point.distanceTo(shot.contact)<1e-9);
    const arrow=new T.Object3D();
    setArrow(arrow,{...flight,shot},shot.contactTime);
    const tip=vec(0,0,-LENGTH).applyQuaternion(arrow.quaternion).add(arrow.position);
    assert.ok(tip.distanceTo(point)<1e-9);
    const inside=v=>assert.ok(center.distanceTo(v)<=span+1e-9);
    inside(point);
    if(shot.ground){
      inside(arrow.position);
      assert.equal('会' in t.marks,false);
    }else{
      for(let i=0;i<72;i++){
        const a=i*Math.PI/36;
        inside(targetPoint(face.radius*Math.cos(a),face.radius*Math.sin(a),target,shot.target));
      }
    }
    frames++;
  }
}
console.log('PASS shooting studio',marks,'jump labels,',frames,'recorded hits, misses and ground contacts');
