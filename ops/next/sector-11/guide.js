import {levels,names,dist,wrap,clamp,navigation} from './mission.js';
import {action,element,heading,text,get} from './controls.js';
import {last} from './register.js';
import {timeText,fastest} from '../sector-common/records.js';
import {radioInvite} from './radio.js';

export function briefing(ui,level,begin,open,ticket,challenge){
  const leave=()=>ui.hide();
  const view=ui.show('brief',leave);
  const i=levels.indexOf(level);
  heading(view,'XI　／　'+names[i]+'　　　測点 '+(i+3),'残響調査');
  if(ticket){
    const n=levels.indexOf(ticket.level);
    action(view,'挑戦状　'+names[n]+'・'+(n+3)+'地点　目標 '+ticket.score+'秒',
      ()=>challenge(ticket),'primary').id='xi-challenge';
    element(view,'p','招待と同じ測点・難易度で単独調査。目標は送り主の自己申告です。','xi-help');
  }
  element(view,'p','礼拝堂の配管に妹の声が残っている。玄関ホールで最初の記録を採り、館を巡って礼拝堂へ。その後は玄関に戻ろう。','xi-story');
  const order=element(view,'ol','','xi-order');
  for(const [tag,copy] of [
    ['探す','案内矢印か F で次の角を向く。Wかスティックで前進。金の輪に入り、計器の方を向いて E。'],
    ['測る','金の鋲を数える。鐘は集音器、蝋は熱画像、手は紫外線で信号を100%に合わせ、反応を数える。'],
    ['逃げる','見ている石像は止まる。走ると音が届く。Q で探知、C で最も近い一体を5秒間止める。赤い床は待つ。'],
  ]){
    const row=element(order,'li');element(row,'b',tag);element(row,'span',copy);
  }
  const save=last(level);
  const record=fastest('survey.'+level+'.solo');
  element(view,'p','単独最速　'+timeText(record)+'　／　計器の操作中は時計が止まります。','xi-help');
  const set=element(view,'div','','xi-row');
  action(set,'単独で調査',()=>begin('solo'),'primary').id='xi-begin';
  action(set,'1台で交代',()=>begin('local')).id='xi-local';
  if(save)action(view,'このタブの測点 '+save.index+' から再開　参考記録',()=>begin('solo',save),'xi-wide').id='xi-resume';
  const row=element(view,'div','','xi-row');
  const link=action(row,radioInvite(location.hash)?'招待された協力室へ':'2台で協力調査',async()=>{
    link.disabled=true;
    try{await open();}catch{note.textContent='協力室に接続できません。通信を確認してお試しください。';}
    finally{link.disabled=false;}
  });
  link.id='xi-online';
  action(row,'閉じる',leave);
  const note=element(view,'p','1Pは探索、2Pは計器と監視照射を担当。1台では交代して測定します。2台で遊ぶには両方からDEV版へのアクセスが必要です。','xi-help');
}
function bearing(q) {
  if(Math.abs(q.y)>Math.abs(q.x)*2)return q.y>0?'後ろ':'前';
  if(Math.abs(q.x)>Math.abs(q.y)*2)return q.x>0?'右':'左';
  return (q.x>0?'右':'左')+(q.y>0?'後ろ':'前');
}
function trapWarning(api){
  for(const t of api.traps){
    const q=api.relative(t);
    if(q.y>.17||q.d>3.83||Math.abs(q.x)>2.04||t.mode===0)continue;
    return (t.kind==='grate'?'鉄格子':'床の針')+(t.mode===1?'　作動直前':'　待て');
  }
}
export function navigatorHUD(api){
  const route=navigation(api.map);
  const guide=get('xi-nav'),board=get('xi-status'),freeze=get('xi-flash'),arrow=get('xi-arrow');
  const small=get('xi-direction'),compass=get('xi-guide');
  let nextAt=-1,active=false;
  function reset(on=false){
    guide.hidden=!on;board.hidden=true;
    text(get('xi-warning'),'');
    nextAt=-1;active=on;
    get('hud').classList.toggle('xi-survey',on);
  }
  function course(run){
    const p=api.player;
    const goal=run.sites[run.index]||api.map.gate;
    run.route=route(p,goal,api.enemies);
    const t=run.route.target;
    const near=run.sites[run.index]&&dist(p,goal)<1.75&&api.map.line(p,goal,.02);
    const dx=(near?goal:t).x-p.x,dz=(near?goal:t).z-p.z;
    return {yaw:Math.atan2(-dx,-dz),goal};
  }
  function face(run){
    if(!active||!run||api.state!=='play')return;
    api.turn(course(run).yaw);nextAt=-1;
  }
  function update(run,target,force=false){
    const t=api.time;
    if(run){
      const site=run.sites[run.index];
      text(get('objective'),site?'試料 '+run.index+' / '+run.sites.length:'正面玄関へ');
      if(target){
        const hint=get('hint');
        text(hint,'計器を調べる　E');hint.classList.add('show');
      }
      if(t>=nextAt||force){
        const {yaw,goal}=course(run);
        text(small,site?.zone||'正面玄関');
        const distance=Math.ceil(dist(goal,api.player));
        text(get('xi-metre'),(distance>2?Math.ceil(run.route.length)+' m':'到着'));
        const angle=wrap(api.yaw-yaw);
        arrow.style.transform='rotate('+angle.toFixed(3)+'rad)';
        compass.setAttribute('aria-label','次の角を向く　'+(site?.zone||'玄関'));
        const sec=Math.ceil(run.cooldown-t);
        freeze.disabled=sec>0;
        text(freeze,run.shutter>t?'照射中':sec>0?'あと'+sec+'秒':'監視照射');
        get('xi-warning').classList.toggle('xi-critical',!!trapWarning(api));
      }
    }
    if(t<nextAt&&!force)return;
    nextAt=t+.113;
    const warning=trapWarning(api);
    let words='';
    if(api.prefs.captions){
      let nearest=null,range=16;
      for(const e of api.enemies){
        if(!e.moving)continue;
        const d=dist(e,api.player);
        if(d<range){nearest=e;range=d;}
      }
      if(nearest){
        const e=api.relative(nearest);
        words=bearing(e)+'　石の音 '+clamp(Math.ceil(range),1,16)+' m';
      }
    }
    if(run&&t<run.shutter)words='照射中　残り'+Math.ceil(run.shutter-t)+'秒';
    if(run?.route?.bypass)words='石像を避ける　矢印を確認';
    const caption=warning&&(run||api.prefs.captions)?warning:words;
    board.hidden=!caption;
    text(get('xi-warning'),caption);
  }
  return {reset,update,face};
}
