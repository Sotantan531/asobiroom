// Offline input recording. Do not include this file or its output in the
// game. The browser can consume each exact frame via replayFrame below.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { geometry } from './packed.mjs';
import { pilot } from './pilot.mjs';

export function replayFrame(sim, frame, aspect) {
  const [dx,dy,commands,x,y,use,direct] = frame;
  if (dx !== null) sim.look(dx,dy);
  for (const kind of commands) sim.act(kind);
  sim.step({x,y,use,direct},aspect);
}

function snapshot(s) {
  const {x,y,z,yaw,pitch,room} = s.player;
  return {
    tick:s.tick, x,y,z,yaw,pitch,room, found:s.found,
    key:s.key, gear:s.gear, lever:s.lever, altar:s.altar, turns:s.turns, escape:s.escape,
    hunters:s.hunters.map(h => [h.x,h.y,h.z,h.yaw,h.pose,h.expression,h.frozen]),
  };
}

export function recordCampaign({
  seed=1, level='normal', width=1280, height=720, walk=false, survey=false, full=false, verify=false, bob=1, direct=false,
} = {}) {
  const map = buildMap();
  const aspect = width / height;
  const options = { seed, level, sensitivity:100, invert:false, bob, reduce:false };
  const checkpoints = [], frames = [], marks = [];
  const stages = new Set(['shard','key','gear','lever','altar','dial','escape','finish','bell','secret','record']);
  function emit(kind,q,state) {
    if (stages.has(kind)) marks.push({ tick:state.tick, kind, id:q.id });
  }
  for (const progress of prewarm(map,geometry)) assert(progress <= 1);
  const game = createSimulation(map, { ...options,geometry,emit });
  const s = game.state;
  let frame;
  const driver = pilot(map, {
    state:s, blocked:game.blocked, camera:game.camera,
    look(dx,dy) {
      assert.equal(frame[0],null);
      frame[0] = dx;
      frame[1] = dy;
      game.look(dx,dy);
    },
    act(kind) {
      frame[2].push(kind);
      game.act(kind);
    },
    step(input,ratio) {
      assert.equal(ratio,aspect);
      frame.push(input.x,input.y,input.use);
      if(direct)frame.push(true);
      frames.push(frame);
      game.step(direct?{...input,direct}:input,ratio);
    },
  }, { aspect, noDash:walk, survey:survey||full, full, turn:full?.10:undefined });
  while (!s.outcome && s.tick < 60*900) {
    frame = [null,null,[]];
    if (!driver.decide()) break;
    assert.equal(s.tick,frames.length);
    if (s.tick%120 === 0 || s.outcome) checkpoints.push(snapshot(s));
    if (driver.status().stuck > 600) break;
  }
  assert.equal(s.outcome,'escape','No complete run at seed ' + seed + ': ' + JSON.stringify(driver.status()));
  if(walk)assert.equal(s.dashCount,0);
  if(survey||full)assert.equal(s.records.size,map.sites.filter(p=>p.type==='record').length);
  if(full)assert.equal(s.visited.size,map.rooms.length);
  const tape = { options,aspect,frames,checkpoints,marks,outcome:s.outcome };
  if (verify) {
    const decoded = JSON.parse(JSON.stringify(tape));
    const replay = createSimulation(map,{ ...decoded.options, geometry });
    let at = 0;
    for (const input of decoded.frames) {
      replayFrame(replay,input,decoded.aspect);
      if (replay.state.tick === decoded.checkpoints[at]?.tick)
        assert.deepEqual(JSON.parse(JSON.stringify(snapshot(replay.state))),decoded.checkpoints[at++]);
    }
    assert.equal(at,decoded.checkpoints.length);
    assert.equal(replay.state.outcome,decoded.outcome);
  }
  return tape;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [seed='1',level='normal',width='1280',height='720'] = process.argv.slice(2).filter(s=>!s.startsWith('--'));
  const tape = recordCampaign({
    seed:Number(seed), level, width:Number(width), height:Number(height),
    verify:process.argv.includes('--verify'), walk:process.argv.includes('--walk'),
    direct:process.argv.includes('--direct'),
    survey:process.argv.includes('--survey'), full:process.argv.includes('--full'),
  });
  process.stdout.write(JSON.stringify(tape));
}
