// The client score is self-reported. Per-mode checks reject malformed
// scores, not cheaters. The regular XP and per-game score APIs stay separate.
const individual = (max,players=4,opts={})=>({max,players,min:0,league:true,...opts});
const rules = new Map([
  ['five-bomber/rail-crew',individual(1800,5,{league:false,relay:true,cooperative:true,rail:true})],
  ['five-bomber/rail-race',individual(1800,5,{league:false,rail:true})],
  ['five-bomber/rail-cup',individual(1800,0,{rail:true})],
  ['trick-shot/studio-crew',individual(3000,4,{league:false,relay:true,cooperative:true,studio:true})],
  ['medal-pusher/parade-cup',individual(5000,4,{medal:true})],
  ['medal-pusher/parade-crew',individual(5000,4,{medal:true,cooperative:true,league:false})],
  ['steel-ball/forge-shift',individual(3000,4,{steel:true})],
  ['steel-ball/forge-team',individual(3000,4,{steel:true,teams:true,league:false})],
  ['gymkhana/wharf-cup',individual(99998,0,{low:true,min:1,gym:true})],
  ['gymkhana/wharf-race',individual(99999,4,{low:true,min:1,league:false,gym:true})],
  ['croon/clock-drive',individual(3600,4,{croon:true})],
  ['croon/clock-relay',individual(3600,4,{league:false,relay:true,cooperative:true,croon:true})],
  ['sky-stack/sky-route',individual(4600,4,{sky:true})],
  ['sky-stack/sky-crew',individual(4600,4,{league:false,relay:true,cooperative:true,sky:true})],
  ['otoshidama-gacha/errands',individual(1000,0,{parcel:true})],
  ['otoshidama-gacha/postcards',individual(1,2,{league:false,parcel:true,relay:true,cooperative:true})],
  ['otoshidama-gacha/delivery',individual(1000,4,{league:false,parcel:true,relay:true,cooperative:true})],
  ['new-year-jump/midnights',individual(3000,0,{solstice:true})],
  ['new-year-jump/bell',individual(1000,4,{league:false,concert:true})],
  ['gravity-crash/tower-test',individual(3000,0)],
  ['gravity-crash/tower-duel',individual(1000,4,{league:false,relay:true})],
  ['gravity-crash/tower-crew',individual(3000,4,{league:false,relay:true,cooperative:true})],
  ...['normal','hard'].map(m=>['homerun-impact/'+m,individual(19260,0,{sport:true})]),
  ['bowling/standard',individual(300,0,{sport:true})],
  ['gunman/quickdraw',individual(2,2,{gun:true,relay:true,league:false,random:true})],
  ['gunman/reaction',individual(5000,0,{low:true,min:100})],
  ['gunman/survival',individual(120,0,{min:1})],
  ['gunman/express',individual(5000,0,{express:true})],
  ...['classic','dome','bay'].map(ground=>['homerun-impact/yard-'+ground,individual(300,0)]),
  ['homerun-impact/inning-duel',individual(999,2,{league:false,relay:true,random:true})],
  ['homerun-impact/plate-battle',individual(12,2,{league:false,relay:true,random:true})],
  ...['choice-ten','dobon-quiz'].flatMap(game=>[
    [game+'/duel',individual(game==='choice-ten'?5000:8400,8,{league:false,quiz:true})],
    [game+'/relay',individual(game==='choice-ten'?5000:8400,8,{league:false,quiz:true,relay:true,cooperative:true})],
    [game+'/monthly',individual(game==='choice-ten'?4250:7650,0,{quiz:true,check:n=>n%10===0})]
  ]),
  ['billiards/cue-cup', individual(5000)],
  ['hanger-toss/rack-rally', individual(3000)],
  ['crystal-pop/relay', individual(90000000,4,{cooperative:true,relay:true,league:false,crystal:true})],
  ['crystal-pop/duel', individual(90000000,4,{league:false,crystal:true})],
  ['crystal-pop/monthly', individual(90000000,0)],
  ['crystal-pop/endless', individual(500000000,0)],
  ['bowling/hundred', individual(100,4,{fixed:1})],
  ['bowling/trick', individual(5,4,{fixed:1})],
  ['bowling/tour', individual(900,0)],
  ['darts/club-count', individual(1440)],
  ['darts/club-clock', individual(36)],
  ['darts/club-team', individual(1440,4,{teams:true})],
  ['sector-11/monitor', individual(86400,2,{league:false,cooperative:true,relay:true,low:true,volatile:true})],
  ['sector-01/monitor', individual(86400,2,{league:false,cooperative:true,relay:true,low:true,volatile:true})],
]);
export const rule=(game,mode)=>typeof game==='string'&&typeof mode==='string'&&
  /^[a-z][a-z0-9-]{0,44}$/.test(game)&&/^[a-z][a-z0-9-]{0,44}$/.test(mode)?rules.get(game+'/'+mode):null;
export const validScore=(r,n)=>!!r && Number.isSafeInteger(n) && n>=r.min && n<=r.max && (!r.check||r.check(n));
export function validMove(r,move) {
  if(!r.relay || !move || Array.isArray(move) || typeof move!=='object')return false;
  const entries=Object.entries(move);
  if(!entries.length||entries.length>18)return false;
  return entries.every(([k,v])=>/^[a-z][a-zA-Z0-9_]{0,19}$/.test(k)&&k!=='constructor'&&(
    (typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1000000000) ||
    typeof v==='boolean'||(r.enums?.includes(v)===true)));
}
export function standings(players,rule) {
  const factor=rule.low?1:-1;
  const rows=players.filter(p=>validScore(rule,p.score)).map(({index,score})=>({index,score}));
  if(rule.cooperative)return rows.map(e=>({...e,rank:1}));
  rows.sort((a,b)=>factor*(a.score-b.score)||a.index-b.index);
  let place=1;
  rows.forEach((e,i)=>{
    if(i&&rows[i-1].score!==e.score)place=i+1;
    e.rank=place;
  });
  if(rule.teams){
    const sides=[0,0],counts=[0,0];
    rows.forEach(e=>{sides[e.index%2]+=e.score;counts[e.index%2]++;});
    for(const e of rows) {
      e.team=e.index%2;
      e.teamScore=sides[e.team];
      e.teamRank=counts.includes(1)||counts.includes(0)?null:
        (factor*(e.teamScore-sides[1-e.team])>0?2:1);
    }
  }
  return rows;
}
export const validToken=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
export async function digest(value) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0];
export const day=now=>new Date(now+9*3600000).toISOString().slice(0,10);
export function month(now,ago=false) {
  const current=new Date(now+9*3600000);
  const end=Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+(ago?0:1),1);
  return {key:new Date(end-1).toISOString().slice(0,7),expires:end+32*86400000-9*3600000};
}
