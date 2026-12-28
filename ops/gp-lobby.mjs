// Alternate entrypoint for the private GP binding. The original service
// remains the authority for membership, PIN, resume, GP and rate limits.
import service,{GrandPrixRoom as GP} from './gp-worker.mjs';
import {create,advance} from '../grand-prix/rules.mjs';
import {resetChoice,nextGame} from '../grand-prix/room-actions.mjs';
import {courseOK} from '../grand-prix/room-protocol.mjs';
import {choice,series,isParty,version,seated} from '../grand-prix/lobby-games.mjs';
import {identity,prepare,inPlay,manifest,roomFree,updateSeason} from './next/lobby/records.mjs';
import {describeTable,perspective,tableDue,openTable,tableAction,tableTick} from './next/lobby/board.mjs';
import {describeParty,partyAction,partyDue,partySeat,openParty,partyTick} from './next/lobby/arena.mjs';

export default service;
const due=active=>Math.min(tableDue(active),partyDue(active));
const confirm=(ok,text='ルームの状態が変わりました。')=>{if(!ok)throw Error(text);};
const reply=(ws,msg)=>{try{ws.send(JSON.stringify(msg));}catch{}};
const isPlayer=p=>!p.watch;
const freeToWatch=['signal','transfer','disband'];
const reset=room=>{
  resetChoice(room);
  room.recent=null;
  for(const p of room.members){p.ready=false;p.nomination=null;}
};
function tally(room){
  const votes={};
  for(const p of room.members.filter(isPlayer))if(p.nomination&&choice(p.nomination))
    votes[p.nomination]=(votes[p.nomination]||0)+1;
  return votes;
}
export class GrandPrixRoom extends GP {
  async join(ws,m,a){
    const room=this.room;
    if(!a.create&&room?.hub&&room.hub.selection.key!==series)
      confirm(m.protocol===version,'新しい画面で入り直してください。');
    if(!a.create&&room?.hub?.active){
      confirm(m.type==='resume'||m.type==='join'&&m.watch,'対戦中です。観戦なら参加できます。');
    }
    // Creation and its initial selection run in the same serialized
    // message. Nobody needs to choose a GP course just to play chess.
    const protocol=m.protocol===version?version:'';
    if(a.create&&protocol&&m.opening!==undefined){
      confirm(choice(m.opening),'最初のゲームを選んでください。');
      this.opening=m.opening;
    }
    try{return await super.join(ws,m,{...a,protocol});}
    finally{this.opening=null;}
  }
  snapshot(sockets){
    const room=this.room;
    const base=super.snapshot(sockets);
    if(!room.hub)return base;
    const active=room.hub.active,hall=manifest(room);
    hall.nominations=tally(room);
    const joined=new Set(sockets.map(w=>{
      const a=w.deserializeAttachment();
      return a?.protocol===version&&w.readyState===1?a.id:null;
    }));
    hall.compatible=room.members.every(p=>joined.has(p.id)||!this.online(p.id));
    if(active?.board)hall.table=describeTable(room,base.server);
    if(active?.crew)hall.arena=describeParty(active);
    base.members.forEach((p,i)=>{p.slot=room.members[i].slot;});
    if(hall.selection.key!==series)base.team=false;
    if(room.game?.single)base.course=room.game.course;
    return {...base,hall};
  }
  report(ws,publicView,force=false){
    const attachment=ws.deserializeAttachment();
    const room=this.room;
    const person=room?.members.find(p=>p.id===attachment?.id);
    if(!person)return;
    const view=publicView??this.snapshot(this.ctx.getWebSockets());
    const active=room.hub?.active;
    if(attachment.protocol!==version){
      const {hall,...legacy}=view;
      return super.report(ws,legacy);
    }
    let seat;
    if(active?.board)seat=perspective(active,person,attachment,force);
    if(active?.crew)seat=partySeat(active,person,attachment,force);
    const first=!attachment.sawResults;
    attachment.sawResults=true;
    if(active||first)ws.serializeAttachment(attachment);
    // Show the current result to everyone. Only a participant reconnecting
    // to their own seat needs earlier receipts. Never send unrelated games.
    const latest=active?.ended?active.id:room.hub.season?.done?room.hub.season.id:null;
    const hall={...view.hall,recent:view.hall.recent.filter(row=>row.id===latest||
      first&&row.players.some(p=>p.slot===person.slot))};
    return super.report(ws,{...view,hall,participant:seat,nomination:person.nomination});
  }
  async publish(){
    const room=this.room;
    if(this.opening&&this.opening!==series&&!room.hub){
      identity(room);
      confirm(prepare(room,{key:this.opening,rev:0}));
    }
    updateSeason(room);
    const hub=room.hub,active=hub.active;
    if(inPlay(hub)){
      const tick=active.board?tableTick:partyTick;
      tick(room,id=>this.online(id),Date.now());
      if(active.ended)hub.revision++;
    }
    await super.publish();
    const at=due(active);
    if(Number.isFinite(at)){
      const alarm=await this.ctx.storage.getAlarm();
      if(!alarm||at<alarm)await this.ctx.storage.setAlarm(at);
    }
  }
  async alarm(){
    const active=this.room?.hub?.active;
    if(due(active)<=Date.now())return this.publish();
    await super.alarm();
    if(this.room&&Number.isFinite(due(active))){
      const at=await this.ctx.storage.getAlarm();
      if(!at||at>due(active))await this.ctx.storage.setAlarm(due(active));
    }
  }
  async handle(ws,m,a){
    const room=this.room;
    const p=room?.members.find(v=>v.id===a.id);
    if(!p)return super.handle(ws,m,a);
    const hub=identity(room),host=room.host===p.id;
    const selected=choice(hub.selection.key);
    const now=Date.now();
    if(due(hub.active)<=now)await this.publish();
    if(m.type==='contest'){
      confirm(a.protocol===version&&hub.active,'この試合は終了しています。');
      const active=hub.active;
      if(m.op==='sync')return this.report(ws,undefined,true);
      const dispatch=active.board?tableAction:partyAction;
      let accepted;
      try{accepted=dispatch(active,p,m,now);}catch{accepted=false;}
      if(accepted===true)return this.publish();
      if(!accepted)reply(ws,{type:'declined',id:active.id,
        text:'操作を確認できません。対戦状況を復元します。'});
      return this.report(ws,undefined,true);
    }
    if(hub.active&&!freeToWatch.includes(m.type)&&m.type!=='select'&&m.type!=='nominate'){
      const seat=hub.active.slots.indexOf(p.slot);
      const out=hub.active.crew?.players[seat]?.out;
      confirm(m.type==='leave'&&(!inPlay(hub)||p.watch||seat<0||out),
        '対戦中は一時退出を使ってください。');
      return super.handle(ws,m,a);
    }
    if(m.type==='nominate'){
      confirm(a.protocol===version&&!p.watch&&roomFree(room)&&m.rev===hub.revision&&choice(m.key));
      confirm(now-(a.suggested||0)>=900,'提案は少し間隔を空けてください。');
      p.nomination=p.nomination===m.key?null:m.key;
      ws.serializeAttachment({...a,suggested:now});
      return this.publish();
    }
    if(m.type==='select'){
      confirm(a.protocol===version&&host&&roomFree(room)&&m.rev===hub.revision);
      if(m.key===series){
        confirm((m.course===undefined||courseOK(m.course))&&
          (m.team===undefined||typeof m.team==='boolean'&&(!m.team||room.limit===4)));
      }else confirm(this.snapshot(this.ctx.getWebSockets()).hall.compatible,
        '更新前のメンバーがいます。全員が画面を開き直してください。');
      confirm(prepare(room,m),'選んだ競技と参加者を確認してください。');
      reset(room);
      if(m.key===series){
        room.course=m.course??room.course;
        room.team=m.team??room.team;
        if(typeof m.luck==='boolean')room.luck=m.luck;
      }
      return this.publish();
    }
    if(m.type==='ready'||m.type==='start'){
      if(m.rev!==undefined||selected.key!==series)confirm(m.rev===hub.revision);
      if(selected.key!==series)confirm(a.protocol===version);
    }
    if(m.type==='start'&&selected.key!==series){
      confirm(host&&!room.game);
      const online=id=>this.online(id);
      if(selected.kind==='table')hub.active=openTable(room,online,now);
      else if(isParty(selected.kind))hub.active=openParty(room,online,now);
      else{
        const crew=seated(room.members);
        confirm(crew.length===room.limit&&crew.every(m=>m.ready&&online(m.id)),
          '全員の準備をお待ちください。');
        const game=create(crew.map(m=>m.name),false,room.course,
          crypto.getRandomValues(new Uint32Array(1))[0]);
        room.game={...game,course:[selected.game],single:true,tournament:crypto.randomUUID()};
        this.next();
      }
      hub.revision++;
      reset(room);
      return this.publish();
    }
    if(m.type==='rematch')confirm(selected.key===series);
    // A single can still need a GP tie-break. Advancing that tie must
    // not replace the previously chosen multi-race course.
    if(m.type==='advance'&&room.game?.single){
      confirm(host&&!room.turn&&m.choice===undefined);
      room.game=advance(nextGame(room,m));
      resetChoice(room);
      this.next();
      return this.publish();
    }
    return super.handle(ws,m,a);
  }
}
