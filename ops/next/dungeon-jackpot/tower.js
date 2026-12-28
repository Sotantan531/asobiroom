import {$,el,button,option,note,group} from './widgets.js';
import {maxHP} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {sigil} from './labyrinth.js';
import {begin,act,restore,target,result} from './journey.js';
import {journal,preferences} from './journal.js';
import {view} from './viewport.js';
import {welcome,guide} from './welcome.js';
import {explore,kit} from './explore.js';
import {battle} from './battle.js';
import {finish,review} from './review.js';
import {animateAction} from './ritual.js';

export function tower({audio,clock,room},link,title){
  const challenge=target(link),store=journal(),prefs=preferences();
  const {settings}=prefs;
  const dlg=$('spireRoom'),gear=$('spireGear'),shell=$('spireShell'),panel=$('spirePanel');
  const tip=$('spireAlert'),labels=$('spireGateLabels'),caption=$('spireCaption'),tail=$('spireFoot');
  const hud=$('spireHUD');
  let viewer=null,s=null,anim=0,idle=0,laterID=0,flash=0,practice=false,returnTo=null;
  const now=()=>clock.performance.now();
  const audioText=()=>{$('spireAudio').textContent=room?.levels.muted?'消音中':'音あり';};
  function alert(text,sticky=false){
    clearTimeout(flash);tip.hidden=!text;tip.textContent=text;
    if(!sticky)flash=setTimeout(()=>{tip.hidden=true;},4200);
  }
  function stop(){
    if(anim)clock.cancelAnimationFrame(anim);
    if(idle)clock.cancelAnimationFrame(idle);
    if(laterID)clock.clearTimeout(laterID);
    anim=idle=laterID=0;
  }
  function later(ms,fn){
    if(laterID)clock.clearTimeout(laterID);
    laterID=clock.setTimeout(()=>{laterID=0;if(dlg.open)fn();},ms);
  }
  function animate(ms,paint,done){
    stop();
    const started=now(),duration=settings.calm||settings.pace===2?0:ms*(settings.pace?.43:1);
    if(!duration){done();return;}
    let last=-100;
    const tick=()=>{
      const t=now()-started;
      if(!dlg.open)return;
      if(t>=duration){anim=0;paint(1);done();return;}
      if(t-last>=1000/[60,30,60,60,120][settings.quality]-1){
        last=t;paint(t/duration);
      }
      anim=clock.requestAnimationFrame(tick);
    };
    tick();
  }
  function health(title,hp,total,sub,enemy=false){
    const slot=group(hud,'spCard'+(enemy?' spRival':hp/total<.23?' low':''));
    const first=el(slot,'strong');
    el(first,'span',title);el(first,'span',hp+' / '+total);
    const bar=el(slot,'i');bar.style.setProperty('--hp',Math.max(0,100*hp/total)+'%');
    el(slot,'small',sub);
  }
  function meters(run){
    hud.replaceChildren();labels.replaceChildren();
    if(!run)return;
    health('HP',run.hp,maxHP(run),run.gold+'G  ・  薬 '+run.potions+'  ・  灯 '+run.spirits.length+'/3');
    if(run.duel&&run.phase==='duel'){
      const d=run.duel;
      health(d.e.name,d.hp,d.e.max,'構え '+d.left+' / '+d.armor+'　気力 '+run.power+' / 3',true);
    }
  }
  function screen(id,lead,heading,sub='',run=s){
    stop();shell.dataset.page=id;
    $('spireLocation').textContent=practice?'練習':run?(run.index+1)+' / 12階':'特別編';
    $('spireClose').textContent=practice?'終了':s&&s.phase!=='ending'?'中断':'閉じる';
    $('spireKicker').textContent=lead;
    $('spireTitle').textContent=heading;$('spireLead').textContent=sub;
    panel.replaceChildren();tail.replaceChildren();meters(run);
    $('spireScroll').scrollTop=0;
    $('spireTitle').focus({preventScroll:true});
    alert(store.warning,true);return panel;
  }
  function foot(label,id,fn,primary=false){
    return button(tail,label,id,fn,primary?'spNext':'');
  }
  function show(data,message,tag='',live=false){
    if(!viewer)return;
    const render=moving=>viewer?.render({...data,time:now()/1000},moving);
    if(!live){
      if(idle)clock.cancelAnimationFrame(idle);
      idle=0;
      labels.replaceChildren();
      if(data.kind==='gates'){
        for(const d of data.doors){
          const open=data.open.includes(d.lane);
          const text='ⅠⅡⅢ'[d.lane]+' '+(open?sigil[d.kind][0]:'封印');
          const b=el(labels,'b',text);
          b.style.setProperty('--sp-color',open?sigil[d.kind][1]:'#b6b5c6');
        }
      }
      if(!settings.calm){
        // Let dust and flames settle between choices. No permanent redraw
        // loop on a static menu, minimised window or paused clock.
        const start=now(),life=data.kind==='duel'?8400:5200;
        let drawn=start;
        const flutter=()=>{
          if(!dlg.open||now()-start>life||settings.calm){idle=0;return;}
          if(now()-drawn>=[42,66,42,33,33][settings.quality]-1){drawn=now();render(true);}
          idle=clock.requestAnimationFrame(flutter);
        };
        idle=clock.requestAnimationFrame(flutter);
      }
    }
    if(caption.textContent!==message)caption.textContent=message;
    if($('spireMark').textContent!==tag)$('spireMark').textContent=tag;
    render(live);
  }
  function home(){
    s=null;practice=false;returnTo=null;store.read();audio.scene('intro');
    welcome(ui);
  }
  function navigate(){
    if(!s)return home();
    if(s.phase==='ending'){audio.scene('ending');return finish(ui,s,practice?returnTo:home);}
    if(s.phase==='duel'){
      audio.scene('duel',s.duel.e.boss);
      return battle(ui,s);
    }
    audio.scene('play',!!s.fever);
    explore(ui,s);
  }
  function changed(){
    home();alert('別のタブの記録を保護しました。最新の状態から再開できます。');
  }
  function beginRun(seed,order,trial){
    if(store.data.active)return home();
    const run=begin(seed,order,trial);
    if(!store.save(run))return changed();
    practice=false;returnTo=null;
    window.AsobiNext?.activity?.('start');
    s=run;audio.effect('enter');navigate();
  }
  function resume(){
    store.read();
    if(!store.data.active)return home();
    window.AsobiNext?.activity?.('start');
    s=restore(store.data.active);practice=false;returnTo=null;navigate();
  }
  function train(run,back){
    s=run;practice=true;
    returnTo=()=>{s=null;returnTo=null;practice=false;back();};
    navigate();
  }
  function put(decision){
    if(!s||anim||clock.paused)return;
    const change=act(s,decision);
    if(!change)return alert('この場面では選べません。');
    if(!practice&&!store.save(s))return changed();
    if(s.phase==='ending'&&!practice)window.AsobiNext?.finish(result(s));
    if(change.name==='ready'||change.move)return animateAction(ui,s,change,navigate);
    if(s.phase==='ending')audio.effect(s.won?'win':'down',s.won);
    else if(s.phase==='duel')audio.effect('enter');
    else if(change.name==='loot')audio.effect(s.hp?'loot':'down');
    else if(change.name==='rescue'&&decision[0]!==3)audio.effect('magic');
    else audio.tone(570,.12,.053,0,'triangle',890);
    navigate();
  }
  function setup(){
    if(gear.open)return;
    const list=$('spirePrefs');list.replaceChildren();
    const fields=[
      ['quality','画質',['自動','省電力','標準','高画質','最高画質']],
      ['pace','演出',['標準','高速','スキップ']],
      ['cam','カメラ',['旅人の視点','見下ろし','斜めから']],
      ['calm','動き',['通常','控えめ']]
    ];
    for(const [key,label,items] of fields){
      option(list,'spireSetting'+key,label,items,settings[key],index=>{
        settings[key]=index;
        if(!prefs.save())alert('設定をこのタブだけに適用しました。');
        viewer?.redraw();
      });
    }
    if(room?.setVolume){
      for(const [key,label] of [['master','全体'],['music','音楽'],['effects','効果音']]){
        const line=el(list,'label','','spSelect');
        const title=el(line,'span',label+' '+room.levels[key]+'%');
        const slider=el(line,'input');slider.type='range';slider.min=0;slider.max=100;
        slider.value=room.levels[key];
        slider.oninput=()=>{room.setVolume(key,Number(slider.value));title.textContent=label+' '+slider.value+'%';};
      }
    }
    note(list,'控えめでは戦闘演出もすぐに終わります。演出速度の変更は次の行動から反映されます。');
    if(practice)button(list,'練習を終了','spireExitPractice',()=>{gear.close();returnTo();});
    room?.pause();gear.showModal();
  }
  function release(){
    stop();clearTimeout(flash);
    viewer?.dispose();viewer=null;s=null;practice=false;returnTo=null;
    audio.silence();audio.scene('intro');
  }
  function close(){
    gear.close();dlg.close();release();title();
  }
  function open(){
    if(dlg.open)return;
    dlg.showModal();audioText();viewer=view($('spireModel'),settings);home();
  }
  $('spireModel').onclick=event=>{
    if(shell.dataset.page!=='route'||!viewer)return;
    const lane=viewer.door(event);
    if(lane>=0)$('spirePick'+lane)?.click();
  };
  const ui={later,store,settings,challenge,alert,screen,foot,show,meters,animate,stop,audio,put,beginRun,navigate,home,resume,train,
    practice:()=>practice,kit:run=>kit(ui,run),rules:back=>guide(ui,back),review:(run,back)=>review(ui,run,back),copy:(...a)=>viewer?.copy(...a)};
  $('spireClose').onclick=close;$('spireSettings').onclick=setup;
  $('spireAudio').hidden=!room?.setVolume;
  $('spireAudio').onclick=()=>{room.setVolume('muted',!room.levels.muted);audioText();};
  $('spireReturn').onclick=()=>{
    gear.close();
    if(!document.hidden)room?.resume();
    $('spireTitle').focus({preventScroll:true});
  };
  gear.addEventListener('close',()=>{if(!document.hidden)room?.resume();});
  document.addEventListener('asobi:resume',()=>{if(gear.open)room?.pause();});
  document.addEventListener('asobi:mix',audioText);
  dlg.addEventListener('cancel',event=>{event.preventDefault();close();});
  dlg.addEventListener('keydown',e=>{
    if(gear.open||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest('input,select,textarea'))return;
    if(/^[1-5]$/.test(e.key)){
      const btn=$('spirePick'+(Number(e.key)-1));
      if(btn&&!btn.disabled){e.preventDefault();btn.click();}
    }
    if(e.code==='Space'&&!e.target.closest('button')){
      const btn=$('spireFoot').querySelector('button.spNext');
      if(btn){e.preventDefault();btn.click();}
    }
  });
  return {open,release,playing:()=>!practice&&s&&s.phase!=='ending',warning:()=>store.warning||'逆さの塔は行動のたびに自動保存します。'};
}
