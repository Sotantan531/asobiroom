import {player,side} from './common.js';
import {firstResult} from './keys.js';
import {channel} from './wire.js';
import {lobby} from './ui.js';

export function session(game,driver,invite){
  let room=null,self=-1,offset=0,trace=null,presented=null,seen=0,ended=false;
  let sent=false,drawing=false,refresh=false,paused=false,epoch=0,sentTimer=0;
  const wire=channel(game,{change,problem,consume,disconnected});
  const ui=lobby({game,context,invite,wire,send});
  const now=()=>performance.now()+offset;
  const active=()=>room?.match?.win===null;
  const me=()=>room?.members.find(m=>m.id===self);
  const member=id=>room?.members.find(m=>m.id===id);
  const same=()=>room?.game===game&&me()?.here;
  function canAct(){
    if(!same()||!active()||!wire.online||sent||drawing||paused||document.hidden)return false;
    const m=room.match;
    return presented===m.id&&seen===m.index&&m.seats[m.turn-1]===self&&
      m.seats.every(id=>member(id)?.here&&member(id).away===null)&&
      (!m.deadline||now()<m.deadline);
  }
  function context(){
    if(!room)return null;
    const match=room.match,seat=side(match,self);
    const name=i=>match?.seats?.[i-1]===self?'あなた':player(match?.seats?.[i-1]);
    const waiting=match?.seats.some(id=>member(id)?.away!=null);
    const message=!wire.online?'接続が切れました。対局室から復帰できます。':
      sent?(game==='balance-tower'?'サーバーで崩れ方を確認中…':'着手を送信中…'):
      waiting?'相手の接続を待っています':
      !seat&&match?name(match.turn)+'の番・観戦中':
      match&&match.turn!==seat?name(match.turn)+'の番です':'';
    return {room,self,me:me(),match,seat,name,now,message,active:active(),online:wire.online,attached:same()};
  }

  function problem(error,gameId){ui.error(error,gameId);}
  function change(){
    ui.refresh();
    if(room&&same()&&!drawing)driver.update(context());
    if(room&&!wire.online&&!wire.busy)ui.open('lobby');
  }
  function disconnected(reason){
    epoch++;resetRequest();
    room=trace=presented=null;self=-1;seen=0;ended=refresh=paused=false;
    driver.exit();
    ui.dismiss();
    if(!['left','cancel'].includes(reason))ui.error(reason);
  }
  function resetRequest(){
    clearTimeout(sentTimer);
    sent=false;
  }
  function send(type,fields={}){
    if(!room)return false;
    if(!wire.send({epoch:room.epoch,id:room.match?.id,seq:room.match?.index,type,...fields})){
      ui.open('lobby');
      ui.error('network');
      return false;
    }
    return true;
  }
  function submit(q){
    if(!canAct()||!send('move',{q}))return false;
    sent=true;
    sentTimer=setTimeout(()=>{
      if(sent&&wire.online){resetRequest();paused=true;send('sync');}
    },game==='balance-tower'?24000:10000);
    driver.update(context());
    return true;
  }

  function consume(packet){
    if(packet.type==='chat'){ui.stamp(packet.from,packet.id);return;}
    if(packet.type==='error'){
      resetRequest();
      if(packet.error==='stale'){paused=true;send('sync');}
      problem(packet.error);
      if(same()&&!drawing)driver.update(context());
      return;
    }
    if(packet.type!=='state')return;
    const old=room?.match,first=!room;
    room=packet.room;self=packet.self;
    offset=room.now-performance.now();
    const match=room.match;
    if(!same()){
      epoch++;resetRequest();
      ui.open('transfer');return;
    }
    if(!match){
      trace=presented=null;
      if(first)ui.open('lobby');else ui.refresh();
      return;
    }
    if(packet.replay){
      const {moves,frames}=packet.replay;
      if(!Array.isArray(moves)||moves.length!==match.index)return ui.error('sync');
      trace={id:match.id,moves,frames};
      resetRequest();paused=false;
      if(!(ended&&presented===match.id&&seen===match.index))refresh=true;
    }else if(packet.delta){
      if(trace?.id!==match.id||trace.moves.length+1!==match.index){
        paused=true;send('sync');return;
      }
      trace.moves.push(packet.delta.q);
      if(packet.delta.frame)trace.frames.push(packet.delta.frame);
      resetRequest();
    }
    if(!trace||trace.id!==match.id){paused=true;send('sync');return;}
    if(!old||old.id!==match.id){
      epoch++;
      ended=false;refresh=true;
      ui.dismiss();
    }
    if(old&&old.offer!==match.offer&&match.offer&&side(match,self)===3-match.offer)
      ui.note('相手から引き分けの提案。対局室で返事できます。');
    ui.refresh();
    if(!drawing&&!paused)pump();
  }

  // Hold only the confirmed move transcript. A slow or background client
  // rebuilds directly from the last valid state rather than queueing animations.
  async function pump(){
    if(drawing||paused||!same()||!room.match)return;
    const token=epoch;
    drawing=true;
    try{
      while(token===epoch&&same()&&room.match&&!paused){
        const ctx=context(),m=ctx.match,index=m.index;
        if(refresh||presented!==m.id||seen>index||seen+1<index||seen!==index&&document.hidden){
          const fresh=presented!==m.id;
          refresh=false;presented=m.id;seen=index;
          const batch={moves:trace.moves.slice(),frames:trace.frames.slice()};
          await driver.sync(ctx,batch,fresh);
          continue;
        }
        if(seen<index){
          const q=trace.moves[seen],frame=trace.frames[seen];
          seen++;
          let timeout;
          const done=await Promise.race([
            Promise.resolve(driver.play(ctx,{q,frame})).then(()=>true),
            new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),game==='balance-tower'?18000:6500);})
          ]).finally(()=>clearTimeout(timeout));
          if(!done)refresh=true;
          continue;
        }
        if(!ended&&m.win!==null){
          ended=true;resetRequest();
          const save=!!ctx.seat&&firstResult(m.id);
          await driver.finish(ctx,save);
          continue;
        }
        break;
      }
    }catch{
      if(token===epoch){
        paused=true;refresh=true;
        ui.open('lobby');ui.error('sync');
      }
    }finally{
      drawing=false;
      if(token!==epoch){if(same())pump();}
      else if(same())driver.update(context());
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&room&&!drawing&&same())driver.update(context());
  });
  return {
    context,submit,canAct,attached:()=>!!room,
    open:view=>ui.open(view==='lobby'&&room&&!same()?'transfer':view)
  };
}
