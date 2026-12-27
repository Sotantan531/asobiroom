import {last,store} from './register.js';
import {cases,mounts,create,recovery,randomSeed,listen,ending,lockNearest,record,levels,names,whole} from './mission.js';
import {chapel} from './chapel.js';
import {surveyEquipment} from './equipment.js';
import {navigatorHUD,briefing} from './guide.js';
import {bench} from './desk.js';
import {dispatch} from './dispatch.js';
import {acoustics11} from './sound.js';
import {playback,journey,routeGuide} from './floor.js';
import {openArchive,reports} from '../sector-common/archive.js';
import {radioInvite} from './radio.js';
import {ui,get,action,element,text,fastTouch,touchGuard} from './controls.js';
import {clearCase,grant,fastest,setTime,timeText,transient} from '../sector-common/records.js';

function offer() {
  const proposal=window.AsobiNext?.challenge?.();
  const level=/^survey-(easy|normal|hard)-solo$/.exec(proposal?.mode)?.[1];
  if(level&&proposal.unit==='秒'&&proposal.better==='low'&&whole(proposal.score,1,86400)&&
     whole(proposal.seed,1,2147483647))return {level,seed:proposal.seed,score:proposal.score};
}

export function attach(game){
  let run=null,hardware=null,desk=null,history=null;
  const panel=ui(),sound=acoustics11(game),hall=chapel(game),guide=navigatorHUD(game);
  const options=mounts(game.map);
  const events=new AbortController();
  const on=(el,event,cb)=>el.addEventListener(event,cb,{signal:events.signal});
  const wire=dispatch(game,panel,options,{
    run:()=>run,bench:()=>desk,flash,release,back,hear:sound.hear,
  });
  const survey=()=>!!run;
  function release(){
    panel.hide();
    hardware?.dispose();
    hardware=run=desk=history=null;
    sound.close();guide.reset();
  }
  function home(){wire.hangup();release();}
  function lay(order){
    release();
    history=journey();
    if(!order)return;
    run=create(options,order);
    if(order.challenge)run.challenge=order.challenge;
    if(order.resumed)run.resumed=true;
    if(order.save){
      const site=run.sites[Math.max(0,run.index-1)];
      game.restore(site.stand,order.save.elapsed*.001);
    }
    hardware=surveyEquipment(game.T,game.scene,run.sites,game.renderer);
    return run.sites;
  }
  function activate(){
    guide.reset(!!run);
    sound.begin();
    history.put(game,true);
    if(run){
      run.pulse=game.time+3.1;
      const target=run.sites[run.index];
      if(target)game.notice('案内矢印で'+target.zone+'の計器へ',3.7);
      else game.notice('玄関に戻ろう',3.7);
    }
    guide.update(run,null,true);wire.sync(true);
  }
  function awake(e,d,dt){
    if(!run)return false;
    const path=game.field[game.map.nearCell(e.x,e.z)];
    const status=listen(run,e,d,{time:game.time,path,steps:run.steps,running:run.running,
      inView:d<6.8&&game.map.line(game.player,e,.1)});
    if(status==='track')return false;
    e.moving=false;
    e.frozen=status==='flash';
    if(e.frozen)e.recover=Math.max(0,(e.recover||0)-dt);
    return true;
  }
  function before(moving,running){
    if(!run)return;
    run.steps=moving;
    run.running=moving&&running;
  }
  function focus(s){return !run||s===run.sites[run.index];}
  function use(s){
    if(!run)return false;
    if(!s||!focus(s)){
      const site=run.sites[run.index];
      if(site)game.notice('金の輪に入り、計器を正面に',1.8);
      else game.notice('正面玄関へ戻ろう',1.8);
      return true;
    }
    game.hold();
    run.desk=true;run.deskId++;
    desk=bench(panel,run,{
      hear:sound.hear,cancel:back,commit,
      assist(){run.assist=true;wire.sync(true);},
      mistake(){run.misses++;run.alarm=game.time+9;sound.hear('knock');wire.sync(true);},
      photo(fn){game.render();fn(game.world);},
    });
    sound.hear('relay');
    wire.sync(true);
    return true;
  }
  function back(){
    panel.hide();
    if(!run)return;
    run.desk=false;desk=null;
    game.release();
    wire.sync(true);
  }
  function commit(send){
    const site=run.sites[run.index];
    if(!record(run,send))return false;
    if(run.role==='local'||desk?.accepted)run.notes++;
    run.pulse=game.time+3.78;
    grant('11.'+cases[site.phenomenon].id);
    if(!run.sites[run.index])grant('11.pipe');
    const ok=store(recovery(run,game.time),run.role==='explorer');
    history.put(game,true);
    game.updateGate();
    sound.hear('locker');
    const next=run.sites[run.index]?.zone;
    const message=next?'採取完了　次は'+next:'玄関の錠が外れた';
    game.notice(message+(ok?'':'　再開記録を保存できません'),3);
    back();
    return true;
  }
  function flash(){
    if(!run||game.state!=='play')return;
    if(lockNearest(run,game.time,game.enemies,game.player)){
      sound.hear('throw');wire.sync(true);
    }else if(run.cooldown<=game.time)game.notice('20m以内に石像がいない',1.5);
  }
  function tick(target){
    if(game.state!=='play')return;
    if(run?.role==='explorer'&&document.querySelector('[data-next-modal]')?.shadowRoot?.querySelector('dialog[open]')){
      game.pause();return;
    }
    guide.update(run,target);
    history?.put(game);
    sound.frame(run);
    wire.sync();
  }
  function draw(){
    hall.update(run);
    hardware?.update(game.player,game.time,run.index,game.prefs.soft);
  }
  function radar(c){routeGuide(c,game,run);}
  function finish(win){
    history?.put(game,true);
    sound.close();
    const root=get('modalCopy');
    if(win)clearCase('11');
    if(win&&!run){
      const key='switches-'+game.prefs.level;
      const fresh=setTime(key,game.time);
      element(root,'p',(fresh?'自己最速更新　':'自己最速　')+timeText(fastest(key)));
      window.AsobiNext?.finish({mode:key,label:'洋館のスイッチ',score:Math.ceil(game.time),
        unit:'秒',better:'low',won:true,highlight:fresh});
    }
    if(run){
      const id=win?ending(run):'';
      const report=id&&reports.find(row=>row[0]==='11.'+id);
      const role=run.role==='explorer'?'remote':run.role;
      const official=!run.resumed&&!run.assist;
      const cat='survey.'+run.level+'.'+role;
      const best=win&&official&&setTime(cat,game.time);
      if(win){
        grant('11.'+id);
        if(run.notes)grant('11.twin');
        text(get('modalTitle'),report[1]);
      }
      root.replaceChildren();
      element(root,'p',win?report[3]:game.death==='trap'?'予告が出たら手前で待つ。装置が戻ったら渡ろう。':
        '走ると音が遠くに届く。振り返るか、監視照射で止めよう。');
      element(root,'p','試料 '+run.index+' / '+run.sites.length+'　　照合ミス '+run.misses+'　　'+timeText(game.time));
      element(root,'p',(!official?'参考記録':best?'自己最速更新':'最速 '+timeText(fastest(cat)))+(transient()?'　端末に保存できません':''));
      if(win&&official&&window.AsobiNext){
        const score=Math.ceil(game.time);
        const label='残響調査　'+names[levels.indexOf(run.level)];
        const result={mode:'survey-'+run.level+'-'+role,label,score,unit:'秒',better:'low',won:true,highlight:!!best||id==='reply'};
        window.AsobiNext.finish(result);
        if(run.challenge)element(root,'p','挑戦状　'+run.challenge+'秒　'+(score<=run.challenge?'目標達成':'あと'+(score-run.challenge)+'秒'));
        if(role==='solo')action(root,'同じ測点の挑戦状を作る',()=>window.AsobiNext.share({...result,seed:run.seed}),'xi-wide').id='xi-invite';
      }
      if(run.role==='explorer'&&wire.active()){
        text(get('confirm'),'協力室へ');
        get('confirm').onclick=()=>wire.open();
        wire.finish(win?Math.min(86400,Math.max(1,Math.ceil(game.time))):0,run,id);
      }else{
        get('confirm').onclick=()=>game.begin({seed:run.seed,level:run.level,role:run.role,challenge:run.challenge});
        const point=last(run.level);
        if(!win&&point?.seed===run.seed)
          action(root,'測点 '+point.index+' から再開　参考記録',()=>begin('solo',point),'xi-wide').id='xi-continue';
      }
    }
    if(history?.size)
      action(root,'行動記録を再生',()=>playback(panel,game,run,history),'xi-wide').id='xi-replay';
  }
  function begin(role,save){
    const level=game.prefs.level;
    game.begin({seed:save?.seed||randomSeed(),level,role,save});
  }
  async function open(){
    if(game.state!=='menu')return;
    if(wire.linked){await wire.open();return;}
    briefing(panel,game.prefs.level,begin,async()=>{
      sound.begin();
      await wire.open();
      panel.hide();
    },offer(),ticket=>{
      game.challenge(ticket.level);
      game.begin({seed:ticket.seed,level:ticket.level,role:'solo',challenge:ticket.score});
    });
  }
  function intercept(){
    if(!wire.linked)return false;
    wire.open();
    return true;
  }
  on(get('xi-survey'),'click',open);
  get('xi-survey').disabled=false;
  if(radioInvite(location.hash))text(get('xi-survey'),'協力室の招待');
  else if(offer())text(get('xi-survey'),'残響の挑戦状');
  on(get('xi-file'),'click',()=>openArchive('11'));
  on(get('xi-guide'),'click',()=>guide.face(run));
  on(get('xi-flash'),'click',flash);
  const protect=touchGuard(events.signal);
  for(const id of ['use','scan','pause','xi-guide','xi-flash'])fastTouch(get(id),events.signal,protect);
  on(window,'keydown',e=>{
    if(!run||game.state!=='play'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyF'){e.preventDefault();guide.face(run);}
    if(e.code==='KeyC'){e.preventDefault();flash();}
  });
  on(document,'visibilitychange',()=>{
    if(document.hidden)sound.pause();
    else if(game.state!=='paused')sound.resume();
  });
  on(window,'pagehide',event=>{
    if(event.persisted)return;
    events.abort();release();hall.dispose();
    game.renderer.dispose?.();
  });
  function report(){
    if(!run)return;
    const {index,role,seed,notes,misses,assist,resumed,alarm,shutter,cooldown}=run;
    return {index,role,seed,notes,misses,assist,resumed,alarm,shutter,cooldown};
  }
  return {lay,activate,awake,before,use,focus,draw,tick,radar,home,finish,survey,intercept,protect,report,
    pause(){sound.pause();wire.sync(true);},
    resume(){sound.resume();wire.sync(true);}};
}
