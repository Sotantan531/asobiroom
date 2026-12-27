// The DO, rehydration tests and controlled clock tests use the same transitions.
// A serialisable snapshot never contains cookies, names or raw credentials.
import {initial,play,maxActions} from './arbiter.mjs';
import {idle,grace,side,variant,hasGame,phrase} from './common.js';

export const ticketLife=30000;
const main=180000,byo=30000;
const absent=m=>m?.away!=null;
const active=s=>s.match?.win===null;
const player=(s,id)=>s.members.find(m=>m.id===id&&!m.watch);
const live=(s,id)=>{
  const p=player(s,id);
  return p&&!absent(p)&&p.here;
};
const crew=s=>s.members.filter(m=>!m.watch);
const blocked=s=>active(s)||s.pending!=null;
const error=(key)=>({error:key});
const clearReady=s=>s.members.forEach(m=>m.ready=false);
const ttl=(s,now)=>{s.until=now+idle;};
const advance=s=>{s.epoch++;clearReady(s);};
const scoreFor=(win,seat)=>win===seat?3:win===0?1:0;
const preferHost=(s,now)=>crew(s).find(m=>!absent(m))||
  crew(s).find(m=>m.away+grace>now);

export function fresh({code,game,options,capacity,watchers,pin},now){
  return {code,game,capacity,watchers,pin,options:variant(game,options),
    host:null,next:0,epoch:0,round:0,members:[],plan:[],tickets:[],
    pinAttempts:0,pinWindow:0,until:now+ticketLife+5000,wake:0,
    match:null,position:null,pending:null,closed:false};
}

// Rotate a waiting bench first, then exchange colours on a rematch.
function arrange(s){
  const ids=crew(s).map(m=>m.id);
  s.plan=[...new Set([...s.plan.filter(id=>ids.includes(id)),...ids])].slice(0,2);
}

function admissible(s,p){
  if(p.game!==s.game)return {error:'wrongGame',game:s.game};
  const watch=p.action==='watch',candidate=s.members.find(v=>v.key===p.key);
  if(p.action==='resume'&&!candidate)return error('expired');
  if(p.action!=='resume'&&candidate)return error('duplicate');
  if(!candidate){
    if(watch&&!s.watchers)return error('spectators');
    if(s.members.filter(m=>m.watch===watch).length>=(watch?6:s.capacity))return error('full');
  }
  if(!watch&&p.rank&&s.members.some(m=>m.rank===p.rank&&m!==candidate))return error('duplicateRank');
  return {candidate};
}

export function reserve(s,p,now){
  if(!s||s.closed||s.until<=now)return error('missing');
  if(s.host==null&&p.action!=='create')return error('missing');
  const candidate=s.members.find(v=>v.key===p.key);
  if(p.action==='resume'&&!candidate)return error('expired');
  if(!candidate&&s.pin&&p.action!=='create'){
    if(now-s.pinWindow>=30000){s.pinAttempts=0;s.pinWindow=now;}
    if(s.pinAttempts>=5)return error('locked');
    if(p.pin!==s.pin){s.pinAttempts++;return {error:'missing',changed:true};}
  }
  const verdict=admissible(s,p);
  if(verdict.error)return verdict;
  const tickets=s.tickets.filter(v=>v.until>now&&v.key!==p.key);
  if(tickets.length>=12)return error('busy');
  const until=now+ticketLife;
  tickets.push({action:p.action,key:p.key,rank:p.rank,rating:p.rating,
    stamp:p.stamp,game:p.game,until});
  s.tickets=tickets;
  return {until,changed:true};
}

export function arrive(s,stamp,now,conn){
  if(!s||s.closed||s.until<=now)return error('missing');
  const i=s.tickets.findIndex(v=>v.stamp===stamp&&v.until>now);
  if(i<0)return error('ticket');
  const [p]=s.tickets.splice(i,1);
  const {candidate,error:why}=admissible(s,p);
  if(why)return {error:why,changed:true};
  const m=candidate||{id:s.next++,key:p.key,watch:p.action==='watch',rank:null,
    rating:null,ready:false,wins:0,games:0,points:0};
  if(!candidate)s.members.push(m);
  if(!m.watch&&s.host==null)s.host=m.id;
  // A guest can opt in when entering a new game. Reconnecting in the
  // middle of a match cannot replace its rating key or change its rules.
  if(!m.watch&&(!candidate||!m.here)){
    m.rank=p.rank||null;
    m.rating=m.rank?p.rating:null;
  }
  const old=m.conn;
  Object.assign(m,{conn,away:null,here:true});
  arrange(s);
  ttl(s,now);
  return {id:m.id,old,changed:true};
}

export function depart(s,id,conn,now){
  const m=s?.members.find(p=>p.id===id&&p.conn===conn);
  if(!m||absent(m)||s.closed)return false;
  m.conn=null;m.away=now;m.ready=false;
  return true;
}

function begin(s,now){
  const [a,b]=s.plan.map(id=>player(s,id));
  const rated=!!(a.rank&&b.rank&&a.rank!==b.rank);
  s.position=initial(s.game,s.options);
  s.match={id:crypto.randomUUID(),round:++s.round,seats:[a.id,b.id],options:s.options,
    turn:1,moves:[],frames:[],win:null,offer:null,reason:null,
    rated,rating:null,started:now,clock:s.options.timed?[main,main]:null,
    deadline:s.options.timed?now+main+byo:null};
  advance(s);
}

function finish(s,win,reason,now){
  const r=s.match;
  r.win=win;r.reason=reason;r.deadline=null;r.offer=null;
  const pair=r.seats.map(id=>player(s,id));
  const valid=reason!=='abandoned'&&reason!=='limit';
  if(valid)for(const [i,m] of pair.entries()){
    m.games++;m.wins+=Number(win===i+1);
    m.points+=scoreFor(win,i+1);
  }
  if(r.rated){
    const reject=!valid||s.position.ply<3||s.game==='go'&&r.moves.filter(i=>i!==-1).length<3;
    if(reject)r.rating={status:'short'};
    else{
      s.pending={id:r.id,game:s.game,tags:pair.map(m=>m.rank),win,at:now,due:now,attempt:0};
      r.rating={status:'pending'};
    }
  }
  s.plan=[...crew(s).filter(m=>!r.seats.includes(m.id)).map(m=>m.id),...r.seats.slice().reverse()];
  arrange(s);advance(s);
  s.position=null;
}

export function settle(s,id,rating){
  if(!s.pending||s.pending.id!==id||s.match?.id!==id)return false;
  if(rating.status==='ok')for(const [i,t] of s.pending.tags.entries()){
    const member=s.members.find(m=>m.rank===t);
    if(member)member.rating={value:rating.after[i],games:rating.games[i]};
  }
  s.match.rating=rating;
  s.pending=null;
  return true;
}

function remove(s,id,now){
  if(s.plan.includes(id))advance(s);
  s.members=s.members.filter(m=>m.id!==id);
  if(s.host===id)s.host=preferHost(s,now)?.id??null;
  arrange(s);
  if(!crew(s).length)s.closed=true;
}

// Hibernating sockets need no pings. Grace cleanup, deadlines and idle
// expiry run both on incoming traffic and at the next actual deadline.
export function sweep(s,now){
  if(!s||s.closed)return false;
  if(now>=s.until){s.closed=true;return true;}
  let changed=false;
  const departed=s.members.filter(m=>absent(m)&&m.away+grace<=now);
  if(active(s)){
    const r=s.match;
    const gone=departed.map(m=>side(r,m.id)).filter(Boolean);
    if(gone.length===2){finish(s,0,'abandoned',now);changed=true;}
    else if(r.deadline&&now>=r.deadline){finish(s,3-r.turn,'clock',now);changed=true;}
    else if(gone.length){
      const other=player(s,r.seats[2-gone[0]]);
      finish(s,absent(other)?0:3-gone[0],absent(other)?'abandoned':'offline',now);
      changed=true;
    }
  }
  for(const m of departed){
    remove(s,m.id,now);
    changed=true;
  }
  return changed;
}

export function wakeAt(s){
  let at=s.until;
  if(s.pending)at=Math.min(at,s.pending.due);
  if(s.match?.deadline)at=Math.min(at,s.match.deadline);
  for(const m of s.members)if(absent(m))at=Math.min(at,m.away+grace);
  return at;
}

function turn(s,m,cmd,now){
  const r=s.match;
  if(!active(s)||cmd.id!==r.id||cmd.seq!==r.moves.length)return error('stale');
  const seat=side(r,m.id);
  if(!seat)return error('seat');
  if(cmd.type==='resign'){
    finish(s,3-seat,'resign',now);
    return {changed:true};
  }
  if(cmd.type==='draw'){
    if(r.offer===seat)return error('pending');
    if(r.offer)finish(s,0,'draw',now);
    else r.offer=seat;
    return {changed:true};
  }
  if(cmd.type==='decline'){
    if(r.offer!==3-seat)return error('stale');
    r.offer=null;
    return {changed:true};
  }
  if(seat!==r.turn)return error('turn');
  if(!r.seats.every(id=>live(s,id)))return error('away');
  const next=play(s.game,s.position,cmd.q);
  if(!next)return error('illegal');
  const q=next.last,frame=next.frame;
  s.position=next;r.moves.push(q);
  if(s.game==='balance-tower')r.frames.push(frame);
  if(r.offer===3-seat)r.offer=null;
  if(r.clock){
    r.clock[seat-1]=Math.max(0,r.clock[seat-1]-Math.max(0,now-r.started));
    r.deadline=now+r.clock[next.turn-1]+byo;
  }
  r.started=now;r.turn=next.turn;
  if(next.win!==null)finish(s,next.win,'finish',now);
  else if(r.moves.length>=maxActions(s.game))finish(s,0,'limit',now);
  return {changed:true,delta:{q,frame}};
}

function control(s,m,c,now){
  if(c.epoch!==s.epoch)return error('stale');
  if(c.type==='leave'){
    if(active(s)&&side(s.match,m.id))finish(s,3-side(s.match,m.id),'left',now);
    remove(s,m.id,now);
    return {changed:true,left:true};
  }
  if(m.watch||!m.here)return error('seat');
  if(c.type==='host'){
    if(s.host!==m.id||!live(s,c.to)||c.to===m.id)return error('host');
    s.host=c.to;
    return {changed:true};
  }
  if(blocked(s))return error('active');
  if(c.type==='ready'){
    if(s.plan.length!==2||!s.plan.includes(m.id)||typeof c.value!=='boolean')return error('seat');
    if(c.value===m.ready)return error('stale');
    m.ready=c.value;
    return {changed:true};
  }
  if(s.host!==m.id)return error('host');
  if(c.type==='close'){s.closed=true;return {changed:true};}
  if(c.type==='start'){
    if(s.plan.length!==2||!s.plan.every(id=>live(s,id)&&player(s,id).ready))return error('ready');
    begin(s,now);
    return {changed:true,begin:true};
  }
  if(c.type==='setup'){
    if(!hasGame(c.game)||!Array.isArray(c.seats)||c.seats.length!==Math.min(2,crew(s).length)||
      new Set(c.seats).size!==c.seats.length||!c.seats.every(id=>player(s,id)))return error('bad');
    if(c.game!==s.game){
      s.game=c.game;
      for(const p of s.members){p.here=false;p.rank=null;p.rating=null;}
      s.tickets=[];s.match=null;
    }
    s.options=variant(c.game,c.options);
    s.plan=c.seats;
    advance(s);
    return {changed:true};
  }
  return error('bad');
}

export function action(s,m,msg,now){
  if(!s||s.closed||!m||absent(m))return error('expired');
  if(msg.type==='sync')return {sync:true};
  if(msg.type==='chat'){
    if(m.watch||!m.here||!Number.isInteger(msg.id)||!phrase[msg.id])return error('bad');
    return {chat:{from:m.id,id:msg.id}};
  }
  if(!m.here&&msg.type!=='leave')return error('wrongGame');
  const result=['move','resign','draw','decline'].includes(msg.type)?
    turn(s,m,msg,now):control(s,m,msg,now);
  if(result.changed&&!s.closed)ttl(s,now);
  return result;
}

// Allowlist every field returned to a client. Membership credentials, PIN
// digests, one-use tickets, guest rating tags and the solver never cross it.
export function view(s,now){
  const {code,game,options,capacity,watchers,host,epoch,plan,until}=s;
  const r=s.match;
  const match=r&&{id:r.id,seats:r.seats,turn:r.turn,index:r.moves.length,
    round:r.round,win:r.win,reason:r.reason,offer:r.offer,rated:r.rated,rating:r.rating,
    clock:r.clock,started:r.started,deadline:r.deadline,options:r.options};
  const members=s.members.map(m=>({
    id:m.id,watch:m.watch,ready:m.ready,away:m.away,here:m.here,points:m.points,
    wins:m.wins,games:m.games,rating:m.rating,ranked:!!m.rank
  }));
  return {code,game,options,capacity,watchers,host,epoch,plan,until,locked:!!s.pin,now,match,members};
}
export function replay(s){
  return s.match?{moves:s.match.moves,frames:s.match.frames}:null;
}
