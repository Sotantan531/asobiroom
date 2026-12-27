import {acoustics} from './spatial.js';
import {skin} from './zero/style.js';
import {surface} from './zero/surface.js';
import {sector} from './zero/art.js';
import {steering,reference} from './zero/hand.js';
import {pipes,events,next,begin,allowed,originals,sealed,checkpoint,
  select,able,rotate,aid,undo,tapes,heard,reply,depart} from './zero/case.js';

const eleven=new URL(import.meta.url).pathname.startsWith('/sector-11/');
const three=new URL(eleven?'../vendor/three-0.160.1.js':'../../billiards/vendor/three.module.min.js',import.meta.url).href;
const mesh=new URL('./zero/mesh.js',import.meta.url).href;
const roman=['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'];
const mark=(selector,text)=>{if(selector.textContent!==text)selector.textContent=text;};
const slots=Array.from({length:8},()=>'<i></i>').join('');
const markup=`
  <header class="frame">
    <h2 id="zero-title"><b>00</b> 零号室</h2>
    <button data-cue="sound" aria-pressed="false">音 切</button>
    <button data-cue="help">手引き</button>
    <button data-cue="exit">事件簿へ</button>
  </header>
  <div class="deck">
    <div class="finder">
      <div class="loc"></div><div class="medium">計器を準備中</div>
      <button class="prev" data-cue="prev" aria-label="前の管を向く">‹</button>
      <button class="next" data-cue="next" aria-label="次の管を向く">›</button>
    </div>
    <div class="casepanel"><div class="console">
      <small class="eyebrow"></small><h3 class="goal"></h3>
      <p class="lead"></p>
      <div class="pipes" role="group" aria-label="五つの管">${pipes.map(([n],i)=>
        '<button data-slot="'+i+'"><span>'+n+'</span><b></b></button>').join('')}</div>
      <p class="reading"></p>
      <div class="row" data-steps>
        <button class="step" data-cue="minus">− 1<span>次へ送る</span></button>
        <button class="step" data-cue="plus">＋ 1<span>次から受ける</span></button>
      </div>
      <div class="row" data-balance>
        <button data-cue="undo">一手戻す</button>
        <button data-cue="hint">手掛かり</button>
      </div>
      <div data-echo>
        <div class="tape">
          <span>記録</span><div class="track record" role="img">${slots}</div>
          <span>現場</span><div class="track current" role="img">${slots}</div>
        </div>
        <div class="row">
          <button data-cue="listen">音を調べる</button>
          <button data-cue="answer" class="primary">ここで返事</button>
        </div>
      </div>
      <div class="row" data-seal>
        <button data-cue="page">資料を読む</button>
        <button data-cue="depart">止水して帰る</button>
        <button data-cue="search" class="primary">妹を呼ぶ</button>
      </div>
      <div class="row" data-finale>
        <button data-cue="again" class="primary">もう一つの結末へ</button>
        <button data-cue="new">別の配管に挑戦</button>
        <button data-cue="skip" class="skip">演出を送る</button>
      </div>
      <p role="status" class="ticker"></p>
      <div class="status"><span></span><span></span></div>
    </div></div>
  </div>
  <div class="handbook" role="dialog" aria-modal="true" aria-labelledby="zero-reference" hidden>
    <article><h3 id="zero-reference"></h3><p></p><button>閉じる</button></article>
  </div>`;

const rules=[
  '五つの建物をつなぐ水時計。すべての圧を４に戻すと、記録に残らなかった人の足音が聞こえる。\n\n＋１で右隣の管から１を受け、−１で右隣へ１を送る。11の次は01。圧は０から８まで。緑の印は調整済み。',
  '過去の記録と、今ここで鳴る音を調べる。上の金色が記録、下の緑色が現場。無音でも同じように遊べる。\n\n指示に合う管は毎回一つ。取り違えても、同じ音を何度でも確認できる。',
  '水を止めると、最初の結末へ進める。もう一つの結末を探すなら、五つの棟に残された資料を読む。それぞれの管の数字を合わせ、「妹を呼ぶ」を押す。\n\n足りない資料は元のゲームで手に入る。事件簿から戻っても続きは残る。',
  '「もう一つの結末へ」で最後の選択に戻れる。「別の配管に挑戦」は長い経路で圧をそろえる。集めた資料と結末は残る。',
];

export function enter(dialog,archive) {
  const {has,grant,reports,close}=archive;
  if(!allowed(has)||!dialog.open)throw Error('五区画の記録が必要です');
  const life=new AbortController(),signal=life.signal;
  const save=checkpoint();
  let run=save.run||begin();
  const audio=acoustics(.49);
  let sound=false,beat=-1,timer=0,leaving=false,skipTimer=0;
  const root=document.createElement('section');
  root.className='zero';
  root.innerHTML='<style>'+skin+'</style>'+markup;
  const one=s=>root.querySelector(s),btn=s=>one('[data-cue="'+s+'"]');
  const bind=(s,fn)=>btn(s).addEventListener('click',fn,{signal});
  const tabs=Array.from(root.querySelectorAll('[data-slot]'));
  const log=one('.ticker');
  function notice(copy='',error=false) {
    mark(log,copy);log.classList.toggle('error',error);
  }
  const model=surface(one('.finder'),{run,three,mesh,ready(engine){
    const label=one('.medium');
    label.hidden=engine==='three';
    mark(label,engine==='ink'?'計器図':'計器の数値で操作');
  }});
  const helper=reference(root,{hold});
  function fx(name,value=.51,point=null,rate=1){
    if(!sound||document.hidden||leaving)return;
    audio.play(name,point,value,false,rate);
  }
  function pauseTape(){
    clearTimeout(timer);beat=-1;
  }
  function hold(paused){
    model.hold(paused);
    if(paused) {
      if(beat>=0){pauseTape();update();notice('再生を止めました。もう一度調べられます。');}
      audio.pause();
    }else if(sound)audio.resume();
  }
  function visibility(){hold(document.hidden||helper.open);}
  function leave(){
    if(leaving)return;
    leaving=true;life.abort();pauseTape();clearTimeout(skipTimer);
    audio.close();model.dispose();root.remove();
    dialog.classList.remove('zero-play');
    dialog.setAttribute('aria-labelledby','casebook-title');
    close();
  }
  function cancel(e){
    e.preventDefault();
    if(helper.open)helper.hide();else leave();
  }
  function setButtons(){
    const n=run.slot;
    for(const [i,b] of tabs.entries()){
      const [id,name]=pipes[i];
      const ok=run.phase===0?run.water[i]===4:run.phase===1?!!(run.heard&(1<<i)):has(pipes[i][2]);
      const v=run.phase===0?String(run.water[i]):run.phase===1?ok?'済':'・':String(run.digits[i]);
      b.setAttribute('aria-pressed',String(n===i));
      b.setAttribute('aria-label',id+' '+name+(run.phase===1?(ok?'　再生済み':'　未再生'):'　'+v));
      mark(b.querySelector('b'),v);b.classList.toggle('ok',ok);
    }
    btn('minus').disabled=!able(run,-1);btn('plus').disabled=!able(run,1);
    btn('undo').disabled=!run.steps.length;
    btn('search').disabled=!originals(has);
    btn('answer').disabled=beat>=0||!(run.heard&(1<<n));
    mark(btn('listen'),beat>=0?'再生を止める':(run.heard&(1<<n))?'もう一度聞く':'音を調べる');
    mark(btn('minus').querySelector('span'),run.phase===0?'次へ送る':'刻印を戻す');
    mark(btn('plus').querySelector('span'),run.phase===0?'次から受ける':'刻印を進める');
    for(const key of ['prev','next'])btn(key).hidden=sealed(run.phase);
    one('[data-balance]').hidden=run.phase!==0;
    one('[data-echo]').hidden=run.phase!==1;
    one('[data-seal]').hidden=run.phase!==2;
    one('[data-finale]').hidden=!sealed(run.phase);
    one('[data-steps]').hidden=run.phase!==0&&run.phase!==2;
    one('.pipes').hidden=one('.reading').hidden=sealed(run.phase);
  }
  function playback(){
    if(run.phase!==1)return;
    const found=tapes(run.seed,run.round)[run.slot];
    const known=!!(run.heard&(1<<run.slot));
    for(const old of [true,false]){
      const track=one(old?'.record':'.current');
      const marks=old?found.record:found.sound;
      const numbers=[];
      for(let i=0;i<8;i++){
        const el=track.children[i];
        const seen=old||beat<0&&known||i<=beat;
        if(seen&&marks[i])numbers.push(i+1);
        el.classList.toggle('pending',!seen);
        el.classList.toggle('active',i===beat);
        el.classList.toggle('mark',seen&&marks[i]);
      }
      track.setAttribute('aria-label',numbers.length?'足音は'+numbers.join('、')+'拍目':'未再生');
    }
  }
  function update(rotation=0){
    const i=run.slot,f=run.phase;
    const [id,name]=pipes[i],nextId=pipes[next(i)][0];
    const total=pipes.filter(([, ,id])=>has(id)).length;
    const last=sealed(f);
    const final=last&&reports.find(x=>x[0]===(f===4?'00.voice':'00.ending'));
    mark(one('.loc'),last?'鷺沢研究所　零号室':roman[i]+'　'+name);
    mark(one('.eyebrow'),last?'00　／　調査終了':f===1?'第２工程　／　'+(run.round+1)+' 回目　全３回':
      f===0?'第１工程　／　'+(run.deep?'深層の分水弁':'分水弁'):'最終工程　／　資料 '+total+'・５');
    mark(one('.goal'),last?final[1]:f===0?'全ての水圧を４に':f===1?events[run.round][0]+'を探す':'五つの刻印');
    mark(one('.lead'),last?final[3]:f===0?'＋１で次の管から水を受け、−１で次へ送る。11の次は01。':
      f===1?events[run.round][1]+' 金色と緑の列を比べよう。':
      originals(has)?'五つの資料がそろった。各弁の目盛りを合わせて妹を呼ぶか、水を止めて帰ろう。':
      '止水すると帰れる。もう一つの結末には五つの資料が必要だ。');
    const idle=f===0&&!able(run,-1)&&!able(run,1);
    mark(one('.reading'),idle?id+' と '+nextId+' は動かない。別の管へ。':
      f===0?id+' '+name+'　 ⇄　'+nextId+' '+pipes[next(i)][1]:
      id+' '+name+'　'+(f===2?(has(pipes[i][2])?'資料あり':'資料なし'):'八拍の足音'));
    one('.casepanel').classList.toggle('finish',last);
    mark(one('.status span'),run.turns+' 手　／　手掛かり '+run.hints+'　誤り '+run.wrong);
    mark(one('.status span:last-child'),save.available?'端末に自動保存':'保存できません');
    setButtons();playback();model.update(run,rotation);
    const a=i*sector;
    audio.listen({x:0,y:1.59,z:0,yaw:a,pitch:0});
  }
  function change(rotation=0) {
    save.save(run);update(rotation);
  }
  function focus(){
    one('.casepanel').scrollTop=0;
    (sealed(run.phase)?btn('again'):tabs[run.slot]).focus({preventScroll:true});
  }
  function pick(i){
    if(!select(run,i))return;
    pauseTape();notice();fx('click',.26);change();
  }
  function navigate(direction){
    pick((run.slot+direction+5)%5);
  }
  function turn(delta) {
    if(!rotate(run,delta))return;
    fx('relay',.38,null,delta===1?1.14:.87);
    if(run.phase===1){
      grant('00.relay');fx('pump',.49);
      notice('水位がそろった。配管に足音が戻る。');
      change(delta);focus();
    }else {notice();change(delta);}
  }
  function back(){
    const last=run.steps.at(-1);
    if(undo(run)){notice();fx('click');change(-Math.sign(last));}
  }
  function hint(){
    const step=aid(run.water);
    if(!step)return;
    run.hints++;select(run,step.i);
    change();
    notice('あと最短'+step.remaining+'手。'+pipes[step.i][0]+' を '+(step.delta===1?'＋１':'−１')+'。');
  }
  function listen(){
    if(run.phase!==1||helper.open)return;
    if(beat>=0){pauseTape();notice();update();return;}
    notice();
    const tape=tapes(run.seed,run.round)[run.slot];
    const direction=sector*run.slot;
    const start=performance.now();
    function step(i){
      if(signal.aborted||document.hidden||helper.open)return;
      if(i===8){
        beat=-1;heard(run);change();return;
      }
      beat=i;
      if(tape.sound[i]){
        const a=direction+(i%2?.16:-.16);
        const range=4.27-i*.27;
        fx('heavy',.66,{x:range*Math.sin(a),y:.19,z:-range*Math.cos(a)},.92+run.slot*.069);
        model.strike();
      }
      playback();
      if(!i)setButtons();
      const delay=Math.max(75,start+(i+1)*315-performance.now());
      timer=setTimeout(()=>step(i+1),delay);
    }
    step(0);
  }
  function answer(){
    if(run.phase!==1||beat>=0)return;
    const result=reply(run);
    if(result==='same'){
      notice('ここは録音どおり。別の管を調べよう。',true);fx('knock');
    }else if(result==='open'){
      notice('奥の壁から小さな返事があった。');fx('door');
    }else if(result==='next'){
      notice('正しい管だ。次の記録を調べよう。');fx('relay');
    }else return;
    change();focus();
  }
  function finish(secret){
    if(!depart(run,secret,has)){
      notice('印が合わない。資料と照らし合わせよう。',true);
      fx('knock');change();return;
    }
    const proof=secret?'00.voice':'00.ending';
    grant(proof);
    notice();fx('creak',.62);
    fx(secret?'whisper':'water',.44,{x:0,y:1.71,z:-1.5});
    btn('skip').hidden=matchMedia('(prefers-reduced-motion:reduce)').matches;
    skipTimer=setTimeout(()=>{btn('skip').hidden=true;},4050);
    change();focus();
  }
  bind('skip',()=>{model.skip();btn('skip').hidden=true;btn('again').focus();});
  bind('again',()=>{
    clearTimeout(skipTimer);
    run.phase=2;notice('五つの刻印から再開。');change();focus();
  });
  bind('new',()=>{
    clearTimeout(skipTimer);
    run=begin(undefined,true);notice('水圧の偏りが大きい配管です。');change();focus();
  });
  bind('page',()=>{
    const key=pipes[run.slot][2];
    const page=reports.find(([id])=>id===key);
    helper.show(has(key)?page[1]:'未回収の資料',has(key)?page[3]:'入手方法\n'+page[2]);
  });
  bind('help',()=>{
    helper.show('水時計の操作',rules[Math.min(3,run.phase)]+
      '\n\n左右の矢印か横スワイプで管を選ぶ。赤いハンドルをドラッグして弁を回せる。'+
      '\n\nキーボード　← → 選択、↑ ↓ 調整、Z 一手戻す、L 音を調べる。');
  });
  bind('sound',()=>{
    sound=!sound;
    btn('sound').setAttribute('aria-pressed',String(sound));
    mark(btn('sound'),sound?'音 入':'音 切');
    if(sound){audio.start();audio.resume();fx('relay');}else audio.pause();
  });
  bind('exit',leave);
  bind('prev',()=>navigate(-1));bind('next',()=>navigate(1));
  bind('minus',()=>turn(-1));bind('plus',()=>turn(1));
  bind('undo',back);bind('hint',hint);bind('listen',listen);bind('answer',answer);
  bind('depart',()=>finish(false));bind('search',()=>finish(true));
  for(const [i,b] of tabs.entries())b.addEventListener('click',()=>pick(i),{signal});
  steering(root,{wheel:()=>model.wheel,locked:()=>helper.open||sealed(run.phase),
    canTurn:()=>run.phase===0||run.phase===2,turn,select:navigate,undo:back,listen},signal);
  dialog.addEventListener('cancel',cancel,{signal});
  dialog.addEventListener('close',leave,{signal});
  document.addEventListener('visibilitychange',visibility,{signal});
  window.addEventListener('pagehide',e=>{if(e.persisted)hold(true);else leave();},{signal});
  window.addEventListener('pageshow',visibility,{signal});
  dialog.append(root);dialog.classList.add('zero-play');
  dialog.setAttribute('aria-labelledby','zero-title');
  dialog.scrollTop=0;
  if(save.run)notice(sealed(run.phase)?'前回の結末です。':'続きから再開しました。');
  btn('skip').hidden=true;
  change();focus();
}
