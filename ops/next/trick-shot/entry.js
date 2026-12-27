// The optional course, multiplayer, 3D filming and export modules are
// fetched only when a player enters them. A failed load leaves practice usable.
const $=id=>document.getElementById(id);
import {settings} from './settings.js';
const signed=['left','right','softer','harder'];
function dials(api,signal,config){
  const {controls,time}=api;
  const {tune}=controls;
  function step(what,list,key,title,unit,a,b){
    const button=$(key);
    const render=()=>{
      const v=tune[what]+unit;
      button.textContent=title+' '+v+' 刻み';
      button.setAttribute('aria-label',title+'の刻み幅を変更。現在 '+v);
      $(a).setAttribute('aria-label',title+'を'+v+'減らす');
      $(b).setAttribute('aria-label',title+'を'+v+'増やす');
    };
    button.onclick=()=>{
      tune[what]=list[(list.indexOf(tune[what])+1)%list.length];
      config.changed();
      render();
    };
    render();
  }
  step('angle',[.5,1,5,.1],'tsStepA','角度','°','left','right');
  step('power',[.1,1,5],'tsStepP','強さ','','softer','harder');
  let held=null,timer;
  function stop(){
    if(held)time.clearTimeout(timer);
    held=null;
  }
  for(const id of signed){
    const button=$(id);
    const move=button.onclick;
    let skip=false;
    const repeat=()=>{
      if(!api.enabled()||!controls.fine||held!==button)return stop();
      skip=true;move();
      timer=time.setTimeout(repeat,82);
    };
    button.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||!api.enabled())return;
      stop();
      skip=false;held=button;
      button.setPointerCapture(e.pointerId);
      timer=time.setTimeout(repeat,365);
    },{signal});
    button.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
    for(const k of ['pointercancel','pointerup','lostpointercapture'])
      button.addEventListener(k,()=>{if(held===button)stop();},{signal});
    button.onclick=e=>{
      if(!skip||e.detail===0)move();
      stop();skip=false;
    };
  }
  for(const k of ['visibilitychange','asobi:pause'])document.addEventListener(k,stop,{signal});
  window.addEventListener('blur',stop,{signal});
  return stop;
}
export function attach(api,study){
  const lifetime=new AbortController();
  const config=settings(api);
  const stop=dials(api,lifetime.signal,config);
  const next=window.AsobiNext;
  if(next?.roomInvite('studio-crew'))$('tsDoorLine').textContent='招待された協力室へ';
  else if(next?.challenge()||/^#gate=\d+$/.test(location.hash))$('tsDoorLine').textContent='届いた挑戦状を開く';
  let lab,opening=false;
  async function enter(studyPage=false){
    if(opening||lifetime.signal.aborted)return;
    const shot=studyPage?study.current:null;
    const btn=$(studyPage?'tsFocus':'tsDoor');
    const notice=$(studyPage?'tsIssue':'tsNotice');
    notice.hidden=true;
    opening=true;
    btn.setAttribute('aria-busy','true');
    try{
      if(studyPage)study.stop();
      const {studio}=await import('./studio.js');
      if(lifetime.signal.aborted||api.page!==(studyPage?'study':'menu'))return;
      lab??=studio(api,study,next,lifetime.signal);
      if(studyPage){if(shot===study.current)await lab.revisit(shot);}
      else lab.home();
    }catch(error){
      console.warn('Shot studio',error);
      notice.textContent='練習は続けられます。通信状態を確認してページを再読み込みしてください。';
      notice.hidden=false;
    }finally{
      opening=false;
      btn.removeAttribute('aria-busy');
    }
  }
  $('tsDoor').onclick=()=>enter();
  $('tsFocus').onclick=()=>enter(true);
  $('tsPause').onclick=api.pause;
  return {
    get locked(){return !!lab?.locked;},
    get busy(){return !!lab?.busy;},
    observe(kind,b,shot){config.buzz(kind);lab?.observe(kind,b,shot);},
    overlay:()=>lab?.overlay(),
    screen(page){stop();lab?.screen(page);},
    afterStep:()=>lab?.afterStep(),
    launchPage:()=>lab?.launchPage(),
    hud:now=>lab?.hud(now),
    key:e=>lab?.key(e),
    stopRound:()=>lab?.stopRound(),
    redraw:()=>lab?.redraw(),
    classic(level,ms,throws){
      next?.finish({mode:'time-'+level,label:'タイムアタック 第'+level+'室',better:'low',
        score:ms,unit:'ms',won:true,highlight:throws===1});
    },
    dispose(){stop();lifetime.abort();lab?.dispose();}
  };
}
