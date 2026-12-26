// An athlete keeps the same identity across re-packed fields, target changes
// and placement shots. A lane is never used as a person's ID.
import { placeRoster } from './competition.js?v=kyudo20261227';

export function individualEntries(cfg,colleges,fields,player,cpu,draw) {
  const full = cfg.control==='all' && cfg.format==='tournament';
  const members = Array.from({length:full?cfg.lanes:1},(_,i)=>({...player(i),id:i===0?0:-i,score:0}));
  const counters=new Map();
  // Reserve the selected college's places before the draw. Use other
  // colleges' extra places only if this college had fewer than the roster.
  const counts=new Map();
  const slots=colleges.flatMap((college,i)=>{
    counts.set(college,(counts.get(college)||0)+1);
    return college===cfg.college?[i]:[];
  });
  const allocated=draw(slots).slice(0,members.length);
  for (const i of draw(colleges.map((_,i)=>i))) {
    if(allocated.length===members.length)break;
    const name=colleges[i];
    if(name===cfg.college||counts.get(name)<2)continue;
    allocated.push(i);
    counts.set(name,counts.get(name)-1);
  }
  const roster=new Map(allocated.map((pos,i)=>[pos,members[i]]));
  const entrants=colleges.map((college,i)=>{
    if(roster.has(i))return roster.get(i);
    const gender=cfg.division==='separate'?(i<colleges.length/2?'male':'female'):cfg.division;
    const key=college+gender;
    const index=counters.get(key)||0;
    counters.set(key,index+1);
    return {...cpu(college,index,gender),id:i+1,score:0};
  }).sort((a,b)=>Number(a.gender==='female')-Number(b.gender==='female'));
  const placed=placeRoster(entrants.map((p,i)=>({...p,number:i+1})),cfg.lanes,fields);
  const blocks=new Set(placed.filter(p=>p.human).map(p=>p.slot.block));
  const groups=[...blocks].map(block=>placed.filter(p=>p.slot.block===block));
  return {entrants:placed,qualGroups:groups,unseen:placed.filter(p=>!blocks.has(p.slot.block))};
}

export function chooseEntry(session,entry) {
  session.activeId=entry.id;
  session.placement={...entry.slot,number:entry.number};
}
export function qualifyingBlock(session,index) {
  session.qualIndex=index;
  session.qualGroup=session.qualGroups[index];
  chooseEntry(session,session.qualGroup.find(p=>p.human));
  session.finalSlots=new Map(session.qualGroup.map(r=>[r.id,r.slot]));
}
