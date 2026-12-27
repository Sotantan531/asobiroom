import { DurableObject } from 'cloudflare:workers';
import {root,protocol,variant,hasGame} from './common.js';
import {draw} from './arbiter.mjs';
import {fresh,reserve,arrive,depart,sweep,action,settle,view,replay,wakeAt} from './state.mjs';
import {guest,exists,lookup,award,prune,nextExpiry} from './ledger.mjs';

const dev='https://asobiroom-dev.aza106302.workers.dev';
const security={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff'};
const json=(obj,status=200)=>Response.json(obj,{status,headers:security});
const reject=(error='bad',status=400)=>json({error},status);
const hex=buf=>Array.from(new Uint8Array(buf),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async key=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
const nonce=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const valid=v=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v);
const room=(env,code)=>env.TABLE_ROOM.getByName('room:'+code);
const ledger=(env,game)=>env.TABLE_ROOM.getByName('rating:'+game);

async function body(req){
  const stream=req.body.getReader(),utf=new TextDecoder('utf-8',{fatal:true});
  let n=0,text='';
  for(;;){
    const {value,done}=await stream.read();
    if(done)break;
    n+=value.length;
    if(n>800){await stream.cancel();return null;}
    text+=utf.decode(value,{stream:true});
  }
  return JSON.parse(text+utf.decode());
}

async function issue(input,env){
  const {action,game,token,pin='',rank='',capacity=2,watchers=false}=input??{};
  if(!['create','join','watch','resume'].includes(action)||
     !valid(token)||!hasGame(game)||typeof pin!=='string'||!/^(?:[0-9]{4,8})?$/.test(pin)||
     rank!==''&&(!valid(rank)||action==='watch')||
     !Number.isInteger(capacity)||capacity<2||capacity>6||typeof watchers!=='boolean')return reject();
  const create=action==='create';
  if(!create&&(typeof input.code!=='string'||!/^\d{6}$/.test(input.code)))return reject();
  const tag=rank?await digest('rank|'+game+'|'+rank):null;
  const rating=tag?await ledger(env,game).rating(tag):null;
  for(let n=0;n<4;n++){
    const code=create?String(100000+draw(900000)):input.code;
    const ticket=nonce();
    const [stamp,key,lock]=await Promise.all([
      digest('ticket|'+code+'|'+ticket),digest('guest|'+code+'|'+token),
      pin?digest('pin|'+code+'|'+pin):null
    ]);
    const reply=await room(env,code).ticket({
      action,game,key,stamp,pin:lock,rank:tag,rating,code,capacity,watchers,options:variant(game,input.options)
    });
    if(create&&reply.error==='collision')continue;
    if(reply.error)return json({error:reply.error,game:reply.game},409);
    return json({code,ticket,until:reply.until});
  }
  return reject('busy',503);
}

export default {
  async fetch(req,env){
    const url=new URL(req.url);
    const local=env.TABLE_LOCAL==='1'&&['127.0.0.1','localhost'].includes(url.hostname);
    if((!local&&url.origin!=='https://table.invalid')||url.search||
      req.headers.get('Origin')!==(local?url.origin:dev))return reject('forbidden',403);
    if(req.method==='POST'&&url.pathname===root+'ticket'&&req.body&&
      req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json'){
      if(+req.headers.get('Content-Length')>800)return reject('size',413);
      let data;
      try{data=await body(req);}catch{return reject();}
      return issue(data,env);
    }
    const code=/^\/dev\/platform\/table\/(\d{6})$/.exec(url.pathname)?.[1];
    if(!code||req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return reject('missing',404);
    const parts=(req.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(v=>v.trim());
    if(parts.length!==2||parts[0]!==protocol||!/^tt\.[0-9a-f]{32}$/.test(parts[1]))return reject('ticket',403);
    const stamp=await digest('ticket|'+code+'|'+parts[1].slice(3));
    return room(env,code).fetch('https://room.invalid/enter',{headers:{Upgrade:'websocket','X-Ticket':stamp}});
  }
};

const safeSend=(ws,packet)=>{try{ws.send(JSON.stringify(packet));}catch{}};
const close=(ws,code,msg)=>{try{ws.close(code,msg);}catch{}};
function sendState(ws,self,room,extra){
  safeSend(ws,{type:'state',self,room,...extra});
}

export class TableRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.live=undefined;
  }

  // Ranking RPC accepts a trusted arbiter result only. The private Worker
  // never forwards an outcome supplied in a user's request.
  rating(tag){return lookup(this.ctx.storage.sql,tag,Date.now())||guest();}
  async record(payload){
    const store=this.ctx.storage;
    const reply=store.transactionSync(()=>award(store.sql,payload,Date.now()));
    if(await store.getAlarm()===null){
      const due=nextExpiry(store.sql);
      if(Number.isFinite(due))await store.setAlarm(due);
    }
    return reply;
  }
  #read(){
    if(this.live!==undefined)return this.live;
    const sql=this.ctx.storage.sql;
    if(!exists(sql,'live'))return this.live=null;
    const data=sql.exec('SELECT body FROM live WHERE id=1').toArray()[0];
    return this.live=data?JSON.parse(data.body):null;
  }
  #sendAll(s,extra={}){
    const room=view(s,Date.now());
    for(const ws of this.ctx.getWebSockets()){
      const key=ws.deserializeAttachment();
      const m=s.members.find(p=>p.conn===key?.conn&&p.id===key?.id);
      if(m)sendState(ws,m.id,room,m.here?extra:{});
    }
  }
  #persist(s){
    const storage=this.ctx.storage;
    if(s.closed){
      for(const ws of this.ctx.getWebSockets())close(ws,4000,'Ended');
      this.live=null;
      return storage.deleteAll();
    }
    const now=Date.now();
    const pending=s.pending&&s.pending.due<=now?s.pending:null;
    if(pending){pending.attempt++;pending.due=now+30000;}
    const at=wakeAt(s);
    const schedule=!s.wake||s.wake<=now||at<s.wake;
    if(schedule)s.wake=at;
    try{
      storage.sql.exec('INSERT INTO live(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',JSON.stringify(s));
    }catch(e){
      this.live=undefined;
      throw e;
    }
    if(pending)this.ctx.waitUntil(this.#deliver(s,pending));
    if(schedule)return storage.setAlarm(at);
  }
  async #deliver(s,pending){
    let result;
    try{result=await ledger(this.env,pending.game).record(pending);}
    catch{
      if(pending.attempt<3)return;
      result={status:'unavailable'};
    }
    if(this.live!==s||s.closed||!settle(s,pending.id,result))return;
    const done=this.#persist(s);
    this.#sendAll(s);
    await done;
  }
  async ticket(payload){
    let s=this.#read();
    const now=Date.now();
    let changed=sweep(s,now);
    if(s?.closed){
      await this.#persist(s);
      return {error:payload.action==='create'?'collision':'missing'};
    }
    if(payload.action==='create'){
      if(s)return {error:'collision'};
      this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS live (id INTEGER PRIMARY KEY,body TEXT NOT NULL)');
      s=this.live=fresh(payload,now);
      changed=true;
    }
    const result=reserve(s,payload,now);
    if(changed||result.changed){
      const saved=this.#persist(s);
      if(changed&&s.members.length)this.#sendAll(s);
      await saved;
    }
    return result;
  }
  async fetch(req){
    if(req.headers.get('Upgrade')!=='websocket'||new URL(req.url).pathname!=='/enter')return reject('missing',404);
    const now=Date.now(),s=this.#read(),changed=sweep(s,now);
    const conn=nonce();
    const result=arrive(s,req.headers.get('X-Ticket'),now,conn);
    if(result.error){
      if(changed||result.changed)await this.#persist(s);
      return reject('ticket',403);
    }
    const {id,old}=result;
    if(old)for(const ws of this.ctx.getWebSockets())if(ws.deserializeAttachment()?.conn===old)close(ws,4001,'Resumed');
    const pair=new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({id,conn,since:now,count:0,chat:0,sync:0});
    const saved=this.#persist(s);
    const room=view(s,now);
    for(const ws of this.ctx.getWebSockets()){
      const k=ws.deserializeAttachment();
      if(!s.members.some(p=>p.id===k?.id&&p.conn===k?.conn))continue;
      sendState(ws,k.id,room,k.conn===conn?{replay:replay(s)}:{});
    }
    await saved;
    return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':protocol}});
  }
  async webSocketMessage(ws,raw){
    const k=ws.deserializeAttachment(),now=Date.now();
    if(!k||typeof raw!=='string'||raw.length>420)return close(ws,4003,'Invalid');
    if(now-k.since>5000){k.since=now;k.count=0;}
    if(++k.count>32)return close(ws,4003,'Too frequent');
    ws.serializeAttachment(k);
    let cmd;
    try{cmd=JSON.parse(raw);}catch{return close(ws,4003,'Invalid');}
    if(!cmd||typeof cmd.type!=='string')return close(ws,4003,'Invalid');
    if(cmd.type==='chat'||cmd.type==='sync'){
      const limit=cmd.type==='chat'?2500:1200;
      if(now-k[cmd.type]<limit)return safeSend(ws,{type:'error',error:'slow'});
      k[cmd.type]=now;
      ws.serializeAttachment(k);
    }
    const s=this.#read(),changed=sweep(s,now);
    const member=s?.members.find(p=>p.id===k.id&&p.conn===k.conn);
    if(!member||s.closed){
      if(changed)await this.#persist(s);
      return close(ws,4000,'Ended');
    }
    const result=action(s,member,cmd,now);
    if(changed||result.changed){
      const saved=this.#persist(s);
      if(!s.closed)this.#sendAll(s,result.begin?{replay:replay(s)}:result.delta?{delta:result.delta}:{});
      if(result.left)close(ws,4002,'Left');
      await saved;
    }
    if(result.error)safeSend(ws,{type:'error',error:result.error});
    if(result.sync)sendState(ws,k.id,view(s,now),member.here?{replay:replay(s)}:{});
    if(result.chat)for(const socket of this.ctx.getWebSockets())safeSend(socket,{type:'chat',...result.chat});
  }
  async webSocketClose(ws,code,reason,clean){
    // Acknowledge promptly even on runtimes supporting half-open sockets.
    close(ws,code===1000||code>=3000&&code<5000?code:1000,'');
    const k=ws.deserializeAttachment(),s=this.#read();
    if(!k||!depart(s,k.id,k.conn,Date.now()))return;
    const saved=this.#persist(s);
    this.#sendAll(s);
    await saved;
  }
  async webSocketError(ws){
    await this.webSocketClose(ws);
    close(ws,1011,'Connection');
  }
  async alarm(){
    const s=this.#read(),now=Date.now();
    if(!s){
      const storage=this.ctx.storage;
      const next=storage.transactionSync(()=>prune(storage.sql,now));
      if(Number.isFinite(next))await storage.setAlarm(Math.max(now+10000,next));
      else await storage.deleteAll();
      return;
    }
    s.wake=0;
    const changed=sweep(s,now);
    if(changed||s.pending&&s.pending.due<=now){
      const saved=this.#persist(s);
      if(!s.closed)this.#sendAll(s);
      await saved;
    }else{
      s.wake=wakeAt(s);
      await this.ctx.storage.setAlarm(s.wake);
    }
  }
}
