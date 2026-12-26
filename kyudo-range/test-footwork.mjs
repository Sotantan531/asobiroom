import { arrowKind, prepTime } from './yatsugae.js?v=kyudo20261227';
// The actual Three.js body and bow, sampled in world space with the lane
// offsets applied. Run with node kyudo-range/test-footwork.mjs.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261227';
import { DEFAULTS, TEMPO, COLLEGE_PRESETS } from './flight.js?v=kyudo20261227';
import { shootingForm } from './form.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { ENTRY_TIME, LINE_TIME, SALUTE_TIME, SET_FEET, lineMotion, positionOnLine, entersOnline, onlineDeparture } from './footwork.js?v=kyudo20261227';

const { human, lineup } = buildArchers(new T.Scene(), true, 3, 1);
const gear = {bow:new T.Group(), draw(){}, fade(){}};
const floor = 0.16, lane = 5.1;
const start = 129.125;
const match = { entered: start };
const up = floor + 0.001;
function feet(actor) {
  actor.g.updateMatrixWorld(true);
  return actor.feet.map(f => f.getWorldPosition(vec()));
}
function checkLine(actor, phase) {
  const enter = phase === 'enter';
  const n = (enter ? ENTRY_TIME : LINE_TIME) * 120;
  const forward = enter ? -1 : 1;
  let last, previousYaw, walkingStart;
  let walked = 0, angle = 0;
  for (let i = 0; i <= n; i++) {
    const motion = {phase, progress:i/n};
    positionOnLine(actor, motion, lane, floor);
    poseOther(actor, start + i/120, motion);
    const pair = feet(actor);
    const yaw = actor.g.rotation.y;
    assert.ok(Math.abs(Math.min(...pair.map(f => f.y)) - up) < 1e-7, 'one planted foot');
    assert.ok(pair.every(f => f.y - up < 0.005), 'tabi should skim the floor');
    const toes = actor.feet.map(f => vec(-1,0,0).transformDirection(f.matrixWorld));
    angle = Math.max(angle, toes[0].angleTo(toes[1]));
    assert.ok(angle <= Math.PI / 2 + 1e-7, 'over-rotated turn');
    for (const [index, foot] of actor.feet.entries()) {
      const sole = vec(0,1,0).transformDirection(foot.matrixWorld);
      assert.ok(sole.y > 0.9999999, 'flat sole');
      if (motion.step === 0 && !motion.corner) {
        assert.ok(toes[index].dot(vec(Math.cos(yaw), 0, -Math.sin(yaw))) > 0.9999999, 'parallel feet');
      }
    }
    if (enter && i/120 <= SALUTE_TIME) {
      assert.equal(motion.step,0);
      assert.equal(yaw, Math.PI/2);
      if (last) pair.forEach((f,j) => assert.ok(last[j].distanceTo(f) < 1e-7, 'moved during yu'));
    } else assert.equal(motion.salute, 0);
    if (Math.abs(yaw) === Math.PI/2) {
      walkingStart ??= pair;
      walked = forward * (pair[0].z - walkingStart[0].z);
      if (previousYaw === yaw) pair.forEach((f,j) => {
        assert.ok(forward * (f.z - last[j].z) >= -1e-7, 'walking backwards');
        assert.ok(Math.abs(f.x - last[j].x) < 1e-7, 'lateral drift');
      });
    }
    if (last) {
      assert.ok(previousYaw - yaw >= -1e-7 && previousYaw - yaw <= Math.PI/72 + 1e-7, 'steady pivot');
      const movement = pair.map((f,j)=>last[j].distanceTo(f));
      // A sample may straddle a weight transfer. Every ankle in contact
      // on both sides of the sample must remain fixed in world space.
      pair.forEach((f,j) => {
        if (Math.max(last[j].y, f.y) < up + 1e-7) assert.ok(movement[j] < 1e-6, 'support foot slid');
      });
      assert.ok(Math.max(...movement) < 0.011, 'no jump');
    }
    if (motion.step > 0) {
      assert.equal(actor.g.rotation.y+0, 0, 'face front before opening');
      assert.equal(actor.g.position.z+0, 0, 'stay on the line');
      if (motion.step < 0.5) assert.ok(Math.abs(pair[1].z - 0.067) < 1e-7, 'right foot waits');
    }
    last = pair;
    previousYaw = yaw;
  }
  assert.ok(angle > Math.PI/2 - 0.001, 'missing T position');
  assert.ok(walked > 0.22, 'missing final pace');
  return last;
}
for (const [height,build,gender] of [[1.52,0.88,'female'],[1.68,1,'male'],[1.93,1.14,'male']]) {
  const actor = lineup[1];
  dress(actor,{height, build, gender, college:'N'},()=>COLLEGE_PRESETS.N);
  const fixed = checkLine(actor, 'enter');
  const verify = a => feet(a).forEach((p,i)=>assert.ok(p.distanceTo(fixed[i]) < 1e-7, 'a planted foot moved'));
  for (let arrow=0; arrow<4; arrow++) {
    for (const phase of ['waiting','prep','breathe','uchi','hiki','kai','zanshin','lower','done']) {
      for (let i=0;i<=12;i++) {
        const kind = arrowKind(arrow,4);
        const age = i/12 * (phase==='prep' ? prepTime(kind) : TEMPO[phase] || 1), clock = start+ENTRY_TIME+arrow*20+age;
        const since = phase==='lower' ? 0.94+age : phase==='zanshin' ? age : undefined;
        assert.equal(lineMotion(match,clock,0),null);
        positionOnLine(actor,null,lane,floor);
        poseOther(actor,clock,{phase,kind,age,since,progress:i/12});
        verify(actor);
        if (height===1.68 && ['prep','breathe','uchi','hiki','kai'].includes(phase)) {
          human.g.position.set(lane,floor,0);
          const zero = {x:0,y:0};
          const pose = shootingForm(DEFAULTS,phase,age,lane,floor,zero,zero,0,100);
          poseShooter({human,gear,pose,phase,kind,age,clock,blend:0});
          verify(human);
        }
      }
    }
  }
  const closed = checkLine(actor,'exit');
  assert.ok(Math.abs(closed[1].distanceTo(closed[0])-0.134)<1e-6);
  assert.ok(closed.every(p=>p.z>0.15));
}
assert.equal(lineMotion(match,start,0).phase,'enter');
assert.equal(ENTRY_TIME, LINE_TIME + SALUTE_TIME);
assert.equal(lineMotion(match,start,0).salute,0);
assert.equal(lineMotion(match,start+SALUTE_TIME/2,0).salute,1);
assert.equal(lineMotion(match,start+SALUTE_TIME/2,0).approach,true);
assert.equal(lineMotion(match,start+SALUTE_TIME+0.01,0).approach,false);
assert.equal(lineMotion(match,start+SALUTE_TIME+LINE_TIME*SET_FEET-0.01,0).step,0);
assert.ok(lineMotion(match,start+SALUTE_TIME+LINE_TIME*SET_FEET+0.01,0).step>0);
assert.equal(lineMotion(match,start+ENTRY_TIME,0),null);
assert.equal(lineMotion({...match,holding:new Set([0])},start,0),null);
const exiting = {...match,departing:start+90,staying:new Set([0])};
assert.equal(lineMotion(exiting,start+90,0),null);
assert.equal(lineMotion(exiting,start+90,1).phase,'exit');

const room = {players:[0,1].map(()=>({roster:[{gender:'male'}]}))};
const turn = {kind:'regular',id:1,gender:'male',slot:0,arrow:1};
assert.equal(entersOnline(room,turn),true);
assert.equal(entersOnline(room,{...turn,id:2}),false);
assert.equal(entersOnline(room,{...turn,id:3,arrow:2}),false);
assert.equal(entersOnline(room,{...turn,kind:'izume',id:5}),false);
assert.equal(entersOnline(room,{...turn,kind:'enkin',id:8}),true);
const enkin = { ...turn, kind:'enkin', id:8, seat:1 };
const tie = { ...room, last:{turn:enkin} };
assert.equal(entersOnline(tie,{...enkin,id:9}),false);
assert.equal(entersOnline(tie,{...enkin,id:10,seat:0}),true);
const finished = {phase:'ended',reason:'regular',last:{until:4702}};
assert.equal(onlineDeparture(finished,4701),null);
assert.equal(onlineDeparture(finished,4702).progress,0);
assert.equal(onlineDeparture(finished,4702+LINE_TIME*1000),null);
assert.equal(onlineDeparture({...finished,reason:'disconnect'},4702),null);
assert.equal(onlineDeparture({...finished,phase:'playing'},4702),null);
console.log('PASS planted feet through 4 arrows, 3 physiques, 120 Hz entry, exit, shoot-offs and online timing');
