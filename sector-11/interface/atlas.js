import {survey,story,pageNames,clue} from './survey.js';
import {folio,inset} from './folio.js';

const at=id=>document.getElementById(id);

// The pause menu owns the clock. The chart has no input to pursuit and no
// knowledge of the hunters. Never let the map advance time or cost stamina.
export function atlas({map,prefs,signal,phase,pause,resume,sync}){
  const dialog=at('atlas'),canvas=at('folio'),miniature=at('miniature');
  const tabs=[...dialog.querySelectorAll('[data-story]')];
  const memory=survey(map),page=folio(canvas,map,memory),small=inset(miniature,map,memory);
  const pointers=new Map();
  let s,selected,leaf,quick,pin=null;
  const on=(who,type,handler)=>who.addEventListener(type,handler,{signal});
  const click=(id,handler)=>on(at(id),'click',handler);
  function update(state,force=false){
    if(state!==s){pin=null;small.invalidate();}
    s=state;
    memory.trace(s);
    const visible=prefs.chart==='always'||(prefs.chart!=='off'&&s.level==='easy');
    if(miniature.hidden===visible)miniature.hidden=!visible;
    if(visible)small.draw(s,pin,force);
  }
  // Archive only the last piece of the player's path until the next
  // attempt. There is no save, tracking request, or exposure of AI data.
  function conclude(state){
    if(state!==s)pin=null;
    s=state;
    memory.trace(s);
    small.invalidate();
  }
  const review=()=>phase()==='end'&&s?.outcome==='caught';
  function draw(){
    if(!dialog.open||!leaf)return;
    page.draw(leaf,s.player,pin);
    at('less').disabled=page.factor<=1;
    at('more').disabled=page.factor>=4;
  }
  function inform(message=''){
    for(const tab of tabs)tab.classList.toggle('pinned',pin?.n===+tab.dataset.story);
    at('unpin').hidden=!pin;
    at('pinInfo').textContent=message||(review()?'今回の足跡と印':pin?'目印　'+pageNames[pin.n]:
      document.body.classList.contains('touch')?'床をタップして印をつける':'床をクリックして印をつける');
  }
  function select(n){
    if(!dialog.open)return;
    selected=n;
    leaf=memory.leaf(n);
    for(const button of tabs){
      const target=+button.dataset.story;
      button.setAttribute('aria-pressed',String(target===n));
      button.classList.toggle('present',target===story(s.player.y));
    }
    const reminder=at('lockLegend');
    reminder.hidden=!leaf.locks.length;
    const ready=leaf.locks.length>0&&leaf.locks.every(q=>q.ready);
    reminder.classList.toggle('ready',ready);
    reminder.querySelector('span').textContent=ready?(leaf.locks[0].needs==='gear'?'作動可':'解錠可'):'未解除';
    at('mapRoom').textContent=pageNames[story(s.player.y)]+'　'+s.area;
    at('mapGoal').textContent=s.found===5?s.objective:'封印の欠片　'+s.found+' / 5';
    const empty=leaf.floor.length===0;
    at('mapGoal').hidden=!empty&&s.found<5&&s.level!=='hard'&&s.level!=='nightmare';
    at('mapClue').textContent=empty?'この階にはまだ足跡がない。':review()?reflection(s):clue(s);
    at('itinerary').scrollTop=0;
    inform();page.home();draw();
  }
  function reflection(s){
    if(s.level==='hard'||s.level==='nightmare')return '捕まるまでの足跡';
    if(s.escape)return '逃げ道は一つではない。分岐を覚えておこう。';
    if(s.time<60&&!s.found)return '石像を見たまま、横や後ろへ逃げよう。';
    if(s.level==='easy')return '走ると足音が遠くまで響く。';
    return '石像も扉を開ける。次の曲がり角を探そう。';
  }
  function show(){
    if(dialog.open||!s||(!review()&&!['play','paused'].includes(phase())))return;
    quick=phase()==='play';
    if(quick){sync?.();if(phase()!=='play')return;pause();}
    if(!review()&&phase()!=='paused')return;
    memory.trace(s);
    at('atlasTitle').textContent=review()?'最後の足跡':'聖堂の地図';
    at('compassLabel').textContent=review()?'終点':'現在地';
    dialog.showModal();
    at('chartBack').textContent=review()?'結果へ戻る':quick?'探索を再開':'一時停止へ戻る';
    select(story(s.player.y));
    at('chartBack').focus({preventScroll:true});
  }
  function back(){
    pointers.clear();
    if(!dialog.open)return;
    dialog.close();
    if(phase()==='paused'&&quick)resume();
  }
  function mark(x,z){
    const pt=page.unproject(x,z);
    if(!leaf.contains(pt.x,pt.z,.08)){
      inform('床の上に印をつけられる');
      return;
    }
    if(pin?.n===selected&&Math.hypot(pin.x-pt.x,pin.z-pt.z)<.7)pin=null;
    else pin={...pt,n:selected};
    small.invalidate();inform();draw();
  }
  function zoom(factor,x,z){page.zoom(factor,x,z);draw();}
  const point=e=>{
    const r=canvas.getBoundingClientRect();
    return {x:e.clientX-r.left,z:e.clientY-r.top};
  };
  const gap=(a,b)=>Math.max(1,Math.hypot(a.x-b.x,a.z-b.z));
  on(canvas,'pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    e.preventDefault();
    const start=point(e);
    pointers.set(e.pointerId,{...start,start,drag:false});
    if(pointers.size>1)for(const p of pointers.values())p.drag=true;
    canvas.setPointerCapture?.(e.pointerId);
  });
  on(canvas,'pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p||!dialog.open)return;
    const q=point(e);
    if(gap(p.start,q)>5)p.drag=true;
    if(!p.drag)return;
    const partner=[...pointers.values()].find(a=>a!==p);
    if(partner)page.zoom(gap(partner,q)/gap(partner,p),(p.x+partner.x)*.5,(p.z+partner.z)*.5);
    const weight=partner?.5:1;
    page.move((q.x-p.x)*weight,(q.z-p.z)*weight);
    p.x=q.x;p.z=q.z;draw();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(canvas,type,e=>{
    const p=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(p&&type==='pointerup'&&!p.drag&&dialog.open)mark(p.x,p.z);
  });
  on(canvas,'wheel',e=>{
    e.preventDefault();
    const p=point(e);
    zoom(Math.pow(1.29,-Math.sign(e.deltaY)),p.x,p.z);
  });
  on(dialog,'cancel',e=>{e.preventDefault();back();});
  on(dialog,'close',()=>{pointers.clear();});
  on(window,'resize',draw);
  if(globalThis.ResizeObserver){
    const observer=new ResizeObserver(draw);
    observer.observe(canvas);
    on(signal,'abort',()=>observer.disconnect());
  }
  for(const el of tabs)on(el,'click',()=>select(+el.dataset.story));
  for(const id of ['openAtlas','objective','miniature','trail'])click(id,show);
  click('chartBack',back);
  click('unpin',()=>{pin=null;small.invalidate();inform();draw();});
  click('whole',()=>{page.home();draw();});
  click('more',()=>zoom(1.5));click('less',()=>zoom(1/1.5));
  on(window,'keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='KeyM'&&(review()||['play','paused'].includes(phase()))){
      if(document.querySelector('dialog[open]:not(#pauseMenu):not(#atlas)'))return;
      e.preventDefault();
      if(!e.repeat){if(dialog.open)back();else show();}
      return;
    }
    if(!dialog.open)return;
    const actions={
      Equal:()=>zoom(1.5), Minus:()=>zoom(1/1.5), Home:()=>{page.home();draw();},
      PageUp:()=>select(Math.min(2,selected+1)),PageDown:()=>select(Math.max(0,selected-1)),
      ArrowUp:()=>page.move(0,45),ArrowDown:()=>page.move(0,-45),
      ArrowLeft:()=>page.move(45,0),ArrowRight:()=>page.move(-45,0),
    };
    if(actions[e.code]){e.preventDefault();actions[e.code]();draw();}
  });
  function release(){
    pointers.clear();
    memory.clear();
    small.invalidate();
    s=leaf=pin=null;
  }
  return {update,release,conclude,trace:memory.trace,note:memory.note};
}
