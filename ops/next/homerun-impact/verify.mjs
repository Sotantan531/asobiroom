// Use the exact DEV generators and integrator in memory. No game files are
// copied out of the selected client bundle and no live endpoints are used.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {apply} from './apply.mjs';

const old=JSON.parse(readFileSync(process.argv[2]));
const ambiguous={...old,'homerun/game.js':old['homerun/game.js']+'  const dt = advance(real);'};
assert.throws(()=>apply(ambiguous),/game\.js/);
assert.equal(ambiguous['homerun-impact.html'],old['homerun-impact.html']);
const dev={...old};
apply(dev);
assert.throws(()=>apply(dev),/homerun/);
for(const k of Object.keys(old)){
  if(k==='homerun-impact.html'||k==='homerun-fielding.js'||/^homerun\/(atbat|club|display|gallery|game|kits|organ|park|software)\.js$/.test(k))continue;
  assert.equal(dev[k],old[k]);
}

registerHooks({
  resolve(k,parent,next){
    if(/^(base|dev):/.test(k)||/^(base|dev):/.test(parent.parentURL)){
      return {url:new URL(k,parent.parentURL).href,shortCircuit:true};
    }
    return next(k,parent);
  },
  load(url,c,next){
    const {protocol,pathname}=new URL(url);
    if(!['base:','dev:'].includes(protocol))return next(url,c);
    return {format:'module',source:(protocol==='base:'?old:dev)[pathname.slice(1)],shortCircuit:true};
  },
});
const legacy=await import('base:/homerun/atbat.js?v=20261220');
const bat=await import('dev:/homerun/atbat.js?v=20261220');
const original=await import('base:/homerun-fielding.js?v=stands20261211');
const field=await import('dev:/homerun-fielding.js?v=stands20261211');
const {dimensions}=await import('dev:/homerun/park.js?v=20261220c');
const {Take,snapshot}=await import('dev:/next/homerun-impact/reel.js');
const {Series,Card,Inning,bookKey,decode,points,incoming,config,fresh,summarize}=await import('dev:/next/homerun-impact/season.js');
const {arsenal,plan,randomFor,parks,pitchAt,windFor,atMonth}=await import('dev:/next/homerun-impact/mound.js');
const {fieldPlay}=await import('dev:/next/homerun-impact/diamond-field.js');
const {Battery,swingPacket,action}=await import('dev:/next/homerun-impact/battery.js');
const close=(a,b,d=1e-9)=>assert.ok(Math.abs(a-b)<=d,String(a)+' vs '+b);
const types=['normal','silver','gold','diamond'];
const launch=(hit)=>({
  pos:{x:hit.hit.x,y:Math.max(.2,hit.hit.y),z:0},
  vel:{...hit.velocity},age:0,foul:Math.abs(hit.spray)>Math.PI/4,
  angle:hit.angle,speed:hit.speed*3.6,spin:hit.spin,
  timing:hit.timing,offset:hit.offset,
});
// Preserve random pitch selection, course, difficulty and scoring inputs.
 // Travel time, bat efficiency and contact tolerances now use the live game model.
let contacts=0;
for(let i=0;i<192;i++){
  const name=parks[i%3],pr=!!(i&1);
  const dim=dimensions(name,pr);
  field.setFieldConfig(dim);original.setFieldConfig(dim);
  const cfg=[bat.ranks[i%6],bat.ranks[(i>>2)%6],!!(i&2)];
  const run=host=>{
    const next=randomFor(i+1,45);
    const p=host.drawPitch(67,i%10,types[i%4],next);
    const aim={x:p.x+next()*.21-.105,y:p.y+next()*.21-.105};
    const at=p.start+p.duration+next()*.14-.07;
    return [p,host.contact(p,at,aim,host.settingsFor(...cfg),(i&8)?1:-1)];
  };
  const now=run(bat),prev=run(legacy);
  const {duration,kind,rpm,flutter,...p}=now[0];
  const {duration:oldDuration,...oldPitch}=prev[0];
  assert.deepEqual(p,oldPitch);
  close(duration,oldDuration*1.041*17.79/18.44);
  assert.equal(kind,[0,2,3,1][bat.types.findIndex(r=>r.name===p.name)]);
  assert.ok(rpm>0);
  assert.deepEqual(now,run(bat));
  const cross=bat.pitchPosition(now[0],1);
  close(cross.x,p.x);close(cross.y,p.y);close(cross.z,0);
  assert.ok(now[1].miss||Number.isFinite(now[1].speed)&&now[1].speed>0);
  if(!now[1].miss){
    const f=launch(now[1]);
    assert.deepEqual(field.planDefense(f),original.planDefense(f));
    contacts++;
  }
}
console.log({legacy:192,contacts});

const memory=new Map();
globalThis.localStorage=globalThis.sessionStorage={
  getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),
};
const card=new Card();
const duel={count:0,index:0};
const series=(name,park=0,modify={})=>new Series(config(card.v,{...fresh(name,park,card.v),...modify}),name==='battle'?duel:null);
const makeHit=(s,p,t=0,d=.27,strong=true,hand=1)=>{
  const hit=bat.pitchPosition(p,1+t*.16/p.duration),cfg=s.ability(strong);
  const aim={x:hit.x,y:hit.y-cfg.radius*d,hand,strong,cfg};
  const at=p.start+p.duration+t;
  const r=bat.contact(p,at,aim,cfg,hand);
  assert.equal(r.miss,false);
  r.spin.air=s.wind;
  if(s.park===2)r.spin.dome=true;
  const f=launch(r);
  field.setFieldConfig(dimensions(parks[s.park],true));
  f.defense=field.planDefense(f);
  return {f,aim};
};

function run(s,p,t,d,strong,hand){
  const {f,aim}=makeHit(s,p,t,d,strong,hand);
  const q=f.defense;
  const actual=fieldPlay(f);
  const defense=field.POSITIONS.map(([x,z])=>({x,z}));
  const actor=defense[q.index];
  const spy={position:actor,rotation:{y:0}};
  f.replayPath=[snapshot(0,f.pos,spy)];
  // Independent step-by-step comparison with the game's forecast.
  const dt=bat.STEP;
  for(let i=0;i<1800;i++){
    f.age+=dt;
    const prev={...f.pos};
    if(field.integrateBall(f.pos,f.vel,f.spin,false,dt))f.domeHit=f.age;
    if(!f.hr&&!f.wall){
      const cross=field.fenceCrossing(prev,f.pos);
      if(cross?.fair){
        if(cross.over)f.hr=true;
        else{f.wall=true;field.reboundAtFence(f.pos,f.vel,cross)}
      }
    }
    if(i%4===0)f.replayPath.push(snapshot(f.age,f.pos,spy));
    if(f.pos.y<=.075){
      f.distance=Math.hypot(f.pos.x,f.pos.z);
      close(f.pos.x,q.landing.x);close(f.pos.z,q.landing.z);close(f.age,q.landing.t);
      if(f.hr)f.verdict={bases:4,label:'ホームラン'};
      break;
    }
    const moving=Math.max(0,f.age-q.reaction),dest=q.catchable?q.catchPoint:q.destination;
    const dx=dest.x-actor.x,dz=dest.z-actor.z,r=Math.hypot(dx,dz);
    if(moving&&r>.05){
      const step=Math.min(r,dt*Math.min(q.speed,moving*q.acceleration));
      Object.assign(actor,field.fieldDestination({x:actor.x+dx/r*step,z:actor.z+dz/r*step}));
    }
    if(field.canCatch(f,actor)){
      f.out=true;f.distance=Math.hypot(actor.x,actor.z);
      break;
    }
  }
  assert.equal(!!f.hr,q.homeRun);
  if(f.out)assert.ok(q.catchable&&(q.wallPoint?.t??Infinity)>f.age);else assert.equal(!!f.wall,q.wall);
  assert.ok(f.distance>0&&f.distance<300);
  if(actual?.foul)f.foul=true;
  else if(actual){
    f.livePlay=actual;f.out=actual.verdict.out;f.verdict=actual.verdict;
    f.domeHit=actual.dome;
  }
  const row=summarize(p,f,hand);
  const reel=new Take(p,f,aim,hand,row);
  close(reel.pose(reel.contact).x,aim.x);
  close(reel.pose(reel.duration).z,f.replayPath.at(-1).z);
  assert.ok(reel.count<=650);
  return row;
}

assert.equal(atMonth(Date.parse('2026-12-31T14:59:59Z')),202612);
assert.equal(atMonth(Date.parse('2026-12-31T15:00:00Z')),202701);
let max=0,nForecasts=0;
for(let k=0;k<3;k++){
  const circuit=series('yard',k);
  const order=new Set();
  for(let n=0;n<7;n++){
    const spec=plan(circuit,n);
    assert.deepEqual(spec,plan(series('yard',k),n));
    const p=pitchAt(spec,0,n);
    const end=bat.pitchPosition(p,1);
    close(end.x,p.x);close(end.y,p.y);close(end.z,0);
    const begin=bat.pitchPosition(p,0);
    close(begin.x,0);close(begin.y,1.75);close(begin.z,-17.79);
    const r=run(circuit,p,0,.27,true,1);
    circuit.take(r,p);
    order.add(p.kind);
    for(const cross of [-9,0,9])for(const carry of [-9,0,9]){
      const lab=series('lab',k,{test:{kind:p.kind,speed:p.speed,rate:.4,dx:-32,dy:107,cross,carry}});
      assert.deepEqual(lab.wind,k===2?{x:0,z:0}:{x:cross,z:-carry});
      assert.deepEqual(plan(lab,0),plan(lab,1));
      const chosen=pitchAt(plan(lab,1),0,1);
      for(const hand of [-1,1])for(const t of [-.045,0,.047]){
        const a=run(lab,chosen,t,.24,true,hand);
        max=Math.max(max,a.distance);nForecasts++;
      }
    }
  }
  assert.equal(order.size,7);
  assert.ok(circuit.done&&circuit.monthly);
  assert.ok(circuit.score>=100);
  card.save(circuit);
  assert.equal(card.v.marks[k],circuit.score);
  const data={...circuit.data,better:'high'};
  const receive=params=>incoming({challenge:()=>({...data,...params})});
  const second=series('yard',k,receive({}));
  assert.equal(second.monthly,false);
  assert.deepEqual(plan(second,3),plan(circuit,3));
  assert.ok(!receive({params:{v:1,park:4}}));
  assert.ok(!receive({score:301}));
}
console.log({newForecasts:nForecasts,max,marks:card.v.marks});
const lofted=series('rush',2);
const high=pitchAt(plan(lofted,0),0,0);
const deflected=run(lofted,high,0,.94,true,1);
assert.ok(deflected.domeHit);
const normal=series('rush',0);
const unobstructed=run(normal,high,0,.94,true,1);
assert.equal(unobstructed.domeHit,false);
assert.notEqual(deflected.distance,unobstructed.distance);
console.log({roof:deflected.distance,open:unobstructed.distance});
assert.equal(windFor({name:'rush',seed:1,park:1}).x,0);
for(let i=0;i<5;i++)assert.equal(plan(series('rush'),i).speed,200);
const invalid={kind:0,speed:200,dx:0,dy:80,cross:0,carry:0,rate:1};
assert.throws(()=>series('lab',0,{test:invalid}));
assert.throws(()=>series('rookie',0,{node:1}));

for(let i=0;i<11;i++){
  for(const hand of [-1,1]){
    const s=series('rookie',0,{node:i});
    const results=[];
    for(let n=0;n<5;n++){
      const p=pitchAt(plan(s,n),0,n);
      // A late swing near the line can also find a gap in the outfield.
      const t=[2,3,4].includes(i)?.039:0;
      const row=run(s,p,t,i===1?.05:i===4?.08:.27,i>=4,hand);
      s.take(row,p);
      results.push(row.bases);
      assert.equal(s.take(row,p),undefined);
    }
    console.log('Tour',i+1,hand,s.progress,results);
    assert.ok(s.won&&s.done);
    if(hand===1){
      card.save(s);card.save(s);
      assert.equal(card.v.clears,i+1);
      assert.equal(points(card.v),Number(i<10));
      card.train(i%2?'meet':'power');card.train(i%2?'meet':'power');
      assert.equal(points(card.v),0);
    }
  }
}
assert.equal(card.v.meet,5);
assert.equal(card.v.power,5);
assert.deepEqual(card.v,new Card().v);
assert.throws(()=>decode('{"v":99}'));
localStorage.setItem(bookKey,'{"v":99}');
const guarded=new Card();
assert.ok(guarded.locked);
guarded.edit(v=>v.taps=true);
assert.equal(localStorage.getItem(bookKey),'{"v":99}');

const inning=new Inning();
const watch={timing:null,miss:true,bases:0};
for(let i=0;i<4;i++)inning.take({inZone:false},watch);
assert.equal(inning.runners,7);assert.equal(inning.runs,1);
for(let i=0;i<5;i++)inning.take({inZone:true},{foul:true,bases:0,timing:.11});
assert.equal(inning.strikes,2);
inning.take({inZone:true},{bases:2,timing:.03});
assert.equal(inning.runs,3);assert.equal(inning.runners,6);assert.equal(inning.strikes,0);
inning.take({inZone:true},{bases:4,timing:.01});
assert.equal(inning.runs,6);assert.ok(inning.over);
const out=new Inning();
for(let i=0;i<3;i++)out.take({inZone:true},watch);
assert.ok(out.over&&out.out);
const loss=series('clutch');
loss.take({...watch,foul:false,miss:false,timing:.004},{index:0,inZone:true});
assert.ok(loss.done&&!loss.won);

const events=[];
const room=seat=>new Battery({move:m=>events.push({move:m,index:seat.index})},seat);
const seat={index:0,seed:1515,turn:5};
const first=room(seat);
const pitch={kind:1,speed:116,col:1,row:1};
assert.equal(first.serve(pitch),false);
first.receive({index:0,move:{...pitch,k:1,n:0}});
first.receive({index:1,move:{...pitch,k:1,n:0,speed:199}});
assert.equal(first.row().pitch,undefined);
first.receive({index:1,move:{...pitch,k:1,n:0}});
const vs=series('battle');vs.offer=pitch;
const curve=pitchAt(plan(vs,0),0,0);
const m=swingPacket(0,curve,curve.start+curve.duration,{x:.3987,y:1.1032,hand:-1,strong:false});
first.swing(m);first.swing(m);
assert.equal(events.length,1);
const restored=room(seat);
restored.receive({index:1,move:{...pitch,k:1,n:0}});
assert.ok(restored.restorePending());
assert.deepEqual(events[0],events[1]);
assert.ok(!restored.restorePending());
const hit=action(m,vs,curve);
close(hit.aim.x,.3987);close(hit.aim.y,1.1032);
assert.deepEqual(hit.aim.cfg,bat.settingsFor('S','S',false));
for(const e of events)first.receive(e);
first.receive({index:1,move:{k:3,n:0,code:8,d:139}});
first.receive({index:1,move:{k:3,n:0,code:8,d:138}});
assert.equal(first.count,0);
first.receive({index:0,move:{k:3,n:0,code:3,d:0}});
assert.ok(first.conflict);
assert.equal(first.count,0);
console.log('PASSED legacy, lab, seeded courses, career, clutch, protected storage and two-client protocol');

import {verifyGame} from './field-check.mjs';
await verifyGame(field,bat);
import {verifyMotion} from './motion-check.mjs';
await verifyMotion();
