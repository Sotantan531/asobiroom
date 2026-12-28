// A turn has at most one unacknowledged command. Keep it in this tab
// alongside its resume token, never with the invitation URL or in a profile.
// On reconnect, the room's durable ledger always wins over local memory.
import {version} from './lobby-games.mjs';
const key='asobiroom.gp.room.session.v1';
const pendingOK=m=>typeof m?.key==='string'&&(
  m.type==='finish'&&(m.score===null||Number.isSafeInteger(m.score))||
  m.type==='stroke'&&Number.isInteger(m.index)&&Array.isArray(m.move)
);
export function channel(view){
  let socket,session,storage=true,current,delivery,onReceipt;
  let resent,retryTimer,slowTimer,retries=0,lag=false;
  try{
    const raw=sessionStorage.getItem(key);
    if(raw!==null){
      const s=JSON.parse(raw);
      if(!/^\d{6}$/.test(s?.code)||typeof s.token!=='string'||s.v>1)throw Error();
      session={code:s.code,token:s.token};
      if(pendingOK(s.pending))delivery=s.pending;
    }
  }catch{storage=false;}

  function remember(value){
    session=value;
    if(!storage)return;
    try{
      if(!value)sessionStorage.removeItem(key);
      else sessionStorage.setItem(key,JSON.stringify({...value,pending:delivery}));
    }catch{storage=false;}
  }
  function status(message){
    view.status(message);
  }
  function reset(clear=false){
    lag=false;
    clearTimeout(slowTimer);
    clearTimeout(retryTimer);
    const previous=socket;
    socket=resent=current=null;
    onReceipt=null;
    previous?.close();
    if(clear){
      delivery=null;
      remember(null);
    }
  }
  function send(m,silent=false){
    if(socket?.readyState!==WebSocket.OPEN||!current){
      if(!silent)status('再接続をお待ちください。');
      return false;
    }
    socket.send(JSON.stringify(m));
    return true;
  }
  function resolve(answer){
    clearTimeout(slowTimer);
    const callback=onReceipt;
    delivery=onReceipt=resent=null;
    lag=false;
    remember(session);
    callback?.(answer);
  }
  function submit(){
    if(!delivery||current?.turn?.key!==delivery.key||current?.turn?.seed===undefined||resent===socket)return;
    if(!send(delivery,true))return;
    resent=socket;
    clearTimeout(slowTimer);
    slowTimer=setTimeout(()=>{
      if(!delivery||!session)return;
      lag=true;status('通信を確認中です。');
      view.slow();
    },7500);
  }
  function enqueue(command,callback){
    if(delivery||!session||!command.key||command.key!==current?.turn?.key)return false;
    delivery=command;
    onReceipt=callback;
    remember(session);
    submit();
    return true;
  }
  function state(m,fresh){
    current=m;
    retries=0;
    if(delivery){
      if(delivery.key!==m.turn?.key||m.turn.seed===undefined){
        onReceipt=null;
        resolve();
      }else if(delivery.type==='stroke'&&m.turn.accepted?.[delivery.index]){
        const settled=m.turn.accepted[delivery.index];
        if(JSON.stringify(settled.move)===JSON.stringify(delivery.move))resolve(settled);
        else{
          onReceipt=null;
          resolve();
          view.abort();
          status('サーバーに保存された記録を復元しました。');
        }
      }else submit();
    }
    view.state(m,fresh);
  }
  function ack(m){
    if(!delivery||delivery.type!=='stroke'||delivery.key!==m.key||
       delivery.index!==m.index||current?.turn?.key!==m.key)return;
    const stroke={move:delivery.move,points:m.points};
    const accepted=current.turn.accepted??=[];
    if(accepted.length===m.index)accepted.push(stroke);
    resolve(stroke);
    view.state(current);
  }
  function connect(code,action){
    if(socket)return;
    clearTimeout(retryTimer);
    const url=new URL('./rooms/'+code,location.href);
    url.protocol=url.protocol==='https:'?'wss:':'ws:';
    const resume=action.type==='resume';
    const ws=socket=new WebSocket(url);
    let ready=false;
    const greeting=setTimeout(()=>{
      if(socket===ws&&!ready)ws.close();
    },12000);
    status(resume?'復帰しています…':'接続しています…');
    ws.onopen=()=>{
      if(socket!==ws)return;
      ws.send(JSON.stringify({...action,protocol:version}));
      action=null;
    };
    ws.onmessage=event=>{
      if(socket!==ws)return;
      const m=JSON.parse(event.data);
      switch(m.type){
        case 'session':
          if(session?.token!==m.token)delivery=onReceipt=null;
          // The creator connected to /new. All later retries must target
          // the assigned number, never create another room.
          code=m.code;
          remember({code,token:m.token});
          history.replaceState(null,'','#'+m.code);
          break;
        case 'state':
          clearTimeout(greeting);
          state(m,!ready);
          ready=true;
          break;
        case 'error':
          if(!ready){
            reset(resume);
            view.lobby(code,m.message);
            return;
          }
          if(delivery&&delivery.type===m.reply&&delivery.key===m.key){
            onReceipt=null;
            resolve();
            view.abort();
            view.state(current);
          }
          status(m.message);
          break;
        case 'declined':view.declined?.(m);break;
        case 'signal':view.signal(m);break;
        case 'action':
          if(m.key===current?.turn?.key)view.action(m);
          break;
        case 'receipt':ack(m);break;
        case 'closed':
          reset(true);
          view.lobby('','ルームは終了しました。');
          break;
      }
    };
    ws.onclose=event=>{
      clearTimeout(greeting);
      if(ws!==socket)return;
      socket=resent=null;
      view.lost?.();
      if(event.code===4001||event.code===1008){
        reset(session?.code===code&&event.code===4001);
        view.lobby(code,event.code===4001?'別のタブで復帰しました。':'少し待ってから再接続してください。');
        return;
      }
      if(event.code===1000&&event.reason==='left'){
        reset(true);
        view.lobby('','退出しました。');
        return;
      }
      if((ready||resume)&&session?.code===code&&retries<4){
        status('接続が切れました。再接続します…');
        retryTimer=setTimeout(()=>connect(code,{type:'resume',token:session.token}),1000*2**retries++);
        return;
      }
      reset();
      view.lobby(code,'接続できませんでした。通信状態を確認してください。');
    };
  }
  function resume(force=false){
    if(!session||socket&&!force)return;
    const previous=socket;
    socket=resent=null;
    previous?.close();
    view.lost?.();
    retries=0;
    lag=false;
    connect(session.code,{type:'resume',token:session.token});
  }
  return {
    get code(){return session?.code;},
    get pending(){return !!delivery;},
    get volatile(){return !storage;},
    get online(){return !!current&&socket?.readyState===WebSocket.OPEN&&!lag;},
    enter(code,action){retries=0;connect(code,action);},
    resume,reset,send,
    commit(key,index,move){
      return new Promise((done,reject)=>{
        if(!enqueue({type:'stroke',key,index,move},done))reject();
      });
    },
    finish(key,score,moves,side,withdraw){
      return enqueue({type:'finish',key,score,moves,side,withdraw});
    }
  };
}
