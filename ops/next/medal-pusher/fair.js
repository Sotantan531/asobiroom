import {$,put,reveal,room,clock} from '../../labs/arcade/hall.js';
import {Park,key} from './keeps.js';
import {gallery} from './gallery.js';
import {film} from './film.js';
import {scores} from './score.js';
import {parade} from './parade.js';
import {finish} from './signals.js';

export function fair(host){
  const {state,enter,board,picture,pad,angles,fx,resize,audio}=host;
  const park=new Park();
  function refresh(){
    park.refresh();put('medalOwned',park.size?park.size+'/24':'');
  }
  const score=scores({park});
  const night=parade({...host,park,received:score.received,finishDay:score.finishDay});
  const tour=gallery({...host,park,refresh});
  const projector=film({...host,park,getRun:()=>night.run});
  let started=false,noticeUntil=0;
  room?.connect?.({online:night.online});
  document.addEventListener('asobi:pause',()=>park.flush());
  window.addEventListener('storage',e=>{
    if(e.key===key&&state()==='menu'){refresh();resize()}
  });
  document.addEventListener('keydown',e=>{
    if(state()!=='play'||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||clock.paused||
       night.locked()||document.querySelector('dialog[open]')||e.target.closest?.('[contenteditable]'))return;
    const n=['KeyQ','KeyW','KeyE','KeyR'].indexOf(e.code);
    if(n<0)return;
    e.preventDefault();const i=n>>1;
    if(!$('aim'+(i?'R':'L')).disabled)pad.aim(i,angles[i]+(n%2?1:-1)*(e.shiftKey?10:1));
  });
  function announce(names,t){
    if(!names.length)return;
    put('notice',names[0]+' のメダルを獲得！');reveal('notice');
    noticeUntil=t+2.07;tour.pulse();
    audio.tone(2033,.22,.034,0,'nickel');
    audio.tone(2951,.12,.019,.018,'nickel');
  }
  function event(e,f){
    projector.strip.flag(e,f);
    if(f.parade)night.event(e,f,tour.pulse);
    else announce(park.rolls(e,f),f.info.time);
    if(!['spot','stock','glow'].includes(e.type))
      fx.receive(e,f,board());
  }
  function paint(pic,view,force){
    const detail=state()==='models'?tour.closeup:null;
    const tier=detail?tour.tier:park.value.rides?night.run?1:park.stage:0;
    const boardView=board();
    boardView.dress(tier,park.coat,detail);
    if(state()==='replay'&&projector.slide){
      const shot=projector.slide;
      boardView.render(shot,projector.angle,shot.frame.rails.map(r=>r.angle),[0,0,0],0,0,true);
    }else boardView.render(pic,view,angles,fx.shine,fx.bonus,fx.kick(pic.time),force);
  }
  function status(f){
    if(!f.parade&&noticeUntil&&f.info.time>noticeUntil){
      noticeUntil=0;reveal('notice',false);
    }
    if(f.parade)night.update(f);
    return !!f.parade;
  }
  function go(sim){
    if(night.cue(picture().frame)){
      if(started){sim.stop();started=false}
      return false;
    }
    if(!started){window.AsobiNext?.activity?.('start');projector.clearPhoto();sim.start();started=true}
    return true;
  }
  function end(){
    window.AsobiNext?.activity?.('hold');
    started=false;park.flush();projector.ready();
    if(!night.run){score.standard();return false}
    const focus=score.finishDay(night.run,picture().frame.parade);
    projector.display();
    enter('results');$('results').scrollTop=0;
    $(focus).focus({preventScroll:true});
    return true;
  }
  function ready(){
    refresh();
    for(const id of ['paradeGate','parkGate'])$(id).disabled=false;
    night.ready();
  }
  function saveInfo(saved){
    const note=saved?'':'この環境では最高記録を保存できません。';
    return (note+' '+park.note).trim();
  }
  function reset(spec){
    const m=picture()?.frame.info;
    if(state()==='results'&&!night.run&&park.active&&m&&m.score>0)
      window.AsobiNext?.finish?.({mode:'park-tally',label:'通常台の回収',unit:'枚',score:m.score,
        won:m.jackpots>0,highlight:m.chain>7});
    projector.reset();tour.cancel();park.flush();park.reset();
    if(!spec)night.resetDay();
    noticeUntil=0;started=false;
    reveal('notice',false);
    for(const id of ['paradeGate','parkGate'])$(id).disabled=true;
  }
  function pagehide(e){
    park.flush();if(e.persisted)return;
    tour.cancel();projector.reset();
  }
  return {paint,status,event,end,ready,go,reset,pagehide,night,saveInfo,locked:night.locked,
    sample:f=>projector.strip.sample(f),
    done:f=>f.parade?.proof.t===finish,
    blocked:()=>night.run?.online&&!night.run.completed&&!night.run.left};
}

export async function screen(gl,load,reduced){
  const canvas=$('canvas'),mirror=$('drawView');
  let T;
  try{T=await load()}catch{}
  if(T){
    let context;
    try{context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})}catch{}
    if(context){
      const board=gl(T,canvas,mirror,reduced);
      canvas.dataset.display='three';
      return board;
    }
  }
  const {canvasStudio}=await import('./flat.js');
  canvas.dataset.display='canvas';
  return canvasStudio(canvas,mirror,reduced);
}
