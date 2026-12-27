import {arc,heading,label,route,gap} from './corridor.js';
import {sweep,order,checkpoint,keep,resume,recover,progress,finalMessage,verdict,decode,tile} from './pump-radio.js';
import {terminal} from './pump-terminal.js';

const epoch=()=>1+crypto.getRandomValues(new Uint32Array(1))[0]%999999998;
const transport=window.AsobiNext;
const send=m=>transport.move(m);
const now=()=>performance.now();

function host(seed,mode,resumed,start) {
  const loaded=resumed?resume(seed):null;
  const id=epoch();
  let sim,ui,tip,arrow,node,status,online=false;
  let latest='',guide,ending,delayed=0,last=-Infinity,heartbeat=-Infinity,lastSave=-Infinity,stage=-1,dead=false;
  let prev=true,wasOnline=true;
  function save(force=false) {
    if(!sim||dead)return;
    const g=sim.g;
    const t=progress(g);
    if(force||t!==stage||g.tick>=lastSave+600){
      stage=t;lastSave=g.tick;
      keep(checkpoint(seed,g));
    }
  }
  function instruction(){
    const g=sim.g;
    if(!guide||guide.until<g.time||gap(guide.point,g.player)<1.26){
      guide=null;tip.hidden=true;return;
    }
    const here=tile(g.player);
    if(guide.here!==here){
      const path=route(g.player,guide.point);
      guide.here=here;
      guide.next=path[Math.min(1,path.length-1)]||guide.point;
    }
    const angle=arc(heading(g.player,guide.next),g.player.yaw);
    arrow.style.transform='rotate('+angle.toFixed(2)+'rad)';
    tip.hidden=false;
  }
  function sweepState(force=false){
    if(!sim||dead||!transport.roomActive()||ending)return;
    const g=sim.g,live=ui.live();
    if(prev!==live){prev=live;force=true;}
    const t=now(),wait=(force?196:575)-(t-last);
    if(wait>0){
      if(force&&!delayed)delayed=setTimeout(()=>{delayed=0;sweepState(true);},Math.ceil(wait));
      return;
    }
    save();
    const packet=sweep(g,id,live,guide);
    const body=JSON.stringify({...packet,t:0});
    last=t;
    if(!force&&latest===body&&t-heartbeat<2600)return;
    if(send(packet)){latest=body;heartbeat=t;}
  }
  function showStatus(){
    if(!ui||dead)return;
    status.textContent=!online?'２Ｐが切断中':sim.g.resumed?'復帰・参考記録':'２Ｐと接続中';
    status.classList.toggle('waiting',!online);
    if(wasOnline!==online){
      ui.tell(online?'監視盤と再接続':'監視盤の接続が切れました。地図から１台に変更できます',!online);
      wasOnline=online;
    }
  }
  function attach(simulation,control,container){
    sim=simulation;ui=control;
    const g=sim.g;
    if(loaded&&!loaded.done)recover(g,loaded);
    g.resumed=!!resumed;
    const relay=document.createElement('div');
    relay.className='field-relay';
    relay.innerHTML='<div class="seat01" data-seat-01></div><span data-connected></span>'+
      '<span data-way hidden><i>↑</i><b></b></span>';
    container.append(relay);
    tip=relay.querySelector('[data-way]');arrow=tip.querySelector('i');node=tip.querySelector('b');
    status=relay.querySelector('[data-connected]');
    showStatus();
    if(loaded?.done){
      ending=loaded.done;
      send(ending);transport.post(ending.score);
      ui.recap(verdict(ending));
      return false;
    }
    return true;
  }
  function finish(){
    if(ending||dead)return;
    ending=finalMessage(sim.g);save(true);
    if(transport.roomActive()){
      send(ending);
      transport.post(ending.score);
    }
  }
  function read(m){
    if(dead||!sim)return;
    if(m?.n===3&&m.r===0){
      if(ending)send(ending);else sweepState(true);
      return;
    }
    if(ending)return;
    const action=order(m,sim.g,id);
    if(!action)return;
    const [type,i]=action;
    if(type==='guide'){
      const point=decode(i);
      guide={id:i,point,until:sim.g.time+12};
      node.textContent='案内 '+label(point);instruction();
    }else if(ui.live())sim.operator(type,i);
    sweepState(true);
  }
  function disconnect(){
    if(dead)return;
    if(sim&&!ending){
      sim.g.linked=false;sim.g.resumed=true;
      ui.local();
    }
    close();
  }
  function close(){dead=true;clearTimeout(delayed);}
  const field={seed,mode:loaded?.mode||mode,attach,read,close,finish,disconnect,
    save:()=>save(true),
    refresh(force=false){if(!dead&&sim){instruction();sweepState(force);}},
    status(value){online=value;showStatus();},
    resend(){if(ending)send(ending);else sweepState(true);},
  };
  start(field);
  return field;
}

export function communications(root,prefs,config) {
  let index=-1,seat=null,busy=false,settled=false,joining=false;
  const close=()=>{
    seat?.close();seat=null;index=-1;settled=false;
  };
  function quit(){
    if(!joining&&!seat)return;
    busy=true;
    try{close();transport.closeRoom();}
    finally{busy=false;joining=false;}
  }
  function open(){
    joining=true;
    return transport.room({mode:'monitor',label:'地下揚水棟　協力室',cooperative:true,
      maxPlayers:2,unit:'秒',mount:()=>root.querySelector('[data-seat-01]'),
      onStart(session) {
        close();index=session.index;
        if(index===0){
          seat=host(session.seed,config.mode(),session.resumed,config.begin);
        }else{
          config.clear();
          seat=terminal(root,session.seed,prefs,{send,open,quit:config.home});
          send({n:3,r:0});
        }
      },
      onState(msg){
        if(msg.status!=='play'||!seat)return;
        const partner=msg.players.find(p=>p.index!==index);
        if(partner?.out&&!settled){abandon();return;}
        seat.status(!!partner?.online);
        if(index===1&&partner?.score!=null&&!settled){
          // A completed explorer's score survives volatile sensor eviction.
          // No collection entry is inferred from seconds alone.
          resolve({score:partner.score});
        }
      },
      onMove({index:sender,move:m}){
        if(!seat||index===sender)return;
        if(index===1&&m.n===4)resolve(verdict(m));
        else if(!settled)seat.read(m);
      },
      onReconnect(){if(index===0)seat?.resend();else if(index===1)send({n:3,r:0});},
      onLeave(){
        joining=false;
        if(!busy)abandon();
      },
      onResults(){settled=true;},
    });
  }
  function resolve(data){
    if(!data||settled||index!==1)return;
    settled=true;
    seat.end(data);transport.post(data.score);
  }
  function abandon(){
    const guest=index===1;
    seat?.disconnect?.();
    quit();
    if(guest)config.home();
  }
  return {open,quit,save:()=>seat?.save?.()};
}
