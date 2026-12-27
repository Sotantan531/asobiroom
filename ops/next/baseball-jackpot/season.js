import {dice,eligible,lineup,practice,swap,nextClub,teams,series} from './clubs.js';
import {ballpark,attacks,context,turn,score,over} from './inning.js';

export function seedOK(n){return Number.isSafeInteger(n)&&n>=1&&n<=2147483647;}
export function valuesOK(a){return a===null||Array.isArray(a)&&a.length===6&&a.every(v=>Number.isSafeInteger(v)&&v>=35&&v<=92);}
export function begin(seed,alum=null){
  if(!seedOK(seed)||!valuesOK(alum))throw Error('Invalid tournament');
  const rng=dice(seed,37);
  const squad=teams.map((_,id)=>lineup(seed,id,alum));
  const ladder=teams.map((_,id)=>id);
  for(let k=7;k>0;k--){
    const n=Math.floor(rng()*(k+1));
    [ladder[k],ladder[n]]=[ladder[n],ladder[k]];
  }
  return {v:1,seed,alum,round:0,stage:'camp',session:0,hot:false,ladder,squad,club:squad[0],
    games:[],drills:[],rounds:[],live:null,actions:[]};
}
export function evaluate(s){
  const wins=s.games.filter(x=>x.winner===0).length;
  const total=idx=>s.games.reduce((n,m)=>n+score(m)[idx],0);
  const homers=s.games.reduce((n,m)=>n+m.hr[0],0);
  const hits=s.games.reduce((n,m)=>n+m.hits[0],0);
  const rank=s.stage==='podium'?s.ladder.indexOf(0)+1:0;
  const points=(rank?(8-rank)*1000:0)+total(0)*11+hits*3+homers*7;
  return {wins,hits,total:total(0),against:total(1),homers,rank,points};
}
function played(m,round,pos){
  return {teams:m.teams.map(c=>c.id),tally:score(m),winner:m.teams[m.winner].id,
    relay:m.relay.map(x=>x.length),label:series(round,pos)};
}
function recover(t){
  for(const p of t.members)p.fatigue=Math.max(0,p.fatigue-21);
  if(t.id){
    const fresh=[0,9,10].sort((a,b)=>t.members[a].fatigue-t.members[b].fatigue);
    t.starters[0]=fresh[0];
  }
}
function other(s,a,b){
  const m=ballpark(s.seed,s.round,s.squad[a],s.squad[b]);
  while(!over(m)){
    const c=context(m);
    turn(m,attacks(m)?c.pitch:c.attack);
  }
  return m;
}
function advanceBracket(s,m){
  const fixture=[],next=[],group=8>>s.round;
  for(let i=0;i<8;i+=group){
    const win=[],loss=[];
    for(let j=i;j<i+group;j+=2){
      const a=s.ladder[j],b=s.ladder[j+1];
      const finished=a&&b?other(s,a,b):m;
      const row=played(finished,s.round,j);
      win.push(row.winner);
      loss.push(a===row.winner?b:a);
      fixture.push(row);
    }
    next.push(...win,...loss);
  }
  s.rounds.push({ladder:s.ladder,fixture});
  s.ladder=next;
  s.games.push(m);
  s.live=null;
  s.stage=s.round===2?'podium':'review';
}
function startMatch(s){
  if(s.session!==(s.round+1)*2)return false;
  const id=nextClub(s);
  s.live=ballpark(s.seed,s.round,s.club,s.squad[id]);
  s.stage='play';
  return true;
}
export function canPitch(m,id){
  return !!(m&&attacks(m)&&m.half<8&&eligible(m.teams[0],id,0)&&!m.used[0].includes(m.teams[0].members[id].no));
}
function commit(s,command){
  const [type,a,b]=command;
  if(s.stage==='camp'){
    if(type==='begin'&&command.length===1)return startMatch(s);
    if(command.length!==3)return false;
    if(type==='camp')return practice(s,a,b);
    if(type==='swap')return swap(s.club,a,b);
    if(type==='field'&&eligible(s.club,a,b)){s.club.starters[b]=a;return true;}
  }else if(s.stage==='play'){
    if(type==='relief'&&command.length===2&&canPitch(s.live,a)){
      s.club.starters[0]=a;
      return true;
    }
    if(type!=='pitch'||command.length!==3)return false;
    const play=turn(s.live,a,b);
    if(!play)return false;
    if(over(s.live))advanceBracket(s,s.live);
    return play;
  }else if(s.stage==='review'&&type==='next'&&command.length===1){
    for(const club of s.squad)recover(club);
    s.round++;s.stage='camp';
    return true;
  }
  return false;
}
export function act(s,command){
  if(!Array.isArray(command)||s.actions.length>=720)return false;
  if((command[0]==='swap'||command[0]==='field'||command[0]==='relief')&&s.actions.length>=540)return false;
  const result=commit(s,command);
  if(result)s.actions.push(command);
  return result;
}
export function pack(s){
  return {v:s.v,seed:s.seed,alum:s.alum,actions:s.actions};
}
export function restore(data){
  if(data?.v!==1||!Array.isArray(data.actions)||data.actions.length>720||
    !seedOK(data.seed)||!valuesOK(data.alum))throw Error('Tournament version');
  const s=begin(data.seed,data.alum);
  for(const command of data.actions)if(!act(s,command))throw Error('Invalid play');
  return s;
}
export function handle(s){
  const a=evaluate(s);
  return {mode:'pennant',seed:s.seed,label:'青波カップ',score:a.points,unit:'pt',won:a.rank===1,
    highlight:a.rank===1||a.homers>=3,params:s.alum?{alum:s.alum.join('-')}:{}};
}
export function invite(raw){
  if(!raw||!seedOK(raw.seed)||!Number.isSafeInteger(raw.score)||raw.score<0||raw.score>9500)return null;
  const alum=raw.params?.alum?.split?.('-')?.map(Number)??null;
  if(!valuesOK(alum))return null;
  return {seed:raw.seed,score:raw.score,alum};
}
