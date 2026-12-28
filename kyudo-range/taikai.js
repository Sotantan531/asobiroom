// A local fixture. No rendering, wall clock, random number or UI dependencies.
// A field owns at most one in-flight arrow. Only impact consumes its ticket.
import { compareEnkin, offMat, groundMeasurements } from './sen.js?v=kyudo20261229';
import { MAX_LANES } from './competition.js?v=kyudo20261229';
import { presets as forms } from './shooting-profile.js?v=kyudo20261229';
import { entekiPoints } from './enteki.js?v=kyudo20261229';

export const speeds = [.25,.5,1,1.5,2,4,8,16];
export const defaults = {
  lanes:5, arrows:4, target:'standard', play:'one', lane:0, order:'independent', first:0,
  teamTie:'pairSingle', limit:0, onLimit:'draw', soloTie:'both', change:5, toLine:3,
  time:'none', seconds:90, wind:true, pressure:true, focus:true,
  ability:true, form:true, slow:false, seed:'', tempo:[1,1], names:['前射場','後射場'],
  sides:[[],[]], skip:[], pace:'標準',
};
export const presets = {
  '大学弓道風':{lanes:5,arrows:20,tempo:[1,1.08]},
  '高校弓道風':{lanes:3,arrows:4,change:5,teamTie:'single',tempo:[1.08,1.12]},
  '3人立練習試合':{lanes:3,arrows:4,pressure:false},
  '5人立練習試合':{lanes:5,arrows:4,pressure:false},
  '短時間対戦':{lanes:1,arrows:2,soloTie:'line',pace:'スピード'},
  '本格シミュレーション':{lanes:5,arrows:12,time:'field',seconds:1200,pace:'リアル',slow:true},
  'カスタム':{},
};
export const skips = {
  entry:'入退場',feet:'足踏み',body:'胴造り',nock:'矢番え',cpuPrep:'CPUの準備',cpu:'CPUの射技',
  hold:'残心',lower:'弓倒し',switch:'選手交代',impact:'的中演出',result:'競射の案内',
};
export const paces = {
  リアル:[], 標準:['switch'], スピード:['entry','feet','body','nock','cpuPrep','switch','impact'],
  自分の射のみ:['entry','feet','body','nock','cpuPrep','cpu','switch','impact','lower'],
  結果重視:Object.keys(skips),
};
// Saved rules are a preference, not a running match. Normalize only known
// options when copying a file. Never write a repaired file over its source.
export function restoreRules(saved={}) {
  const r=structuredClone(defaults);
  const clampInt=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v))):fallback;
  const label=(v,d='')=>typeof v==='string'?v.slice(0,18):d;
  for(const [k,values] of Object.entries({
    play:['one','all','both','watch','edit'],target:['standard','star','enteki','entekiKasumi'],
    order:['independent','alternate','free'],first:[0,1,2,3],teamTie:['pairSingle','pair','single','draw'],
    soloTie:['line','izume','both'],onLimit:['draw','hits'],time:['none','person','archer','field'],
    scoreTie:['rings','direct','hits'],pace:Object.keys(paces),
  }))if(values.includes(saved[k]))r[k]=saved[k];
  for(const [k,v] of Object.entries(defaults))if(typeof v==='boolean' && typeof saved[k]==='boolean')r[k]=saved[k];
  for(const [k,[lo,hi]] of Object.entries({lanes:[1,MAX_LANES],arrows:[1,40],change:[0,20],toLine:[1,20],
    limit:[0,30],seconds:[5,3600]}))r[k]=clampInt(saved[k],lo,hi,r[k]);
  if(r.target.startsWith('enteki') && r.lanes!==1)r.lanes=3;
  r.lane=clampInt(saved.lane,0,r.lanes-1,0);
  r.seed=label(saved.seed);
  r.skip=Array.isArray(saved.skip)?Object.keys(skips).filter(k=>saved.skip.includes(k)):[...paces[r.pace]];
  for(const side of [0,1]){
    r.names[side]=label(saved.names?.[side],r.names[side]);
    const tempo=saved.tempo?.[side];
    if([0,.85,1,1.08,1.16].includes(tempo))r.tempo[side]=tempo;
    const slots=saved.sides?.[side];
    if(!Array.isArray(slots))continue;
    r.sides[side]=slots.slice(0,MAX_LANES).map(slot=>({
      name:label(slot?.name),member:clampInt(slot?.member,-1,MAX_LANES-1,-1),
      rate:clampInt(slot?.rate,0,97,0),favorite:slot?.favorite===true,
      form:typeof slot?.form==='string' && Object.hasOwn(forms,slot.form)?slot.form:'auto',
      human:typeof slot?.human==='boolean'?slot.human:undefined,
    }));
  }
  return r;
}

export function fixture(rules, teams, id, started=0) {
  const {lanes,arrows,teamTie,soloTie,time,seconds}=rules;
  const alternate=lanes===1 || rules.order==='alternate' || teams.every(t=>t.members.some(m=>m.human));
  const rounds=[];
  let round, winner, next=rules.first, serial=0;
  function open(index,now) {
    const line=index>0 && lanes===1 && (soloTie==='line'||(soloTie==='both'&&index>rules.toLine));
    const small=index && lanes===1 && rules.change && index>=rules.change && !rules.target.startsWith('enteki');
    const target=line?(rules.target.startsWith('enteki')?'entekiLine':'line'):small?'small':rules.target;
    const goal=!index?arrows:lanes>1 && (teamTie==='pair'||(teamTie==='pairSingle'&&index===1))?2:1;
    const name=!index?'本戦':line?'遠近競射':lanes===1?'射詰競射':goal===2?'一手競射':index>2?'再競射・一本競射':'一本競射';
    const fields=teams.map((team,side)=>({
      side,team,shots:0,hits:0,points:0,misses:0,history:[],order:team.members.map((_,i)=>i),
      budgets:Array(lanes).fill(seconds),turn:null,ready:now,remaining:time==='none'?Infinity:seconds,ended:false,
    }));
    round={index,target,name,line,goal,fields,started:now};
    rounds.push(round);
  }
  open(0,started);
  function begin(side,now) {
    const f=round.fields[side];
    if(f.ended || f.turn || f.ready>now || (alternate && side!==next)) return null;
    const lane=f.order[f.shots%lanes], row=Math.floor(f.shots/lanes);
    const person=f.team.members[lane];
    if(time==='person') f.remaining=seconds;
    if(time==='archer')f.remaining=f.budgets[lane];
    const turn={id:++serial,side,lane,row,person,stand:1+Math.floor(row/4),phase:'prep',started:now};
    turn.important=important(round,turn);
    return f.turn=turn;
  }
  function land(turn,shot,now) {
    const f=round.fields[turn.side];
    if(f.turn!==turn || f.ended) return false;
    const distance=shot.fault||shot.ground?null:Math.hypot(shot.x,shot.y);
    const hit=distance!==null && !!shot.hit;
    const points=round.target==='enteki' && hit?entekiPoints(distance):Number(hit);
    const entry={...shot,hit,distance,points,...groundMeasurements(shot.shot),
      offMat:offMat({...shot,distance},round.target==='entekiLine'),side:f.side,row:turn.row,lane:turn.lane,
      name:turn.person.initial,started:turn.started,landed:now,important:turn.important,round:round.index};
    f.history.push(entry);
    f.shots++;
    f.hits+=Number(hit);
    f.points+=points;
    f.misses=hit?0:f.misses+1;
    f.ended=f.shots===round.goal*lanes;
    f.turn=null;
    next=1-turn.side;
    if(round.fields.every(f=>f.ended)) {
      round.finished=now;
      const [a,b]=round.fields;
      let diff=a.points-b.points;
      if(round.line){
        const left=a.history[0],right=b.history[0];
        diff=compareEnkin(right,left,round.target==='entekiLine');
      }else if(!diff && round.target==='enteki' && rules.scoreTie!=='direct'){
        diff=a.hits-b.hits;
        if(!diff && rules.scoreTie==='rings'){
          for(const p of [10,9,7,5,3]){
            diff=a.history.filter(s=>s.points===p).length-b.history.filter(s=>s.points===p).length;
            if(diff)break;
          }
        }
      }
      if(diff) winner=diff>0?0:1;
      else if(lanes>1 && teamTie==='draw') winner=-1;
      else if(rules.limit && round.index>=rules.limit) {
        const hits=rounds.reduce((n,r)=>n+r.fields[0].hits-r.fields[1].hits,0);
        winner=rules.onLimit==='hits' && hits ? (hits>0?0:1) : -1;
      }
    }
    return entry;
  }
  function reorder(side,lane) {
    if(rules.order!=='free')return false;
    const f=round.fields[side],start=f.shots%lanes;
    const i=f.order.indexOf(lane);
    if(f.ended||f.turn||i<start)return false;
    [f.order[start],f.order[i]]=[f.order[i],f.order[start]];
    return true;
  }
  function advance(now) {
    if(!round.fields.every(f=>f.ended)||winner!==undefined)return false;
    open(round.index+1,now);
    return true;
  }
  return {id,started,teams,rules,rounds,alternate,begin,land,advance,reorder,
    get round(){return round},get winner(){return winner}};
}

// Never inspect a sampled trajectory or an uncommitted result.
export function important(round,{side,lane,row,person}) {
  const a=round.fields[side],b=round.fields[1-side], n=a.order.length;
  const last=row===round.goal-1, remain=round.goal*n-a.shots;
  const full=last && row>0 && a.history.every(s=>s.lane!==lane || s.hit);
  const margin=a.points-b.points, max=round.target==='enteki'?10:1;
  return Boolean(round.index || person.favorite || full || (last && lane===n-1) ||
    (last && a.hits===a.shots) || (remain<=n && Math.abs(margin)<=max && b.shots>=a.shots));
}

export function splitStats(history,goal=4) {
  let hits=0,run=0,longest=0,kai=0,focus=0,aimed=0,focused=0;
  const stands=[],parts=[0,0,0],axis=[0,0];
  for(const s of history) {
    const h=Number(s.hit),i=Math.floor(s.row/4);
    hits+=h;
    stands[i]=(stands[i]||0)+h;
    parts[s.row%4===0?0:s.row%4===3 || s.row===goal-1?2:1]+=h;
    if(s.hit)longest=Math.max(longest,++run);else run=0;
    if(Number.isFinite(s.kai)){kai+=s.kai;aimed++}
    if(Number.isFinite(s.focus)){focus+=s.focus;focused++}
    if(s.distance!=null){axis[0]+=s.x;axis[1]+=s.y}
  }
  const centre=history.filter(s=>s.distance!=null).length;
  return {hits,longest,stands,parts,kai:aimed?kai/aimed:null,focus:focused?focus/focused:null,
    centre:centre?axis.map(v=>v*100/centre):null};
}
