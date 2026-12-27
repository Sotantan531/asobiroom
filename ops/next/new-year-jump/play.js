import {festival,measure,poseAt,quantize,jst} from './solstice.js';

export function liveGame(api) {
  const {add,button,clock,view,audio,scene,soft,done,back}=api;
  let frame,timer,round,go,offset=0,when,begin;
  let output,pads,status,meter,progress,started=false,finished=false;
  let playingClock;
  const keys=['KeyA','KeyS','KeyK','KeyL'];
  const tick=()=>playingClock.performance.now();
  const getZero=()=>round?.kind==='bell'?round.target-offset:when;
  function schedule(){
    if(!frame&&!document.hidden)frame=playingClock.requestAnimationFrame(step);
  }
  function step(){
    frame=0;
    if(!round||finished||document.hidden)return;
    const t=tick(),zero=getZero(),elapsed=t-zero;
    const {kind,month,taps,length,cut}=round;
    const ready=elapsed>=-length;
    if(!ready){
      status.textContent=kind==='real'?jst(round.target).replace('T',' ')+' JST':'全員で同時にジャンプ';
      const sec=Math.ceil(-elapsed/1000);
      output.textContent=sec>86400?Math.floor(sec/86400)+'日 '+Math.floor(sec/3600%24)+'時間':
        sec>3600?Math.floor(sec/3600)+'時間 '+Math.floor(sec/60%60)+'分':
        sec>60?Math.floor(sec/60)+'分 '+sec%60+'秒':sec+'秒前';
      meter.textContent='残り'+Math.round(length/1000)+'秒でカウント開始';
      if(elapsed<-length-1100){timer=playingClock.setTimeout(schedule,Math.min(30000,-elapsed-length-1000));return;}
      schedule();return;
    }
    if(!started){
      started=true;begin=zero-length;
      status.textContent=round.caption;
      pads.forEach((b,i)=>b.disabled=round.taps[i]!==null);
      if(kind!=='real'||elapsed<-2400)audio.intro([5,1,6,2][month%4]);
      if(kind!=='learn'&&kind!=='invite')window.asobiActivity?.play('new-year-jump');
    }
    const visible=elapsed<=-cut||!cut||elapsed>=0;
    const blind=!visible&&elapsed<0;
    const digits=Math.min(0,elapsed);
    output.textContent=blind?'• • •':(-digits/1000).toFixed(3);
    output.classList.toggle('covered',blind);
    const guide=kind==='learn'&&elapsed<0;
    if(guide){
      progress.hidden=false;
      progress.value=Math.max(0,Math.min(100,100+elapsed/30));
    }else progress.hidden=true;
    const ok=taps.some(tap=>measure(tap).ok);
    meter.textContent=elapsed>=0?(ok?'空中でお祝い！':'カウント終了'):
      blind?'体内時計で合わせよう':guide&&elapsed>=-600?'跳ぶタイミング！':
      round.count>1?'それぞれの色でジャンプ':'0.300 秒前にジャンプ';
    if(elapsed>=0&&!go){
      go=true;
      if(ok)audio.midnight(taps.some(tap=>measure(tap).stars===3));else audio.miss();
    }
    const moving=taps.some(tap=>tap!==null&&elapsed-tap<=902);
    const fireworks=ok&&elapsed>=0&&!soft.matches&&elapsed<=1560;
    scene.draw(t,taps.map(tap=>poseAt(elapsed,tap)),!moving&&!fireworks,fireworks?elapsed/1000:0);
    if(elapsed>=1550||(elapsed>=440&&soft.matches&&taps.every(v=>v!==null))){
      const final=round;
      finished=true;
      if(kind==='bell'){
        // Save the pending result in this tab only. A reconnect reuses
        // the same turn, so posting twice cannot advance another round.
        const tap=quantize(taps[0]);
        final.taps=[tap];
        window.AsobiNext.post(measure(tap).value,{tap});
        status.textContent='対戦結果を待っています';
        output.textContent=measure(tap).value+' pt';
        meter.textContent='全員の記録が届くと結果を発表します';
        return;
      }
      round=null;done(final);return;
    }
    if(!moving&&!fireworks&&soft.matches&&blind){
      timer=playingClock.setTimeout(schedule,Math.max(0,-elapsed-35));
      return;
    }
    schedule();
  }
  function jump(i,event){
    if(!round||!started||finished||round.taps[i]!==null||playingClock.paused||document.hidden)return;
    const now=tick();
    const stamp=playingClock.stamp?.(event.timeStamp)??event.timeStamp;
    const t=stamp>=begin&&stamp<=now?stamp:now;
    const tap=t-getZero();
    if(tap>1300||tap<-round.length)return;
    round.taps[i]=round.kind==='cup'||round.kind==='bell'?quantize(tap):tap;
    if(round.kind==='bell')remember(round);
    pads[i].disabled=true;pads[i].classList.add('tapped');
    audio.launch();
    playingClock.clearTimeout(timer);schedule();
  }
  function keyboard(e){
    if(!round||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(e.code==='Escape'&&round.kind!=='bell'){back(round);return;}
    const index=round.count===1?e.code==='Space'?0:-1:keys.indexOf(e.code);
    if(index>=0&&index<round.count){e.preventDefault();jump(index,e);}
  }
  function remember(r){
    try{sessionStorage.setItem('asobiroom:next:bell:attempt:v1',JSON.stringify({
      turn:r.turn,seed:r.seed,target:r.target,seat:r.seat,tap:r.taps[0]
    }));}catch{}
  }
  function remembered(r){
    try{
      const x=JSON.parse(sessionStorage.getItem('asobiroom:next:bell:attempt:v1'));
      if(x?.turn===r.turn&&x.seed===r.seed&&x.target===r.target&&x.seat===r.seat&&
        Number.isFinite(x.tap)&&x.tap>=-r.length&&x.tap<=1300)return x.tap;
    }catch{}
    return null;
  }
  function release(){
    if(playingClock){
      playingClock.cancelAnimationFrame(frame);
      playingClock.clearTimeout(timer);
    }
    frame=timer=0;round=null;
  }
  function start(r){
    release();go=started=finished=false;
    const {month,count=1,kind}=r;
    playingClock=['real','bell'].includes(kind)?globalThis:clock;
    round={...r,id:crypto.randomUUID(),count,taps:Array(count).fill(null)};
    if(kind==='bell'){
      offset=r.skew;
      round.taps[0]=remembered(round);
    }
    scene.build(month,count);scene.layout='play';scene.angle=0;
    const bar=add(view,'div','', 'ft-count');
    if(kind==='bell')bar.classList.add('sync');
    status=add(bar,'span',r.caption);
    output=add(bar,'output','');
    output.setAttribute('aria-live','off');
    meter=add(bar,'span','');
    progress=add(bar,'progress');progress.max=100;progress.hidden=true;
    progress.setAttribute('aria-label','目標までの3秒。90%で頂点に合う');
    if(kind!=='bell')button(view,'戻る',()=>back(round),'ft-back');
    const deck=add(view,'div','', 'ft-pads');
    deck.style.setProperty('--players',count);
    pads=round.taps.map((tap,i)=>{
      const b=button(deck,count>1?(i+1)+'P':'JUMP',()=>{},'ft-pad');
      add(b,'small',count>1?keys[i].slice(3):'タップ / SPACE');
      b.disabled=true;
      b.onpointerdown=e=>{if(e.button===0){e.preventDefault();jump(i,e);}};
      b.onclick=e=>{if(!e.detail)jump(i,e);};
      b.oncontextmenu=e=>e.preventDefault();
      if(tap!==null)b.classList.add('tapped');
      return b;
    });
    audio.unlock();
    scene.draw(tick(),round.taps.map(()=>poseAt(-5000,null)),true,0,true);
    when=kind==='real'?tick()+r.target-Date.now():tick()+r.length;
    begin=getZero()-r.length;
    if(kind==='bell'&&r.score!=null){
      finished=true;status.textContent='記録送信済み';output.textContent=r.score+' pt';meter.textContent='ほかの参加者を待っています。';
    }else step();
  }
  document.addEventListener('visibilitychange',()=>{
    if(!round||finished)return;
    playingClock.cancelAnimationFrame(frame);playingClock.clearTimeout(timer);frame=0;
    if(document.hidden)return;
    if(round.kind==='real')when=tick()+round.target-Date.now();
    schedule();
  });
  return {start,release,keyboard,active:()=>!!round,kind:()=>round?.kind,
    sync(skew){if(round?.kind==='bell'&&!started)offset=skew;},
    finish:()=>round
  };
}
