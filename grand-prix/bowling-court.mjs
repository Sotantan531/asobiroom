import { LanePhysics, OILS, pinSpots, oilGrip } from '../bowling/physics.js?v=20261220';
import { Delivery } from '../bowling/delivery.js?v=20261220';
import { Ink } from '../bowling/ink.js?v=20261220';
import { CameraRig } from '../bowling/camera.js?v=20261220';
import { swipeShot } from '../bowling/score.js?v=20261220';
import { LaneView } from '../bowling/view.js?v=20261220b';
import { disposeModel } from '../asobi-mesh.js?v=20261220';
import { layout, unpack, tally, release, valid, resolve, weights, coach } from './bowling-round.mjs';
import { clamp } from './sport-shared.mjs';

export function mount(ctx){
  const {$,surface,commands,signal}=ctx;
  ctx.note('投げ方','球の手前から上に払います。前半の向きが角度、後半の曲がりが回転、指を離す速さが球速です。');
  ctx.note('細かく調整','下のスライダーを合わせて「投げる」。← → で立ち位置、A D で方向を変え、Space で投げられます。');
  ctx.note('レーン','球は13ポンド。ハウスオイルが切れる奥で曲がります。点線は最初の方向です。横のピンを拾うには薄めに当ててみましょう。');
  ctx.inside.innerHTML=`
    <div class="score-flag"><strong id="pinCall"></strong><span id="pinTip"></span></div>
    <div class="pin-deck" id="pinDeck" aria-hidden="true"></div>
    <div id="swipeHint">上にスワイプ</div>`;
  commands.innerHTML=`
    <div class="lane-controls">
      <label>位置 <output id="positionValue"></output><input id="position" type="range" min="-35" max="35" value="0"></label>
      <label>方向 <output id="aimValue"></output><input id="manualAim" type="range" min="-6" max="6" step=".05" value="0"></label>
      <label>回転 <output id="spinValue"></output><input id="manualSpin" type="range" min="-1" max="1" step=".05" value="0"></label>
      <label>球速 <output id="speedValue"></output><input id="manualSpeed" type="range" min="5.2" max="9.6" step=".1" value="7.4"></label>
      <div>
        <button id="spotOil" aria-pressed="false">オイル</button>
        <button id="straight">直球</button>
        <button id="rollButton" class="action">投げる</button>
      </div>
    </div>`;
  const circles=pinSpots().map(spot=>{
    const el=document.createElement('span');
    el.style.left=50+spot.x*80+'%';
    el.style.top=83+(spot.z+18.288)*88+'%';
    el.textContent=spot.id;
    $('pinDeck').append(el);
    return el;
  });
  const plane=document.createElement('canvas');
  ctx.canvas.after(plane);plane.className='sport-plane';
  const gl=ctx.graphics(ctx.canvas);
  const view=new LaneView(ctx.canvas,gl,plane);
  plane.hidden=!view.flat;
  function backup(active){
    view.useSurface(active);plane.hidden=!active;
    $('engineNote').textContent=active?'ソフトウェア3Dで表示中。':'WebGL 2で表示中。';
    ctx.resize();
  }
  if(view.renderer){
    ctx.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();backup(true);},{signal});
    ctx.canvas.addEventListener('webglcontextrestored',()=>backup(false),{signal});
  }
  const film=new Delivery(),ink=new Ink(ctx.ink),camera=new CameraRig();
  const bounds={position:35,manualAim:6};
  const fields=['position','manualAim','manualSpin','manualSpeed'];
  const read=id=>Number($(id).value);
  const opts={...weights,assist:true,adjacent:false,camera:'follow'};
  let x=0,aim=0,state='ready',lane,gesture,flash=0,kick=0,distance=0,oil=false,down=0;
  let pins=[],slow=false,preview=null;
  const side=n=>n===0?'':n<0?'左':'右';
  const manual=()=>{
    const degrees=read('manualAim');
    const spin=read('manualSpin');
    const speed=read('manualSpeed');
    x=read('position')/100;aim=degrees*Math.PI/180;
    $('positionValue').textContent=x?side(x)+Math.abs(read('position'))+' cm':'中央';
    $('aimValue').textContent=(degrees>0?'+':'')+degrees.toFixed(2)+'°';
    $('spinValue').textContent=side(spin)+Math.round(Math.abs(spin)*100)+'%';
    $('speedValue').textContent=speed.toFixed(1)+' m/s';
    ctx.wake();
    return {angle:aim,spin,speed};
  };
  function reset(){
    for(const key of fields)$(key).value=$(key).defaultValue;
    manual();
  }
  for(const key of fields)$(key).oninput=manual;
  $('straight').onclick=reset;
  $('spotOil').onclick=()=>{
    oil=!oil;
    $('spotOil').setAttribute('aria-pressed',oil);
    ctx.tell(oil?'青いオイルの先で回転が効きます。':'レーンの色を戻しました。');
    ctx.wake();
  };
  const deliver=()=>ctx.launch(release(x,manual()));
  $('rollButton').onclick=deliver;
  window.addEventListener('keydown',e=>{
    if(!ctx.enabled||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Space'&&!e.target.closest('button')){
      e.preventDefault();
      if(!e.repeat)deliver();
      return;
    }
    const [key,step]=({
      ArrowLeft:['position',-1],ArrowRight:['position',1],
      KeyA:['manualAim',-.05],KeyD:['manualAim',.05]
    })[e.code]||[];
    if(!key||e.target.matches('input'))return;
    e.preventDefault();
    $(key).value=clamp(read(key)+step*(e.shiftKey?5:1),-bounds[key],bounds[key]);
    manual();
  },{signal});
  function sample(e){
    const {samples,rect}=gesture;
    samples.push({x:e.clientX-rect.left,y:e.clientY-rect.top,t:e.timeStamp});
    if(samples.length>240)gesture.samples=samples.filter((p,i)=>i>=120||!(i%2));
  }
  surface.onpointerdown=e=>{
    if(!ctx.enabled||e.target.closest('button')||gesture||!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    ctx.canvas.focus({preventScroll:true});
    gesture={pointer:e.pointerId,rect:surface.getBoundingClientRect(),samples:[]};
    surface.setPointerCapture(e.pointerId);
    sample(e);ctx.wake();
  };
  surface.onpointermove=e=>{
    if(gesture?.pointer!==e.pointerId)return;
    const batch=e.getCoalescedEvents?.();
    if(batch?.length)batch.forEach(sample);
    else sample(e);
    ctx.wake();
  };
  surface.onpointerup=e=>{
    if(gesture?.pointer!==e.pointerId)return;
    sample(e);
    const shot=swipeShot(gesture.samples,gesture.rect.width,gesture.rect.height);
    cancel();
    if(shot)ctx.launch(release(x,shot));
    else ctx.tell('少し速く、下から上へスワイプしてください。');
  };
  surface.onpointercancel=surface.onlostpointercapture=e=>{if(gesture?.pointer===e.pointerId)cancel();};
  function cancel(){gesture=null;ctx.wake();}
  function setup(index){
    pins=layout(ctx.seed,index).pins;
    // Each roll starts from a fresh world, including the same resting
    // steps, sleep state and pair order used by the referee.
    lane=new LanePhysics(v=>{if(lane?.active)ctx.sound.cue('pin',v/6);});
    lane.rack(pins);
    state='ready';gesture=null;slow=false;preview=null;
    distance=flash=kick=down=0;
    reset();film.reset();film.align(lane);ink.reset();
    $('swipeHint').hidden=false;
    circles.forEach((p,i)=>p.className=pins.includes(i+1)?'up':'');
    $('pinCall').textContent=pins.join('・')+' 番ピン';
    $('pinTip').textContent=['端の1本を狙う','2本をまとめて','連鎖で3本倒す'][index];
  }
  function begin(move,replay){
    gesture=null;
    const shot=unpack(move);
    x=shot.x;aim=shot.angle;slow=replay&&!ctx.reduced;
    lane.throw(shot);
    film.reset();film.align(lane);
    state='rolling';
    $('swipeHint').hidden=true;
    $('pinCall').textContent=(shot.speed*3.6).toFixed(1)+' km/h';
    $('pinTip').textContent=Math.abs(shot.spin)<.08?'直球':side(shot.spin)+'回転 '+Math.round(Math.abs(shot.spin)*100)+'%';
    ctx.sound.cue('bowl');
  }
  function hit(mark){
    if(ctx.quiet)return;
    kick=clamp(mark.strength/6,0,1);
    flash=1;
    ink.emit(mark,'impact');
    if(slow)preview={x:mark.x};
  }
  function fall(id,pos){
    down++;
    circles[id-1].className='down';
    $('pinTip').textContent=down+' / '+pins.length+' 本';
    if(!ctx.reduced)ink.emit(pos,'pin',id);
  }
  function frame(dt){
    if(!lane)return false;
    ink.advance(dt);
    kick=Math.max(0,kick-dt/.235); flash=Math.max(0,flash-dt/.6);
    if(state==='rolling'){
      const scale=slow&&film.hit&&lane.elapsed-film.hit.time<.6?.62:1;
      const done=film.advance(lane,dt*scale,ctx.reduced,hit,fall);
      const p=lane.ball.position;
      distance=Math.max(distance,.1-p.z);
      const grip=oilGrip(p.z,p.x,weights.oil);
      if(lane.gutter&&!down)$('pinTip').textContent='ガター';
      else if(!film.hit&&!down&&grip>.7&&Math.abs(lane.spin)>.17)$('pinTip').textContent='フック';
      if(done){
        state='settling';preview=null;
        const result=tally(lane);
        if(result.cover&&!ctx.reduced)ink.emit({x:0,z:-18.5},'prize');
        ctx.settle(result);
      }
    }
    opts.camera=ctx.quiet?'wide':'follow';
    const data={state,opts,ids:[-1,0,1],distance,oil,replay:preview,flash,kick,
      down,x,pose:film.live,weight:weights.weight,lane:0,reduced:ctx.quiet,oilLength:OILS.house.length};
    // The swipe ink tracks coalesced events over the existing colour
    // buffer without re-rendering this static lane on each pointermove.
    let moving=false;
    if(!gesture||!camera.current){
      moving=camera.update(data,dt);
      view.render(data,camera,dt);
    }
    ink.draw(data,camera,gesture,aim,lane.trail);
    if(distance>17.65)ctx.still();
    return state==='rolling'||moving||kick||flash||ink.notes.length;
  }
  function resize(w,h,dpr){
    gesture=null;
    camera.resize(w,h);ink.resize(w,h,Math.max(1,dpr));view.resize(w,h,dpr);
    if(!view.flat)view.renderer?.setViewport(0,0,ctx.canvas.width/dpr,ctx.canvas.height/dpr);
  }
  function describe(r){
    const first=r.cover?'スペア！':r.gutter?'ガター':r.fallen.length?r.fallen.length+'本倒した':'ミス';
    return [first,coach(lane,pins,r)];
  }
  function dispose(){
    view.flat?.dispose();
    disposeModel(view.scene);
    view.renderer?.dispose();
    view.renderer?.forceContextLoss();
    plane.remove();
  }
  return {setup,begin,frame,describe,cancel,resize,dispose,valid,resolve};
}
