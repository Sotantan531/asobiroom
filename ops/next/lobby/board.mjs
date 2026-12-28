// Use precisely the existing fifteen referees, including their clocks,
// legality, dice, collapse simulations and move limits. The lobby owns
// identity and transport. It never opens or updates a separate rated room.
import {fresh,action,view,replay,sweep,wakeAt} from '../table-room/state.mjs';
import {side} from '../table-room/common.js';
import {nextPair,bySlot,persist} from './records.mjs';

const alias=p=>Number(p.name.replace(/^(P|観戦)/,''))-1+(p.watch?4:0);
const directions=new Set(['resign','draw','decline','move']);
export function openTable(room,online,now){
  const {selection}=room.hub,slots=nextPair(room);
  const team=slots.map(n=>bySlot(room,n));
  if(team.length!==2||team.some(p=>p.watch||!online(p.id)||!p.ready))throw Error('対局する2人の準備をお待ちください。');
  const board=fresh({code:room.code,game:selection.key,options:selection.options,
    capacity:2,watchers:true,pin:true},now);
  board.members=team.map(p=>({id:alias(p),watch:false,here:true,away:null,ready:true,
    rank:null,rating:null,games:0,wins:0,points:0}));
  board.plan=board.members.map(m=>m.id);
  board.host=board.plan[0];
  const begin=action(board,board.members[0],{type:'start',epoch:board.epoch},now);
  if(!begin.begin)throw Error('対局の準備を確認してください。');
  return {id:board.match.id,slots,opened:now,board};
}
export function tableAction(active,p,m,now){
  const index=active.slots.indexOf(p.slot),board=active.board;
  if(!directions.has(m.op)||m.id!==active.id||index<0||p.watch||active.ended)return false;
  const member=board.members.find(v=>v.id===board.match.seats[index]);
  const answer=action(board,member,{type:m.op,seq:m.seq,id:m.id,q:m.q},now);
  return answer.changed;
}
export function tableTick(room,online,now){
  const hub=room.hub,active=hub.active;
  const {board,slots}=active,match=board.match;
  for(const member of board.members){
    const head=bySlot(room,slots[side(match,member.id)-1]);
    if(head&&online(head.id))member.away=null;
    else member.away??=now;
  }
  // This table belongs to the GP room. A long game inherits its idle
  // policy instead of running a second, independent expiry timer.
  if(board.until<=now)board.until=now+30*60_000;
  sweep(board,now);
  if(match.win===null)return;
  const players=slots.map((slot,index)=>{
    const winner=match.win===index+1;
    return {slot,rank:!match.win||winner?1:2,score:!match.win?1:winner?3:0,team:0};
  });
  active.ended=now;
  const complete=['finish','draw','resign','clock'].includes(match.reason)&&match.moves.length>0;
  persist(hub,active.id,'table',[board.game],players,complete);
}
export const tableDue=active=>active&&!active.ended&&active.board?wakeAt(active.board):Infinity;

export function describeTable(room,now){
  const active=room.hub.active;
  const state=view(active.board,now);
  // A real spectator and a resting GP player use the same read-only
  // driver. Only the two seated aliases are members of the referee.
  for(const person of room.members){
    const id=alias(person);
    if(!state.members.some(p=>p.id===id)){
      const watching=!active.slots.includes(person.slot);
      state.members.push({id,watch:watching,here:true,away:null,ready:false,ranked:false});
    }
  }
  return {id:active.id,slots:active.slots,ended:active.ended,state};
}
// Only a first join, a gap or an explicit resync needs the full transcript.
export function perspective(active,self,attachment,force){
  const {id,board}=active;
  const {moves,frames}=board.match;
  const index=moves.length;
  const packet={self:alias(self)};
  if(force||attachment.lobby!==id||attachment.ply>index||attachment.ply<index-1){
    packet.replay=replay(board);
  }else if(attachment.ply===index-1){
    packet.delta={q:moves[index-1],frame:frames[index-1]};
  }
  attachment.lobby=id;
  attachment.ply=index;
  return packet;
}
