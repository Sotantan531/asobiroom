import {acoustics} from '../sector-common/spatial.js';
import {grant,clearCase,setTime,fastest,timeText,transient} from '../sector-common/records.js';
import {reports,openArchive} from '../sector-common/archive.js';
import {node,button,heading,controlPanel} from './panels.js';
import {subjects} from './pursuit.js';
import {number,stations,clippings,clips,tasks} from './circuits.js';
import {ticket,required,count,ending,context,collected} from './trial.js';
import {checkpoint,shelter} from './logbook.js';
import {timeline,track} from './timeline.js';

const $=id=>document.getElementById(id);
const endingName={block:'遮断したまま',return:'遠い受話器',chapel:'礼拝堂からの返事'};
const paperwork={
  1:['保守主任の引き継ぎ','点灯中に廊下へ。消灯中の誘導音は一度だけ、最後に出た安全室の前で鳴る。水色の線を越えれば追手は入れない。'],
  4:['配管工のメモ','次の遮断器では、中央を押すと両隣の回路も変わる。端を押せば動くのは二つだけだ。'],
  7:['送信係のメモ','鐘の位相は足音に、足音は水圧に引っ張られる。水圧、足音、鐘の順に、一段ずつ上から合わせよう。'],
};
const validBest=v=>Number.isFinite(v?.fastest)&&v.fastest>0||Number.isSafeInteger(v?.cleared)&&v.cleared>0;
const nameAt=n=>number(n)+'室';
function seed(){
  const bytes=new Uint32Array(1);
  try{crypto.getRandomValues(bytes);}catch{bytes[0]=Math.floor(Math.random()*2147483646);}
  return 1+bytes[0]%2147483646;
}

export function operations({state,mode,difficulty,ledger,start,stop,continueAt,clock,prefs,audio,text,names}){
  const area=$('operations'),ward=$('ward'),key=$('interact'),soft=$('quiet');
  const film=$('movement'),resume=$('continue-shift');
  const panel=$('shift-console'),view=panel.firstElementChild;
  const fx=acoustics(.61);
  const events=new AbortController();
  const bind=(node,kind,fn)=>node.addEventListener(kind,fn,{signal:events.signal});
  let route=null,pause=false,clearView=null;
  if(Object.keys(names).some(level=>validBest(ledger[level])))clearCase('04',true);
  const paused=()=>pause;
  const play=(name,point=null,n=.35,barrier=false,pitch=1)=>{
    if(prefs.sound&&!clock.paused)fx.play(name,point,n,barrier,pitch);
  };

  function close(){
    if(panel.open)panel.close();
  }
  function display(){
    if(panel.open)return;
    stop();
    pause=mode()==='play';
    if(pause)audio.scene('standby');
    panel.showModal();
    panel.scrollTop=0;
  }
  bind(panel,'close',()=>{
    if(panel.open)return;
    clearView?.();clearView=null;
    view.replaceChildren();panel.removeAttribute('data-kind');
    const held=pause;pause=false;
    if(held&&mode()==='play'){audio.scene('play');continueAt();}
  });
  function depart(saved) {
    if(phaseOpen())return;
    const level=difficulty();
    const order=ticket(level,saved?.seed||seed(),saved);
    close();
    start(order);
  }
  function phaseOpen(){return mode()!=='title'&&mode()!=='end';}
  function briefing(){
    if(phaseOpen()||panel.open||$('start').disabled)return;
    const level=difficulty(),point=checkpoint(level);
    panel.dataset.kind='brief';
    heading(view,'04 / MAINTENANCE　　'+names[level],'逆送試験');
    node(view,'p','百貨店から届いた八人分の声。鷺沢研究所の電源を戻し、その声を送る先を決める。','tr-story');
    const list=node(view,'ol','','tr-duty');
    for(const [mark,title,note] of [
      ['点検','三つの盤を復旧','03・06・09室の順に操作。点検中は時間が止まる。'],
      ['任意','調査記録を探す','02・05・08室に一枚ずつ。10室の送信内容が変わる。'],
      ['出口','非常出口へ','最後の10室で送るかは自由。緑の床を踏んで脱出。'],
    ]){
      const r=node(list,'li');
      node(r,'b',mark);node(r,'strong',title);node(r,'p',note);
    }
    const guide=node(view,'details','','tr-brief');
    node(guide,'summary','追手と操作方法');
    node(guide,'p','画面のボタンまたは E で盤を開く。点滅したら水色の線まで退避。暗転中に廊下にいたら、E で直前の安全室に一度だけ誘導音を飛ばせる。');
    node(guide,'p','監視体の扇形の視野を外れ、拾音体の前では C で忍び足にする。先回りする追手には誘導音が効く。むずかしいの巡回体は近くの人を優先する。');
    node(guide,'p','Q または矢印で視線を合わせる。ゲーム中に盤の手掛かりを使うと参考記録になる。');
    node(view,'p','通路の最速　'+timeText(fastest('relay.'+level))+'　／　点検時間を除く','tr-small');
    const actions=node(view,'div','','tr-start');
    button(actions,'初めから',()=>depart(null),'primary').id='start-shift';
    if(point)button(actions,nameAt(point.index)+'から再開',()=>depart(point)).id='resume-shift';
    if(point)node(view,'p','このタブに保存した復旧地点から再開。タイムは参考記録。','tr-small');
    button(view,'閉じる',close,'tr-cancel');
    display();
  }
  function paperworkAt(g,n,kind){
    let title,copy;
    if(kind==='journal'){
      g.operator.inspect();
      [,title,,copy]=reports.find(([key])=>key===clips[clippings.indexOf(n)]);
    }else [title,copy]=paperwork[n];
    heading(view,'04 / '+number(n)+'　　'+(kind==='journal'?'回収記録':'職員用'),'臨時保守室');
    const sheet=node(view,'article','','tr-paper');
    node(sheet,'small','鷺沢研究所　施設管理課');
    node(sheet,'h3',title);
    node(sheet,'p',copy);
    node(sheet,'div',kind==='journal'?'受 領':'回 覧');
    if(kind==='journal')node(view,'p','今回の回収　'+collected(g.shift)+' / 3　　事件簿に記録','tr-small');
    button(view,'閉じる',close,'primary');
    play('locker',null,.24);
  }
  function transmit(g){
    const q=g.shift;
    heading(view,'04 / 10　　呼出線','最終送信');
    const n=required(q);
    if(n)node(view,'p',nameAt(n)+'の点検が終わっていない。矢印を頼りに戻ろう。','tr-story');
    else if(q.signal)node(view,'p','送信済み。通信が途絶える前に、緑の非常口まで走れ。','tr-story');
    else{
      node(view,'p','試料記録 '+collected(q)+' / 3　　受信待機中','tr-meter');
      node(view,'p',q.papers===7?'回収した三枚に記された受取人は同じだ。礼拝堂の鐘のそばに、まだ一人いる。':
        '三枚そろえば礼拝堂に信号を送れる。今送ると、声は屋敷へ戻る。','tr-story');
      node(view,'p','送信は一度だけ。送らずに非常口へ向かうこともできる。','tr-small');
      button(view,q.papers===7?'礼拝堂へ送る':'屋敷へ返す',()=>{if(g.operator.transmit())close();},'primary').dataset.transmit='';
    }
    button(view,'閉じる',close,'tr-cancel');
  }
  function operate(){
    if(mode()!=='play'||pause||clock.paused||document.hidden||panel.open)return;
    const g=state(),kind=context(g);
    if(!kind)return;
    if(kind==='call'){g.operator.whistle();return;}
    panel.dataset.kind=kind;
    if(kind==='console')controlPanel(view,g,close,play);
    else if(kind==='terminal')transmit(g);
    else paperworkAt(g,g.room.index,kind);
    display();
  }
  function quiet(){
    if(mode()==='play'&&!pause&&!clock.paused&&!document.hidden)state()?.operator?.tiptoe();
  }

  function reset(){
    fx.close();route=null;
    ward.removeAttribute('data-trial');
    area.hidden=film.hidden=resume.hidden=true;
    text('station','');
  }
  function begin(g){
    reset();
    route=track();route.put(g);
    if(!g.shift)return;
    window.AsobiNext?.activity?.('start');
    ward.dataset.trial='';
    if(prefs.sound)fx.start(false);
  }
  function event(name,g,detail){
    const q=g.shift;
    if(name==='caught'||name==='clear'||name==='cut'||name==='return')route?.put(g,true);
    if(!q)return;
    switch(name){
      case 'lock':play('breath',detail,.48,!!g.room,.9+detail.role*.091);break;
      case 'step':
        play(['heavy','foot','creak','knock'][detail.role],detail,.38,!!g.room,1+detail.role*.067);
        break;
      case 'whistle':play('alarm',q.lure,.96,false,.92);break;
      case 'tiptoe':play('click',null,.26);break;
      case 'paper':grant(clips[clippings.indexOf(detail)]);break;
      case 'pass':
        if(detail===6)grant('04.dark');
        q.saved=shelter(g.operator.snapshot());
        route?.put(g,true);
        break;
      case 'transmit':play('relay',null,.62);break;
      case 'caught':case 'clear':fx.close();break;
    }
  }
  function caption(g,original){
    route?.put(g);
    const q=g.shift;
    if(!q)return original;
    const p=g.player,n=required(q),task=context(g);
    fx.listen({x:p.x,z:p.z,y:1.52,yaw:-g.yaw,pitch:g.pitch});
    const onDuty=task==='call';
    area.hidden=!task;
    soft.hidden=!onDuty;
    key.disabled=onDuty&&!q.charge;
    soft.setAttribute('aria-pressed',String(q.quiet));
    text('stealth',q.quiet?'歩行に戻す':'忍び足');
    const nRoom=g.room?.index;
    const operation=onDuty?(q.charge?'誘導音':'使用済み'):task==='console'?tasks[stations.indexOf(nRoom)]:
      task==='terminal'?'送信盤':task==='journal'?'調査記録':'作業メモ';
    text('action-label',operation);
    text('station',n?'復旧 '+count(q)+'/3　次 '+number(n):'非常口 解錠');
    if(q.blocked)return nameAt(n)+'の盤を復旧しよう';
    if(g.room){
      if(onDuty)return original;
      if(nRoom===n)return tasks[stations.indexOf(n)]+'を点検　操作中は安全';
      if(nRoom===10&&!n)return q.signal?'送信完了　出口へ':'任意で信号を送れる';
      if(g.power.dark)return '消灯中　復電を待つ';
    }
    if(onDuty){
      const e=g.enemies[g.nearest];
      if(!e||g.danger>17)return '消灯中　安全室へ';
      const right=(e.x-p.x)*Math.cos(g.yaw)-(e.z-p.z)*Math.sin(g.yaw);
      const forward=-(e.x-p.x)*Math.sin(g.yaw)-(e.z-p.z)*Math.cos(g.yaw);
      const side=Math.abs(right)>Math.abs(forward)?(right>0?'右':'左'):(forward>0?'前方':'背後');
      return side+'に'+subjects[e.role]+'　'+Math.ceil(g.danger)+'m'+(e.mood==='lure'?'　誘導中':e.mood==='hunt'?'　追跡中':'');
    }
    if(g.operator.backtrack())return nameAt(n)+'へ引き返す';
    return original;
  }

  function finish(g){
    film.hidden=!route?.size;
    const won=g.end==='clear';
    if(won)clearCase('04');
    if(!g.shift)return;
    const q=g.shift,id=ending(q);
    const regular=!q.resumed&&!q.assisted;
    const group='relay.'+g.level;
    const best=won&&regular&&setTime(group,g.time);
    if(won)grant('04.'+id);
    ward.classList.toggle('win',won);
    text('outLevel','逆送試験　'+names[g.level]);
    text('verdict',won?endingName[id]:'通信途絶');
    const report=reports.find(([key])=>key==='04.'+id);
    const reason=['橙の扇形から外れるか、誘導音で視線をそらそう。','拾音体は足音を追う。忍び足か誘導音を試そう。',
      '先回りする追手を誘導音で戻し、安全室へ。','巡回体は近くの人を追う。点滅が始まったら急いで水色の線の内側へ。'];
    text('why',won?report[3]:reason[g.attacker]);
    text('pb','点検 '+count(q)+'/3　資料 '+collected(q)+'/3　'+
      (!regular?'参考記録':best?'自己最速':'最速 '+timeText(fastest(group)))+(transient()?'　保存不可':''));
    resume.hidden=won||!checkpoint(g.level);
    if(won&&regular)window.AsobiNext?.finish({mode:'relay-'+g.level,label:'逆送試験',
      score:Math.ceil(g.time),unit:'秒',better:'low',highlight:best||id==='chapel',won:true});
  }
  function showTrace(){
    if(!route?.size||mode()!=='end'||panel.open)return;
    panel.dataset.kind='trace';
    clearView=timeline(view,state(),route,close);
    display();
  }
  bind(key,'click',operate);
  bind(soft,'click',quiet);
  bind($('reverse'),'click',briefing);
  bind($('incidents'),'click',()=>openArchive('04'));
  bind(film,'click',showTrace);
  bind(resume,'click',()=>depart(checkpoint(difficulty())));
  bind(window,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!['KeyE','KeyC'].includes(e.code))return;
    if(mode()==='play'&&state()?.shift&&!pause&&!clock.paused){
      e.preventDefault();
      if(e.code==='KeyE')operate();else quiet();
    }
  });
  bind(document,'asobi:pause',()=>fx.pause());
  bind(document,'asobi:resume',()=>fx.resume());
  function dispose(){
    clearView?.();events.abort();reset();
  }
  return {begin,caption,event,finish,reset,paused,dispose};
}
