import { acoustics } from '../sector-common/spatial.js';
import { clearCase, grant, has, fastest, setTime, timeText, transient } from '../sector-common/records.js';
import { openArchive } from '../sector-common/archive.js';
import { nights, stageNames } from './roster.js';

const $ = id => document.getElementById(id);
const levelName = {easy:'やさしい',normal:'ふつう',hard:'むずかしい'};
const unlocked = n => n===1 || has('night.'+(n-1));
const category = (n,level) => 'night.'+n+'.'+level;
const label = n => '第'+n+'夜';
const side = d => d<0?'左':'右';
const targets = [
  ['左',-4,.1,0], ['前',0,1.2,-3.3], ['右',4,.1,0],
  ['上',0,5,-.1], ['背後',0,1.6,3.3], ['下',0,-1.9,-.1],
];
const audioMap = {
  boot:['heavy',1.75,1],cane:['knock',1.65,1.28],breath:['breath',.48,.83],
  own:['breath',.125,1.06],above:['heavy',.68,.86],below:['knock',.68,.75],behind:['creak',.38,.72],
};
const cueName = {above:'天井',below:'床下',behind:'背後',boot:'靴',cane:'杖',breath:'息'};
function put(node,text) {
  if(node.textContent!==text)node.textContent=text;
}
function legacy() {
  try {
    const rows=JSON.parse(localStorage.getItem('sector02-records-v3'));
    if(Object.keys(levelName).some(k=>{
      const row=rows?.[k];
      return Number.isSafeInteger(row?.clears)&&row.clears>0 || Number.isFinite(row?.best)&&row.best>0;
    })) clearCase('02',true);
  } catch {}
}

export function installDuty({s,game,start,prefs,active,settle,meter,dialog,line,copy,signal}) {
  legacy();
  const rack=$('duty-rack'),screen=$('duty-screen'),waves=$('duty-waves');
  const blink=$('duty-grid').firstElementChild,volt=blink.nextElementSibling;
  const camera=$('duty-camera'),backup=$('duty-backup');
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal});
  const ears=acoustics();
  let cues=[],soundOn=false,held=false,entry;
  function silence() {
    ears.close();
    soundOn=false;
    held=false;
    cues=[];
  }
  function mix() {
    const audible=(prefs.sound && prefs.volume>0);
    if(audible&&!soundOn){ears.start(false);soundOn=true;}
    if(!audible&&soundOn){ears.close();soundOn=false;}
    if(soundOn) {
      const paused=(s.phase==='paused'||document.hidden||globalThis.AsobiRoom?.clock?.paused);
      if(paused&&!held)ears.pause();
      if(!paused&&held)ears.resume();
      held=paused;
    }
  }
  function sound(type,at,amp=.5,muffled=false,pitch=1) {
    if(!soundOn || held)return;
    ears.play(type,at,amp*prefs.volume*.01,muffled,pitch);
  }
  function acousticsEvent({kind,point,side:d,stage}) {
    const [type,amp,pitch]=audioMap[kind];
    const fake=['above','below','behind'].includes(kind);
    sound(type,point,amp,fake,pitch);
    if(!prefs.captions || kind==='own')return;
    const channel=fake?1:d+1;
    const text=fake?cueName[kind]+'・'+side(d):side(d)+' '+cueName[kind]+' '+stageNames[stage-1];
    cues[channel]={text,end:s.time+1.23,near:!fake&&stage>=3};
  }
  function event(type,data) {
    if(['home','escape','caught','lose','win'].includes(type)) {
      silence();
      draw(0);
      return;
    }
    if(!s.duty)return;
    switch(type) {
      case 'start':
        mix();ears.listen({yaw:0});
        break;
      case 'resumed':case 'paused':mix();break;
      case 'acoustic':acousticsEvent(data);break;
      case 'duet':sound('whisper',{x:0,y:2.65,z:1.06},.22);break;
      case 'relay-off':
        sound('relay',null,.69);
        meter.notify(s,'停電　閃光は使える',1.3,'danger');
        break;
      case 'relay-on':case 'restore':
        sound('click',null,.55);
        meter.notify(s,type==='restore'?'非常電源に切り替えた':'照明が復旧',1.27,'light');
        break;
      case 'monitor':sound('relay',null,.34,false,data ? .88 : 1.36);break;
      case 'night-note':
        meter.notify(s,data,1.42);
        if(s.duty.photos===3)grant('02.receiver');
        break;
    }
  }
  function draw(yaw) {
    const d=s.duty;
    const live=d && (s.phase==='play'||s.phase==='paused');
    if(!live) {
      if(!rack.hidden) {
        rack.hidden=waves.hidden=screen.hidden=true;
        delete document.body.dataset.duty;
        delete document.body.dataset.power;
      }
      return;
    }
    mix();
    ears.listen({yaw});
    if(rack.hidden){
      rack.hidden=false;
      document.body.dataset.duty=d.night;
    }
    const mode=d.monitor?'cctv':(d.fault>0 || d.power===0)&&!s.flashTime?'blackout':'lit';
    if(mode!==document.body.dataset.power)document.body.dataset.power=mode;
    if(screen.hidden===!!d.monitor)screen.hidden=!d.monitor;
    if(d.monitor)put(screen.firstElementChild,'CAM '+(d.monitor<0?'01':'02')+'　'+side(d.monitor)+'廊下　'+(3.8-d.viewAge).toFixed(1)+'s');
    put(camera.lastElementChild,d.monitor?'戻る':'監視');
    if(camera.ariaPressed!==String(!!d.monitor))camera.setAttribute('aria-pressed',String(!!d.monitor));
    if(backup.disabled===d.reserve)backup.disabled=!d.reserve;
    put(backup.lastElementChild,d.reserve?'非常':'使用済');
    put(blink,d.fault>0?'停電':label(d.night));
    put(volt,d.fault>0?d.fault.toFixed(1)+'s':Math.floor(d.power)+'%');
    rack.classList.toggle('low',d.power<=20||d.fault>0);
    const show=prefs.captions;
    if(waves.hidden===show)waves.hidden=!show;
    if(show)for(let i=0;i<3;i++){
      const cue=cues[i],node=waves.children[i];
      const visible=cue&&s.time<cue.end;
      put(node,visible?cue.text:'');
      node.classList.toggle('near',!!(visible&&cue.near));
    }
  }
  function use(fn,e) {
    if(!s.duty || !active() || globalThis.AsobiRoom?.clock?.paused)return;
    e.preventDefault();
    settle(e);
    if(active())fn();
  }
  for(const [el,fn] of [[camera,game.camera],[backup,game.backup]]) {
    on(el,'pointerdown',e=>{if(!e.button)use(fn,e);});
    on(el,'click',e=>{if(!e.detail)use(fn,e);});
  }
  on(window,'keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.target.closest?.('dialog'))return;
    if(e.code==='KeyC')use(game.camera,e);
    if(e.code==='KeyB')use(game.backup,e);
  });
  on(document,'asobi:pause',()=>{if(soundOn){ears.pause();held=true;}});
  on(document,'visibilitychange',()=>{if(soundOn)mix();});
  signal.addEventListener('abort',()=>{silence();entry?.remove();},{once:true});
  on($('duty-archive'),'click',()=>openArchive('02'));
  on($('duty-select'),'click',()=>{
    let selected=1;
    while(selected<nights.length && has('night.'+selected))selected++;
    choose(selected);
  });
  function choose(n) {
    if(!unlocked(n) || entry?.open || $('start').disabled)return;
    let selected=n;
    const menu=document.createElement('dialog');
    entry=menu;
    menu.id='night-order';
    menu.setAttribute('aria-labelledby','night-heading');
    menu.innerHTML=`
    <div class="night-header">
      <h2 id="night-heading">連夜観測</h2>
      <button class="secondary" type="button">閉じる</button>
    </div>
    <div class="night-pages"></div>
    <h3></h3>
    <p class="night-note"></p>
    <p class="night-best"></p>
    <div class="night-how">
      <p>正面で解錠。左右で本物の足音を聞いたら、柱に着く前にフラッシュ。</p>
      <p><b>監視 C</b>　廊下を向いて起動。電力を使い、約4秒間だけ姿が見える。光で撃退するか、視点を変えると閉じる。</p>
      <p><b>非常 B</b>　停電時か残量80%以下で一度だけ使える。充電 R の長押しで電力も回復。第2夜から通電中は急速充電。</p>
      <p>夜ごとの記録はこの端末に保存。通常の成績と別に残る。</p>
    </div>
    <label class="night-assist"><input type="checkbox">物音の字幕を表示 <small>通常プレイと共通</small></label>
    <details class="night-sample"><summary>立体音響を確かめる</summary>
      <p></p><div></div>
    </details>
    <button type="button" class="primary" id="night-begin"></button>`;
    const pages=menu.querySelector('.night-pages');
    const buttons=nights.map((spec,i)=>{
      const k=i+1,b=document.createElement('button');
      b.type='button';
      b.disabled=!unlocked(k);
      b.textContent=label(k);
      const state=document.createElement('small');
      state.textContent=b.disabled?'未開放':has('night.'+k)?'生還':'挑戦可';
      b.append(state);
      b.addEventListener('click',()=>display(k));
      pages.append(b);
      return b;
    });
    const begin=menu.querySelector('#night-begin');
    function display(k){
      selected=k;
      const row=nights[k-1];
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k-1)));
      put(menu.querySelector('h3'),label(k)+'　'+row.title);
      put(menu.querySelector('.night-note'),row.note);
      put(menu.querySelector('.night-best'),levelName[prefs.level]+'　最速脱出 '+timeText(fastest(category(k,prefs.level))));
      put(begin,label(k)+'を始める');
    }
    const captions=menu.querySelector('input');
    captions.checked=prefs.captions;
    captions.oninput=()=>{
      const origin=document.querySelector('#options [name=captions]');
      origin.checked=captions.checked;
      origin.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const sample=menu.querySelector('details');
    const enabled=prefs.sound&&prefs.volume>0;
    put(sample.querySelector('p'),enabled?'向きを選ぶと足音が聞こえます。ヘッドホン推奨。':'タイトルの設定で音を有効にしてください。');
    const test=acoustics();
    for(const [direction,x,y,z] of targets) {
      const b=document.createElement('button');
      b.type='button';
      b.disabled=!enabled;
      b.textContent=direction;
      b.onclick=()=>{
        test.start(false);
        test.listen({yaw:0});
        test.play('heavy',{x,y,z},prefs.volume*.011);
      };
      sample.querySelector('div').append(b);
    }
    menu.querySelector('.night-header button').onclick=()=>menu.close();
    menu.addEventListener('close',()=>{test.close();menu.remove();entry=null;},{once:true});
    begin.onclick=()=>{
      if(!unlocked(selected)||$('start').disabled)return;
      menu.close();
      start(selected);
    };
    display(selected);
    document.body.append(menu);
    menu.showModal();
    buttons[selected-1].focus({preventScroll:true});
    menu.scrollTop=0;
  }
  function result() {
    const d=s.duty,n=d.night;
    const won=s.success,last=n===nights.length;
    const next=won&&!last;
    const special=last&&d.reserve&&d.photos===3;
    const best=won&&setTime(category(n,s.level),s.time);
    if(won){
      grant('night.'+n);
      if(n===1)grant('02.log');
      if(special)grant('02.silent');
      else if(last)grant('02.morning');
    }
    dialog(label(n)+(won?'　生還':'　捕獲'),next?label(n+1)+'へ':'もう一度挑戦',next?'right':'retry',
      ()=>start(next?n+1:n));
    if(won)line(last?(special?'交換台から先回りしてきた、自分の声。「次は、三階で待ってる」':'受話器に耳を当てた。嵐は去ったが、誰かが扉の向こうで杖を鳴らす。'):nights[n].note);
    else line((d.visitor?'白い仮面':'屋敷の主')+(s.cause==='flash'?'に柱で光を当てた。次はもっと早く。':'が玄関に到達した。'));
    line('解錠 '+s.progress+'%　撃退 '+d.repels+'回　'+timeText(s.time));
    line(levelName[s.level]+'　'+(best?'最速更新':'自己ベスト')+' '+timeText(fastest(category(n,s.level))));
    if(d.photos===3)line('二人を撮影した。事件簿の「交換台の通話録」を確認しよう。');
    if(transient())line('端末に保存できないため、このページ内だけに記録します。');
    if(next){
      const retry=document.createElement('button');
      retry.type='button';retry.className='secondary';
      retry.textContent='同じ夜に再挑戦';
      retry.onclick=()=>start(n);
      copy.append(retry);
    }
    if(d.timeline.length){
      const log=document.createElement('details');
      log.className='duty-log';
      const heading=document.createElement('summary');
      heading.textContent='観測記録を読む';
      log.append(heading);
      for(const item of d.timeline){
        const row=document.createElement('div');
        row.textContent=timeText(item.time)+'　'+item.text;
        log.append(row);
      }
      copy.append(log);
    }
    copy.scrollTop=0;
    if(won)window.AsobiNext?.finish({mode:'night-'+n,label:'連夜観測 '+label(n),score:Math.ceil(s.time),unit:'秒',better:'low',won:true,highlight:!!(best||special)});
  }
  return {event,draw,result};
}
