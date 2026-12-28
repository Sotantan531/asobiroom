import {arsenal,randomFor} from './mound.js?v=stadium1228a';
import {put,press,select} from './dugout.js?v=stadium1228a';

const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
const locations=['自動','一塁','二塁','三塁','本塁'];
// Horizontal signs here are world coordinates. Looking from behind the
// pitcher, increasing world X moves the target to the left on screen.
// Each pitch has its own release point. Use the same clock for the
// shrinking ring and the event, independent of the 3D render cadence.
const effort=p=>(p.speed-arsenal[p.kind][1])/(arsenal[p.kind][2]-arsenal[p.kind][1]);
export const duration=p=>[695,785,715,670,690,750,655][p.kind]-Math.round(89*effort(p));
export const perfect=p=>Math.round(21-5*effort(p));
export const lateLimit=320;
export function delivery(p,elapsed,seed,turn){
  const delta=limit(Math.round(elapsed-duration(p)),-duration(p),lateLimit);
  const error=Math.max(0,Math.abs(delta)-perfect(p));
  const u=error/duration(p);
  // Distance increases with timing error. Use the remaining lateral
  // room if the pitch would otherwise saturate at the vertical limit.
  const miss=(.87+.19*effort(p))*u/(1+.57*u);
  const rand=randomFor(seed,9300+turn);
  const direction=rand()<.5?-1:1;
  const side=.73-direction*p.x<.70?-direction:direction;
  const vertical=Math.min(miss*(.74+rand()*.2),delta<0?1.74-p.y:p.y-.31);
  const horizontal=Math.sqrt(Math.max(0,miss*miss-vertical*vertical));
  const px=Math.round(1000*(p.x+side*horizontal));
  const py=Math.round(1000*(p.y-Math.sign(delta)*vertical));
  const [,lo,hi]=arsenal[p.kind];
  const speed=Math.max(lo,p.speed-Math.round(miss*(hi-lo)*.79));
  const grade=!error?'ジャスト':(delta<0?'早い':'遅い')+' '+Math.abs(delta)+'ms';
  return {
    packet:{kind:p.kind,speed,shift:p.shift,target:p.target,px,py,
      col:limit(2+Math.round(px/275),0,4),row:limit(2+Math.round((1.025-py/1000)/.298),0,4)},
    grade,delta,cm:Math.round(Math.hypot(px-p.x*1000,py-p.y*1000)/10)
  };
}
const vectors=['↑','↘','←','↓','↘','↓','↝'];
export function mountPitch(match,box,r,send){
  const p={...match.picks},u=r.inning;
  const canTarget=i=>i===1||!!u.runners;
  if(p.target>1&&!canTarget(p.target))p.target=0;
  box.classList.add('dmMound');
  const area=put(box,'div',null,'dmAim');
  area.tabIndex=0;area.id='dmAim';
  area.setAttribute('role','group');
  area.setAttribute('aria-label','ドラッグを離すと輪が縮みます。白い輪に重なったらタップ。矢印とスペース2回でも操作できます');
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
  for(let i=2;i<=4;i++)base.options[i].disabled=!canTarget(i);
  const trigger=press(buttons,'狙い決定',()=>{},'dmThrow');
  const help='球種を選択 → ドラッグして離す → 輪を合わせる';
  const instruction=put(pad,'div',help,'dmNote');
  instruction.setAttribute('aria-live','polite');
  trigger.setAttribute('aria-keyshortcuts','Space');
  const controller=new AbortController(),listen=(obj,key,fn,capture=false)=>obj.addEventListener(key,fn,{capture,signal:controller.signal});
  let size,cx,cy,drag,start=null,frame=0,locked=false;
  function aim(x,y){
    p.x=limit(x,-.62,.62);p.y=limit(y,.365,1.685);
    mark.style.left=(cx-p.x*size)+'px';
    mark.style.top=(cy+(1.025-p.y)*size)+'px';
    match.call={x:p.x,y:p.y};
    guide.textContent=(Math.abs(p.x)>.45||p.y<.5||p.y>1.55?'ボール球　':'')+
      (p.x>.12?'左':p.x<-.12?'右':'中央')+'・'+(p.y>1.2?'高め':p.y<.85?'低め':'中段');
  }
  function layout(){
    if(size&&(start!==null||drag!==undefined))cancel();
    const w=area.clientWidth,h=area.clientHeight;
    cx=w*.5;cy=h*.5;
    size=Math.max(1,Math.min(w/3.05,(h-26)/2.24,190));
    zone.style.width=(size*.9)+'px';zone.style.height=(size*1.05)+'px';
    aim(p.x,p.y);
    match.owner.host.schedule();
  }
  function choose(i,reset){
    if(start!==null||locked||drag!==undefined)return;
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
  function eventTime(e){
    const now=performance.now();
    return e?.timeStamp>0&&Math.abs(now-e.timeStamp)<1000?e.timeStamp:now;
  }
  const paused=()=>document.hidden||!box.isConnected||document.querySelector('dialog[open]');
  function disable(on){
    for(const el of [...kinds,speed,base,opts.querySelector('select')])el.disabled=on;
  }
  function cancel(){
    cancelAnimationFrame(frame);drag=undefined;
    if(locked)return;
    start=null;disable(false);
    box.removeAttribute('data-aiming');
    box.removeAttribute('data-drag');
    trigger.textContent='狙い決定';
    instruction.textContent=help;
    aim(p.x,p.y);
  }
  function commit(stamp){
    if(locked||start===null)return;
    if(paused())return cancel();
    const result=delivery(p,stamp-start,r.seed,r.rows.length);
    cancelAnimationFrame(frame);
    locked=true;trigger.disabled=true;
    box.removeAttribute('data-aiming');
    match.picks={...p};
    send(result);
  }
  function tick(){
    if(locked||start===null)return;
    if(paused())return cancel();
    const dt=performance.now()-start,goal=duration(p),remain=goal-dt;
    if(remain<=-lateLimit)return commit(start+goal+lateLimit);
    const progress=limit(dt/goal,0,1);
    const d=remain>=0?42+120*(1-progress)*(.83+.52*progress):Math.max(6,42+remain*.25);
    ring.style.width=ring.style.height=d+'px';
    box.dataset.aiming=Math.abs(remain)<=perfect(p)?'just':remain<0?'late':'early';
    frame=requestAnimationFrame(tick);
  }
  function begin(stamp){
    if(locked||start!==null||paused())return;
    start=stamp;drag=undefined;
    box.removeAttribute('data-drag');
    disable(true);
    trigger.textContent='投げる';
    instruction.textContent='輪が重なる瞬間にタップ';
    guide.textContent='白い輪に合わせてタップ';
    tick();
  }
  // Only a fresh press can finish the meter. The pointerup and click
  // that lock in the location can never double as a timing input.
  listen(box,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||locked||drag!==undefined)return;
    if(start!==null){
      e.preventDefault();e.stopPropagation();commit(eventTime(e));return;
    }
    if(!area.contains(e.target))return;
    area.focus({preventScroll:true});area.setPointerCapture(e.pointerId);
    drag=e.pointerId;box.dataset.drag='';
    instruction.textContent='離すとタイミング開始';
    target(e);
  },true);
  listen(area,'pointermove',e=>{if(drag===e.pointerId)target(e)});
  listen(area,'pointerup',e=>{
    if(drag!==e.pointerId)return;
    target(e);drag=undefined;
    begin(eventTime(e));
  });
  for(const type of ['pointercancel','lostpointercapture'])listen(area,type,e=>{
    if(drag===e.pointerId)cancel();
  });
  function act(e){
    if(drag!==undefined||locked||paused())return;
    if(start===null)begin(eventTime(e));else commit(eventTime(e));
  }
  trigger.onclick=act;
  listen(document,'keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||locked||paused())return;
    if(e.key==='Escape'){cancel();return}
    if(e.target.closest('input,select,dialog,a,[data-next-modal]'))return;
    if(e.code==='Space'||(e.code==='Enter'&&(start!==null||e.target===area))){
      e.preventDefault();if(!e.repeat)act(e);return;
    }
    if(start!==null||drag!==undefined)return;
    const v={ArrowLeft:[.035,0],ArrowRight:[-.035,0],ArrowDown:[0,-.035],ArrowUp:[0,.035]}[e.key];
    if(v){e.preventDefault();aim(p.x+v[0],p.y+v[1])}
    if(/^[1-7]$/.test(e.key))choose(Number(e.key)-1,true);
  });
  listen(document,'visibilitychange',cancel);
  listen(box,'contextmenu',e=>e.preventDefault());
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
