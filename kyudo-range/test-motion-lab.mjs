import assert from 'node:assert/strict';
import { motionTimeline } from './motion-lab.js?v=kyudo20261229';
import { presets, randomForm } from './shooting-profile.js?v=kyudo20261229';
import { sequence } from './engine.js?v=kyudo20261229';
import { ENTRY_TIME } from './footwork.js?v=kyudo20261229';
import { nockingCue, readyAt } from './yatsugae.js?v=kyudo20261229';

const rng=sequence(274);
const profiles=[...Object.values(presets), ...Array.from({length:64},()=>randomForm(rng))];
for(const shooting of profiles){
  const {sample,duration,phases}=motionTimeline({shooting});
  const [full,entry,...rest]=phases.filter(p=>!p.parent);
  assert.equal(full.end,duration);
  assert.equal(entry.end,ENTRY_TIME);
  assert.equal(sample(0).phase,'enter');
  assert.equal(sample(entry.end).phase,'prep');
  assert.equal(rest.at(-1).end,duration);
  assert.equal(sample(duration).row,3);
  for(const [index,p] of rest.entries()){
    assert.equal(p.start,index?rest[index-1].end:ENTRY_TIME);
    assert.ok(p.end>p.start);
    const s=sample(p.start);
    assert.equal(s.row,p.row);
    assert.equal(s.clip.id,p.id);
    assert.equal(sample(p.end-1e-5).clip.id,p.id);
    assert.equal(s.kind,p.row%2?'otoya':'haya');
    if(p.id==='hook') assert.ok(Math.abs(readyAt(s.kind)-s.age)<1e-8);
    if(p.id==='release') assert.equal(s.age,0);
    if(p.id==='wait'||p.id==='flip'||p.id==='nock'){
      const mid=sample((p.start+p.end)/2);
      const [name]=nockingCue(mid.kind,mid.age,'shomen',shooting,p.row,4);
      assert.ok(({wait:['待機'],flip:['弦返し'],nock:['矢送り','矢番え']})[p.id].includes(name));
    }
  }
  assert.deepEqual(rest.filter(p=>p.id==='regrip').map(p=>p.row),[1,3]);
  assert.deepEqual(rest.filter(p=>p.id==='retrieve').map(p=>p.row),[2]);
  assert.deepEqual(rest.filter(p=>p.id==='place').map(p=>p.row),[0]);
  assert.deepEqual(rest.filter(p=>p.id==='nock').map(p=>p.row),[0,1,2,3]);
  for(const p of phases.filter(p=>p.parent)){
    assert.equal(sample(p.start).clip.id,p.parent);
    assert.equal(sample(p.end).clip.id,p.parent);
  }
  const clip=rest.find(p=>p.id==='retrieve');
  const before=sample(clip.start+1);
  for(let i=0;i<60;i++) sample(duration*rng());
  assert.deepEqual(sample(clip.start+1),before);
}
console.log('四射通し・区間反復用の時間境界・シーク',profiles.length,'射形 OK');
