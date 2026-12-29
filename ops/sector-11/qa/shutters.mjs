// Audio and visual signal at the last dial. Examine both LODs through
// the stroke, not just two end poses. The player may move the entire time.
import assert from 'node:assert/strict';
import {Vector3} from '../../../sector-11/engine/three.js';
import {makeScene} from './model.mjs';
import {cues} from '../../../sector-11/audio/events.js';
import {listenerPoint,relative} from '../../../sector-11/audio/hearing.js';

const {yard,map,maps,events}=await makeScene();
const lamps=maps.lamps.map(({p},i)=>({p,i})).filter(v=>v.p.shutter!=null);
const screens=yard.batches.filter(o=>o.a.name.startsWith('lanternLeaf'));
assert.equal(screens.length,2);
assert.equal(lamps.length,3);
const levels=[],updates=[];
maps.setLevel=(i,v)=>{levels[i]=v;updates.push([i,v]);};
const frame=()=>({hunters:[],time:90,found:5,escape:false,escapeAt:-Infinity,altarAt:-Infinity});
const s=frame(),reset=()=>lamps.map(l=>levels[l.i]);
events.draw(s,0,{});
assert.deepEqual(reset(),[.59,.59,.59]);
const pos=new Vector3();
let checks=0,strokes=0,clearance=5;
for(const reduce of [false,true]){
  s.escapeAt=s.time;s.escape=true;
  const onset=[];
  for(let j=0;j<=110;j++){
    s.time=s.escapeAt+j/60;
    events.draw(s,j/60,{reduce});
    for(const [i,l] of lamps.entries()){
      const lv=levels[l.i];
      if(lv>.59)onset[i]??=j/60;
      assert(lv>=.59&&lv<=(reduce?1.331:1.53));
      for(const {a,b,items} of screens){
        const t=items[i],lamp=l.p;
        for(const mesh of [a,b]){
          const v=mesh.geometry.attributes.position;
          const {rot,scale}=lamp;
          for(let k=0;k<v.count;k++){
            pos.fromBufferAttribute(v,k).applyMatrix4(t.matrix);
            const x=(pos.x-lamp.x)/scale,z=(pos.z-lamp.z)/scale;
            const u=x*Math.cos(rot)-z*Math.sin(rot);
            const f=z*Math.cos(rot)+x*Math.sin(rot)-.35;
            const side=mesh.name.startsWith('lanternLeaf-')?-1:1;
            clearance=Math.min(clearance,side*u);
            if(side*u<0)throw Error('two shutters overlap');
            if(f<.061||Math.hypot(f,u)<.129)throw Error('leaf passed through the glass');
            checks++;
          }
        }
      }
    }
    strokes++;
  }
  assert.deepEqual(onset.map(t=>Math.round(t*60)),[2,23,42]);
  assert.deepEqual(reset(),[1.33,1.33,1.33]);
  const atRest=updates.length;
  events.draw(s,100,{reduce});
  assert.equal(updates.length,atRest);
  events.draw(frame(),0,{reduce});
  assert.deepEqual(reset(),[.59,.59,.59]);
}
const plays=[];
const sound=cues((id,amp,q)=>plays.push({id,amp,...q}),null,map);
const dial=map.sites.find(l=>l.type==='dial');
sound.event('escape',dial,s);
const ear=listenerPoint({x:.56,y:-4,z:-31.11,yaw:-.3,pitch:-.1});
const relay=plays.filter(q=>['chain','ratchet'].includes(q.id));
assert.equal(relay.length,2);
for(const {point,height,delay} of relay)assert(relative(ear,point,height).x>3&&delay>0);
assert(relay[0].delay<relay[1].delay);
assert(relay[0].point.moving==='seal'&&relay[1].point.id==='escapeGate');
s.time+=2.17;
sound.update(s);assert.equal(plays.length,4);
s.time+=.02;
sound.update(s);assert.equal(plays.at(-1).id,'bell');
sound.reset();
s.time+=3;
sound.update(s);assert.equal(plays.length,5);
yard.dispose();
console.log('PASS fixed lantern pivots, phases, retry, cue placement and reset',{checks,strokes,clearance});
