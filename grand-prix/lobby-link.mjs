// The GP owns the only socket. The existing table/relay views receive
// their ordinary calls, without a second join, room key or rating token.
// Rebuilding a frame consumes the accepted journal once, in sequence.
import {choice} from './lobby-games.mjs';

export function relay(initial,net,ui){
  const start=initial.hall.table||initial.hall.arena;
  const {id}=start;
  const spec=choice(initial.hall.selection.key);
  const isBoard=spec.kind==='table';
  const source=new URL(spec.path+'?gpview=1',location.origin);
  if(spec.mode)source.hash='nr='+initial.code+'.'+spec.mode;
  let frame,driver,client,match,seat,bound=false,online=true,closed=false;
  let receipt,turn=0,live=false,acted=0,series=[],paper,final=false,latest=initial;
  let begun=false,waiting=false,restoring=false,notify=false;
  let opener,slow,timeout;
  const valid=()=>!closed&&frame?.isConnected;
  const send=(op,data={})=>!closed&&online&&net.send({type:'contest',op,id,...data});
  function sync(){
    if(!restoring&&send('sync'))restoring=true;
  }
  function unbind(){
    driver=client=opener=undefined;
    live=final=bound=begun=waiting=false;
    acted=0;
    clearTimeout(slow);
    if(frame){
      frame.connectAsobiLobby=undefined;
      frame.remove();
      frame=null;
    }
  }
  function recover(text='表示を復元できません。もう一度読み込んでください。'){
    if(closed)return;
    unbind();
    ui.problem(text);
  }
  function invoke(key,...args){
    try{client?.[key]?.(...args);}
    catch{recover();}
  }
  function boardView(packet){
    if(!driver)return;
    if(packet.replay){
      const {moves,frames}=packet.replay;
      packet={...packet,replay:{moves:moves.slice(),frames:frames.slice()}};
    }
    driver.consume({type:'state',room:match.state,...packet});
  }
  function connection(){
    const element=frame;
    const current=()=>valid()&&element===frame;
    return {
      wire:{
        get online(){return current()&&online&&net.online;},
        get busy(){return current()&&!online;},
        send:({type,seq,q})=>current()&&send(type,{seq,q})
      },
      ui:{
        open:()=>{if(current())ui.open();},
        error:()=>{if(current())recover('盤面を確認できません。再読み込みで棋譜を復元できます。');},
        note:text=>{if(current())ui.note(text);},
        dismiss(){},refresh(){},stamp(){}
      }
    };
  }
  function restoreBoard(){
    if(paper&&paper.moves.length===match.state.match.index)boardView({self:seat.self,replay:paper});
    else sync();
  }
  function keepBoard(){
    if(seat.replay){
      restoring=false;
      paper={moves:seat.replay.moves.slice(),frames:seat.replay.frames.slice()};
    }else if(seat.delta){
      if(!paper||paper.moves.length+1!==match.state.match.index){sync();return;}
      paper.moves.push(seat.delta.q);
      if(seat.delta.frame)paper.frames.push(seat.delta.frame);
    }
    if(!paper||paper.moves.length!==match.state.match.index){sync();return;}
    boardView(seat);
  }

  function acknowledgement(){
    clearTimeout(timeout);
    receipt=null;
  }
  function attempt(command){
    receipt=command;
    clearTimeout(timeout);
    timeout=setTimeout(()=>{
      if(receipt&&online&&!closed){
        ui.note('送信を確認しています。');
        sync();
      }
    },8000);
    return send(command.op,command);
  }
  function endpoint(){
    const element=frame;
    const current=()=>valid()&&element===frame;
    const active=()=>current()&&live&&!final&&match?.status==='play'&&seat.confirmed==null;
    return {
      active,leave:()=>{if(current())ui.open();},
      move(move){
        if(!active()||receipt||!move||typeof move!=='object')return false;
        return attempt({op:'move',turn,seq:seat.seq+1,move});
      },
      post(score,proof){
        if(!active()||receipt||!Number.isSafeInteger(score))return false;
        attempt({op:'post',turn,score,proof});
        return true;
      }
    };
  }
  function state(){
    const {game,mode,status,round,players,slots,ranks}=match;
    const host=latest.members.find(p=>p.id===latest.host);
    const roster=players.map(p=>({...p,score:p.index===seat.index?seat.confirmed??p.score:p.score}));
    return {type:'state',status:status==='loading'?'wait':status,mode,game,players:roster,
      code:latest.code,index:seat.index,limit:players.length,host:slots.indexOf(host?.slot),
      seed:seat.seed,seq:seat.seq,turn:round,ranks,backlog:series.length,resumed:notify};
  }
  function begin(){
    if(!bound||!client||match.ended)return;
    if(!match.players[seat.index]?.ready&&!waiting){
      waiting=send('loaded');
    }
  }
  function play(){
    if(!client||match.players[seat.index]?.out)return;
    begin();
    const msg=state();
    if(msg.status==='wait'){
      if(!begun)invoke('onState',msg);
      begun=true;
      return;
    }
    if(msg.status==='play'&&!live){
      turn=msg.turn;
      live=true;
      invoke('onStart',{index:msg.index,count:msg.players.length,seed:msg.seed,
        turn,confirmed:seat.confirmed,backlog:series.length,
        resumed:notify||msg.seq>0||seat.confirmed!=null});
    }else if(live&&notify&&msg.status==='play')invoke('onReconnect',msg);
    if(!client)return;
    while(live&&acted<series.length)invoke('onMove',series[acted++]);
    if(msg.status==='results'&&!final){
      final=true;
      acknowledgement();
      invoke('onResults',msg);
    }
    invoke('onState',msg);
    notify=false;
  }
  function keepParty(fresh){
    const resumed=restoring||fresh;
    if(seat.index<0||match.players[seat.index]?.out)return;
    if(match.status==='loading'){
      if(fresh)waiting=false;
    }else{
      if(seat.cursor>series.length||!Array.isArray(seat.steps)){sync();return;}
      const log=series.slice(0,seat.cursor).concat(seat.steps);
      if(log.length!==match.steps||log.length<acted){sync();return;}
      series=log;
      restoring=false;
      if(receipt){
        const confirmed=receipt.op==='post'?seat.confirmed!=null:seat.seq>=receipt.seq;
        if(confirmed||match.ended)acknowledgement();
        else if(resumed)attempt(receipt);
      }
    }
    play();
  }

  function frameNavigation(element,child){
    // The regular help, volume, favorite and pause controls are the game's
    // own. A confirmed Home link belongs to the top-level portal. Loading
    // it inside a live game would discard the board and fail frame policy.
    child.addEventListener('click',event=>{
      if(!valid()||frame!==element||!event.isTrusted)return;
      const anchor=event.composedPath().find(node=>node.tagName==='A');
      if(!anchor||anchor.hasAttribute('data-panel')||anchor.target&&anchor.target!=='_self')return;
      if(anchor.origin===location.origin&&['/dev/home-library/','/dev/'].includes(anchor.pathname)){
        event.preventDefault();
        ui.home();
      }
    },true);
  }

  function attach(element,child,role,game,methods){
    if(element!==frame||!valid()||child!==frame.contentWindow||child.parent!==window||
       child.location.origin!==location.origin||child.location.pathname!==source.pathname||
       child.location.search!==source.search||game!==spec.game||
       (isBoard?role!=='table':role!=='arena'||methods.mode!==spec.mode))throw Error('Wrong game');
    if(bound){
      ui.open();
      return;
    }
    bound=true;
    frameNavigation(element,child);
    clearTimeout(slow);
    if(isBoard)driver=methods;
    else{
      client=methods;
      client.setClient(endpoint());
    }
    queueMicrotask(()=>{
      if(!valid()||element!==frame)return;
      try{
        ui.ready();
        if(isBoard)restoreBoard();else play();
      }catch{recover();}
    });
    return isBoard?connection():undefined;
  }

  function mount(){
    if(closed||!isBoard&&seat.index<0)return;
    unbind();
    const element=frame=document.createElement('iframe');
    element.title=spec.title;
    element.referrerPolicy='no-referrer';
    element.allow='fullscreen';
    element.connectAsobiLobby=(...args)=>attach(element,...args);
    element.onload=()=>{
      if(!valid()||frame!==element)return;
      try{
        const page=element.contentWindow.location;
        if(page.pathname!==source.pathname||page.search!==source.search)recover();
      }catch{recover();}
    };
    slow=setTimeout(()=>{
      if(!bound&&frame===element)ui.problem('読み込みが続いています。通信とDEVのログインを確認してください。');
    },15000);
    element.src=source.href;
    ui.mount(element);
  }

  function update(data,fresh){
    latest=data;
    match=data.hall.table||data.hall.arena;
    seat=data.participant;
    if(!match||match.id!==id||!seat||closed)return;
    online=true;
    if(fresh){
      notify=true;
      restoring=false;
    }
    if(isBoard)keepBoard();else keepParty(fresh);
  }
  function close(){
    closed=true;
    unbind();
    acknowledgement();
    paper=latest=seat=match=null;
    series.length=0;
  }
  function lost(){
    online=false;
    driver?.change();
  }
  function declined(msg){
    if(msg.id!==id)return;
    const refused=receipt;
    acknowledgement();
    if(!isBoard&&refused?.op==='move'&&client?.onRetry)invoke('onRetry');
    else if(!isBoard&&refused)recover('送信した記録を確認できません。試合を復元してください。');
    ui.note(msg.text);
  }
  return {mount,update,close,lost,declined,send,get ready(){return bound;}};
}
