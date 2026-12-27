import {whole,levels,clamp,dist} from './mission.js';

// Seat zero owns the walk. Seat one operates the receiver. Only compact
// relative game state crosses the shared room, never identity or images.
const encode=q=>q?Math.round(q.x*10)*1024+Math.round(q.z*10):0;
const point=v=>({x:Math.floor(v/1024)/10,z:(v%1024)/10});
const flags=(flag,bit)=>(flag&bit)!==0;
const zone=(k,max)=>whole(k,0,max);
const inside=v=>zone(v,1106860)&&v%1024<=940;
export const radioInvite=hash=>/^#nr=(\d{6})\.monitor$/.exec(hash)?.[1]||'';
export function transmit(api,run,ack){
  const p=api.player;
  const near=[...api.enemies].sort((a,b)=>dist(a,p)-dist(b,p));
  const mask=Number(run.desk)+2*Number(api.state==='paused')+4*Number(ack)+8*Number(run.assist)+
    16*Number(run.resumed)+32*Number(run.send);
  return {n:1,l:levels.indexOf(run.level),k:run.index,a:encode(p),b:encode(near[0]),c:encode(near[1]),d:encode(near[2]),
    y:Math.round(Math.atan2(Math.sin(api.yaw),Math.cos(api.yaw))*1000),q:run.deskId,m:mask,
    u:clamp(Math.ceil(run.cooldown-api.time),0,18),v:clamp(Math.ceil(run.shutter-api.time),0,5),
    w:Math.min(86400,Math.ceil(api.time)),f:Math.min(9999,run.misses),r:run.notes};
}
export function snapshot(m) {
  if(m?.n!==1||!zone(m.l,2)||!zone(m.k,m.l+3)||![m.a,m.b,m.c,m.d].every(inside)||
    !whole(m.y,-3142,3142)||!zone(m.q,1e7)||!zone(m.m,63)||
    !zone(m.u,18)||!zone(m.v,5)||!zone(m.w,86400)||!zone(m.f,9999)||!zone(m.r,5))return;
  const desk=flags(m.m,1);
  if(desk&&m.k>=m.l+3)return;
  return {level:levels[m.l],index:m.k,done:m.k,...point(m.a),yaw:m.y/1000,
    enemies:[m.b,m.c,m.d].filter(Boolean).map(point),desk,paused:flags(m.m,2),ack:flags(m.m,4),
    assist:flags(m.m,8),resumed:flags(m.m,16),send:flags(m.m,32),id:m.q,
    cool:m.u,hold:m.v,time:m.w,misses:m.f,notes:m.r};
}
export function receipt(m,run){
  if(m?.n!==2||!run?.desk||m.k!==run.index||m.q!==run.deskId||!zone(m.t,2)||
    !whole(m.d,1,7)||!whole(m.r,1,5)||!zone(m.h,1)||!zone(m.f??0,99))return;
  return {tool:m.t,dial:m.d,reading:m.r,assist:!!m.h,misses:m.f||0};
}
export const finished=m=>m?.n===4&&zone(m.score,86400)&&zone(m.k,5)&&zone(m.r,m.k)&&zone(m.end,3)&&
  (m.score===0?m.end===0:m.end>0&&m.k>=3||m.end===0&&m.k===0);

export function link(api){
  let seed=0,role=-1,online=false,ended=false,lastAt=0,result,partnerScore;
  const client={
    active:()=>window.AsobiNext?.roomActive(),
    leave:()=>window.AsobiNext?.closeRoom(),
    move:m=>window.AsobiNext?.move(m),
    post:score=>window.AsobiNext?.post(score),
  };
  let previous='',pending=0;
  const active=()=>!!client?.active()&&role!==-1;
  function sync(now=false) {
    if(!active()||role!==0||ended)return;
    const run=api.run();
    if(!run||run.role!=='explorer')return;
    const t=performance.now();
    const wait=(now?204:548)-(t-lastAt);
    if(wait>0){
      if(now&&!pending)pending=setTimeout(()=>{pending=0;sync(true);},Math.ceil(wait));
      return;
    }
    const m=transmit(api.game,run,api.ack());
    const key=JSON.stringify(m);
    lastAt=t;
    if(!now&&key===previous)return;
    if(client.move(m))previous=key;
  }
  function request(command){
    return !!(active()&&role===1&&client.move({n:3,c:command}));
  }
  function send(sample,d,assist,misses){
    return !!(active()&&role===1&&client.move({n:2,k:sample.index,q:sample.id,t:d.tool,d:d.dial,
      r:d.reading,h:Number(assist),f:Math.min(99,misses)}));
  }
  function finish(score,run,id){
    if(!active()||role!==0||ended)return;
    ended=true;
    result={n:4,score,k:run.index,r:run.notes,end:['','ashes','echo','reply'].indexOf(id)};
    client.move(result);client.post(score);
  }
  function respond(m){
    if(ended||role!==1||!active()||!finished(m))return;
    ended=true;
    api.result(m);
    client.post(m.score);
  }
  function move({index,move:m}) {
    if(index===role||!active()||!m)return;
    if(role===1){
      if(m.n===4){respond(m);return;}
      const frame=snapshot(m);
      if(frame&&!ended)api.read(frame,seed);
      return;
    }
    if(m.n===3&&m.c===0){
      if(ended&&result)client.move(result);else sync(true);
    }else if(!ended&&m.n===3&&m.c===1){
      api.flash();sync(true);
    }else if(!ended&&m.n===2){
      const incoming=receipt(m,api.run());
      if(incoming){api.answer(incoming);sync(true);}
    }
  }
  function reset() {
    clearTimeout(pending);pending=0;
    seed=0;role=-1;online=false;ended=false;lastAt=0;
    result=partnerScore=undefined;previous='';
  }
  function state(msg) {
    if(role<0||msg.status!=='play')return;
    const peer=msg.players.find(p=>p.index!==role);
    online=!!peer?.online;
    api.status(online);
    if(peer?.out){api.detached();return;}
    if(role===0&&online)sync(true);
    if(role===1&&peer?.score!=null&&peer.score!==partnerScore){
      partnerScore=peer.score;
      // A volatile packet may have expired during hibernation. The server
      // still retains the other seat's final tally for the pending round.
      if(!ended)respond({n:4,score:peer.score,k:0,r:0,end:0});
    }
  }
  function start(options){
    reset();seed=options.seed;role=options.index;
    api.start(options);
    if(role===0)sync(true);else request(0);
  }
  async function open(){
    if(!window.AsobiNext?.room)throw Error('通信室の準備中です。');
    await window.AsobiNext.room({
      label:'残響調査　協力室',mode:'monitor',maxPlayers:2,cooperative:true,unit:'秒',
      top:'max(6px, env(safe-area-inset-top))',
      onStart:start,onMove:move,onState:state,
      onReconnect(){if(role===0)sync(true);else request(0);},
      onLeave(){reset();api.detached();},
      onResults(){api.settled();},
    });
  }
  return {open,active,sync,send,finish,
    flash:()=>request(1),leave:()=>client?.leave(),get online(){return online;},
    get linked(){return !!document.querySelector('[data-next-room]');}};
}
