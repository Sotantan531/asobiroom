import {arsenal,randomFor} from './mound.js';
import {put,press,select} from './dugout.js';

const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
const locations=['自動','一塁','二塁','三塁','本塁'];
// Horizontal signs here are world coordinates. Looking from behind the
// pitcher, increasing world X moves the target to the left on screen.
export const duration=p=>Math.round(880-(p.speed-100)*2.6-(p.kind===6?65:0));
export function delivery(p,elapsed,seed,turn){
  const delta=elapsed-duration(p);
  const [,lo,hi]=arsenal[p.kind];
  const effort=(p.speed-lo)/(hi-lo);
  const error=Math.min(1,Math.max(0,(Math.abs(delta)-48)/335));
  const rand=randomFor(seed,9300+turn);
  // An early release sails high, a late release misses low. More effort
  // makes misses larger. Resolve once and transmit the actual destination.
  const miss=error*(.21+effort*.17);
  const x=limit(p.x+miss*(rand()-.5)*1.58,-.73,.73);
  const y=limit(p.y-Math.sign(delta)*miss*(.56+rand()*.44),.31,1.74);
  const speed=Math.max(lo,p.speed-Math.round(error*(hi-lo)*.48));
  return {
    packet:{kind:p.kind,speed,shift:p.shift,target:p.target,px:Math.round(x*1000),py:Math.round(y*1000),
      col:limit(2+Math.round(x/.275),0,4),row:limit(2+Math.round((1.025-y)/.298),0,4)},
    grade:error===0?'ジャストリリース':delta<0?'少し早い':'少し遅い',
    delta:Math.round(delta)
  };
}
const vectors=['↑','↘','←','↓','↘','↓','↝'];
export function mountPitch(match,box,r,send){
  const p={...match.picks},u=r.inning;
  const forced=i=>(((1<<(i-1))-1)&u.runners)===((1<<(i-1))-1);
  if(p.target>1&&!forced(p.target))p.target=0;
  box.classList.add('dmMound');
  const area=put(box,'div',null,'dmAim');
  area.tabIndex=0;area.id='dmAim';
  area.setAttribute('role','group');
  area.setAttribute('aria-label','投手から見たコース。タッチ、ドラッグ、矢印で狙う');
  const zone=put(area,'div',null,'dmPlate zone');
  const mark=put(area,'div',null,'dmMitt');
  const ring=put(mark,'i');
  const guide=put(area,'output',null,'dmCourse');
  const pad=put(box,'div',null,'dmPad');
  const head=put(pad,'div',null,'dmCall');
  const label=put(head,'label');label.htmlFor='dmSpeed';
  const speed=put(head,'input');speed.id='dmSpeed';speed.type='range';
  speed.setAttribute('aria-label','球速');
  const status=put(head,'span');
  const buttons=put(pad,'div',null,'dmPitches');
  const kinds=arsenal.map(([name],i)=>{
    const el=press(buttons,i===5?'チェンジ':name,()=>choose(i,true),'dmKind'+i);
    el.setAttribute('aria-label',name);
    const v=put(el,'i',vectors[i]);v.setAttribute('aria-hidden','true');
    el.setAttribute('aria-keyshortcuts',String(i+1));
    return el;
  });
  const opts=put(pad,'div',null,'dmChoices');
  select(opts,'守備',['定位置','前進守備'],p.shift,'dmShift',v=>p.shift=v);
  const base=select(opts,'送球',locations,p.target,'dmTarget',v=>p.target=v);
  for(let i=2;i<=4;i++)base.options[i].disabled=!forced(i);
  const trigger=press(buttons,'投球開始',()=>{},'dmThrow');
  const instruction=put(pad,'div','コースを狙う → 投球開始 → 輪が重なったらタップ','dmNote');
  const controller=new AbortController(),listen=(obj,key,fn)=>obj.addEventListener(key,fn,{signal:controller.signal});
  let size,cx,cy,drag,start=null,frame=0,locked=false,held;
  function aim(x,y){
    p.x=limit(x,-.62,.62);p.y=limit(y,.365,1.685);
    mark.style.left=(cx-p.x*size)+'px';
    mark.style.top=(cy+(1.025-p.y)*size)+'px';
    match.call={x:p.x,y:p.y};
    guide.textContent=(Math.abs(p.x)>.45||p.y<.5||p.y>1.55?'ボール球　':'')+
      (p.x>.12?'左':p.x<-.12?'右':'中央')+'・'+(p.y>1.2?'高め':p.y<.85?'低め':'中段');
  }
  function layout(){
    const w=area.clientWidth,h=area.clientHeight;
    cx=w*.5;cy=h*.5;
    size=Math.max(1,Math.min(w/3.05,(h-26)/2.24,190));
    zone.style.width=(size*.9)+'px';zone.style.height=(size*1.05)+'px';
    aim(p.x,p.y);
    match.owner.host.schedule();
  }
  function choose(i,reset){
    if(start!==null||locked)return;
    p.kind=i;
    const [name,a,b]=arsenal[i];
    kinds.forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
    speed.min=a;speed.max=b;speed.value=reset?Math.round((a+b)/2):p.speed;
    status.textContent=name;
    speed.oninput();
  }
  speed.oninput=()=>{p.speed=Number(speed.value);label.textContent=p.speed+' km/h'};
  function target(e){
    const rect=area.getBoundingClientRect();
    aim((cx-e.clientX+rect.left)/size,1.025+(cy-e.clientY+rect.top)/size);
  }
  listen(area,'pointerdown',e=>{
    if(locked||start!==null||e.button!==0||!e.isPrimary)return;
    area.focus({preventScroll:true});area.setPointerCapture(e.pointerId);
    drag=e.pointerId;target(e);
  });
  listen(area,'pointermove',e=>{if(drag===e.pointerId)target(e)});
  for(const type of ['pointercancel','pointerup','lostpointercapture'])listen(area,type,e=>{
    if(drag===e.pointerId)drag=null;
  });
  function disable(on){
    for(const el of [...kinds,speed,base,opts.querySelector('select')])el.disabled=on;
  }
  function cancel(){
    cancelAnimationFrame(frame);drag=held=undefined;
    if(start===null||locked)return;
    start=null;disable(false);
    box.removeAttribute('data-aiming');
    trigger.textContent='投球開始';
    instruction.textContent='コースを狙う → 投球開始 → 輪が重なったらタップ';
  }
  function tick(){
    if(!box.isConnected||document.hidden||document.querySelector('dialog[open]'))return cancel();
    const dt=performance.now()-start,remain=duration(p)-dt;
    if(remain< -510)return cancel();
    // Animate only the HUD during selection. The game clock stays still.
    const d=Math.max(8,42+remain*.133);
    ring.style.width=ring.style.height=d+'px';
    box.dataset.aiming=Math.abs(remain)<=48?'just':remain<0?'late':'early';
    frame=requestAnimationFrame(tick);
  }
  function act(){
    if(locked||document.hidden||document.querySelector('dialog[open]'))return;
    if(start===null){
      start=performance.now();drag=undefined;disable(true);
      trigger.textContent='リリース';
      instruction.textContent='白い輪と重なったら離すか、もう一度タップ';
      tick();return;
    }
    const dt=performance.now()-start;
    if(dt>duration(p)+510)return cancel();
    const result=delivery(p,dt,r.seed,r.rows.length);
    cancelAnimationFrame(frame);
    locked=true;trigger.disabled=true;
    box.removeAttribute('data-aiming');
    match.picks={...p};
    send(result);
  }
  listen(trigger,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||locked)return;
    trigger.setPointerCapture(e.pointerId);
    held=e.pointerId;act();
  });
  listen(trigger,'pointerup',e=>{
    if(held!==e.pointerId)return;
    held=undefined;
    if(start!==null&&performance.now()-start>210)act();
  });
  listen(trigger,'pointercancel',cancel);
  trigger.onclick=e=>{if(e.detail===0)act()};
  listen(document,'keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||document.querySelector('dialog[open]')||locked)return;
    if(e.key==='Escape'){cancel();return}
    if(e.target.closest('input,select,dialog,a,[data-next-modal]'))return;
    if(e.code==='Space'){
      e.preventDefault();if(!e.repeat)act();return;
    }
    if(start!==null)return;
    const v={ArrowLeft:[.035,0],ArrowRight:[-.035,0],ArrowDown:[0,-.035],ArrowUp:[0,.035]}[e.key];
    if(v){e.preventDefault();aim(p.x+v[0],p.y+v[1])}
    if(/^[1-7]$/.test(e.key))choose(Number(e.key)-1,true);
  });
  listen(document,'visibilitychange',cancel);
  listen(trigger,'contextmenu',e=>e.preventDefault());
  listen(window,'blur',cancel);
  listen(document,'asobi:pause',cancel);
  const resize=new ResizeObserver(layout);
  resize.observe(area);choose(p.kind,false);layout();
  return {
    frame(){
      const rect=area.getBoundingClientRect(),field=box.parentElement.getBoundingClientRect();
      return {x:rect.left-field.left+cx,y:rect.top-field.top+cy,scale:size};
    },
    stop(){cancelAnimationFrame(frame);resize.disconnect();controller.abort()},
    cancel
  };
}
