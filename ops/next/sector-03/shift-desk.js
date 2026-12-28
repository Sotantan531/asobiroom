import {shops} from '/dev/sector-03/floor.js';
import {LEVELS} from '/dev/sector-03/rules.js';
import {openArchive} from '../sector-common/archive.js';
import {clearCase,grant,setTime,fastest,transient,timeText} from '../sector-common/records.js';
import {acoustics} from '../sector-common/spatial.js';
import {objective,progress,station,traits,prompt,done,lift} from './patrol.js';
import {sites,shelves,width,height} from './studio-floor.js';
import {prepareStudio} from './shift-view.js';

const $=id=>document.getElementById(id);
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
const tag=i=>String(i+1).padStart(2,'0');
const title={usual:'最終客',voice:'八人の呼び出し',erase:'無音の朝',mother:'十年ぶりの返事'};
const phrases={
  voice:'「八名のお客様。正面出口までお越しください」',
  erase:'「……」',
  mother:'「三階で、ずっと待ってたよ」',
};
export function detour(s) {return objective(s);}
export function floorMarks(c,s,large,size) {
  const q=s.shift;
  if(!q.upper){
    c.textAlign='center';c.textBaseline='middle';
    const size=large?1.47:2.46;
    c.font='bold '+size+'px sans-serif';
    for(const b of q.badges)if(!b.picked){
      c.fillStyle='#091713';
      c.fillRect(b.x-size*.56,b.z-size*.57,size*1.12,size*1.14);
      c.fillStyle='#83ffe7';c.fillText(b.label,b.x,b.z+.09,size*1.06);
    }
    c.fillStyle=progress(s)===3?'#a4ffda':'#cfb996';
    c.fillText(large?'放送室へ':'↑',lift.x,lift.z+.39,5.86);
    return;
  }
  c.save();c.translate(size/2,size/2);c.scale(size/16,size/16);
  c.fillStyle='#182328';
  c.fillRect(-width/2,-height/2,width,height);
  c.strokeStyle='#8e978e';c.lineWidth=.065;
  c.strokeRect(-width/2,-height/2,width,height);
  for(const o of shelves) {
    c.fillStyle=o.kind==='tapes'?'#644c37':'#05090a';
    c.fillRect(o.left,o.near,o.w,o.d);
  }
  c.textAlign='center';c.textBaseline='middle';
  for(const t of sites) {
    if(t.id===25)continue;
    c.font=(t.id<23?'bold 1.07':'bold .64')+'px sans-serif';
    c.fillStyle=t.id===26?'#a4ffda':t.id<23&&q.queue.includes(t.id-20)?'#a6b5b7':'#ffd489';
    c.fillText(t.id===26?'昇降機':t.label,t.x,t.z-(t.id===26?.38:0),2.41);
  }
  if(large){
    c.font='bold .48px sans-serif';c.fillStyle='#e7ded3';
    c.fillText('録音棚',-2.58,.65,1.52);c.fillText('録音棚',2.58,.65,1.52);
    c.fillText('窓',-6.15,.5);
  }
  const p=s.player;
  c.translate(p.x,p.z);c.rotate(p.yaw);
  c.beginPath();c.moveTo(0,0);c.arc(0,0,2.94,-2.16,-.99);c.closePath();c.fillStyle='#cdffff30';c.fill();
  c.beginPath();c.moveTo(0,-.61);c.lineTo(.41,.44);c.lineTo(0,.29);c.lineTo(-.41,.44);c.closePath();
  c.lineWidth=.19;c.strokeStyle='#07252a';c.stroke();c.fillStyle='#f1ffff';c.fill();
  c.restore();
}
export function lateHud(s,target,sentence,cue) {
  const q=s.shift,bottom=!q.upper,n=bottom?progress(s):q.queue.length,e=s.nearest;
  const ready=n===3;
  const work=bottom?(ready?'北の昇降機':'当番札・消灯'):q.choice?'昇降機へ':ready?'放送／消去':'録音再生';
  put($('objective'),work);
  put($('count'),ready?'':n+' / 3');
  const ticks=$('ticks').children;
  for(let i=0;i<3;i++)ticks[i].classList.toggle('done',i<n);
  if(!bottom) {
    put($('area'),'中3階 放送室');
    $('reticle').classList.toggle('beam',q.echo.lit&&!q.echo.stun&&!q.echo.delay);
    $('reticle').style.setProperty('--focus',q.echo.focus/.72+'turn');
  }
  if(target>=9){
    const t=station(s,target);
    const locked=target===12&&!ready||target===26&&!q.choice||(target===23||target===24)&&(!ready||!!q.choice);
    put($('use').querySelector('span'),locked?'確認':t.verb);
    if(!sentence||target===12&&ready||target===25||target<12)sentence=prompt(s,target);
  }else if(target>=0&&target<8){
    sentence=tag(target)+' '+shops[target].name+' を消灯';
  }else if(target===8)sentence=s.count===8?'正面出口で退勤':'8売場の消灯で正面出口へ';
  if(!sentence) {
    if(bottom)sentence=ready?'案内図の上の昇降機へ':'緑の札を拾い、該当の売場を消灯';
    else if(q.choice)sentence='昇降機へ急げ';
    else if(ready)sentence='名簿を放送するか、消去するか';
    else sentence='案内図で時刻を確認　古い録音から再生';
  }
  put($('note'),sentence);
  if(cue&&e&&s.danger>.29&&!e.stun&&!e.delay&&!e.lit) {
    const dir=Math.abs(s.enemyAngle)>2.33?'背後':Math.abs(s.enemyAngle)<.58?'前方':s.enemyAngle>0?'右':'左';
    put($('cue'),dir+'　'+(bottom?traits[e.i]+'型'+(e.glass?'が停止':''):'九人目の気配'));
  }
}

export function staff({s,prefs,signal,start,journal,best,panel,meter,plan,audio}) {
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal});
  const ears=acoustics(.74);
  let ended=false;
  const legend=plan.querySelector('.legend'),standard=legend.cloneNode(true);
  const heading=plan.querySelector('h2'),where=plan.querySelector('small');
  const id=q=>q.upper?(q.choice==='voice'&&q.employee&&journal.full?'mother':q.choice):'usual';
  const lastLine=()=>phrases[id(s.shift)]||'';
  if(Object.keys(best).length)clearCase('03',true);
  if(journal.full)grant('03.roll',true);

  function reset(){
    ears.close();
    delete document.body.dataset.late;
    $('transfer').style.opacity='0';
    $('transfer').hidden=true;
    ended=false;
  }
  function event(type,data){
    const q=s.shift;
    if(type==='result'&&s.success)clearCase('03');
    if(type==='start'){
      reset();
      if(!q)return;
      window.AsobiNext?.activity?.('start');
      document.body.dataset.late='sale';
      ears.start(false);
      meter.say(matchMedia('(pointer:coarse)').matches
        ?'左上の案内図をタップ　A・B・C が当番札'
        :'案内図の A・B・C が当番札　Mで確認',4.5);
      return;
    }
    if(!q)return;
    const ear=(kind,amp=.39,where)=>ears.play(kind,where,amp);
    const say=text=>meter.say(text,1.95);
    switch(type) {
      case 'take':
        ear('coin',.64);
        say('当番札 '+data.label+'　'+data.time+'　'+tag(data.shop)+' '+shops[data.shop].name);
        break;
      case 'switch':
        if(progress(s)===3)say('北の昇降機が使える');
        else say(tag(data)+' 消灯　人形は'+traits[data]+'型');
        break;
      case 'lift':
        document.body.dataset.late='studio';
        $('transfer').hidden=false;
        ear('door',.51);
        say('古い時刻から順に再生');
        break;
      case 'mother':grant('03.name');ear('water',.59);say('社員証に母の名前を見つけた');break;
      case 'echo':
        ear('whisper',.46,{x:q.echo.x,y:1.6,z:q.echo.z});
        say('九人目が動き出す');
        break;
      case 'correct':
        ear('relay',.67);
        if(data===3){grant('03.reel');say('名簿を復元した　放送か消去を選ぶ');}
        else say('録音 '+data+' / 3　'+(data===1?'九人目が起きる':'次の録音へ'));
        break;
      case 'wrong':
        ear('alarm',.35);say('順番が違う　案内図で確認');
        break;
      case 'send':
        ear('relay',.69);ear(data==='erase'?'hiss':'whisper',.42);
        say((data==='erase'?'名簿を消去':'館内放送中')+'　昇降機へ！');
        break;
      case 'hidden':say('ライトを点け、机の正面へ');break;
      case 'console':say(prompt(s,data));break;
      case 'unfinished':say(q.queue.length===3?'名簿の放送か消去を選ぶ':'3台を古い時刻から再生');break;
      case 'missing':say('当番札のある売場を消灯');break;
      case 'echo-stun':audio.play('stun');say('九人目の動きが止まった');break;
      case 'aisle':say('機械か机に近づいて操作');break;
      case 'door':
        q.rescued=id(q)==='mother';
        if(q.upper)ear(q.choice==='erase'?'hiss':'relay',.29);
        break;
      case 'result':case 'caught':ears.close();break;
    }
  }
  function draw(){
    if(journal.full&&!ended){grant('03.roll');ended=true;}
    if(!s.shift||s.phase!=='play')return;
    const p=s.player;
    ears.listen({x:p.x,y:1.57,z:p.z,yaw:p.yaw,pitch:p.pitch});
    const q=s.shift;
    if(q.upper&&!$('transfer').hidden){
      const a=q.arrival;
      $('transfer').style.opacity=String(Math.min(1,1.6*a));
      if(!a)$('transfer').hidden=true;
    }
  }
  function sheet(){
    const q=s.shift;
    const ledger=$('late-ledger');
    ledger.hidden=!q;
    put(where,q?.upper?'M3　 /　 放送室':'GINREI　 /　 3F');
    put(heading,q?.upper?'録音目録':'フロア案内');
    if(q) {
      const cards=q.badges.map(b=>b.label+'　'+tag(b.shop)+' '+shops[b.shop].name+'　'+
        (b.picked?b.time:'未回収')+(done(s,b)?'　消灯':'')).join('\n');
      put(ledger,cards);
      put(legend,q.upper?(q.choice?'昇降機で退勤する':q.queue.length===3?'名簿を放送するか消去するか選ぶ':
        '時刻が古い順に A・B・C を再生'):'▲ 現在地　◆ 消灯スイッチ　A・B・C 当番札');
    } else legend.replaceChildren(...standard.cloneNode(true).childNodes);
  }
  function result(){
    const q=s.shift;
    const outcome=id(q),victory=s.success;
    const mode=q.upper?'broadcast':'shutter';
    const group=mode+'.'+s.level;
    const fresh=victory&&setTime(group,s.time);
    if(victory)grant('03.'+outcome);
    if(victory&&outcome==='mother')grant('03.voice');
    put($('result'),victory?title[outcome]:'放送途絶');
    const report=$('report');
    report.replaceChildren();
    function line(text){
      const p=document.createElement('p');p.textContent=text;report.append(p);
    }
    if(victory) {
      line(({usual:'振り返っても、放送室の灯りだけは消えなかった。',erase:'声を消した瞬間、鏡の中で九人目の人形が崩れた。',
        voice:'読み上げた名前の数だけ、昇降機の外で靴が鳴った。',mother:'昇降機を降りても、母は繋いだ手を離さなかった。'})[outcome]);
    } else if(q.upper)line('九人目が動くのは最初の再生から。案内図を見て、先に順番を決めよう。');
    else line('明るい売場に逃げ込もう。視線型は正面で見つめると足を止める。');
    const table=document.createElement('dl');
    for(const [name,value] of [
      ['売場の当番札',progress(s)+' / 3'],['再生順のミス',q.mistakes+' 回'],
      ['被害',s.hits+' 回'],['巡回時間',timeText(s.time)],
      ['難易度',LEVELS[s.level].name],['最速',timeText(fastest(group))]]){
      const k=document.createElement('dt'),v=document.createElement('dd');
      k.textContent=name;v.textContent=value;table.append(k,v);
    }
    report.append(table);
    if(transient())line('記録はこのページ内にのみ残ります。');
    if(victory&&fresh)line('「最後の放送」の最速記録を更新');
    $('pauseSettings').hidden=true;put($('confirm'),'もう一度挑戦');
    panel.showModal();
    if(victory)window.AsobiNext?.finish({mode:mode+'-'+s.level,label:title[outcome],score:Math.ceil(s.time),unit:'秒',better:'low',won:true,highlight:!!(fresh||outcome==='mother')});
  }
  function paused(){
    const q=s.shift;
    if(!q)return;
    const report=$('report'),count=q.upper?q.queue.length:progress(s);
    const first=document.createElement('p'),next=document.createElement('p');
    first.textContent='最後の放送　／　'+(q.upper?'録音再生':'当番札・消灯')+' '+count+' / 3　／　'+timeText(s.time);
    next.textContent=q.upper?(q.choice?'放送室の南の昇降機から退勤。':
      count===3?'西で消去、東で放送。選ぶ卓を正面に向けて操作。選び直しはできない。':
      '案内図の時刻順に録音を再生。棚を回り込み、九人目をライトで足止めしよう。'):
      count===3?'売場の北の昇降機から放送室へ。':'緑の当番札を拾い、同じ売場の照明を消す。案内図で場所と時刻を確認しよう。';
    report.replaceChildren(first,next);
  }
  function choose() {
    if($('play-late').disabled)return;
    const menu=document.createElement('dialog');
    menu.id='late-order';
    menu.setAttribute('aria-labelledby','late-title');
    menu.innerHTML=`
      <small>昭和六十二年　十一月三日　／　別勤務</small>
      <h2 id="late-title">最後の放送</h2>
      <p>閉店後の銀嶺百貨店。人形が見つめているのは、母の字で書かれた当番札だった。</p>
      <ol>
        <li><b>売場で A・B・C の札を拾う</b>札のある3売場を消灯。拾う順番は自由。案内図を開くと時間が止まる。</li>
        <li><b>北の昇降機で放送室へ</b>札に書かれた時刻の古い順に録音を再生。順番は毎回変わる。</li>
        <li><b>名簿を放送するか、消去するか</b>操作を終えたら南の昇降機で退勤。結末は事件簿に残る。</li>
      </ol>
      <details><summary>人形をかわすには</summary>
        <p>視線型は正面から見つめると足を止める。足音型の近くでは走らず、追っ手にはライトを使おう。先回り型は次の目的地を予測して近道をする。</p>
      </details>
      <p class="late-grade"></p>
      <button type="button" class="primary" disabled aria-live="polite">放送室を準備中…</button>
      <button type="button" class="late-close">閉じる</button>`;
    const normal=fastest('shutter.'+prefs.level);
    put(menu.querySelector('.late-grade'),LEVELS[prefs.level].name+'　／　放送室 最速 '+timeText(fastest('broadcast.'+prefs.level))+
      (normal?'　／　正面出口 最速 '+timeText(normal):''));
    const begin=menu.querySelector('.primary');
    prepareStudio().then(()=>{
      begin.textContent='勤務を始める';
      begin.disabled=false;
      begin.onclick=()=>{menu.close();start(true);};
    },()=>{
      put(menu.querySelector('.late-grade'),'放送室を読み込めませんでした。通信を確認して再読み込みしてください。通常の消灯当番はそのまま遊べます。');
      begin.textContent='再読み込み';
      begin.disabled=false;
      begin.onclick=()=>location.reload();
    });
    menu.querySelector('.late-close').onclick=()=>menu.close();
    menu.addEventListener('close',()=>menu.remove(),{once:true});
    document.body.append(menu);menu.showModal();
  }
  on($('play-late'),'click',choose);
  on($('read-case'),'click',()=>openArchive('03'));
  on(document,'asobi:pause',()=>ears.pause());
  on(document,'asobi:resume',()=>ears.resume());
  signal.addEventListener('abort',reset,{once:true});
  return {draw,event,sheet,paused,result,lastLine,reset};
}
