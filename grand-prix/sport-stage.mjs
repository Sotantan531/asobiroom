import { disciplines } from './sport-shared.mjs';
import { optionsPanel, stadiumSound } from './stadium-kit.mjs';

const gp=window.AsobiGrandPrix;
const id=document.body.dataset.track;
const event=disciplines[id];
const $=name=>document.getElementById(name);
const classes={
  kyudo:()=>import('./kyudo-court.mjs'),
  billiards:()=>import('./billiards-court.mjs'),
  bowling:()=>import('./bowling-court.mjs')
};
document.body.innerHTML=`
  <div id="eventPage">
    <div id="sportBar">
      <div><strong id="eventMode"></strong><span id="sportCounter"></span></div>
      <div id="attempts" aria-label="各回の得点"></div>
      <output id="sportPoints"></output>
      <button id="sportHelp">遊び方</button>
      <button id="sportSetup">設定</button>
    </div>
    <div id="pitch">
      <canvas id="gameCanvas" tabindex="0"></canvas><canvas id="poolInk" aria-hidden="true"></canvas>
      <div id="inside"></div>
      <div id="sportMessage" role="status" hidden></div>
      <div id="award" hidden>
        <div><strong id="sportResult"></strong><p id="sportReason"></p></div>
        <button id="spotlight">リプレイ</button><button id="proceed" class="action"></button>
      </div>
    </div>
    <div id="controls"></div>
  </div>
  <dialog id="sportOptions"></dialog>
  <dialog id="how">
    <form method="dialog">
      <div class="options-head"><strong id="howTitle"></strong><button>戻る</button></div>
      <p id="howText"></p><div id="details"></div>
      <p id="timerHint"></p><button class="action">競技に戻る</button>
    </form>
  </dialog>`;
$('eventMode').textContent=event.mode;
$('howTitle').textContent=event.title;
$('howText').textContent=event.rules;
$('timerHint').textContent=gp.daily?'デイリー大会は日本時間の0時更新です。説明や設定を開いている間は競技を一時停止します。':gp.online?'オンラインの手番は1人4分。説明中も残り時間は進みます。':
  '他のゲームの記録やプロフィールには影響しません。';
$('gameCanvas').setAttribute('aria-label',event.mode+'の競技画面');
const rows=[];
const dots=Array.from({length:event.attempts},(_,i)=>{
  const d=document.createElement('span');d.textContent=i+1;
  $('attempts').append(d);return d;
});
const signal=new AbortController();
let index=0,phase='opening',raf=0,previous=0,alive=true,active=false,dirty=true;
let court,local,receipt,captured=false,messageTimer=0;
const replay=gp.replay?.clip;
const timed=()=>gp.online&&!gp.daily;
const total=()=>rows.reduce((s,v)=>s+v.points,0);
const overlay=()=>document.querySelector('dialog[open]');
const ctx={
  $,seed:gp.seed,replay:!!replay,signal:signal.signal,
  get online(){return !!gp.online;},
  canvas:$('gameCanvas'),ink:$('poolInk'),surface:$('pitch'),inside:$('inside'),
  commands:$('controls'),details:$('details'),
  get index(){return index;},get phase(){return phase;},
  get quiet(){return settings.values.reduced||settings.values.still;},
  get reduced(){return settings.values.reduced;},
  get enabled(){return active&&phase==='aim'&&!overlay()&&!document.hidden;},
  launch,settle,resize,wake,tell,
  still(){
    if(captured||phase!=='flight'||replay||!gp.still)return;
    captured=true;
    gp.still(index,[...ctx.surface.querySelectorAll('canvas')]);
  },
  note(title,description){
    const p=document.createElement('p'),b=document.createElement('b');
    b.textContent=title+'　';p.append(b,description);
    $('details').append(p);
  }
};
const settings=optionsPanel(ctx,$('sportOptions'));
ctx.sound=stadiumSound(settings.values,!!replay);
ctx.graphics=settings.graphics;
ctx.ratio=settings.ratio;

function phaseIs(next){
  phase=next;
  document.body.dataset.phase=next;
  const enabled=next==='aim';
  $('controls').inert=!enabled;
  $('inside').inert=!enabled;
  $('award').hidden=next!=='result';
}
function tell(text,time=2600){
  clearTimeout(messageTimer);
  const node=$('sportMessage');
  node.hidden=!text;node.textContent=text;
  if(time&&text)messageTimer=setTimeout(()=>{node.hidden=true;},time);
}
function refresh(){
  $('sportCounter').textContent=(index+1)+' / '+event.attempts+event.unit;
  $('sportPoints').textContent=total().toLocaleString('ja-JP')+' 点';
  dots.forEach((d,i)=>{
    d.dataset.kind=rows[i]?(rows[i].points?'done':'miss'):index===i?'current':'later';
    d.textContent=rows[i]?.points??(i+1);
    d.title=(i+1)+event.unit+'目'+(rows[i]?' '+rows[i].points+'点':'');
  });
}
function resize(){
  if(!alive||!court)return;
  const w=ctx.surface.clientWidth,h=ctx.surface.clientHeight;
  if(w&&h)court.resize(w,h,ctx.ratio(w,h));
  wake();
}
function wake(){
  if(!alive)return;
  dirty=true;
  if(active&&!raf&&!document.hidden)raf=requestAnimationFrame(frame);
}
function frame(now){
  raf=0;
  if(!alive||!active||document.hidden||(!timed()&&overlay())){
    previous=0;return;
  }
  const elapsed=previous?now-previous:0;
  if(!dirty&&previous&&elapsed<1000/settings.cap()-.65){
    raf=requestAnimationFrame(frame);return;
  }
  dirty=false;
  previous=now;
  const moving=court.frame(Math.max(0,Math.min(.32,elapsed/1000)));
  if((moving||dirty)&&!raf)raf=requestAnimationFrame(frame);
  else if(!raf)previous=0;
}
function prepare(n){
  index=n;
  local=receipt=null;
  captured=false;
  tell('');
  phaseIs('aim');refresh();
  court.setup(n);
  previous=0;
  ctx.canvas.focus({preventScroll:true});
  wake();
}
function launch(move){
  if(!ctx.enabled||!court.valid(move))return false;
  tell('');
  phaseIs('flight');
  const here=index;
  const accepted=gp.commit?.(here,move);
  Promise.resolve(accepted).then(answer=>{
    if(!alive||here!==index)return;
    receipt={move,points:answer?.points,issue:answer?.issue};
    finishStroke();
  }).catch(()=>{
    if(!alive)return;
    tell('接続の復帰を待っています。',0);
  });
  court.begin(move,false);
  wake();
  return true;
}
function settle(value){
  if(!alive)return;
  if(phase==='review'){
    if(replay){
      phaseIs('done');
      rows.push({move:replay.move,points:value.points});
      refresh();
      gp.replay.landed(value);
      return;
    }
    show();
    return;
  }
  if(phase!=='flight')return;
  local=value;
  phaseIs('confirm');
  if(!receipt)tell('記録を照合中…',0);
  finishStroke();
}
function finishStroke(){
  if(!local||!receipt||phase!=='confirm')return;
  const {move,points,issue}=receipt;
  tell(issue||'',issue?5000:0);
  const score=Number.isSafeInteger(points)?points:local.points;
  rows.push({move,points:score});
  const corrected=score!==local.points;
  const [headline,body]=court.describe(local);
  $('sportResult').textContent=(corrected?(gp.daily?'大会記録':'対戦の記録'):headline)+'　+'+score+'点';
  $('sportReason').textContent=corrected?'端末の表示と異なったため'+(gp.daily?'大会':'ルーム')+'の判定を採用しました。':body;
  show();
}
function show(){
  phaseIs('result');
  refresh();
  $('proceed').textContent=rows.length===event.attempts?'結果へ':'次の'+event.unit+'へ';
  if(!overlay())$('proceed').focus({preventScroll:true});
}
function watch(row){
  tell('');
  phaseIs('review');
  court.setup(index);
  court.begin(row.move,true);
  previous=0;wake();
}
$('proceed').onclick=()=>{
  if(phase!=='result')return;
  if(rows.length<event.attempts)return prepare(index+1);
  phaseIs('done');
  gp.finish(total(),rows.map(r=>r.move),rows);
};
$('spotlight').onclick=()=>{if(phase==='result')watch(rows[index]);};
function help(dialog){
  if(!active||replay||overlay())return;
  court.cancel?.();
  if(!timed())previous=0;
  dialog.showModal();
}
$('sportSetup').onclick=()=>help($('sportOptions'));
$('sportHelp').onclick=()=>help($('how'));
for(const d of document.querySelectorAll('dialog'))d.onclose=()=>{
  if(!timed())previous=0;
  wake();
};
document.addEventListener('visibilitychange',()=>{
  previous=0;
  if(document.hidden){
    court?.cancel?.();
    if(!timed()&&!replay)help($('sportOptions'));
  }else wake();
},{signal:ctx.signal});
for(const e of ['pointerdown','keydown'])document.addEventListener(e,()=>ctx.sound.wake(),
  {signal:ctx.signal,capture:true});

const sizeWatch=new ResizeObserver(resize);
function dispose(){
  if(!alive)return;
  active=alive=false;
  signal.abort();
  sizeWatch.disconnect();
  cancelAnimationFrame(raf);
  clearTimeout(messageTimer);
  ctx.sound.dispose();
  court?.dispose?.();
}
gp.cleanup?.(dispose);
window.addEventListener('pagehide',dispose,{once:true});

async function init(){
  const {mount}=await classes[id]();
  if(!alive)return;
  court=mount(ctx);
  sizeWatch.observe(ctx.surface);
  resize();
  if(replay){
    index=replay.index;
    rows.push(...(replay.prior||[]));
    if(!court.valid(replay.move))throw Error('Invalid replay');
  }
  refresh();
  court.setup(index);
  resize();
  court.frame(0);
  gp.ready(()=>{
    active=true;
    ctx.sound.wake();
    if(replay)return watch(replay);
    // A daily challenge can opt in to a board only when Start is tapped.
    // Delay resolving the ledger until the host has confirmed that choice.
    $('venueClock').textContent=timed()?'オンラインの制限時間は進みます。':'競技を一時停止しています。';
    for(const old of gp.prior||[]){
      if(rows.length>=event.attempts||!court.valid(old.move))throw Error('Invalid checkpoint');
      const points=gp.online?old.points:court.resolve(gp.seed,rows.length,old.move).points;
      rows.push({move:old.move,points});
    }
    index=Math.min(event.attempts-1,rows.length);
    if(rows.length===event.attempts){
      court.setup(index);
      $('sportResult').textContent='全'+event.attempts+event.unit+'の記録を復元';
      $('sportReason').textContent='結果に進んでください。再度プレイする必要はありません。';
      return show();
    }
    prepare(index);
    if(index>0)tell((index+1)+event.unit+'目から再開します。');
  });
}
init().catch(err=>{if(alive)gp.failed?.(err);});
