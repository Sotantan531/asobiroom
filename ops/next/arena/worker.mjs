import { DurableObject } from 'cloudflare:workers';
import {rule,roll,month,validScore,validToken,digest} from './rules.mjs';
import {Room,send,expiry,cleanMessage} from './room.mjs';
import {verifyExpress} from '../gunman/line.js';
import {railMonthly} from '../five-bomber/judge.mjs';
import {month as paradeMonth,verify as parade} from '../medal-pusher/signals.js';
import {month as moldMonth,verify as moldScore} from '../steel-ball/gauge.js';
import {monthly as gymMonthly} from '../gymkhana/physics.js';
import {clockMonthly} from './croon.mjs';
import {monthlySky} from './sky.mjs';
import {checkLedger} from '../otoshidama-gacha/parcel.js';
import {proofValid} from '../new-year-jump/solstice.js';
import {verifySport} from '../sport/check.mjs';
import {verifyMonthly} from '../quiz/match.js';
import {getPair,pair,occupy,sweep} from './pair.mjs';
import {board} from './league.mjs';
const origin='https://asobiroom-dev.aza106302.workers.dev';
const security={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff'};
const error=(status=404)=>new Response(null,{status,headers:security});
export default {
  async fetch(req,env) {
    const u=new URL(req.url);
    const local=env.ARENA_LOCAL==='1'&&['127.0.0.1','localhost'].includes(u.hostname);
    const sender=req.headers.get('Origin');
    const chapel=!local&&sender==='https://asobiroom-test.aza106302.workers.dev';
    if((!local&&u.origin!=='https://next-arena.invalid')||u.search||
        (!chapel&&sender!==(local?u.origin:origin)))return error(403);
    const path=u.pathname;
    if(!chapel&&path==='/dev/platform/next/rooms/pair'&&req.method==='GET'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      return env.NEXT_SESSIONS.getByName('pair:v1').fetch('https://room.invalid/pair',{headers:{Upgrade:'websocket'}});
    }
    const ws=/^\/dev\/platform\/next\/rooms\/(new|\d{6})$/.exec(path);
    if(ws && req.method==='GET' && req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      const fresh=ws[1]==='new';
      const code=fresh?String(100000+roll()%900000):ws[1];
      // A distinct room namespace keeps the independent test origin's
      // players and invites separate from the multi-game DEV lobby.
      const key=(chapel?'chapel:':'room:')+code;
      const dst=new URL('https://room.invalid/'+code);
      if(fresh)dst.searchParams.set('create','1');
      if(chapel)dst.searchParams.set('chapel','1');
      return env.NEXT_SESSIONS.getByName(key).fetch(dst.href,{headers:{Upgrade:'websocket'}});
    }
    if(chapel)return error(403);
    if(req.method!=='POST'||path!=='/dev/platform/next/league'||
       req.headers.get('Content-Type')!=='application/json'||!req.body)return error();
    if(+req.headers.get('Content-Length')>800)return error(413);
    let entry;
    try {
      const reader = req.body.getReader(), stream = new TextDecoder();
      let raw='',bytes=0;
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        bytes+=value.length;
        if(bytes>800){await reader.cancel();return error(413);}
        raw+=stream.decode(value,{stream:true});
      }
      entry=JSON.parse(raw+stream.decode());
    } catch {return error(400);}
    const {game,mode,token,score,action,last}=entry||{};
    const r=rule(game,mode);
    if(!r?.league || !['view','submit','withdraw'].includes(action) ||
       !validToken(token) || (action==='submit' && (last||!validScore(r,score))))return error(422);
    const now=Date.now(),{key:period,expires}=month(now,last===true);
    if(r.medal&&action==='submit'&&!parade(mode,paradeMonth(now),entry.proof,score))return error(422);
    if(r.steel&&action==='submit'&&!moldScore(mode,moldMonth(now),entry.proof,score))return error(422);
    if(r.rail&&action==='submit'&&!railMonthly(entry.proof,score,now))return error(422);
    if(r.sky&&action==='submit'&&!monthlySky(entry.proof,score,now))return error(422);
    if(r.parcel&&action==='submit'&&!checkLedger(period,entry.proof,score))return error(422);
    if(r.solstice&&action==='submit'&&!proofValid(entry.proof,score,now))return error(422);
    if(r.sport&&action==='submit'&&!verifySport(game,mode,entry.proof,score))return error(422);
    if(r.express&&action==='submit'&&!verifyExpress(period,entry.proof,score))return error(422);
    if(r.quiz&&action==='submit'&&!verifyMonthly(game,period,entry.proof,score))return error(422);
    const id='league:'+game+'/'+mode+'/'+period;
    const hash=await digest(token+'|'+id);
    const input={game,mode,hash,score,action,period,expires,now};
    if((r.croon||r.gym)&&action==='submit')input.proof=entry.proof;
    const result=await env.NEXT_SESSIONS.getByName(id).league(input);
    if(result?.invalid)return error(422);
    return Response.json(result,{headers:security});
  }
};

export class NextArena extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.room=null;
  }
  async league(input) {
    // Replay at most six shots or 18 seconds of steering at the relevant
    // Durable Object before storage access. Discard the command list.
    if(['gymkhana','croon'].includes(input.game)&&input.action==='submit'){
      const check=input.game==='gymkhana'?gymMonthly:clockMonthly;
      if(!check(input.proof,input.score,input.now))return {invalid:true};
      delete input.proof;
    }
    const storage=this.ctx.storage;
    if(await storage.getAlarm()===null)await storage.setAlarm(input.expires);
    return storage.transactionSync(()=>board(storage.sql,input));
  }
  session(){
    if(!this.room)this.room=new Room(this.ctx);
    return this.room;
  }
  reserve(code,game,mode){return occupy(this,code,game,mode);}
  async fetch(req){
    const u=new URL(req.url);
    if(u.pathname==='/pair'&&req.headers.get('Upgrade')==='websocket')return getPair(this.ctx);
    if(!/^\/\d{6}$/.test(u.pathname)||req.headers.get('Upgrade')!=='websocket')return error();
    const create=u.searchParams.has('create');
    if((!this.session().state&&!create)||(this.session().state&&create))return error(404);
    if(this.ctx.getWebSockets().length>=12)return error(429);
    if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+45_000);
    const pair=new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({create,chapel:u.searchParams.has('chapel'),code:u.pathname.slice(1),mark:Date.now(),burst:0,stamp:0});
    return new Response(null,{status:101,webSocket:pair[0]});
  }
  async webSocketMessage(ws,raw){
    const now=Date.now(), info=ws.deserializeAttachment();
    if(info?.queue)return pair(this.ctx,this.env,ws,info,raw,now);
    if(!info?.code||typeof raw!=='string'||raw.length>760)return ws.close(4003,'Invalid');
    try{
      if(now-info.mark>4000){info.mark=now;info.burst=0;}
      if(++info.burst>30)return ws.close(4003,'Rate limit');
      ws.serializeAttachment(info);
      const msg=JSON.parse(raw);
      if(!Number.isInteger(info.index)){
        if(info.busy||msg?.type!=='enter'||!validToken(msg.token)||typeof msg.pin!=='string'||!/^(\d{4,8})?$/.test(msg.pin))
          return ws.close(4003,'Invalid');
        if(info.chapel&&(msg.game!=='sector-11'||msg.mode!=='monitor'))return ws.close(4003,'Invalid');
        ws.serializeAttachment({...info,busy:true});
        const [hash,pin]=await Promise.all([digest(info.code+'|seat|'+msg.token),
          msg.pin?digest(info.code+'|pin|'+msg.pin):null]);
        if(ws.readyState===1)this.session().join(ws,{...msg}, {hash,pin},now);
        return;
      }
      if(msg.type==='stamp') {
        if(now-info.stamp<1300)return;
        info.stamp=now;
        ws.serializeAttachment(info);
      }
      await this.session().handle(ws,msg,now);
    }catch(e){
      send(ws,{type:'error',text:cleanMessage(e)});
      if(!Number.isInteger(info.index))ws.close(4003,'Unable to join');
    }
  }
  webSocketClose(ws,code,reason,wasClean){
    const info=ws.deserializeAttachment();
    ws.serializeAttachment({});
    if(Number.isInteger(info?.index))this.session().disconnected();
  }
  webSocketError(ws){
    try{ws.close(1011,'Retry');}catch{}
    this.webSocketClose(ws);
  }
  async alarm(){
    if(await sweep(this.ctx))return;
    const hasRoom=this.ctx.storage.sql.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='live'").toArray().length;
    if(hasRoom){
      const party=this.session();
      const until=(party.state?.updated??0)+expiry;
      if(party.state&&until>Date.now()){await this.ctx.storage.setAlarm(until);return;}
      party.close();
      this.room=null;
    }
    await this.ctx.storage.deleteAll();
  }
}
