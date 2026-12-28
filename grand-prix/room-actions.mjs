import { standings } from './rules.mjs';
import { withChoice } from './room-protocol.mjs';

const ensure=(ok,message='今は操作できません。')=>{ if(!ok)throw Error(message); };
export const liveOffer=(r,now=Date.now())=>r.offer?.until>now?r.offer:null;
const member=(r,id)=>r.members.find(p=>p.id===id);
export const luck=r=>r.luck===true||r.course.includes('otoshidama-gacha');
export function resetChoice(r){
  r.votes={};
  r.offer=null;
}
export function ballots(r){
  const out={};
  for(const p of r.members){
    const id=r.votes?.[p.id];
    if(!p.watch&&id)out[id]=(out[id]??0)+1;
  }
  return out;
}
export function vote(r,p,m){
  const game=r.game;
  ensure(game&&!r.turn&&!p.watch&&game.seed===m.match&&game.round===m.round);
  const info=standings(game);
  ensure(!info.decided&&info.players.some(s=>s.name===p.name&&!s.retired));
  ensure(withChoice(game,m.id,luck(r)),'その種目は選べません。');
  if(r.votes?.[p.id]===m.id)return false;
  (r.votes??={})[p.id]=m.id;
  return true;
}
export function nextGame(r,m){
  const s=r.game;
  ensure(s&&!r.turn&&s.round===m.round&&(m.match===undefined||m.match===s.seed));
  if(m.choice===undefined)return s;
  const course=withChoice(s,m.choice,luck(r));
  ensure(course,'次の種目を確認してください。');
  return {...s,course};
}

function activeSeats(r){
  if(!r.game)return null;
  const info=standings(r.game);
  ensure(!info.next&&!info.decided,'席の交代は開幕前か種目の合間です。');
  return new Set(info.players.filter(row=>!row.retired).map(row=>row.name));
}
function canExchange(r,a,b,online){
  const seats=activeSeats(r);
  ensure(a&&b&&a.watch!==b.watch&&online(a.id)&&online(b.id),'交代する二人の接続を確認してください。');
  ensure(!seats||seats.has(a.watch?b.name:a.name),'棄権した席には交代できません。');
}
function refresh(r){
  resetChoice(r);
  if(!r.game)for(const p of r.members)p.ready=false;
}
// Consent is bound to both member IDs and an expiring offer. Only the
// public seat aliases move; private resume tokens never change owners.
export function seating(r,p,m,online,now=Date.now()){
  const offer=liveOffer(r,now);
  if(m.type==='role'){
    ensure(!r.game&&typeof m.watch==='boolean'&&p.watch!==m.watch);
    const group=r.members.filter(s=>s.watch===m.watch);
    const names=Array.from({length:m.watch?4:r.limit},(_,i)=>(m.watch?'観戦':'P')+(i+1));
    const name=names.find(n=>!group.some(s=>s.name===n));
    ensure(name,'空席がありません。');
    if(p.id===r.host&&m.watch){
      const next=r.members.find(s=>s.id!==p.id&&!s.watch&&online(s.id));
      ensure(next,'先に別の選手を迎えてください。');
      r.host=next.id;
    }
    Object.assign(p,{watch:m.watch,name});
    refresh(r);
    return;
  }
  if(m.type==='offer'){
    ensure(!offer,'別の交代を確認中です。');
    const other=member(r,m.id);
    canExchange(r,p,other,online);
    r.offer={from:p.id,to:other.id,until:now+45000,key:crypto.randomUUID()};
    return;
  }
  ensure(m.type==='answer'&&offer&&m.key===offer.key&&typeof m.yes==='boolean'&&
    (p.id===offer.to||(!m.yes&&p.id===offer.from)),'交代申請をもう一度ご確認ください。');
  if(m.yes){
    const other=member(r,offer.from);
    canExchange(r,p,other,online);
    [p.name,other.name]=[other.name,p.name];
    [p.watch,other.watch]=[other.watch,p.watch];
    if(p.id===r.host||other.id===r.host)r.host=p.watch?other.id:p.id;
    refresh(r);
  }else r.offer=null;
}
