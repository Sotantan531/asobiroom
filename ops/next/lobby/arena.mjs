// Use the same deterministic question decks, scoring and turn checks as
// each title. No public rooms are opened. Only accepted cooperative inputs
// are journalled. A solo answer sheet is checked then discarded.
import {rule,validMove,validScore,standings} from '../arena/rules.mjs';
import {checkQuiz} from '../quiz/match.js';
import {railRoom} from '../five-bomber/judge.mjs';
import {studioRoom,actor} from '../trick-shot/referee.mjs';
import {choice,seated} from '../../../grand-prix/lobby-games.mjs';
import {bySlot,persist} from './records.mjs';

const grace=90_000;
const prepareTime=180_000;
const playTime=12*60_000;
const random=()=>1+crypto.getRandomValues(new Uint32Array(1))[0]%2147483646;
export function openParty(room,online,now){
  const {game,mode}=choice(room.hub.selection.key);
  const team=seated(room.members);
  if(team.length!==room.limit||!team.every(p=>p.ready&&online(p.id)))throw Error('全員の準備をお待ちください。');
  const crew={game,mode,seed:random(),status:'loading',turn:room.hub.revision+1,log:[],
    players:team.map((p,index)=>({index,ready:false,out:false,away:null,seq:0,score:null}))};
  return {id:crypto.randomUUID(),slots:team.map(p=>p.slot),crew,opened:now,expires:now+prepareTime};
}

function referee(crew,sender,entry){
  if(crew.game==='trick-shot')return studioRoom(crew,sender,entry);
  if(crew.game==='five-bomber')return railRoom(crew,sender,entry);
  return checkQuiz(crew,sender,entry);
}
export function partyAction(active,p,msg,now){
  const crew=active.crew,idx=active.slots.indexOf(p.slot),player=crew.players[idx];
  if(!player||p.watch||player.out||msg.id!==active.id)return false;
  if(active.ended)return 'refresh';
  if(msg.op==='loaded'){
    if(player.ready)return 'refresh';
    player.ready=true;
    if(crew.status==='loading'&&crew.players.every(s=>s.ready&&s.away===null)){
      active.expires=now+playTime;
      crew.status='play';
    }
    return true;
  }
  if(msg.op==='quit'){
    player.out=true;
    return true;
  }
  if(crew.status!=='play'||!player.ready||msg.turn!==crew.turn)return false;
  const settings=rule(crew.game,crew.mode);
  if(msg.op==='post'){
    if(!validScore(settings,msg.score))return false;
    if(player.score!==null)return player.score===msg.score?'refresh':false;
    const input={type:'post',score:msg.score,proof:msg.proof};
    if(!referee(crew,idx,input))return false;
    player.score=msg.score;
    return true;
  }
  if(msg.op!=='move'||player.score!==null||!validMove(settings,msg.move)||
      !Number.isSafeInteger(msg.seq)||msg.seq<1)return false;
  if(msg.seq<=player.seq){
    const earlier=crew.log.find(step=>step.index===idx&&step.seq===msg.seq);
    return earlier&&JSON.stringify(earlier.move)===JSON.stringify(msg.move)?'refresh':false;
  }
  if(msg.seq!==player.seq+1||crew.log.length>=30)return false;
  const action={type:'move',turn:crew.turn,index:idx,seq:msg.seq,move:msg.move};
  if(!referee(crew,idx,action))return false;
  player.seq=msg.seq;
  crew.log.push(action);
  return true;
}

export function partyTick(room,online,now){
  const hub=room.hub,active=hub.active;
  const {crew,slots}=active,{players}=crew;
  const settings=rule(crew.game,crew.mode);
  for(const p of players){
    const member=bySlot(room,slots[p.index]);
    if(member&&online(member.id))p.away=null;
    else p.away??=now;
    if(p.score===null&&p.away!==null&&p.away+grace<=now)p.out=true;
  }
  if(crew.status==='loading'&&players.every(p=>p.ready&&p.away===null&&!p.out)){
    crew.status='play';
    active.expires=now+playTime;
  }
  const interrupted=players.some(p=>p.out);
  const stop=interrupted&&(settings.cooperative||crew.status==='loading')||now>=active.expires;
  if(!stop&&players.some(p=>!p.out&&p.score===null))return;
  active.ended=now;
  const complete=!interrupted&&players.every(p=>p.score!==null);
  crew.status='results';
  if(!complete)for(const p of players)if(p.score===null)p.out=true;
  crew.ranks=standings(players,settings);
  const rows=players.map(p=>{
    const rank=crew.ranks.find(q=>q.index===p.index)?.rank??players.length;
    return {slot:slots[p.index],rank,score:p.score??0,team:0};
  });
  persist(hub,active.id,settings.cooperative?'coop':'match',[crew.game],rows,complete);
}
export function partyDue(active){
  if(!active?.crew||active.ended)return Infinity;
  return Math.min(active.expires,...active.crew.players.map(p=>
    p.out||p.score!==null||p.away===null?Infinity:p.away+grace));
}
export function describeParty(active){
  const {id,crew,slots,ended,expires}=active;
  const coop=rule(crew.game,crew.mode).cooperative;
  const index=crew.log.length,count=crew.players.length;
  const shooter=crew.game==='trick-shot';
  // Spectators can follow the baton without seeing a seed, answers,
  // guesses or shot coordinates. Individual scores stay sealed.
  const progress=coop?{
    actors:crew.log.map(step=>step.index),
    next:shooter?actor(index,count):index%count
  }:undefined;
  return {id,slots,ended,expires,round:crew.turn,game:crew.game,mode:crew.mode,progress,
    status:crew.status,ranks:crew.ranks,steps:crew.log.length,
    players:crew.players.map(p=>({index:p.index,ready:p.ready,out:p.out,online:p.away===null,
      done:p.score!==null,score:ended?p.score:null}))};
}
export function partySeat(active,p,attachment,force){
  const {crew,slots,id}=active,index=slots.indexOf(p.slot);
  const me=crew.players[index];
  if(!me||crew.status==='loading'||me.out)return {index};
  const reset=force||attachment.lobby!==id||attachment.ply>crew.log.length;
  const offset=reset?0:attachment.ply;
  attachment.ply=crew.log.length;
  attachment.lobby=id;
  return {index,seed:crew.seed,seq:me.seq,confirmed:me.score,
    cursor:offset,steps:crew.log.slice(offset)};
}
