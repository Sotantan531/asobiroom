import {createGame,LEVELS,clamp,DASH,bearing,angle} from './pursuit.js';
import {distance,EXIT,obstacles} from './floor.js';
import {createScene} from './escape-scene.js';
import {createAudio} from './audio.js';
import {controls} from './escape-input.js';
import {clearCase,fastest,setTime,timeText} from '/dev/refresh/next/sector-common/records.js';
import {openArchive} from '/dev/refresh/next/sector-common/archive.js';

const room=window.AsobiRoom,timeline=room?.clock||window;
const $=id=>document.getElementById(id);
const events=new AbortController(),{signal}=events;
const on=(el,name,fn)=>el.addEventListener(name,fn,{signal});
const audio=createAudio(),world=$('world'),panel=$('terminal'),plan=$('floorPlan');
const game=createGame(handle),s=game.state;
const prefs={level:'normal',sensitivity:1,bob:.5,brightness:1,quality:'auto',
  reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,route:true};
const storage='asobi.sector-03.warehouse.v1';
let settings={},writable=true;
try{
  // Carry over accessibility and display settings, keeping the two leaderboards separate.
  const saved=localStorage.getItem(storage);
  settings=JSON.parse(saved??localStorage.getItem('asobi.sector-03.v1')??'{}');
  if(!settings||Array.isArray(settings)||typeof settings!=='object')throw Error();
  if(Object.hasOwn(LEVELS,settings.level))prefs.level=settings.level;
  if([0,.5,1].includes(settings.bob))prefs.bob=settings.bob;
  if(['auto','low','high'].includes(settings.quality))prefs.quality=settings.quality;
  for(const k of ['reduce','route'])if(typeof settings[k]==='boolean')prefs[k]=settings[k];
  for(const [k,min,max] of [['sensitivity',.45,1.8],['brightness',.75,1.6]])
    if(Number.isFinite(settings[k]))prefs[k]=clamp(settings[k],min,max);
  if(settings.best&&Object.keys(LEVELS).some(k=>Number.isFinite(settings.best[k])&&settings.best[k]>0))clearCase('03',true);
  if(saved===null)settings={};
}catch{writable=false;}
let renderer,raf,held=false,last=null,dirty=true,t=0,noticeUntil=0;
const active=()=>!held&&!timeline.paused&&s.phase==='play';
const input=controls({active,game,prefs,pause,map:mapOpen,signal});
room?.connect({active:()=>['play','scare','escape'].includes(s.phase)});
// The shared DEV runtime can be updated independently of this game. A
// missing hook or unavailable progress store must never hold input hostage.
function notify(service,method,...args){
  try{
    service?.[method]?.(...args)?.catch?.(error=>console.warn('記録を保存できません',error));
  }catch(error){console.warn('記録を保存できません',error);}
}
const category=()=> 'warehouse.'+prefs.level;
function levelInfo(){
  for(const button of document.querySelectorAll('[data-level]'))
    button.setAttribute('aria-pressed',String(prefs.level===button.dataset.level));
  $('options').querySelector('[name=level]').value=prefs.level;
  $('levelNote').textContent='動く個体 '+LEVELS[prefs.level].hunters+' / 56　　捕まれば即終了';
  const best=fastest(category());
  $('best').hidden=!best;$('best').textContent='最速脱出　'+timeText(best);
}
function save(){
  dirty=true;
  if(writable)try{localStorage.setItem(storage,JSON.stringify({...settings,...prefs}));}catch{}
}
function bind(){
  for(const button of document.querySelectorAll('[data-level]'))on(button,'click',()=>{
    prefs.level=button.dataset.level;levelInfo();save();audio.play('ui');
  });
  levelInfo();
  for(const field of $('options').querySelectorAll('input,select')){
    const key=field.name,range=field.type==='range',box=field.type==='checkbox';
    if(box)field.checked=prefs[key];else field.value=range?Math.round(100*prefs[key]):prefs[key];
    if(range)$(key+'Value').textContent=field.value+'%';
    on(field,'input',()=>{
      prefs[key]=box?field.checked:range?field.value/100:key==='bob'?Number(field.value):field.value;
      if(range)$(key+'Value').textContent=field.value+'%';
      if(key==='level')levelInfo();
      save();
    });
  }
  on($('sound'),'click',()=>{
    const btn=$('sound'),mute=btn.getAttribute('aria-pressed')==='true';
    btn.setAttribute('aria-pressed',String(!mute));btn.textContent=mute?'消音中':'音あり';
    if(room)room.setVolume('muted',mute);else audio.volume(mute?0:.7);
  });
}
function directory(large=false){
  const map=$(large?'largeMap':'map'),c=map.getContext('2d'),w=map.width,p=s.player;
  c.setTransform(w/33,0,0,w/33,w/2,w/2);
  c.fillStyle='#0d191b';c.fillRect(-17,-17,34,34);
  c.strokeStyle='#ad9d86';c.lineWidth=.22;c.strokeRect(-15.5,-15.5,31,31);
  c.fillStyle='#54605c';
  for(const o of obstacles)c.fillRect(o.left,o.near,o.w,o.d);
  c.fillStyle='#6cffcc';c.fillRect(-2,15,4,.97);
  c.textAlign='center';c.font='bold 1.1px sans-serif';
  if(large)c.fillText('搬出口',4.2,14.2);
  for(const k of s.keys){
    c.fillStyle=k.taken?'#77918e':'#ffcc62';
    if(large)c.fillText(k.name+(k.taken?'　回収済み':''),k.x,k.z-1.65);
    c.save();c.translate(k.x,k.z);c.rotate(Math.PI/4);
    const size=k.taken?.36:.94;c.fillRect(-size,-size,size*2,size*2);c.restore();
  }
  c.translate(p.x,p.z);c.rotate(p.yaw);
  c.beginPath();c.moveTo(0,0);c.arc(0,0,5,-2.25,-.89);c.closePath();c.fillStyle='#d8ffff44';c.fill();
  c.beginPath();c.moveTo(0,-1.53);c.lineTo(1,1);c.lineTo(0,.62);c.lineTo(-1,1);c.closePath();
  c.lineWidth=.4;c.strokeStyle='#030808';c.stroke();c.fillStyle='white';c.fill();
}
function hud(){
  directory();
  const clock=timeText(s.time).slice(0,-2);
  if($('timer').textContent!==clock)$('timer').textContent=clock;
  if(s.time>noticeUntil)$('note').textContent='';
  const trail=$('trail');trail.hidden=!prefs.route;
  if(!prefs.route)return;
  const p=s.player;
  const goal=s.keys.filter(k=>!k.taken).sort((a,b)=>distance(a,p)-distance(b,p))[0]||EXIT;
  const turn=angle(bearing(p,goal)-p.yaw);
  trail.firstElementChild.style.transform='rotate('+turn+'rad)';
  const message=(goal.name||'搬出口')+'　'+Math.ceil(distance(p,goal))+' m';
  if(trail.lastElementChild.textContent!==message)trail.lastElementChild.textContent=message;
}
function sync(){
  document.body.dataset.phase=s.phase;
  $('menu').hidden=s.phase!=='menu';
  $('menu').inert=s.phase!=='menu';
  $('hud').hidden=s.phase!=='play';
  $('cinema').hidden=s.phase!=='escape';world.style.opacity=s.phase==='end'?'0':'';
  $('shock').style.opacity=0;dirty=true;
}
function handle(type,key){
  if(type==='start'||type==='key'){
    $('count').textContent=s.count+' / 3';
    $('objective').textContent=s.count===3?'搬出口へ':'鍵を探す';
    Array.from($('ticks').children).forEach((v,i)=>v.classList.toggle('done',s.count>i));
    $('note').textContent=key?(s.count===3?'鍵が揃った。南の搬出口へ':key.name+'の鍵を拾った'):'追ってきたら、振り返って見ろ。';
    noticeUntil=s.time+(key?1.7:3.6);
    if(key){audio.play('ui');return;}
  }
  sync();
  if(type==='caught'||type==='door'){
    unlock();input.reset();audio.play(type==='caught'&&prefs.reduce?'hit':type);
  }
  if(type==='result'){
    audio.active(false);
    const fresh=s.success&&setTime(category(),s.time);
    if(s.success){
      clearCase('03');levelInfo();notify(window.devArcade,'record','sector-03','clear');
      notify(window.AsobiNext,'finish',{mode:'warehouse-'+s.level,label:'無音倉庫',score:Math.ceil(s.time),unit:'秒',
        better:'low',won:true,highlight:fresh});
    }else notify(window.AsobiNext,'activity','cancel');
    $('result').textContent=s.success?'脱出成功':'ゲームオーバー';
    $('report').innerHTML='<p>'+(s.success?'扉が閉まる。その隙間に、もう一人いた。':
      'マネキンに捕まった。通り過ぎたら、振り返って背後を確かめよう。')+
      '</p><dl><dt>回収した鍵</dt><dd>'+s.count+' / 3</dd><dt>視線で止めた数</dt><dd>'+s.frozen+
      ' 体</dd><dt>経過時間</dt><dd>'+timeText(s.time)+'</dd><dt>難易度</dt><dd>'+LEVELS[s.level].name+
      '</dd></dl>'+(fresh?'<p class="record">最速記録を更新</p>':'');
    $('pauseSettings').hidden=true;$('confirm').textContent='もう一度挑戦';panel.showModal();
  }
}
function start(){
  if(!renderer||$('start').disabled||!['menu','end'].includes(s.phase))return;
  input.reset();held=false;last=null;
  game.start(prefs.level);
  world.focus({preventScroll:true});
  // Commit the playable view in the start event, including on low frame
  // rates. Neither audio initialization nor optional stats owns this switch.
  renderer.draw(s,t,prefs);
  notify(window.devArcade,'record','sector-03','start');
  notify(window.AsobiNext,'activity','start');
  audio.unlock();audio.active(true);
}
function interrupt(){
  held=true;last=null;unlock();input.reset();
  if(room)room.pause();else audio.active(false);
}
function resume(){
  held=false;last=null;dirty=true;
  if(room)room.resume();else if(s.phase==='play'){audio.unlock();audio.active(true);}
  if(s.phase==='play')world.focus({preventScroll:true});
}
function pause(){
  if(!active())return;
  interrupt();
  $('result').textContent='一時停止';
  $('report').textContent=LEVELS[s.level].name+'　／　鍵 '+s.count+' / 3　／　'+timeText(s.time);
  $('pauseSettings').hidden=false;$('confirm').textContent='探索を再開';panel.showModal();
}
function mapOpen(){
  if(!active())return;
  interrupt();directory(true);plan.showModal();
}
function back(){
  panel.close();notify(window.AsobiNext,'activity','cancel');audio.active(false);input.reset();game.home();sync();resume();
  $('start').focus({preventScroll:true});
}
// After a quick swipe some touch browsers omit the next synthesized
// click. Only accept a fresh, stationary tap that began on the map.
// The normal button click remains available to keyboard and mouse users.
let mapPress;
on($('directory'),'pointerdown',e=>{
  if(active()&&e.pointerType==='touch')mapPress={id:e.pointerId,x:e.clientX,y:e.clientY};
});
on($('directory'),'pointercancel',()=>{mapPress=null;});
on($('directory'),'pointerup',e=>{
  if(e.pointerId!==mapPress?.id)return;
  const {x,y}=mapPress;
  mapPress=null;
  if(Math.hypot(e.clientX-x,e.clientY-y)<12)mapOpen();
});
on(plan,'close',resume);
on($('guide'),'click',()=>$('guideDialog').showModal());
on($('read-case'),'click',()=>openArchive('03'));
for(const id of ['settings','pauseSettings'])on($(id),'click',()=>{
  $('options').querySelector('[name=level]').disabled=s.phase==='play';
  $('options').showModal();
});
on($('start'),'click',start);
on($('back'),'click',back);
on($('confirm'),'click',()=>{panel.close();if(s.phase==='end')start();else resume();});
on(panel,'cancel',e=>{e.preventDefault();if(s.phase==='end')back();else{panel.close();resume();}});
on(document,'asobi:resume',()=>{last=null;dirty=true;});
on(document,'visibilitychange',()=>{last=null;if(document.hidden&&active())pause();});
on(window,'blur',()=>{input.reset();if(active())pause();});
on(window,'resize',()=>{dirty=true;});
// Mouse-look like Sector 01. A click enables continuous movement, a drag
// works without requesting a browser lock (including embedded browsers).
let clickOrigin,locked=false;
on(world,'pointerdown',e=>{
  clickOrigin=active()&&e.pointerType==='mouse'&&e.button===0?[e.clientX,e.clientY]:null;
});
on(world,'pointerup',e=>{
  if(!clickOrigin||e.pointerType!=='mouse')return;
  const [x,y]=clickOrigin;
  clickOrigin=null;
  if(!active()||document.pointerLockElement||Math.hypot(e.clientX-x,e.clientY-y)>3)return;
  try{world.requestPointerLock?.()?.catch(()=>{});}catch{}
});
on(document,'mousemove',e=>{
  if(!active()||document.pointerLockElement!==world)return;
  const scale=.007*prefs.sensitivity;
  game.look(e.movementX*scale,-e.movementY*scale*.61);
});
function unlock(){
  locked=false;clickOrigin=null;
  if(document.pointerLockElement===world)document.exitPointerLock();
}
on(document,'pointerlockchange',()=>{
  if(document.pointerLockElement===world){
    if(!active())unlock();
    else locked=true;
  }else if(locked){locked=false;pause();}
});
on(document,'asobi:pause',unlock);
on(document,'asobi:menuopen',unlock);
function fail(){
  timeline.cancelAnimationFrame(raf);audio.active(false);$('start').disabled=true;
  $('lost').hidden=false;$('lost').querySelector('p').textContent='3D画面を表示できません。WebGL 2を有効にして再読み込みしてください。';
}
on(world,'webglcontextlost',e=>{e.preventDefault();fail();});
function frame(now){
  raf=timeline.requestAnimationFrame(frame);
  if(document.hidden||held||s.phase==='end')return;
  const dt=last===null?0:clamp((now-last)/1000,0,.5);last=now;t+=dt;
  s.aspect=world.clientWidth/Math.max(1,world.clientHeight);
  if(s.phase==='menu'){
    if(!dirty)return;
  }else{
    game.update(dt,input.poll());
    if(s.phase==='end')return;
    if(s.phase==='play'){
      // Ambience and the player's shoes only. No actor-dependent mix, cues or HUD.
      audio.update({speed:s.pace/DASH,progress:0,danger:0,pan:0,nearest:null,moving:false});
      hud();
    }else if(s.phase==='scare'){
      $('shock').style.opacity=prefs.reduce?.12:.58;
      world.style.opacity=1-clamp((s.age-.84)/.43);
    }else if(s.phase==='escape')world.style.opacity=1-clamp((s.age-1.63)/.61);
  }
  renderer.draw(s,t,prefs,dt);dirty=false;
}
on(window,'pagehide',e=>{
  input.reset();
  if(e.persisted){if(active())pause();return;}
  events.abort();timeline.cancelAnimationFrame(raf);audio.dispose();renderer?.dispose();
});
function boot(){
  bind();
  try{
    renderer=createScene(world,prefs.quality);
    renderer.draw(s,0,prefs);$('stage').classList.add('ready');$('start').disabled=false;$('loading').hidden=true;
    raf=timeline.requestAnimationFrame(frame);
  }catch(err){console.error(err);fail();}
}
boot();
