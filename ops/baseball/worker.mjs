import { DurableObject } from 'cloudflare:workers';
import {roll,validToken,digest} from './rules.mjs';
import {Room,send,expiry,cleanMessage} from './room.mjs';
import {getPair,pair,occupy,sweep} from './pair.mjs';
const error=(status=404)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export default {
  async fetch(req,env){
    const u=new URL(req.url);
    if(req.headers.get('Origin')!=='https://asobiroom.net')return error(403);
    if(u.search||req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return error();
    const path=/^\/rooms\/(pair|new|[1-9]\d{5})$/.exec(u.pathname)?.[1];
    if(!path)return error();
    const target=path==='new'?String(100000+roll()%900000):path;
    const key=target==='pair'?'pair:v1':'room:'+target;
    return env.NEXT_SESSIONS.getByName(key).fetch('https://room.invalid/'+target+(path==='new'?'?create=1':''),{
      headers:{Upgrade:'websocket'}
    });
  }
};

export class BaseballRoom extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.room=null;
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
    pair[1].serializeAttachment({create,code:u.pathname.slice(1),mark:Date.now(),burst:0,stamp:0});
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
        if(msg.game!=='homerun-impact'||msg.mode!=='inning-duel')return ws.close(4003,'Invalid');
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
    const party=this.session();
    if(party.state){
      const until=(party.state?.updated??0)+expiry;
      if(party.state&&until>Date.now()){await this.ctx.storage.setAlarm(until);return;}
      party.close();
      this.room=null;
    }
    for(const ws of this.ctx.getWebSockets())try{ws.close(4001,'Expired')}catch{}
    await this.ctx.storage.deleteAll();
  }
}
