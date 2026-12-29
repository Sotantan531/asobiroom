// Retrospective counterfactual. Identify a real warning from the eventual
// attacker during the final 3 s of a failed deliberate run. Replay the
// same seed and ordinary inputs up to that warning + 250 ms. We do not
// know whether a human would identify the right warning. This only tests
// whether a defensive input could have worked in this particular encounter.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMap} from '../../../sector-11/world/map.js';
import {createSimulation,prewarm,HZ} from '../../../sector-11/sim/index.js';
import {angle,clamp,facing} from '../../../sector-11/sim/tuning.js';
import {captions} from '../../../sector-11/interface/captions.js';
import {geometry} from './packed.mjs';
import {replayFrame} from './tape.mjs';
import {pilot} from './pilot.mjs';
import {familiar,recollection} from './familiar.mjs';
import {deliberate} from './deliberate.mjs';

const map=buildMap(),aspect=16/9;
const labels=['正面','右前','右','右後ろ','背後','左後ろ','左','左前'];
const speed=148*Math.PI/180/HZ;
assert.equal([...prewarm(map,geometry)].at(-1),1);
function check(row){
  const {level,seed,killer}=row,options={level,seed,geometry};
  const end=Math.round(row.time*HZ),earliest=end-HZ*3;
  const words={hidden:true,textContent:''};
  let eyes,ears,heard,memory,caption,frame,previous;
  const frames=[];
  const sim=createSimulation(map,{...options,emit(kind,q,s){
    memory?.note(kind,q);
    if(kind!=='stoneFoot')return;
    const before=words.hidden?'':words.textContent;
    caption.step(s.player,q,s.time);
    if(ears||s.tick<earliest||words.hidden||before===words.textContent)return;
    heard=null;
    if(q.id!==killer)return;
    const code=words.textContent.split('　')[0].replace(/(上方|下方)$/,'');
    const sector=labels.indexOf(code);
    if(sector>=0)heard={tick:s.tick,source:code,target:s.player.yaw+sector*Math.PI/4};
  }});
  const s=sim.state;
  caption=captions(words,{captions:true},sim.blocked);
  memory=recollection(sim,aspect,.22,true);
  const driver=pilot(map,{...sim,
    look(x,y){frame[0]=x;frame[1]=y;sim.look(x,y);},
    act(id){frame[2].push(id);sim.act(id);},
    step(input,ratio){frame.push(input.x,input.y,input.use);frames.push(frame);sim.step(input,ratio);},
  },{aspect,controls:deliberate(sim,aspect),recall:memory,turn:speed,stops:familiar(map,level,seed)});
  while(!s.outcome&&s.tick<end){
    frame=[null,null,[]];
    previous=words.hidden?'':words.textContent;
    heard=null;
    assert(driver.decide());
    caption.update(s);
    // If another impact won the subtitle slot on this very tick, the
    // short-lived first string would never be presented to the player.
    if(heard&&!words.hidden&&previous!==words.textContent)ears=heard;
    if(!eyes&&s.tick>=earliest&&s.hunters[killer].visible){
      eyes={tick:s.tick,source:'視認',target:facing(s.player,s.hunters[killer])};
    }
  }
  assert.equal(s.tick,end);
  assert.equal(s.outcome,'caught');
  assert.equal(s.killer.id,killer);
  assert.equal(s.player.room,row.room);
  const cue=[ears,eyes].filter(Boolean).sort((a,b)=>a.tick-b.tick)[0];
  const result={level,seed,end,room:s.player.room,touched:s.touched,warning:cue?.source,
    audio:ears?end-ears.tick:null,visual:eyes?end-eyes.tick:null};
  if(!cue||cue.tick+.25*HZ>=end)return {...result,status:'late'};
  const pivot=cue.tick+.25*HZ;
  function turn(offset=null,sprint=false){
    const replay=createSimulation(map,options),r=replay.state;
    for(let i=0;i<pivot;i++)replayFrame(replay,frames[i],aspect);
    assert(!r.outcome);
    // Turn once toward the remembered eighth of the compass. Do not
    // track the statue afterwards or update the heading from world data.
    const start={...r.player},charges=r.dashCount;
    if(sprint)replay.act('run');
    while(!r.outcome&&r.tick<end+3*HZ){
      const dx=clamp(angle(cue.target-r.player.yaw),-speed,speed);
      const dy=clamp(-r.player.pitch,-speed*.73,speed*.73);
      replay.look(dx/.004,-dy/.002);
      // Hold the same movement key for 1.25 s, beginning at the cue
      // plus the same reaction delay. Release it even on contact.
      const held=offset!==null&&r.tick<pivot+HZ*1.25;
      replay.step(held?{x:offset,y:-1}:{},aspect);
    }
    return {status:r.outcome||'survived',extra:r.tick-end,
      travelled:+Math.hypot(start.x-r.player.x,start.z-r.player.z).toFixed(2),
      sprinted:r.dashCount>charges,other:r.outcome==='caught'&&r.killer.id!==killer};
  }
  const still=turn();
  if(!process.env.BRANCHES)return {...result,...still};
  // Identical input history, no mid-turn steering. Report all branches,
  // including those worse than releasing the keys and simply looking.
  return {...result,still,back:turn(0),left:turn(-1),right:turn(1),dash:turn(0,true)};
}
for(const f of process.argv.slice(2)){
  for(const row of readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x))){
    if(row.mode==='deliberate'&&row.outcome==='caught')console.log(JSON.stringify(check(row)));
  }
}
