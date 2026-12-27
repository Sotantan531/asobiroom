import {protocol,root} from './common.js';
import {random,rankKey,recall,persist,forget} from './keys.js';

export function channel(game,{change,problem,consume,disconnected}){
  let current=null,live=false,joining=false,ws=null;
  let seq=0,tries=0,retry=null,timer=null,ctl=null;
  let saved=0,away=null,paused=false,persistent=true;
  const invite=(code,watch)=>'#table='+code+(watch?'.watch':'');
  const hash=value=>{
    try{history.replaceState(history.state,'',location.pathname+location.search+value);}catch{}
  };
  function cancel(){
    seq++;clearTimeout(timer);clearTimeout(retry);
    ctl?.abort();ctl=null;
    joining=false;live=false;
    if(ws){try{ws.close();}catch{}ws=null;}
  }
  function clear(reason,drop=true){
    cancel();
    if(current&&drop)forget(current.code);
    if(current&&location.hash.startsWith('#table='))hash('');
    current=null;away=null;
    disconnected(reason);
  }
  function send(packet){
    if(!live||ws?.readyState!==WebSocket.OPEN)return false;
    try{ws.send(JSON.stringify(packet));return true;}catch{return false;}
  }
  function again(){
    if(paused||!current||joining||live)return;
    if(tries>=3||document.hidden){change();return;}
    clearTimeout(retry);
    retry=setTimeout(()=>{
      if(!live&&!joining&&!document.hidden&&current)connect({action:'resume',code:current.code},true);
    },[1300,3800,11500][tries++]);
  }
  async function connect(request,auto=false){
    if(joining||live)return;
    const {action,code}=request;
    const key=current||recall(code);
    if(action==='resume'&&!key){problem('expired');return;}
    const token=action==='resume'?key.token:random();
    const watch=action==='resume'?key.watch:action==='watch';
    const rank=request.ranked&&!watch?rankKey(game):'';
    if(rank===null){problem('storage');return;}
    cancel();
    joining=true;
    const attempt=seq;
    const abort=new AbortController();ctl=abort;
    timer=setTimeout(()=>abort.abort(),14000);
    change();
    try{
      const res=await fetch(root+'ticket',{
        method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json'},signal:abort.signal,
        body:JSON.stringify({game,action,code,token,pin:request.pin||'',rank,
          watchers:request.watchers,capacity:request.capacity,options:request.options})
      });
      const data=await res.json();
      if(seq!==attempt)return;
      clearTimeout(timer);ctl=null;
      if(!res.ok||!data.ticket){
        joining=false;
        if(data.error==='expired'||data.error==='missing'&&action==='resume')forget(code);
        if(auto&&['missing','expired','wrongGame'].includes(data.error))clear('expired',data.error!=='wrongGame');
        else{
          problem(data.error==='missing'&&action==='resume'?'expired':data.error,data.game);
          if(auto)again();
        }
        return;
      }
      const url=new URL(root+data.code,location.origin);
      url.protocol=location.protocol==='https:'?'wss:':'ws:';
      const socket=ws=new WebSocket(url,[protocol,'tt.'+data.ticket]);
      timer=setTimeout(()=>{if(!live)socket.close();},18000);
      socket.onmessage=e=>{
        if(attempt!==seq)return;
        let packet;
        try{packet=JSON.parse(e.data);}catch{return;}
        if(packet.type==='state'&&packet.room?.code===data.code){
          if(!live){
            clearTimeout(timer);
            live=true;joining=false;tries=0;away=null;
            current={token,watch,code:data.code};
            hash(invite(data.code,watch));
            saved=0;
          }
          if(Date.now()-saved>15*60000){
            saved=Date.now();
            persistent=persist(data.code,token,watch);
          }
        }
        if(live)consume(packet);
      };
      socket.onclose=e=>{
        if(attempt!==seq)return;
        clearTimeout(timer);ws=null;joining=false;live=false;
        if(e.code===4000||e.code===4002)return clear(e.code===4000?'ended':'left');
        if(e.code===4001)return clear('moved',false);
        if(!current)return problem('network');
        if(!away)away=Date.now();
        change();
        if(e.code!==4003)again();
      };
      socket.onerror=()=>{};
    }catch{
      if(attempt!==seq)return;
      clearTimeout(timer);joining=false;ctl=null;
      problem('network');if(auto)again();
    }
  }
  function resume(){
    if(current&&!joining&&!live){
      tries=0;
      connect({action:'resume',code:current.code},true);
    }
  }
  addEventListener('pagehide',()=>{paused=true;cancel();});
  addEventListener('pageshow',e=>{if(e.persisted){paused=false;resume();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!paused)resume();});
  addEventListener('online',()=>{if(!paused)resume();});
  return {
    connect,resume,send,cancel,clear,
    get online(){return live;},get busy(){return joining;},get persisted(){return persistent;},
    get away(){return away;},get room(){return current?.code;}
  };
}
