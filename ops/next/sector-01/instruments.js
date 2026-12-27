import {gap,label,pitch,plan,sigils} from './corridor.js';
const pi=Math.PI;
const routes={
  eye:'M2 12Q12-3 22 12Q12 27 2 12Zm13 0a3 3 0 1 0-6 0a3 3 0 1 0 6 0Z',
  light:'m3 5 4-3 1 4 6 3 6 10-4 3L10 12 4 10Zm3 6 7-4m-2 6 4-2M16 4l1-2m2 5 3-1',
  coin:'M19 6 7 18M17 12a7 7 0 1 0-13 3 7 7 0 1 0 13-3Zm1-11v4h4M6 3 2 7m16 11 4-4',
  sprint:'m3 17 5-1 2-5 4-4 3 4h4M9 12l4 3 2 6M2 9l3-3 5 1m5-4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  map:'M3 4 9 2l6 2 6-2v18l-6 2-6-2-6 2ZM9 2v18M15 4v18',
  pause:'M7 4h3v16H7zm7 0h3v16h-3z',
};
export const icon=s=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+routes[s]+'"/></svg>';
export function controls(pair) {
  const pad=pair?`<section class="console" aria-label="２Ｐ監視盤">
    <div class="monitor-title">２Ｐ　監視盤</div>
    <canvas width="520" height="440" aria-label="監視盤の地図"></canvas>
    <span class="monitor-line">合図待ち</span>
    <div class="stamps">${sigils.map((name,i)=>'<button disabled data-stamp="'+i+'">'+name+'<kbd>'+(i+1)+'</kbd></button>').join('')}</div>
    <span class="bell-time">遠隔ベル</span>
    <div class="pulses">${['北西','北東','南西','南東'].map((name,i)=>'<button data-pulse="'+i+'">'+name+'<kbd>'+(i+5)+'</kbd></button>').join('')}</div>
  </section>`:'';
  return `<div class="view">
    <canvas class="hall" tabindex="-1" aria-label="地下揚水棟。画面をなぞって視点移動"></canvas>
    <div class="glass"></div><div class="shutter" hidden></div>
    <div class="aim"></div><div class="audio-ring" hidden></div>
    <section class="status">
      <button data-cmd="map" aria-label="地図と目標を確認">${icon('map')}<strong></strong></button>
      <time></time><button data-cmd="pause" aria-label="一時停止">${icon('pause')}</button>
    </section>
    <div class="signal"></div><div class="notice" role="status"></div>
    <div class="operating"><button data-cmd="use" hidden><kbd>E</kbd><span></span></button></div>
    <div class="pad" role="img" aria-label="移動スティック"><i></i></div>
    <div class="inventory">
      <button data-cmd="light" aria-pressed="true" title="懐中電灯の切替（F）">${icon('light')}<span>照明</span></button>
      <button data-cmd="toss" title="硬貨を投げて誘導（Q）">${icon('coin')}<span></span></button>
      <button data-cmd="run" title="ダッシュ（Shift）">${icon('sprint')}<span>走る</span></button>
    </div>
    <div class="energy"><i></i></div>
    <div class="keys01"><kbd>WASD</kbd> 移動　<kbd>← →</kbd> 視点　<kbd>Shift</kbd> 走る　
      <kbd>F</kbd> 照明　<kbd>Q</kbd> 投銭　<kbd>E</kbd> 操作　<kbd>M</kbd> 地図</div>
  </div>`+pad;
}

export function chart(canvas,g,operator=false) {
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const unit=Math.min((w-5)/13,(h-6)/11);
  const x0=(w-unit*12)/2,z0=(h-unit*10)/2;
  const X=v=>x0+v/pitch*unit,Y=v=>z0+v/pitch*unit;
  c.fillStyle='#07151a';c.fillRect(0,0,w,h);
  c.textAlign='center';c.textBaseline='middle';c.font='600 17px monospace';
  for(let r=0;r<plan.length;r++) for(let i=0;i<plan[0].length;i++) {
    if((!r && i && i<12)||(!i&&r&&r<10)) {
      c.fillStyle='#93aeb5';c.fillText(i?String.fromCharCode(i+64):String(r),x0+i*unit,z0+r*unit);
    }
    if(plan[r][i]==='.') {
      c.fillStyle='#294348';c.fillRect(x0+(i-.5)*unit,z0+(r-.5)*unit,unit-.6,unit-.6);
    }
  }
  for(const d of g.doors) if(d.aperture<.4) {
    c.fillStyle='#c38e69';c.fillRect(X(d.x)-unit*.49,Y(d.z)-2,unit*.98,4);
  }
  for(const o of g.objects) {
    if(o.done) continue;
    const a=X(o.x),b=Y(o.z);
    c.fillStyle=o.kind==='locker'?'#9cb1b7':o.kind==='exit'?'#70f5bb':o.kind==='fuse'?'#ffc55a':'#f1e4be';
    c.font='700 '+(o.kind==='locker'?15:20)+'px system-ui';
    c.fillText(({locker:'隠',exit:'出',fuse:o.tag,log:'誌',tape:'録',valve:'弁',panel:'盤'})[o.kind],a,b);
  }
  const p=g.player;
  c.save();c.translate(X(p.x),Y(p.z));c.rotate(p.yaw);c.beginPath();c.moveTo(0,-15);
  c.lineTo(11,10);c.lineTo(0,5);c.lineTo(-11,10);c.closePath();
  c.fillStyle='#b1ffff';c.fill();c.strokeStyle='#0d292e';c.lineWidth=2;c.stroke();c.restore();
  if(operator && g.mode!=='tour') {
    // The console receives a coarse motion sensor fix once per sweep.
    const h=g.enemy;
    c.beginPath();c.arc(X(Math.round(h.x/pitch)*pitch),Y(Math.round(h.z/pitch)*pitch),12,0,2*pi);
    c.fillStyle='#f66147';c.fill();c.strokeStyle='#ffc5a3';c.lineWidth=2;c.stroke();
    if(g.pulse && g.pulse.until>g.time){
      c.beginPath();c.arc(X(g.pulse.x),Y(g.pulse.z),27,0,2*pi);
      c.strokeStyle='#f8b75c';c.lineWidth=4;c.stroke();
    }
  }
}
// A browser can suppress synthetic clicks while another finger is steering.
// Fire on a touch press and keep keyboard/assistive click activation distinct.
function press(button,action,signal) {
  let timestamp=-Infinity;
  button.addEventListener('pointerdown',event=>{
    if(button.disabled || event.button!==0 || event.pointerType!=='touch')return;
    timestamp=event.timeStamp;
    event.preventDefault();
    action();
  },{signal});
  button.addEventListener('click',event=>{
    if(!button.disabled && (!event.detail || event.timeStamp-timestamp>650)) action();
  },{signal});
}
export function relayControls(el,sim,signal) {
  const g=sim.g;
  if(!g.pair) return ()=>{};
  for(const b of el.querySelectorAll('[data-stamp]')) press(b,()=>sim.operator('stamp',Number(b.dataset.stamp)),signal);
  for(const b of el.querySelectorAll('[data-pulse]')) press(b,()=>sim.operator('pulse',Number(b.dataset.pulse)),signal);
  let at=0,last=null,remaining=-1;
  return ()=>{
    if(g.time>=at) {
      chart(el.querySelector('.console canvas'),g,true);
      at=g.time+.7;
    }
    if(last!==!!g.pending){
      last=!!g.pending;
      for(const b of el.querySelectorAll('[data-stamp]')) b.disabled=!g.pending;
      el.querySelector('.monitor-line').textContent=g.pending?'１Ｐの印を選択':'照合待ち';
    }
    const n=Math.max(0,Math.ceil(g.availableAt-g.time));
    if(n!==remaining) {
      remaining=n;
      for(const b of el.querySelectorAll('[data-pulse]'))b.disabled=n>0;
      el.querySelector('.bell-time').textContent=n?'ベル '+n+'秒':'遠隔ベル';
    }
  };
}

export function bindInput(el,sim,settings,stop,signal) {
  const keys=new Set(),move=el.querySelector('.pad'),nub=move.querySelector('i'),view=el.querySelector('.hall');
  let thumb,swipe,runId,dx=0,dy=0;
  const live=()=>!signal.aborted && !sim.g.outcome && !el.querySelector('.overlay') && !window.AsobiRoom?.clock?.paused;
  const reset=()=>{keys.clear();thumb=swipe=runId=null;dx=dy=0;nub.style.transform='';};
  const on=(target,type,fn)=>target.addEventListener(type,fn,{signal});
  const cmd=(key)=>{
    if(!live()) return;
    if(key==='pause'||key==='map') stop(key);
    else sim.act(key);
  };
  const mapped={KeyE:'use',KeyQ:'toss',KeyF:'light',KeyP:'pause',Escape:'pause',KeyM:'map'};
  const motion=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
  on(window,'keydown',e=>{
    if(!live() || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if(motion.has(e.code)) { e.preventDefault();keys.add(e.code); }
    else if(mapped[e.code]) { e.preventDefault();if(!e.repeat)cmd(mapped[e.code]); }
    else if(sim.g.pair && /^Digit[1-8]$/.test(e.code)) {
      e.preventDefault();
      const n=Number(e.code.at(-1))-1;
      if(!e.repeat) sim.operator(n<4?'stamp':'pulse',n%4);
    }
  });
  on(window,'keyup',e=>keys.delete(e.code));
  function drag(e) {
    if(!live()) return;
    if(thumb?.id===e.pointerId) {
      const x=(e.clientX-thumb.x)/thumb.r,y=(thumb.y-e.clientY)/thumb.r,mag=Math.max(1,Math.hypot(x,y));
      dx=x/mag;dy=y/mag;nub.style.transform='translate('+dx*thumb.r+'px,'+(-dy*thumb.r)+'px)';
    } else if(swipe?.id===e.pointerId) {
      const speed=settings.sensitivity*.000043;
      sim.turn((e.clientX-swipe.x)*speed,(swipe.y-e.clientY)*speed*(settings.invert?-1:1)*.67);
      swipe.x=e.clientX;swipe.y=e.clientY;
    }
  }
  on(view,'pointerdown',e=>{
    if(e.button!==0 || !live() || swipe) return;
    view.setPointerCapture(e.pointerId);swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  on(move,'pointerdown',e=>{
    if(e.button!==0 || !live() || thumb) return;
    const r=move.getBoundingClientRect();
    move.setPointerCapture(e.pointerId);
    thumb={id:e.pointerId,x:r.left+r.width/2,y:r.top+r.height/2,r:r.width*.3};
    drag(e);
  });
  for(const b of el.querySelectorAll('[data-cmd]')) {
    const action=b.dataset.cmd;
    if(action==='run') {
      on(b,'pointerdown',e=>{
        if(!live()||e.button!==0) return;
        b.setPointerCapture(e.pointerId);runId=e.pointerId;
      });
    } else press(b,()=>cmd(action),signal);
  }
  on(el,'contextmenu',e=>e.preventDefault());
  on(el,'pointermove',drag);
  function release(e) {
    if(e.pointerId===runId) runId=null;
    if(e.pointerId===swipe?.id) swipe=null;
    if(e.pointerId===thumb?.id) {thumb=null;dx=dy=0;nub.style.transform='';}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture']) on(el,type,release);
  on(document,'asobi:pause',reset);
  const read=()=>({
    side:(settings.solo?0:dx)+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),
    forward:dy+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),
    spin:((settings.solo?dx:0)+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*settings.sensitivity*.01,
    sprint:runId!=null || keys.has('ShiftLeft') || keys.has('ShiftRight'),
  });
  return {read,reset};
}
