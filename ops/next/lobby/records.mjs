// The GP seat (e.g. P2) can be exchanged. The public integer below stays
// with the member and is never recycled, including on role changes. A
// room number can later be reused, so it must not identify a result.
import {standings,payouts} from '../../../grand-prix/rules.mjs';
import {series,choice,optionFor,seated,uid,version} from '../../../grand-prix/lobby-games.mjs';

export function identity(room){
  const hub=room.hub??={version,party:crypto.randomUUID(),revision:0,counter:0,
    selection:{key:series},results:[],active:null,lastPair:[],season:null};
  for(const person of room.members)person.slot??=++hub.counter;
  if(hub.points)hub.points=hub.points.filter(r=>room.members.some(p=>p.slot===r.slot));
  return hub;
}
export const inPlay=hub=>!!hub.active&&!hub.active.ended;
export const roomFree=room=>!inPlay(room.hub)&&(!room.game||standings(room.game).decided);
export const bySlot=(room,id)=>room.members.find(p=>p.slot===id);
export function nextPair(room){
  const {lastPair,selection}=room.hub;
  const slots=seated(room.members).map(p=>p.slot);
  const order=selection.seats??[...slots.filter(k=>!lastPair.includes(k)),...lastPair.slice().reverse()];
  return [...new Set([...order.filter(k=>slots.includes(k)),...slots])].slice(0,2);
}

export function persist(hub,id,kind,games,players,complete){
  if(hub.results.some(row=>row.id===id))return;
  const row={id,kind,games,players,complete:!!complete};
  hub.results=[row,...hub.results].slice(0,12);
  if(!complete)return;
  // For this room only. A GP series is one match, so long courses
  // cannot swamp the singles. Team members share the team's place.
  hub.points??=[];
  const groups=new Map(players.map(r=>[r.team||r.slot,r.rank]));
  for(const {slot,rank} of players){
    let person=hub.points.find(r=>r.slot===slot);
    if(!person)hub.points.push(person={slot,points:0,games:0,wins:0,coops:0});
    if(kind==='coop'){person.coops++;continue;}
    const tied=[...groups.values()].filter(n=>n===rank).length;
    const awards=payouts.slice(rank-1,rank-1+tied);
    person.points+=Math.round(awards.reduce((a,b)=>a+b,0)/tied);
    person.wins+=rank===1&&tied===1?1:0;
    person.games++;
  }
}
export function updateSeason(room){
  const hub=identity(room),game=room.game;
  if(!game){hub.season=null;return;}
  const slots=game.names.map(name=>room.members.find(p=>p.name===name)?.slot);
  // An older room can already be midway through a season. Preserve its
  // game but do not attribute unobserved turns to a new participant.
  if(!hub.season){
    if(!game.single)hub.revision++;
    hub.season={id:uid(game.tournament)?game.tournament:crypto.randomUUID(),
      opening:slots,mixed:game.turns.length>0};
  }
  const known=hub.season;
  if(known.done)return;
  if(slots.some((n,i)=>known.opening[i]!==n))known.mixed=true;
  const info=standings(game);
  if(!info.decided)return;
  known.done=true;
  if(slots.some(n=>!n))return;
  const single=game.single===true;
  const games=single?[game.course[0]]:info.races.filter(r=>!r.sprint).map(r=>r.id);
  const players=info.players.map(row=>{
    const group=info.table.find(g=>g.i===row.group);
    const mark=single&&info.races[0].results.find(s=>s.player.i===row.i);
    return {slot:slots[row.i],team:game.team?row.group+1:0,
      rank:group.rank??info.table.length,score:single?mark?.score??0:group.total};
  });
  const complete=!known.mixed&&games.length===game.course.length&&
    game.turns.every(t=>!t.retired&&t.score!==null);
  persist(hub,known.id,single?'single':'series',games,players,complete);
}

export function prepare(room,packet){
  const hub=identity(room);
  const selected=choice(packet.key);
  if(!selected||!roomFree(room)||packet.rev!==hub.revision)return false;
  const {key,kind}=selected;
  const selection={key};
  if(kind==='table'){
    selection.options=optionFor(key,packet.options);
    if(packet.seats){
      const seats=packet.seats;
      if(!Array.isArray(seats)||seats.length!==2||seats[0]===seats[1]||
         seats.some(slot=>bySlot(room,slot)?.watch!==false))return false;
      selection.seats=seats;
    }
  }
  if(hub.active?.board)hub.lastPair=hub.active.slots.slice();
  hub.selection=selection;
  hub.active=null;
  hub.season=null;
  room.game=room.recent=room.turn=room.offer=null;
  room.votes={};
  for(const p of room.members)p.ready=false;
  hub.revision++;
  return true;
}
export function manifest(room){
  const hub=room.hub;
  const selection=hub.selection,table=choice(selection.key)?.kind==='table';
  return {
    protocol:hub.version,party:hub.party,revision:hub.revision,
    previous:selection.key===series?undefined:{course:room.course,team:room.team,luck:room.luck},
    selection:{
      key:selection.key,options:selection.options,seats:table?nextPair(room):undefined},
    // No free text, game inputs, opening seed, PIN, membership ID or token.
    // No repeating totals in high-frequency per-move broadcasts.
    totals:inPlay(hub)||room.game&&!hub.season?.done?undefined:hub.points,
    recent:hub.results
  };
}
