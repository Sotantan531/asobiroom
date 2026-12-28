import {railRoom} from '../five-bomber/judge.mjs';
import {studioRoom} from '../trick-shot/referee.mjs';
import {verify as parade} from '../medal-pusher/signals.js';
import {verify as moldScore} from '../steel-ball/gauge.js';
import {race as gymRace} from '../gymkhana/physics.js';
import {clockRoom} from './croon.mjs';
import {skyRoom} from './sky.mjs';
import {parcelRoom} from '../otoshidama-gacha/parcel.js';
import {verify as checkDuel,streamFor,relay as relayDuel} from '../gunman/duel.js';
import {checkQuiz} from '../quiz/match.js';
import {checkCrystal} from './crystal.mjs';
import {roll,rule,standings,validMove,validScore} from './rules.mjs';

import {measure,schedule,quantize} from '../new-year-jump/solstice.js';
export const expiry=30*60_000;
export const send=(ws,message)=>{try{ws.send(JSON.stringify(message));}catch{}};
const ensure=(ok,error='この操作はできません。')=>{if(!ok)throw Error(error);};
// These cooperative games reconstruct their complete state from short,
// ordered commands. A reconnect replays them. Only the studio rotates
// vacant seats after an explicit departure during a hand.
function referee(rule){
  if(rule?.parcel)return parcelRoom;
  if(rule?.sky)return skyRoom;
  if(rule?.rail)return railRoom;
  if(rule?.studio)return studioRoom;
  if(rule?.medal)return (state,_,packet)=>packet.type==='post'&&parade(state.mode,state.seed,packet.proof,packet.score);
  if(rule?.steel)return (state,_,packet)=>packet.type==='post'&&moldScore(state.mode,state.seed,packet.proof,packet.score);
  if(rule?.gym)return gymRace;
  if(rule?.croon)return clockRoom;
}
const shared=r=>r?.cooperative&&r.relay&&Boolean(referee(r));
const seed=()=>1+(roll()%2147483646);
const clear=p=>Object.assign(p,{ready:false,seq:0,score:null,out:false,tap:null});
const connected=(ws)=>ws.readyState===1;
const copyPlayer=({index,score,ready,out})=>({index,score,ready,out});
export function cleanMessage(err){
  const t=String(err.message);
  return t.length<68&&/^[ぁ-んァ-ン一-龥。、ー０-９・〜0-9]+$/.test(t)?t:'処理できませんでした。';
}

// The holder is a single SQLite-backed, hibernating object for this room.
// No profile names, free text or play history cross this boundary.
export class Room {
  constructor(ctx){
    this.ctx=ctx;
    this.db=ctx.storage.sql;
    this.db.exec('CREATE TABLE IF NOT EXISTS live (id INTEGER PRIMARY KEY CHECK (id=1), snapshot TEXT NOT NULL)');
    this.state=JSON.parse(this.db.exec('SELECT snapshot FROM live WHERE id=1').toArray()[0]?.snapshot||'null');
    this.signals=new Map();
  }
  sockets(){
    return this.ctx.getWebSockets().filter(ws=>connected(ws)&&Number.isInteger(ws.deserializeAttachment()?.index));
  }
  has(index){
    return this.sockets().some(ws=>ws.deserializeAttachment().index===index);
  }
  save(next,now){
    next.updated=now;
    this.db.exec('INSERT INTO live(id,snapshot) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot',JSON.stringify(next));
    this.state=next;
  }
  publicState(index){
    const {game,mode,code,players,limit,host,status,turn,seed,ranks}=this.state;
    const you=players.find(p=>p.index===index);
    return {type:'state',game,mode,code,index,limit,host,status,turn,seed,ranks,seq:you?.seq||0,
      ...(rule(game,mode)?.concert?{at:Date.now(),target:this.state.target,
        ...(status==='results'?{leaps:players.map(p=>p.tap)}:{})}:{}),
      backlog:status==='play'&&rule(game,mode)?.gun?streamFor(this.state.log,index).length:
        status==='play'&&shared(rule(game,mode))?this.state.log.length:0,
      resumed:you?.resumedTurn===turn&&status==='play',
      players:players.map(p=>({...copyPlayer(p),online:this.has(p.index)}))};
  }
  notify(){
    for(const ws of this.sockets())send(ws,this.publicState(ws.deserializeAttachment().index));
  }
  join(ws,info,credentials,now){
    const {hash,pin}=credentials;
    const ticket=ws.deserializeAttachment();
    const {game,mode}=info;
    const r=rule(game,mode);
    ensure(r?.players,'種目を選び直してください。');
    const create=ticket.create;
    const {code}=ticket;
    let next=structuredClone(this.state);
    if(create){
      ensure(!next,'部屋を作り直してください。');
      ensure(Number.isInteger(info.limit)&&info.limit>=2&&info.limit<=r.players&&(!r.teams||info.limit===4));
      next={game,mode,code,limit:info.limit,pin,players:[],host:0,turn:0,status:'wait',log:[]};
    }
    ensure(next&&next.mode===mode&&next.game===game&&next.code===code,'部屋番号と種目を確認してください。');
    let who=next.players.find(p=>p.hash===hash);
    if(!who){
      ensure(create||next.pin===pin,'暗証番号を確認してください。');
      ensure(next.status==='wait'&&next.players.length<next.limit,'対戦中または満室です。');
      let index=0;
      while(next.players.some(p=>p.index===index))index++;
      who=clear({hash,index});
      next.players.push(who);
      next.players.sort((a,b)=>a.index-b.index);
    }
    // Sensor streams deliberately do not persist every change. A sender
    // generation is committed with the existing join write instead.
    if(r.volatile){
      who.generation=(who.generation||0)+1;
      if(next.status==='play')who.resumedTurn=next.turn;
    }
    const old=this.sockets().find(s=>s.deserializeAttachment().index===who.index);
    if(old) {
      old.serializeAttachment({});
      old.close(4002,'Reconnected');
    }
    ws.serializeAttachment({...ticket,create:false,index:who.index,mark:now,burst:0});
    this.save(next,now);
    this.notify();
    if(next.status==='play') {
      const visible=r.gun?streamFor(next.log,who.index):next.log;
      for(const message of visible)send(ws,message);
      for(const message of this.signals.values())send(ws,message);
    }
  }
  async handle(ws,msg,now) {
    const sender=ws.deserializeAttachment()?.index;
    const current=this.state;
    ensure(current,'部屋が見つかりません。');
    const r=rule(current.game,current.mode);
    if(msg.type==='sync'&&r.concert){
      ensure(Number.isInteger(msg.probe)&&msg.probe>=1&&msg.probe<=3);
      send(ws,{type:'synced',at:now,probe:msg.probe});
      return;
    }
    const next=structuredClone(current);
    const player=next.players.find(p=>p.index===sender);
    ensure(player);
    const host=next.host===sender;
    const waiting=next.status==='wait';
    const playing=next.status==='play';
    const live=playing&&msg.turn===next.turn&&!player.out;
    let quitting=false;
    switch(msg.type){
      case 'stamp':
        ensure(Number.isInteger(msg.stamp)&&msg.stamp>=0&&msg.stamp<6);
        for(const client of this.sockets())send(client,{type:'stamp',index:sender,stamp:msg.stamp});
        return;
      case 'ready':
        ensure(waiting);
        player.ready=!!msg.ready;
        break;
      case 'start':
        ensure(waiting&&host&&next.players.length>=2&&next.players.every(p=>p.ready&&this.has(p.index)),
          '全員が準備完了になるまでお待ちください。');
        ensure(!r.teams||next.players.length===4,'チーム戦は4人で開始できます。');
        ensure(next.players.every((p,i)=>p.index===i),'空席を埋めてから開始してください。');
        next.status='play';
        next.seed=r.fixed??seed();
        // Use a single deadline for all seats. Never derive a score
        // from arrival order or send an opponent's timing during play.
        if(r.concert)next.target=now+5000+schedule(next.seed).length;
        next.turn++;
        next.log=[];
        this.signals.clear();
        next.ranks=null;
        break;
      case 'move': {
        ensure(live&&r.relay&&validMove(r,msg.move));
        ensure(Number.isSafeInteger(msg.seq)&&msg.seq>0&&msg.seq<1e6);
        const packet={type:'move',move:msg.move,index:sender,turn:next.turn,seq:msg.seq};
        if(r.volatile){
          // Non-critical changing sensor data do not create SQLite writes.
          ensure([1,2,3,4].includes(msg.move.n));
          packet.generation=player.generation||1;
          const key=sender+'-'+msg.move.n,latest=this.signals.get(key);
          if(latest?.generation===packet.generation&&latest.seq>=packet.seq)return;
          this.signals.set(key,packet);
        } else {
          if(msg.seq<=player.seq){send(ws,{type:'ack',seq:msg.seq,turn:next.turn});return;}
          ensure(msg.seq===player.seq+1,'再接続して操作を確認してください。');
          // Concurrent edits never carry a confirmation to a new pair.
          // Tell the client which sequence was actually accepted.
          const check=referee(r);
          if(check&&!check(next,sender,msg)){
            send(ws,{type:'retry',turn:next.turn,seq:player.seq});
            return;
          }
          if(r.gun)ensure(checkDuel(next,sender,msg,now),'合図と手順を確認してください。');
          if(r.quiz)ensure(checkQuiz(next,sender,msg),'回答と手番を確認してください。');
          if(r.crystal)ensure(await checkCrystal(next,sender,msg)&&this.state===current,'この手は指せません。盤面と手番を確認してください。');
          next.log=[...next.log,packet].slice(-80);
          player.seq=msg.seq;
          this.save(next,now);
        }
        if(r.gun)relayDuel(this,packet,send);
        else for(const client of this.sockets())send(client,packet);
        return;
      }
      case 'post':
        if(msg.turn===next.turn&&player.score===msg.score&&validScore(r,msg.score)){
          send(ws,this.publicState(sender));
          return;
        }
        ensure(live && player.score===null && validScore(r,msg.score),'この記録は登録できません。');
        if(referee(r))ensure(referee(r)(next,sender,msg),'手順と得点が一致しません。');
        if(r.concert){
          const tap=msg.proof?.tap;
          ensure(next.target&&now>=next.target-400&&
            (tap===null||Number.isFinite(tap)&&tap===quantize(tap)&&tap>=-schedule(next.seed).length&&tap<=1300)&&
            measure(tap).value===msg.score,'ジャンプと結果を確認してください。');
          player.tap=tap;
        }
        if(r.gun)ensure(checkDuel(next,sender,msg,now),'勝敗と得点が一致しません。');
        if(r.quiz)ensure(checkQuiz(next,sender,msg),'回答と得点が一致しません。');
        if(r.crystal)ensure(await checkCrystal(next,sender,msg)&&this.state===current,'盤面と記録が一致しません。');
        player.score=msg.score;
        break;
      case 'again':
        ensure(host&&next.status==='results');
        next.status='wait';
        next.players=next.players.filter(p=>!p.out&&this.has(p.index));
        next.players.forEach(clear);
        next.ranks=null;next.log=[];
        this.signals.clear();
        break;
      case 'host':
        ensure((host||!this.has(next.host))&&next.players.some(p=>p.index===msg.index&&this.has(p.index)&&!p.out));
        next.host=msg.index;
        break;
      case 'leave':
        if(waiting)next.players=next.players.filter(p=>p.index!==sender);
        else player.out=true;
        quitting=true;
        if(!next.players.some(p=>!p.out))return this.close();
        if(host)next.host=(next.players.find(p=>!p.out&&this.has(p.index))||next.players.find(p=>!p.out)).index;
        break;
      case 'remove': {
        const p=next.players.find(p=>p.index===msg.index);
        ensure(host&&p&&p!==player&&!this.has(p.index));
        if(waiting)next.players=next.players.filter(member=>member!==p);
        else p.out=true;
        break;
      }
      case 'close':
        ensure(host);
        return this.close();
      default: throw Error('操作が無効です。');
    }
    if(playing&&shared(r)&&!r.studio&&next.players.some(p=>p.out))return this.close();
    if(playing && next.players.every(p=>p.score!==null||p.out)){
      next.status='results';
      next.ranks=standings(next.players,r);
    }
    if(waiting||next.status==='wait') {
      // Keep positions contiguous after a host moves or a guest leaves.
      const seats=new Map(next.players.map((p,i)=>[p.index,i]));
      next.host=seats.get(next.host);
      next.players.forEach((p,i)=>{p.index=i;});
      for(const client of this.sockets()) {
        const a=client.deserializeAttachment();
        client.serializeAttachment({...a,index:seats.get(a.index)});
      }
    }
    this.save(next,now);
    if(quitting){ws.serializeAttachment({});ws.close(1000,'Left');}
    this.notify();
  }
  disconnected(){
    if(!this.state)return;
    const next=structuredClone(this.state);
    const replacement=next.players.find(p=>!p.out&&this.has(p.index));
    if(replacement&&!this.has(next.host)){
      next.host=replacement.index;
      this.save(next,Date.now());
    }
    this.notify();
  }
  close() {
    for(const s of this.ctx.getWebSockets()){
      s.serializeAttachment({});
      s.close(4001,'Ended');
    }
    this.state=null;
    this.signals.clear();
    this.db.exec('DELETE FROM live');
    this.ctx.storage.deleteAlarm();
  }
}
