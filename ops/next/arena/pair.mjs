import {rule,roll,digest} from './rules.mjs';
import {send} from './room.mjs';

// Only a short-lived socket waits in the queue. No names, history, free
// text, IP addresses, cookies, or profile identifiers are carried across.
const expiry=30_000;
const fresh=()=>crypto.randomUUID().replaceAll('-','');
export async function occupy(doInstance,code,game,mode){
  const r=rule(game,mode);
  if(!r?.random||r.players!==2||!/^\d{6}$/.test(code))return null;
  const room=doInstance.session();
  if(room.state||doInstance.ctx.getWebSockets().length)return null;
  const seats=[fresh(),fresh()];
  const players=await Promise.all(seats.map(async(token,index)=>({
    hash:await digest(code+'|seat|'+token),index,ready:false,seq:0,score:null,out:false
  })));
  const secret=await digest(code+'|pin|'+fresh());
  if(room.state||doInstance.ctx.getWebSockets().length)return null;
  room.save({game,mode,code,limit:2,pin:secret,players,host:0,turn:0,status:'wait',log:[]},Date.now());
  await doInstance.ctx.storage.setAlarm(Date.now()+45_000);
  return seats;
}
export async function getPair(ctx){
  if(ctx.getWebSockets().length>96)return new Response(null,{status:429});
  if(await ctx.storage.getAlarm()===null)await ctx.storage.setAlarm(Date.now()+expiry);
  const pair=new WebSocketPair();
  ctx.acceptWebSocket(pair[1]);
  pair[1].serializeAttachment({queue:true,at:Date.now()});
  return new Response(null,{status:101,webSocket:pair[0]});
}
export async function pair(ctx,env,ws,info,raw,now){
  if(info.busy||info.mode||typeof raw!=='string'||raw.length>180||now-info.at>expiry)
    return ws.close(4003,'Expired');
  let game,mode;
  try{({game,mode}=JSON.parse(raw));}catch{}
  if(!rule(game,mode)?.random)return ws.close(4003,'Invalid');
  const other=ctx.getWebSockets().find(w=>{
    const o=w.deserializeAttachment();
    return w!==ws&&w.readyState===1&&o?.queue&&!o.busy&&o.game===game&&o.mode===mode&&now-o.at<expiry;
  });
  if(!other){ws.serializeAttachment({...info,game,mode});return;}
  const peers=[other,ws];
  for(const w of peers)w.serializeAttachment({...w.deserializeAttachment(),busy:true});
  try{
    for(let n=0;n<4;n++){
      const code=String(100000+roll()%900000);
      const seats=await env.NEXT_SESSIONS.getByName('room:'+code).reserve(code,game,mode);
      if(!seats)continue;
      if(!peers.every(w=>w.readyState===1))break;
      peers.forEach((w,i)=>send(w,{code,seat:seats[i]}));
      return;
    }
  }finally{
    for(const w of peers)try{w.close(1000,'Done');}catch{}
  }
}
export async function sweep(ctx){
  let next=Infinity;
  const now=Date.now();
  for(const ws of ctx.getWebSockets()){
    const o=ws.deserializeAttachment();
    if(!o?.queue)continue;
    if(o.at+expiry<=now){try{ws.close(4000,'Timeout');}catch{}}
    else next=Math.min(next,o.at+expiry);
  }
  if(Number.isFinite(next)){
    await ctx.storage.setAlarm(next);
    return true;
  }
  return false;
}
