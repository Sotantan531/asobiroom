// Invoked from verify.mjs with the actual, transformed game modules.
import assert from 'node:assert/strict';

export async function verifyGame(field,bat){
  const {fieldPlay,resolve,ballAt,runnerAt,moveFielders}=await import('dev:/next/homerun-impact/diamond-field.js');
  const {Innings,Rival,legal}=await import('dev:/next/homerun-impact/innings.js');
  const {pitchAt,arsenal}=await import('dev:/next/homerun-impact/mound.js');
  const {delivery,duration}=await import('dev:/next/homerun-impact/pitch-control.js');
  const client=new Innings(478,1,1);
  for(const [kind,[,lo,hi]] of arsenal.entries()){
    for(const speed of [lo,hi]){
      const aim={x:.224,y:1.144,kind,speed,target:0,shift:0};
      const release=duration(aim);
      const cast=t=>delivery(aim,release+t,478,7).packet;
      const ideal=cast(0);
      assert.equal(ideal.px,224);assert.equal(ideal.py,1144);
      assert.equal(ideal.speed,speed);
      assert.ok(cast(-226).py>ideal.py&&cast(226).py<ideal.py);
      if(speed>lo)assert.ok(cast(226).speed<speed);
      client.offer=ideal;
      assert.equal(client.pitch(7).x,aim.x);assert.equal(client.pitch(7).y,aim.y);
      for(const dt of [-800,-222,-48,0,48,85,255,495]){
        assert.ok(legal(cast(dt)));assert.deepEqual(cast(dt),cast(dt));
      }
      assert.ok(!legal({...ideal,py:1741})&&!legal({...ideal,px:2.25}));
      const {px,py,...old}=ideal;
      assert.ok(legal(old)&&!legal({...old,px}));
    }
  }
  console.log('112 deterministic release cases and legacy packet checks passed');
  field.setFieldConfig({});
  function play(yaw,speed,launch,opts={}){
    const a=yaw*Math.PI/180,e=launch*Math.PI/180;
    const f={pos:{x:0,y:1,z:0},vel:{x:speed*Math.sin(a)*Math.cos(e),y:speed*Math.sin(e),z:-speed*Math.cos(a)*Math.cos(e)},spin:{}};
    f.defense=field.planDefense(f);
    return fieldPlay(f,opts);
  }
  const slow=play(0,8,-10),hard=play(-44,20,9,{runners:1});
  assert.equal(slow.verdict.label,'ゴロアウト');
  assert.ok(slow.ground.t<slow.t&&slow.t<slow.finish);
  assert.ok(slow.throws[0].at<slow.throws[0].deadline);
  assert.equal(hard.outs,2);assert.deepEqual(hard.throws.map(s=>s.bag),[2,1]);
  assert.equal(resolve(hard,{runners:1,outs:2}).outs,1);
  assert.equal(resolve(hard,{runners:1,target:1}).throws.length,1);
  const dive=play(-44,24,38);
  assert.ok(dive.dive&&dive.catchFly);
  const ground=play(-14,20,-8,{runners:1});
  assert.ok(ground.dive&&ground.ground&&!ground.throws[0].out);
  assert.equal(ground.verdict.label,'内野安打');
  // Same field, initial velocity in m/s, angles in degrees. Wall balls
  // can be fielded cleanly or require a long chase and relay.
  const wall=play(0,52,27,{runners:3});
  const quick=play(40,55,18,{runners:3});
  assert.ok(wall.wall&&quick.wall);
  assert.equal(wall.verdict.bases,2);assert.equal(quick.verdict.bases,1);
  assert.ok(wall.split.defense>wall.split.batter&&quick.split.defense<quick.split.batter);
  assert.equal(wall.throws.length,2);
  assert.equal(wall.throws[0].to,wall.throws[1].from);
  assert.deepEqual(wall.throws[0].b,wall.throws[1].a);
  assert.ok(wall.throws[0].at<wall.throws[1].release);
  const advance=play(22,46,15,{runners:3});
  const short=play(0,28,30,{runners:3});
  const gap=play(16,43,21,{runners:3});
  const triple=play(16,43,24,{runners:3});
  const ends=p=>p.runs.map(r=>r.end);
  assert.deepEqual(ends(short),[1,2,3]);
  assert.deepEqual(ends(resolve(short,{runners:3,outs:2})),[1,2,4]);
  assert.deepEqual(ends(advance),[1,3,4]);
  assert.deepEqual(ends(gap),[2,4,4]);
  assert.deepEqual(ends(triple),[3,4,4]);
  const {touch}=await import('dev:/next/homerun-impact/running.js');
  const first=advance.runs[1];
  assert.ok(runnerAt(first,touch(first,2)+.12).x<0);
  assert.equal(runnerAt(advance.runs[2],advance.finish+.01),null);
  const checkRuns=(p,runners,outs,score,mask)=>{
    const home=new Innings(113,1),visitor=new Innings(113,1,1);
    Object.assign(home.inning,{runners,outs});
    home.take({...p.verdict},{},p);
    assert.equal(home.runs[0],score);
    assert.equal(home.hits[0],1);
    assert.equal(home.inning.runners,mask);
    visitor.restore(1,home.checkpoint());
    assert.deepEqual(home.checkpoint(),visitor.checkpoint());
  };
  checkRuns(advance,3,0,1,5);
  checkRuns(gap,3,0,2,2);
  const tagged=play(-38,44,15,{runners:6,outs:2});
  assert.equal(tagged.outs,1);assert.ok(tagged.runs[1].out);
  checkRuns(tagged,6,2,1,0);
  const award=resolve({automatic:true,t:4.7},{runners:3});
  assert.deepEqual(ends(award),[2,3,4]);checkRuns(award,3,0,1,6);
  let cases=0;
  for(const trace of [short,advance,gap,triple,wall,quick,tagged,slow,hard,dive,ground]){
    for(let runners=0;runners<8;runners++)for(let outs=0;outs<3;outs++)for(let target=0;target<=4;target++){
      const p=resolve(trace,{runners,outs,target});
      const safe=p.runs.filter(r=>!r.out);
      assert.ok(safe.every((r,i)=>r.end>=Math.max(1,r.n)&&r.end<=4&&(!i||r.end===4||safe[i-1].end<r.end)));
      assert.ok(p.outs+outs<=3);
      if(p.outs+outs<3)assert.ok(safe.every(r=>touch(r)<=p.finish));
      assert.equal(p.throws.filter(s=>s.out).length+Number(p.catchFly),p.outs);
      cases++;
    }
  }
  console.log('Advance, hold, relay, timing play, checkpoint and',cases,'base/out/throw combinations passed');
  const players=Array.from({length:9},()=>({position:{set(x,y,z){Object.assign(this,{x,y,z})}},
    rotation:{set(x,y,z){Object.assign(this,{x,y,z})}},userData:{}}));
  moveFielders(dive,dive.t,players,()=>{});
  assert.ok(players[dive.index].rotation.x>1.4);
  const kinds=new Set();
  let total=0,outs=0,diving=0;
  for(let a=-44;a<=44;a+=4)for(const v of [7,12,16,20,24,28,34,42,46,50])for(const e of [-20,-8,0,9,25,38,60]){
    const p=play(a,v,e,{runners:total%8,outs:total%3});
    total++;
    if(!p)continue;
    kinds.add(p.verdict.label);
    assert.ok(p.finish>=p.t&&p.finish<24);
    if(p.outs)outs++;
    if(p.dive)diving++;
    for(const s of p.throws){
      assert.ok(s.at>=s.release&&s.release>=p.t);
      if(Number.isFinite(s.deadline))assert.equal(s.out,s.at+(s.tag||0)<s.deadline);
    }
    for(const t of [0,p.t/2,p.t,p.finish-.01,p.finish,p.finish+.4]){
      const q=ballAt(p,t);
      assert.ok(Number.isFinite(q.x+q.y+q.z)&&q.y>=.07);
      for(const r of p.runs){
        const pos=runnerAt(r,t);
        assert.ok(!pos||Number.isFinite(pos.x+pos.z));
      }
    }
    assert.equal(new Set(p.runs.filter(r=>!r.out&&r.end<4).map(r=>r.end)).size,p.runs.filter(r=>!r.out&&r.end<4).length);
  }
  console.log({total,outs,diving,results:[...kinds]});
  const cfg=bat.settingsFor('A','A',false);
  function strike(speed,offset,dy,dx=0){
    const p=pitchAt({kind:0,x:0,y:1.025,speed,flutter:0},1,0);
    return bat.contact(p,p.start+p.duration+offset,{x:dx,y:p.y-dy},cfg,1);
  }
  assert.ok(strike(155,0,0).speed>strike(132,0,0).speed);
  assert.ok(strike(155,0,0).speed>strike(155,0,0,.16).speed);
  assert.ok(strike(155,0,-.12).angle<0&&strike(155,0,.10).angle>20);
  assert.ok(strike(155,-.05,0).spray<0&&strike(155,.05,0).spray>0);
  assert.ok(strike(155,.17,0).miss);
  assert.ok(strike(155,0,.09).spin.back>strike(155,0,-.09).spin.back);

  const take=(g,zone=true)=>g.take({miss:true,timing:null},{inZone:zone});
  const innings=new Innings(1,1);
  for(let i=0;i<4;i++)innings.take({foul:true},{});
  assert.equal(innings.inning.strikes,2);
  take(innings);assert.equal(innings.inning.outs,1);
  for(let i=0;i<16;i++)take(innings,false);
  assert.deepEqual(innings.runs,[1,0]);assert.equal(innings.inning.runners,7);
  const forced=resolve(hard,{runners:7,outs:1,target:2});
  innings.take({label:'併殺'}, {},forced);
  assert.deepEqual(innings.runs,[1,0]);assert.equal(innings.side,1);
  innings.take({bases:1,label:'単打'},{});
  innings.take({bases:4,label:'本塁打'},{});
  assert.ok(innings.done);assert.deepEqual(innings.runs,[1,2]);
  const full=new Innings(2,9);
  for(let i=0;i<9*17;i++)take(full);
  assert.equal(full.caption,'9回裏');
  full.take({bases:4,label:'本塁打'},{});
  assert.ok(full.done);
  const skip=new Innings(2,3);
  for(let i=0;i<9;i++)take(skip);
  skip.take({bases:4,label:'本塁打'},{});
  for(let i=0;i<36;i++)take(skip);
  assert.ok(skip.done);assert.equal(skip.lines[1].length,2);
  const draw=new Innings(3,1);
  for(let i=0;i<18;i++)take(draw);
  assert.ok(draw.done&&draw.runs[0]===draw.runs[1]);

  // Reconnect to the bounded relay log even when the opening is gone.
  const seat={seed:2,index:0,resumed:true,turn:1};
  const d=new Rival({},seat,()=>{}),board=draw.checkpoint();
  d.receive({index:0,move:{k:3,n:110,...board}});
  d.receive({index:1,move:{k:3,n:110,...board}});
  assert.equal(d.count,111);
  const restored=new Innings(2,1);
  restored.restore(d.count,d.latest);
  assert.deepEqual(restored.checkpoint(),board);
  console.log('Passed live fielding, scoring, contact and checkpoint tests');
}
