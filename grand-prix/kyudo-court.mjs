import {
  startDraw, dragDraw, tickDraw, drawCue, paceCue
} from '../kyudo-range/draw-control.js?v=kyudo20261227';
import { rangeStage } from './kyudo-hall.mjs';
import { layout, anchor, history, release, resolve, valid, breath, holdLimit } from './kyudo-round.mjs';
import { clamp } from './sport-shared.mjs';

const directions=['ArrowUp','ArrowLeft','ArrowDown'];
const parts=['打起し','大三','引分け','会'];
const initial=Object.freeze({x:0,y:0});
const now=()=>performance.now();

export function mount(ctx){
  const {$,canvas,signal}=ctx;
  ctx.inside.innerHTML=`
    <div class="score-flag" id="rangeFlag">
      <strong id="rangeWind"></strong>
      <span id="windHint"></span>
    </div>
    <div id="arrowSight" aria-hidden="true" hidden></div>
    <svg aria-hidden="true" id="drawTrace" hidden>
      <path id="drawRoad" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle id="drawGoal" r="11"/><circle id="drawHere" r="5"/>
    </svg>
    <output id="rangeHint"></output>`;
  ctx.commands.innerHTML=`
    <div class="range-controls">
      <div id="arrowForm">
        <div class="form-row">
          <strong id="drawPrompt"></strong>
          <output id="drawData"></output>
        </div>
        <div class="form-meter"><span></span></div>
        <small id="drawNote"></small>
      </div>
      <div id="arrowActions">
        <button id="drawReset">引き直す</button>
        <button id="drawGuide">補助で引く</button>
        <button id="shoot" class="action" disabled>離す</button>
      </div>
    </div>`;
  ctx.note('手で引く','画面の下半分を長押しし、上へ、内側へ横、斜め下へ動かします。速く振りすぎると矢が弦から外れ、その1射は0点。引けたら指先で照準を合わせ、離して放ちます。');
  ctx.note('矢印か補助','↑ ← ↓を順に1本ずつ長押し。補助ではリズムを合わせて自動で引きます。引き終わったら、矢印か画面上のドラッグで狙い、「離す」またはSpaceで放ちます。');
  ctx.note('射形','集中が100%になるのを待って、横風と逆へ少しずらすのがコツです。会が10秒を超えると揺れが大きくなり、13秒で離れます。引き直しても横風や的は同じです。');
  const meter=$('arrowForm').querySelector('.form-meter span');
  const scene=rangeStage(ctx),keys=new Set();
  let spec,aim,stroke,anchorAt=0,phase='breathe',age=0,opening=0,since=0,epoch=0,last=0,
    breathMS=0,gesture=null,assist=false,drawMS=0,holdMS=0,path=[],full=false;
  let result=null,replay=false,landed=false,ended=false,w=1,h=1;
  const wind=()=> (spec.wind<0?'← ':'→ ')+Math.abs(spec.wind).toFixed(1)+' m/s';
  const ready=()=>ctx.enabled&&!result;
  function screen(prompt,data,note,fill,caption=''){
    $('drawPrompt').textContent=prompt;
    $('drawData').textContent=data;
    $('drawNote').textContent=note;
    $('rangeHint').hidden=!caption;
    $('rangeHint').textContent=caption;
    meter.style.transform='scaleX('+clamp(fill,0,1)+')';
  }
  function endGesture(){
    const old=gesture;
    gesture=null;
    if(old&&canvas.hasPointerCapture(old.id))canvas.releasePointerCapture(old.id);
    $('drawTrace').hidden=true;
    keys.clear();
  }
  function reset(){
    endGesture();
    stroke=null;phase='breathe';aim={...spec.aim};assist=false;full=false;
    path=[];anchorAt=0;age=drawMS=holdMS=0;epoch=last=now();
    $('drawGuide').disabled=false;
    $('drawReset').disabled=true;
    $('shoot').disabled=true;
    $('rangeWind').textContent=wind();
    $('windHint').textContent=spec.wind<0?'右へ補正':'左へ補正';
    ctx.wake();
  }
  function setup(index){
    spec=layout(ctx.seed,index);
    replay=landed=ended=false;
    since=0;result=null;
    reset();
  }
  function guide(){
    if(!gesture?.drawing||!stroke||stroke.part===3){
      $('drawTrace').hidden=true;
      return;
    }
    const {side,span,lift}=stroke;
    const ox=gesture.ox,oy=gesture.oy;
    const path=[[ox,oy],[ox,oy-lift],[ox+span*side*.62,oy-lift],[ox+span*side*1.11,oy-lift*.31]];
    $('drawTrace').hidden=false;
    $('drawRoad').setAttribute('d','M'+path.map(p=>p.join(' ')).join(' L'));
    const [x,y]=path[stroke.part+1];
    $('drawGoal').setAttribute('cx',x);
    $('drawGoal').setAttribute('cy',y);
    $('drawHere').setAttribute('cx',gesture.x);
    $('drawHere').setAttribute('cy',gesture.y);
  }
  function start(x,y,keyboard,auto=false){
    if(!ready()||stroke)return;
    opening=last=now();
    breathMS=(opening-epoch)%2600;
    phase='uchi';age=0;
    stroke=startDraw(w,h,x,y,keyboard);
    assist=auto;
    $('drawGuide').disabled=true;
    $('drawReset').disabled=false;
    ctx.sound.cue('click');
    guide();
    ctx.wake();
  }
  const packed=()=>release({breathMS,drawMS,stroke,holdMS,path,aim});
  function commit(){
    if(!ready()||!stroke)return;
    const move=packed();
    if(!ctx.launch(move)){
      ctx.tell('引き方を確認してください。');
      reset();
    }
  }
  function nudge(dx,dy,gain){
    aim.x=clamp(aim.x+dx*gain,-.024,.024);
    aim.y=clamp(aim.y-dy*gain,-.024,.024);
  }
  // Advance by input timestamps. A stalled frame must neither turn a slow
  // hand into a flick nor count as an extra keyboard movement.
  function input(t=now()){
    if(!ready()||!stroke)return;
    t=Math.max(last,t);
    let left=(t-last)/1000;
    if(phase!=='kai'){
      if(t-opening>239000)return reset();
      while(left>1e-8){
        const dt=Math.min(.025,left);
        const before=stroke.part;
        const pressure=assist?new Set([directions[before]]):keys;
        const next=tickDraw(stroke,dt,pressure);
        left-=dt;
        if(before!==stroke.part)ctx.sound.cue('click');
        phase=next.state;age=next.age;
        if(phase==='kai'){
          anchorAt=t-left*1000;
          keys.clear();
          $('shoot').disabled=false;
          break;
        }
      }
      drawMS=(anchorAt||t)-opening;
    }
    if(phase==='kai'){
      const elapsed=Math.min(holdLimit,Math.round(t-anchorAt));
      if(keys.size){
        const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
        nudge(axis('ArrowRight','ArrowLeft'),axis('ArrowDown','ArrowUp'),.011*left);
      }
      holdMS=elapsed;
      history(path,holdMS,aim);
      age=holdMS/1000;
      if(elapsed>=holdLimit)return commit();
    }
    last=t;
    guide();
  }
  const local=e=>{
    const b=canvas.getBoundingClientRect();
    return {x:e.clientX-b.left,y:e.clientY-b.top};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(!ready()||gesture||e.button!==0||!e.isPrimary)return;
    if(stroke&&phase!=='kai')return;
    const {x,y}=local(e);
    e.preventDefault();
    canvas.focus({preventScroll:true});
    const drawing=!stroke;
    gesture={id:e.pointerId,x,y,ox:x,oy:y,drawing};
    canvas.setPointerCapture(e.pointerId);
    if(drawing)start(x,y,false);
  },{signal});
  function drag(e){
    if(!ready()||!gesture||gesture.id!==e.pointerId)return;
    const {x,y}=local(e);
    input();
    if(!gesture||!ready())return;
    const dx=x-gesture.x,dy=y-gesture.y;
    gesture.x=x;gesture.y=y;
    if(!dx&&!dy)return;
    if(phase==='kai')nudge(dx,dy,.099/clamp(w,340,1250));
    else{
      dragDraw(stroke,dx,dy);
      if(stroke.fault!=null)return commit();
      guide();
    }
    ctx.wake();
  }
  canvas.addEventListener('pointermove',drag,{signal});
  canvas.addEventListener('pointerup',e=>{
    if(!ready()||!gesture||gesture.id!==e.pointerId)return;
    drag(e);
    if(!gesture||!ready())return;
    const launch=gesture.drawing;
    endGesture();
    if(!launch)return;
    if((now()-opening)<230&&stroke.part===0&&stroke.progress<.08)return reset();
    commit();
  },{signal});
  function cancel(){
    endGesture();
    if(!result&&spec)reset();
  }
  for(const e of ['pointercancel','lostpointercapture'])canvas.addEventListener(e,event=>{
    if(event.pointerId===gesture?.id)cancel();
  },{signal});
  window.addEventListener('blur',cancel,{signal});
  document.addEventListener('keydown',e=>{
    if(!ready()||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    if(e.code==='Space'&&phase==='kai'&&e.target===canvas){
      e.preventDefault();
      if(!e.repeat){input();commit();}
      return;
    }
    if(!e.key.startsWith('Arrow')||gesture?.drawing)return;
    e.preventDefault();
    if(!stroke&&e.key==='ArrowUp'&&!e.repeat){
      canvas.focus();start(w/2,h*.8,true);
    }
    if(!stroke||e.repeat)return;
    input();
    keys.add(e.key);
    if(phase==='kai')nudge(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),
      Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'),.00028);
  },{signal});
  document.addEventListener('keyup',e=>{
    if(!keys.has(e.key))return;
    input();keys.delete(e.key);
  },{signal});
  $('drawReset').onclick=()=>{if(ready())reset();};
  $('drawGuide').onclick=()=>{canvas.focus();start(w/2,h*.8,true,true);};
  $('shoot').onclick=()=>{if(phase==='kai'){input();commit();}};
  function begin(move,watch){
    endGesture();
    result=resolve(ctx.seed,ctx.index,move);
    since=0;replay=watch;landed=ended=false;
    scene.release(result);
    if(!watch&&!result.fault)ctx.sound.cue('arrow');
    $('rangeWind').textContent=watch?'再生中':wind();
    $('windHint').textContent=result.fault?'取り落とし':result.early?'早い離れ':result.perfect?'充実した会':'離れ';
    screen(watch?'もう一度':'離れ',result.fault?'':result.kai.toFixed(1)+'秒',result.form.cause,result.charge/100);
  }
  function animate(dt){
    const r=result;
    if(!ended){
      const pace=replay&&since<.105?.135:ctx.quiet?1:replay?.33:.57;
      since+=dt*(landed?1:pace);
    }
    const finish=r.fault?0:r.shot.contactTime;
    const age=since-finish;
    if(age>=0&&!landed){
      landed=true;
      ctx.sound.cue(r.hit?'hit':'miss');
      $('rangeWind').textContent=r.fault?'筈こぼれ':r.hit?'的中！':'的外れ';
      $('windHint').textContent=r.fault?'0点':r.shot.ground?'地面に落下':'中心から '+r.mm+' mm';
    }
    scene.render({...r,phase:landed?'aftermath':'flight',age:landed?age:since,
      clock:r.time+since,since,replay},dt);
    if(landed&&age>.06)ctx.still();
    if(!ended&&age>=(r.fault?1.85:.65)){
      ended=true;
      ctx.settle(r);
    }
    return !ended;
  }
  function frame(dt){
    if(result)return animate(dt);
    const t=now();input(t);
    if(result)return animate(0);
    let data={aim,sway:initial,wind:spec.wind,age,phase,clock:spec.phase+(t-epoch)/1000};
    if(!stroke){
      const focus=breath(t-epoch);
      screen('呼吸を整える',Math.round(focus*100)+'%','ゲージの高い瞬間に引き始めると安定します。',focus,
        '長押しから ↑ 横 斜め下　または ↑ ← ↓ キー');
    }else if(phase==='kai'){
      const settled=anchor(spec,packed());
      const charge=Math.round(settled.charge),center=charge>=100;
      if(center&&!full)ctx.sound.cue('click');
      full=center;
      data={...data,clock:settled.time,aim:settled.aim,sway:settled.sway,charge:settled.charge};
      const message=age>=10?'矢が揺れ始めました':gesture?.drawing?'狙って指を離す':'矢印・ドラッグで微調整し、離すかSpace';
      screen('会 ・ '+age.toFixed(1)+'秒','集中 '+charge+'%',message,settled.charge/100,
        age>=10?'あと '+(holdLimit/1000-age).toFixed(1)+'秒':center?'離れの好機':'狙いを定めよう');
    }else{
      const n=stroke.part;
      const tip=assist?'補助で引いています':n===3?'そのまま待つ':drawCue(stroke);
      const rate=paceCue(stroke);
      screen(parts[n],tip,rate||'会に入ったら矢印かドラッグで狙います。',n===3?1:stroke.progress,
        assist?parts[n]+' ・ '+Math.round(stroke.pose/4*100)+'%':tip+'  '+rate);
    }
    scene.render(data,dt);
    return ready();
  }
  function describe(value){
    if(value.fault)return ['筈こぼれ','指を動かす速さを少し落としてみよう。'];
    return [value.hit?'的中！':'外れ',value.shot.ground?'引きを待ってから離そう。':
      '中心から'+value.mm+' mm ・ 射形 '+value.style+'点 ・ '+value.form.cause];
  }
  return {valid,resolve,setup,begin,describe,cancel,frame,
    resize(width,height,ratio){
      w=width;h=height;scene.resize(w,h,ratio);guide();
    },
    dispose(){endGesture();scene.dispose();}
  };
}
