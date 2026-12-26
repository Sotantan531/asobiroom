import { anchorAlong } from './anchor.js?v=kyudo20261227';
import { solveForOffset } from './flight.js?v=kyudo20261227';
import { prepareAttempt, outcome, remember, randomStream, condition } from './athletes.js?v=kyudo20261227';

export function orderFor(people) {
  return people.map((_,i)=>i).sort((a,b)=>Number(people[a].gender==='female')-Number(people[b].gender==='female'));
}
export function shotContext(phase, matchKey, row, lane, lanes, arrows, own, other, title, practice) {
  return { phase, matchKey, standKey:Math.floor(row/4), lane, lanes, title, practice:practice && phase==='normal',
    teamHits:own.hits, teamShots:own.shots, teammateMisses:own.misses,
    otherHits:other?.hits, otherShots:other?.shots, remaining:arrows*lanes-own.shots };
}
export function score() { return {shots:0,hits:0,misses:0}; }
export function count(score,hit) {
  score.shots++;
  if(hit) { score.hits++; score.misses=0; }
  else score.misses++;
}

// Independent per-person random streams keep results stable if spectators
// change camera or if a different number of matches is drawn in the arena.
export function meetModel(seed, cfg) {
  const states=new Map();
  let fixtureId=0;
  function status(p) {
    if(!states.has(p.uid)) {
      const rng=randomStream(seed+'|'+p.key);
      states.set(p.uid,{...condition(p.ability ?? {formRange:0},rng),rng,person:p});
    }
    return states.get(p.uid);
  }
  function sample(p,ctx,type) {
    if (p.human) throw Error('操作選手を自動行射できません');
    const m=status(p);
    const s=prepareAttempt(p,m,ctx,m.rng);
    if(type.startsWith('enteki')){
      // Express the existing distribution in radii, with the same angular bias.
      const ratio=.5/.18;
      s.x*=ratio; s.y*=ratio; s.sigma*=ratio;
    }
    return outcome(s,type,cfg.mode==='arena'?-.105:-.115);
  }
  function record(p,result,ctx) {
    const m=status(p);
    if (p.human && (ctx.matchKey!==m.matchKey || ctx.standKey!==m.standKey)) {
      m.matchKey=ctx.matchKey;
      m.standKey=ctx.standKey;
      m.blockHits=m.blockShots=0;
    }
    remember(m,result,ctx.phase,p.human ? null : p.ability);
  }
  function simulate(a,b,arrows,phase,title=false) {
    const teams=[a,b].filter(Boolean).map(t=>t.members || [t]);
    const orders=teams.map(orderFor);
    const counters=[score(),score()];
    const key='cpu-'+(++fixtureId), n=teams[0].length;
    for(let row=0;row<arrows;row++) for(let i=0;i<n;i++) {
      for(let side=0;side<teams.length;side++) {
        const lane=orders[side][i], person=teams[side][lane];
        const ctx=shotContext(phase,key,row,lane,n,arrows,counters[side],counters[1-side],title,cfg.mode==='school');
        const result=sample(person,ctx,cfg.target);
        record(person,result,ctx);
        count(counters[side],result.hit);
      }
    }
    return counters.map(c=>c.hits);
  }
  return { status,sample,record,simulate,states };
}

export function cpuTrajectory(c,sample,wind,x,floor,type,targetX=x) {
  const far=type.startsWith('enteki');
  const target={x:targetX,y:far?.97:.27,z:far?-60:-28,type};
  let direction={x:0,y:0,z:-1}, shot;
  for(let i=0;i<4;i++) {
    const {origin}=anchorAlong(direction,x,floor,(c.height || 1.68)/1.68);
    shot=solveForOffset(c,sample.x,sample.y,wind,origin,target);
    direction={x:shot.vx/shot.speed,y:shot.vy/shot.speed,z:shot.vz/shot.speed};
  }
  return { shot,direction };
}
