import {has,grant,clearCase,fastest,setTime,timeText,transient} from '../sector-common/records.js';
import {openArchive,reports} from '../sector-common/archive.js';
import {acoustics} from '../sector-common/spatial.js';
import {states,arc,heading,line,gap} from './corridor.js';
import {newShift,tick,outcomes} from './shift.js';
import {chart,relayControls,bindInput,controls} from './instruments.js';
import {profiles,validQuality,cadence} from './pump-video.js';

const clock=globalThis.AsobiRoom?.clock??globalThis;
const styles=new URL('./pump.css',import.meta.url);
const render=()=>import('./plant.js');
const title=(name,kicker='SAGISAWA  /  01-B')=>'<small class="serial">'+kicker+'</small><h2>'+name+'</h2>';
const footnote='<p class="fine">扉のすき間から先を確かめよう。監視員は光と走る音を追い、最後に見た地点を探りに来る。隠れる前に視線を切ろう。</p>';
const preferences='asobiroom.sector.dev.v1.pump-options';
function loadChoice(prefs) {
  const defaults={mode:'field',pair:false,quality:'auto',caption:prefs.steps,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches};
  try {
    const v=JSON.parse(localStorage.getItem(preferences));
    if(v?.v===1) {
      if(states.some(([id])=>id===v.mode)) defaults.mode=v.mode;
      if(validQuality(v.quality)) defaults.quality=v.quality;
      for(const key of ['pair','caption','reduced']) if(typeof v[key]==='boolean') defaults[key]=v[key];
    }
  }catch{}
  return defaults;
}
function saveChoice(choice) {
  try {
    const raw=localStorage.getItem(preferences);
    if(raw!==null && JSON.parse(raw)?.v!==1) return;
    localStorage.setItem(preferences,JSON.stringify({...JSON.parse(raw||'{}'),v:1,...choice}));
  }catch{}
}
function report(game,body) {
  const {mode,pair,outcome,chases,wrong,time}=game;
  const won=outcome!=='caught',valid=mode!=='tour',ranked=valid&&!game.resumed;
  const key='pump.'+mode+(game.linked?'.link':pair?'.pair':'');
  const previous=fastest(key);
  const improved=won && ranked && setTime(key,time);
  const perfect=won && chases===0 && wrong===0;
  if(won && valid) {
    grant('01.'+outcome);clearCase('01');
    if(perfect&&ranked) grant('pump.silent');
    if(pair) grant('pump.pair');
  }
  body.innerHTML=title(outcomes[outcome][0],!valid?'TRAINING  /  下見':won?'01-B  /  ESCAPED':'01-B  /  LOST')+
    '<p>'+outcomes[outcome][1]+'</p>'+
    '<div class="details01"><div>探索時間<b>'+timeText(time)+'</b></div><div>追跡<b>'+chases+' 回</b></div>'+
    '<div>最速<b>'+(valid?timeText(fastest(key)):'対象外')+'</b></div></div>'+
    (improved?'<p class="accent01">このモードの自己ベスト'+(previous?'　−'+(previous-time).toFixed(1)+' 秒':'')+'</p>':'')+
    (perfect && ranked?'<p class="accent01">隠密脱出　追跡も照合ミスもなし</p>':'')+
    (game.resumed?'<p>途中復帰・１台への切替後は参考記録です。</p>':'')+
    (!valid?'<p>下見のため記録は保存されません。</p>':'')+
    (transient()?'<p>端末に保存できない記録があります。</p>':'')+
    '<div class="pump-actions"><button data-try class="go01">'+(game.linked?'協力室へ':'もう一度')+'</button><button data-options>設定へ</button><button data-back>庭園へ</button></div>'+
    '<div class="pump-actions"><button data-notes>事件簿</button><div class="share-result"></div></div>';
  if(ranked) {
    try {
      window.AsobiNext?.finish({mode:'pump-'+mode+(game.linked?'-link':pair?'-pair':''),label:'地下揚水棟',
        ...(won?{score:Math.ceil(time),unit:'秒',better:'low'}:{}),won,highlight:won&&(perfect||improved)});
      if(won) window.asobiShare?.mount(body.querySelector('.share-result'),'sector-01',
        ['地下揚水棟　'+outcomes[outcome][0],pair?'２人協力':'単独潜入',timeText(time),'追跡 '+chases+' 回']);
    }catch{}
  }
}

export async function visit(prefs) {
  if(!document.querySelector('[data-pumphouse]')) {
    await new Promise((resolve,reject)=>{
      const link=document.createElement('link');
      link.dataset.pumphouse='';link.rel='stylesheet';link.href=styles.href;
      link.onload=resolve;link.onerror=()=>{link.remove();reject(Error('CSS'));};
      document.head.append(link);
    });
  }
  const game=document.createElement('section');
  game.id='pump-room';game.setAttribute('aria-label','地下揚水棟');
  const life=new AbortController();
  document.body.append(game);
  const select=s=>game.querySelector(s),on=(s,fn)=>{select(s).onclick=fn;};
  const options=loadChoice(prefs);
  let complete,disposed=false,raf=0,alive=null,view=null,sound=null,radio=null;
  const ended=new Promise(resolve=>{complete=resolve;});
  const clear=()=>{
    const target=select('.share-result');
    if(target)window.asobiShare?.remove?.(target);
    alive?.abort();alive=null;
    if(raf)clock.cancelAnimationFrame(raf);
    raf=0;view?.dispose();sound?.close();view=sound=null;
  };
  function leave(event){
    if(disposed) return;
    if(event?.type==='pagehide')radio?.save();else radio?.quit();
    disposed=true;clear();life.abort();game.remove();complete();
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)leave(e);else radio?.save();},{signal:life.signal});
  async function openRoom(){
    const btn=select('[data-start]');
    btn.disabled=true;
    try {
      if(!radio){
        const {communications}=await import('./pump-wire.js');
        if(disposed||!btn.isConnected)return;
        radio=communications(game,prefs,{mode:()=>options.mode,begin:launch,clear,home:intro});
      }
      await radio.open();
    }catch{
      select('.best01').textContent='通信を確認し、協力室を開き直してください。';
    }finally{btn.disabled=false;}
  }
  function intro() {
    radio?.quit();clear();
    game.className='intro';
    game.innerHTML=`<div class="brief">
      <div class="blueprint"><span>01-B</span><small>揚水棟　地下１階</small><canvas width="520" height="440" aria-label="揚水棟の間取り"></canvas>
      <p>A・B　ヒューズの配置例　　盤　制御盤<br>隠　ロッカー　　出　西口</p></div>
      <div class="commission">${title('地下揚水棟','01-B　 /　THE PUMP HOUSE')}
        <p>庭園の水源に、まだ誰かいる。<br>２本のヒューズで水を抜き、西口から脱出する。</p>
        <div class="selects"><label>モード<select name="operation">${states.map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('')}</select></label>
          <label>参加人数<select name="pair"><option value="solo">１人</option><option value="pair">２人協力・１台</option></select></label></div>
        <p class="fine mission-info"></p><p class="fine team-info" hidden>１Ｐは探索。２Ｐは監視盤で赤い点を追い、ベルで敵を誘導。１Ｐがヒューズの印を伝えたら、同じ印を選んで照合する。</p>
        <div class="pump-actions"><button data-start class="go01">揚水棟へ</button><button data-notes>事件簿</button><button data-back>庭園へ</button></div>
        <p class="best01"></p>
        <details><summary>操作と描画の設定</summary>
          <p>地図ボタンで一時停止し、道順を確認できます。移動はスティックか WASD、視点はスワイプか左右キー。走る時は Shift。E で調べる、F で照明、Q で投銭。２Ｐは数字キー１〜４で照合、５〜８でベル操作。</p>
          <p>センサーの赤い点は少し前の位置です。追跡中はベルが効きにくくなります。庭園の視点感度・手の向き・音量を引き継ぎます。</p>
          <label>画質<select name="quality">${Object.entries(profiles).map(([id,q])=>'<option value="'+id+'">'+q.name+'　上限'+q.fps+' FPS</option>').join('')}</select></label>
          <label><input type="checkbox" name="caption"> 監視員の足音を方向で表示</label>
          <label><input type="checkbox" name="reduced"> 点滅と画面揺れを抑える</label>
        </details>
        ${footnote}
      </div></div>`;
    chart(select('canvas'),newShift({mode:'time'}).g);
    const mode=select('[name=operation]'),pair=select('[name=pair]'),quality=select('[name=quality]');
    mode.value=options.mode;pair.value=options.pair?'pair':'solo';quality.value=options.quality;
    const invitation=window.AsobiNext?.roomInvite?.('monitor');
    if(window.AsobiNext?.room){
      pair.append(new Option('２人協力・２台','link'));
      if(invitation)pair.value='link';
    }
    const brief=select('.team-info'),teamCopy=brief.textContent;
    for(const k of ['caption','reduced']) select('[name='+k+']').checked=options[k];
    function changed(){
      const linked=pair.value==='link';
      mode.querySelector('[value=tour]').disabled=linked;
      if(linked&&mode.value==='tour')mode.value='field';
      options.mode=mode.value;options.pair=pair.value==='pair';options.quality=quality.value;
      for(const key of ['caption','reduced']) options[key]=select('[name='+key+']').checked;
      brief.hidden=!options.pair&&!linked;
      brief.textContent=linked?'１Ｐのモードで開始。２Ｐは地図を押して道案内、ベルで誘導、遠隔解錠と波形の照合を担当。２台ともDEV版にアクセスして協力室へ。':teamCopy;
      select('[data-start]').textContent=linked?(invitation?'招待を開く':'協力室へ'):'揚水棟へ';
      select('.mission-info').textContent=states.find(([id])=>id===options.mode)[2];
      select('.best01').textContent=options.mode==='tour'?'':'このモードの最速　'+timeText(fastest('pump.'+options.mode+(linked?'.link':options.pair?'.pair':'')));
    }
    for(const el of game.querySelectorAll('select,input')) el.onchange=()=>{changed();saveChoice(options);};
    changed();
    on('[data-start]',()=>pair.value==='link'?openRoom():launch());on('[data-back]',leave);on('[data-notes]',()=>openArchive('01'));
    select('[data-start]').focus({preventScroll:true});
    game.scrollTop=0;
  }
  async function launch(field=null) {
    if(!field)radio?.quit();
    clear();
    game.className=(field?'field-terminal ':options.pair?'pair ':'')+(prefs.left?'left':'');
    game.innerHTML=controls(!!field||options.pair)+'<div class="overlay"><div class="paper01">'+title('探索を準備中')+
      '<p>施設の照明と音を準備しています。</p><button data-back>庭園へ戻る</button></div></div>';
    on('[data-back]',leave);
    sound=acoustics(prefs.sound?prefs.volume/100:0);sound.start();sound.pause();
    const lifetime=alive=new AbortController();
    const {signal}=lifetime;
    const settings={...prefs,...options};
    const online=field?{pair:true,linked:true,mode:field.mode,seed:field.seed}:{};
    const sim=newShift({...options,wax:has('01.wax'),...online},event),g=sim.g;
    const viewEl=select('.view'),status=select('.status strong'),timer=select('.status time'),use=select('[data-cmd=use]');
    const coin=select('[data-cmd=toss]'),lamp=select('[data-cmd=light]'),run=select('[data-cmd=run]');
    const caption=select('.audio-ring'),flash=select('.signal'),tip=select('.notice'),shade=select('.shutter'),energy=select('.energy i');
    const relay=relayControls(game,sim,signal);
    const video=cadence(settings.quality);
    let input,active=false,previous=0,lag=0,noticeEnd=0,alarmEnd=0,frameId=-1;
    const notify=(text,warning=false)=>{
      tip.textContent=text;tip.classList.toggle('urgent',warning);noticeEnd=g.time+(warning?3.1:2.73);
    };
    function halt(){
      active=false;input?.reset();if(raf) clock.cancelAnimationFrame(raf);raf=0;
      sound.pause();
      field?.refresh(true);
    }
    function overlay(content) {
      select('.overlay')?.remove();
      const overlay=document.createElement('div');
      overlay.className='overlay';
      overlay.innerHTML='<div class="paper01" role="dialog" aria-modal="true">'+content+'</div>';
      for(const child of game.children) child.inert=true;
      game.append(overlay);
      return overlay.firstElementChild;
    }
    function unavailable(lost) {
      if(signal.aborted) return;
      halt();
      overlay(title(lost?'描画を中断しました':'描画の準備ができません')+
        '<p>地下揚水棟には WebGL 2 と施設データが必要です。通信やブラウザの設定をご確認ください。庭園の記録はそのまま残ります。</p>'+
        '<div class="pump-actions"><button data-options>設定へ</button><button data-back>庭園へ</button></div>');
      on('[data-options]',intro);on('[data-back]',leave);
    }
    function resume() {
      if(signal.aborted || g.outcome || !view || document.hidden) return;
      select('.overlay')?.remove();
      for(const child of game.children) child.inert=false;
      input.reset();sound.resume();
      active=true;previous=0;video.reset();
      field?.refresh(true);
      if(!raf) raf=clock.requestAnimationFrame(frame);
      select('.hall').focus({preventScroll:true});
    }
    function stop(why) {
      if(!active) return;
      halt();
      const map=why==='map';
      const content=overlay(title(map?'地下１階　平面図':'一時停止')+
        '<p class="accent01">'+sim.goal()+'</p>'+
        '<div class="pump-actions"><button class="go01" data-resume>再開</button><button data-try>やり直す</button><button data-options>設定へ</button></div>'+
        (map?'<canvas width="520" height="440" aria-label="現在地と目標"></canvas><p class="fine">水色の矢印は現在地。A・B を拾い、盤で排水して、出へ。隠はロッカー。誌と録は追加の記録、弁は元栓です。</p>':
        '<p>WASD で移動、スワイプか矢印で方向転換。E で調べ、F で照明を消し、Q で硬貨を投げられます。走る時は Shift。</p>'+footnote)+
        '<div class="pump-actions"><button data-toggle>'+(map?'操作説明':'地図と目標')+'</button><button data-back>庭園に戻る</button></div>');
      if(map) chart(content.querySelector('canvas'),g);
      on('[data-toggle]',()=>{active=true;stop(map?'pause':'map');});
      on('[data-resume]',resume);
      if(field){
        select('[data-try]').textContent='１台に切替';
        select('[data-options]').textContent='退出・設定へ';
        on('[data-try]',()=>{
          const body=overlay(title('１台で続けますか')+
            '<p>協力室を出て、この画面に２Ｐの監視盤を表示します。以降は参考記録です。</p>'+
            '<div class="pump-actions"><button data-keep>協力に戻る</button><button data-cut>１台で続ける</button></div>');
          body.querySelector('[data-keep]').onclick=resume;
          body.querySelector('[data-cut]').onclick=()=>{
            radio.quit();
            g.linked=false;g.resumed=true;
            local();
            resume();
          };
        });
      }else on('[data-try]',()=>launch());
      on('[data-options]',intro);on('[data-back]',leave);
      select('[data-resume]').focus({preventScroll:true});
    }
    function local(){
      field=null;
      select('.field-relay')?.remove();
      game.classList.remove('field-terminal');game.classList.add('pair');
      if(view){view.size();view.draw(g,clock.performance.now());}
      if(active)stop('pause');
      if(!g.outcome){
        notify('１台協力に切り替えました。監視盤で照合できます。',true);
        if(view&&!active&&!select('[data-resume]'))resume();
        if(select('[data-try]')){
          select('[data-try]').textContent='設定へ';on('[data-try]',intro);
          select('[data-options]')?.remove();
        }
      }
    }
    function recap(previous){
      halt();overlay(title(outcomes[previous.outcome][0])+
        '<p>前回の結果を確認しました。協力室で再挑戦できます。</p>'+
        '<div class="pump-actions"><button data-recap>協力室へ</button><button data-options>設定へ</button></div>');
      on('[data-recap]',radio.open);on('[data-options]',intro);
    }
    function event(kind,data) {
      if(kind==='finish') {
        halt();
        field?.finish();
        const body=overlay('');
        report(g,body);
        on('[data-try]',field?radio.open:()=>launch());on('[data-options]',intro);on('[data-back]',leave);
        on('[data-notes]',()=>openArchive('01'));
        select('[data-try]').focus({preventScroll:true});
      } else if(kind==='tip'||kind==='warn') notify(data,kind==='warn');
      else if(kind==='document') {
        const key='01.'+data;
        if(g.mode!=='tour')grant(key);
        const report=reports.find(([id])=>id===key);
        halt();
        overlay(title(report[1],'01-B　 /　RECOVERED')+'<p>'+report[3]+'</p><button class="go01" data-resume>探索を再開</button>');
        on('[data-resume]',resume);
        select('[data-resume]').focus({preventScroll:true});
      } else {
        const at=data && data!==g.player?data:null;
        const gain=({heavy:.92,run:.41,foot:.21,water:.45,breath:.19,chase:.57,alarm:.57,click:.11,door:.48})[kind]??.51;
        if(kind==='chase') alarmEnd=g.time+.94;
        sound.play(kind,at,gain,at && !line(g,g.player,at),.965+.075*Math.random());
      }
    }
    function refresh() {
      function text(el,v){if(el.textContent!==v)el.textContent=v;}
      text(status,sim.goal());text(timer,timeText(g.time).slice(0,-2));
      const prompt=sim.prompt(sim.nearby());
      use.hidden=!prompt;text(use.querySelector('span'),prompt);
      text(coin.querySelector('span'),'投銭 '+g.coins);
      coin.disabled=g.hidden||!g.coins||!!g.throwing;lamp.disabled=run.disabled=!!g.hidden;
      if(lamp.getAttribute('aria-pressed')!==String(g.light)) lamp.setAttribute('aria-pressed',String(g.light));
      shade.hidden=!g.hidden;energy.style.transform='scaleX('+g.stamina+')';
      if(g.time>noticeEnd)text(tip,'');
      flash.classList.toggle('urgent',g.time<alarmEnd);
      const q=g.attention;
      caption.hidden=!settings.caption || !q || q.until<=g.time;
      if(!caption.hidden) {
        caption.style.transform='rotate('+arc(heading(g.player,q),g.player.yaw)+'rad)';
        caption.classList.toggle('close',gap(q,g.player)<5);
      }
      if(field)field.refresh();else relay();
    }
    function frame(now) {
      raf=0;
      if(!active||signal.aborted) return;
      if(field&&document.querySelector('[data-next-modal]'))return stop('pause');
      if(!previous) previous=now;
      if(now-previous>6500) return stop('pause');
      lag+=(now-previous)/1000;previous=now;
      const directions=input.read();
      while(lag+1e-8>=tick && active){sim.step(directions);lag-=tick;}
      if(active && video.ready(now)) {
        sound.listen(g.player);
        view.draw(g,now);refresh();
      }
      if(active)raf=clock.requestAnimationFrame(frame);
    }
    if(field&&!field.attach(sim,{live:()=>active&&!clock.paused,tell:notify,local,recap},viewEl))return;
    try {
      const {createScene}=await render();
      if(signal.aborted) return;
      view=createScene(select('.hall'),g,settings,()=>unavailable(true));
      view.draw(g,0);
    } catch(error) {
      if(!signal.aborted) {
        console.warn('01-B renderer',error);
        unavailable(false);
      }
      return;
    }
    input=bindInput(game,sim,settings,stop,signal);
    window.addEventListener('resize',()=>{
      if(frameId>=0)clock.cancelAnimationFrame(frameId);
      frameId=clock.requestAnimationFrame(()=>{
        if(!signal.aborted && view) {view.size();view.draw(g,clock.performance.now());}
        frameId=-1;
      });
    },{signal});
    signal.addEventListener('abort',()=>{if(frameId>=0)clock.cancelAnimationFrame(frameId);});
    const interrupt=()=>{if(!clock.paused)stop('pause');};
    window.addEventListener('blur',interrupt,{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt();},{signal});
    document.addEventListener('asobi:pause',()=>{input.reset();field?.refresh(true);},{signal});
    document.addEventListener('asobi:resume',()=>field?.refresh(true),{signal});
    window.addEventListener('keydown',e=>{
      if(active||e.defaultPrevented||e.repeat||e.isComposing||clock.paused) return;
      if(e.code==='Escape'||e.code==='KeyP'||e.code==='KeyM') select('[data-resume]')?.click();
    },{signal});
    if(document.hidden) {active=true;stop('pause');return;}
    notify(g.resumed?'途中復帰　巡回を再開・参考記録です':'左上の地図で目標を確認できる');
    refresh();resume();
  }
  intro();
  return ended;
}
