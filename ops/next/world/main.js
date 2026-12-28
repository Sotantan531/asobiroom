import {parks,season,times,sky} from './atlas.js';
import {notebook,passport} from './book.js';
import {points,roads,walker,closest,distance} from './walk.js';
import {flight} from './tour.js';
import {welcome,menu,journal,seal} from './desk.js';
import {controls} from './controls.js';
import {music} from './sound.js';

const el=id=>document.getElementById(id);
const park=el('park'),panel=el('side'),canvas=el('world'),chart=el('chart');
const diary=notebook(),{state}=diary,settings=state.settings;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const me=walker();
let book=passport(),trip=flight(Date.now(),state.trip),map=true,active=8,selected=8;
let scene=null,loaded=null,flat=true,interrupted=false,token=0;
let last=0,paint=0,clock=0,dirty=true;
const settingsDialog=el('options'),bookDialog=el('journal');
try{
  const tone=JSON.parse(localStorage.getItem('asobiroom.library.dev.theme.v1'));
  if(['light','dark'].includes(tone))document.documentElement.dataset.tone=tone;
}catch{}
if(!diary.safe)el('warning').hidden=false;
const persist=()=>{if(!diary.save())el('warning').hidden=false;};
let timeout;
function announce(message,ms=3000){
  const note=el('notice');
  note.textContent=message;note.hidden=false;
  clearTimeout(timeout);
  timeout=setTimeout(()=>{note.hidden=true;},ms);
}
const prevBook=()=>{book=passport();trip=flight(Date.now(),state.trip);};
function choose(i,update=false){
  if(!update&&selected===i&&panel.childElementCount)return;
  selected=i;
  if(i===8)welcome(panel,book,trip,state,flat?'flat':'full');
  else menu(panel,parks[i],book,trip);
  panel.parentNode.scrollTop=0;
}
function arrive(i,auto=true){
  active=i;
  if(book.when.jst!==season().jst)prevBook();
  const stamp=trip.arrive(i,Date.now());
  if(stamp){
    state.trip=trip.save();
    if(trip.complete&&!state.tickets.includes(book.when.jst)){
      state.tickets=[...state.tickets,book.when.jst].slice(-365);
    }
    announce(trip.complete?'散歩を達成！ 旅の手帳に記念券が届きました。':
      parks[i].name+'のスタンプ　'+trip.count+' / 4');
  }
  const fresh=i!==8&&!state.visits.includes(i);
  if(fresh)state.visits.push(i);
  if(stamp||fresh)persist();
  choose(i,true);
  if(auto)map=flat||i===8;
  refresh();
}
function go(i){
  if(!Number.isInteger(i)||!points[i])return;
  move.stop();
  choose(i);
  if(flat||!scene||calm.matches||!settings.effects||i===active&&me.goal===null){
    me.reset(i);arrive(i);
    return;
  }
  active=null;
  map=true;
  me.travel(i);
  refresh();
}
function skip(){
  const i=me.goal;
  if(i===null)return;
  me.reset(i);arrive(i);
}
function refresh(){
  el('zoom').hidden=flat||!scene;
  const label=map?'歩く':'全体図';
  el('zoom').title=label;
  el('zoom').setAttribute('aria-label',label);
  el('zoom').querySelector('span').textContent=label;
  el('reset').hidden=flat||active===8||me.goal!==null;
  el('warp').hidden=me.goal===null;
  el('take').hidden=flat||!scene;
  el('markers').hidden=!map&&!flat;
  for(const [i,m] of markers.entries()){
    m.classList.toggle('near',trip.next?.i===i);
    m.classList.toggle('done',i!==8&&state.visits.includes(i));
    m.setAttribute('aria-pressed',String(i===active));
  }
  dirty=true;
  clock=calm.matches?0:1.1;
  invalidate();
}
el('zoom').onclick=()=>{map=!map;refresh();};
el('reset').onclick=()=>go(8);
el('warp').onclick=skip;
el('openBook').onclick=()=>{
  move.stop();journal(el('stamps'),book,trip,state);bookDialog.showModal();
};
el('openSettings').onclick=()=>{
  move.stop();
  const info=scene?.resources();
  const time=sky[settings.time?settings.time-1:book.when.light];
  el('diag').textContent=info?time+'　·　描画倍率 '+info.dpr.toFixed(2)+'　·　描画 '+info.calls+' 回 / フレーム':
    '軽い案内図で全作品を選べます。';
  settingsDialog.showModal();
};
el('take').onclick=async()=>{
  if(!scene)return;
  try{
    move.stop();
    const {portrait}=await import('./photo.js');
    if(!scene||document.querySelector('dialog[open]'))return;
    portrait(canvas,map?'8つの島':points[active]?.name||'海辺の散歩',season().jst,el('print'),el('picture'),()=>draw(0,false));
  }catch{announce('撮影できませんでした。接続を確認してください。');}
};
const markers=points.map(d=>{
  const btn=document.createElement('button');
  btn.type='button';btn.className='land';btn.dataset.go=d.i;
  btn.setAttribute('aria-label',d.name+'へ移動');
  btn.style.setProperty('--hue',d.color||'#26478a');
  const tag=document.createElement('b');tag.className='num';tag.textContent=d.i===8?'A':String(d.i+1);
  const label=document.createElement('span');label.textContent=d.name;
  btn.append(tag,label);
  el('markers').append(btn);
  return btn;
});
function diagram(){
  const lines=roads.map(([a,b])=>'<path stroke="#ffdf99" stroke-width=".75" d="M'+points[a].x+' '+points[a].z+' L'+points[b].x+' '+points[b].z+'"/>');
  const lands=points.map(p=>'<g transform="translate('+p.x+' '+p.z+')"><circle cy=".35" r="3.55" fill="#da935d"/><circle r="3.55" fill="#fff4c0"/><circle r="3.19" fill="'+(p.color||'#1755ad')+'"/><circle r="2.74" stroke="#ffffff99" fill="none" stroke-width=".09" stroke-dasharray=".37 .22"/></g>');
  chart.innerHTML=lines.join('')+lands.join('');
  const ns='http://www.w3.org/2000/svg';
  for(const p of points){
    const icon=p.i<8?seal(p.i):null;
    if(icon){
      icon.setAttribute('x',p.x-1.91);
      icon.setAttribute('y',p.z-3.11);
      icon.setAttribute('width',3.85);icon.setAttribute('height',3.8);
      icon.querySelector('g').setAttribute('stroke','white');
      chart.append(icon);
    }else{
      const brand=document.createElementNS(ns,'image');
      brand.setAttribute('href','/dev/platform/icon-192.png');
      brand.setAttribute('x',-1.56);brand.setAttribute('y',-2.97);
      brand.setAttribute('width',3.12);brand.setAttribute('height',3.12);
      chart.append(brand);
    }
  }
}
function labels(){
  if(!map&&!flat)return;
  const w=park.clientWidth,h=park.clientHeight,ratio=Math.min(w/36,h/32);
  el('markers').classList.toggle('compact',w<380||h<297);
  const positions=points.map(({x,z})=>flat?[w/2+x*ratio,h/2+(z+1.81)*ratio]:scene.project(x,.05,z+2.82));
  const bounds=markers.map(m=>[m.offsetWidth/2+6,m.offsetHeight/2+5]);
  for(const [i,b] of markers.entries()){
    const [x,y]=positions[i],[rx,ry]=bounds[i];
    b.style.left=Math.max(rx,Math.min(w-rx,x))+'px';
    const offset=w<520&&w>=380?(i===0?10:i===4?-10:i===1||i===7?-4:0):0;
    b.style.top=Math.max(ry,Math.min(h-ry-5,y+offset))+'px';
  }
}
function invalidate(){if(!paint&&!document.hidden)paint=requestAnimationFrame(loop);}
function draw(dt,moving){
  scene?.draw({dt,walker:me,moving,map,active});
  if(dirty||map&&clock>0){labels();dirty=false;}
}
const move=controls(park,el('stick'),go,invalidate,()=>!flat&&!!scene);
function loop(now){
  paint=0;
  if(document.hidden||interrupted)return;
  if(flat||!scene){labels();return;}
  const cap=loaded.limits[settings.quality][1];
  if(last&&now-last+1<1000/cap){invalidate();return;}
  const dt=last?Math.min(.1,(now-last)/1000):1/cap;
  last=now;
  const [x,z]=move.axis(),direct=Math.hypot(x,z)>.04;
  if(direct&&me.goal!==null){
    me.stop();
    refresh();
  }
  const step=me.tick(dt,x,z);
  if(step.arrived!==null)arrive(step.arrived);
  if(direct){
    const i=closest(me.pos);
    const next=distance(me.pos,points[i])<(i===8?4.26:3.8)?i:null;
    if(next!==active){
      if(next!==null)arrive(next,false);
      else{active=null;refresh();}
    }
  }
  const live=step.moving||direct||me.goal!==null;
  if(live)clock=calm.matches?0:.9;
  clock=Math.max(0,clock-dt);
  draw(dt,live);
  if(live||clock>0||(!calm.matches&&settings.effects&&!document.querySelector('dialog[open]')))invalidate();
  else last=0;
}

function stopRender(){
  cancelAnimationFrame(paint);
  paint=0;last=0;
  scene?.destroy();
  scene=null;
}
function guideOnly(){
  stopRender();
  flat=true;map=true;
  canvas.hidden=true;chart.removeAttribute('hidden');
  el('view').value='flat';
  choose(selected,true);
  if(me.goal!==null)skip();
  refresh();
}
async function mount(){
  const id=++token;
  if(settings.view==='flat'||(settings.view===undefined&&navigator.connection?.saveData)){
    guideOnly();return;
  }
  stopRender();
  flat=true;map=true;
  chart.removeAttribute('hidden');
  try{
    loaded=await import('./scene.js');
    if(token!==id||interrupted)return;
    canvas.hidden=false;
    scene=loaded.createScene(canvas,book,settings,calm.matches,()=>{
      guideOnly();
      announce('3D表示が停止しました。案内図で続けられます。');
    });
    flat=false;
    map=selected===8||me.goal!==null;
    chart.setAttribute('hidden','');
    el('view').value='full';
    if(selected===8)choose(selected,true);
    refresh();
    draw(0,false);
  }catch{
    if(id!==token)return;
    guideOnly();
    el('diag').textContent='案内図を使用中です。';
  }
}
const level=music(el('music'),el('musicInfo'),settings);
for(const [i,name] of times.entries())el('time').add(new Option(name,String(i)));
el('time').value=settings.time;
el('quality').value=settings.quality;
el('fx').checked=settings.effects;
el('volume').value=settings.volume;
el('volume').oninput=()=>{settings.volume=Number(el('volume').value);level();};
el('volume').onchange=persist;
for(const id of ['fx','time','quality','view']){
  el(id).onchange=()=>{
    if(id==='fx')settings.effects=el('fx').checked;
    else settings[id]=id==='time'?Number(el(id).value):el(id).value;
    persist();
    if(id==='fx'){if(!settings.effects)skip();refresh();}
    else mount();
  };
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b)return;
  if(b.hasAttribute('data-close'))b.closest('dialog')?.close();
  if(b.dataset.go!==undefined){
    b.closest('dialog')?.close();
    go(Number(b.dataset.go));
  }
});
for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',invalidate);
function size(){
  if(scene)scene.resize();
  dirty=true;
  clock=calm.matches?0:.3;
  invalidate();
}
if('ResizeObserver' in window)new ResizeObserver(size).observe(park);
else addEventListener('resize',size);
calm.addEventListener?.('change',()=>{if(calm.matches)skip();mount();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(paint);paint=0;last=0;return;}
  if(book.when.jst!==season().jst||(!settings.time&&book.when.light!==season().light)){
    prevBook();choose(selected,true);mount();
  }else invalidate();
});
addEventListener('pagehide',()=>{
  token++;interrupted=true;stopRender();clearTimeout(timeout);
});
addEventListener('pageshow',e=>{
  if(e.persisted){interrupted=false;prevBook();choose(selected,true);mount();}
});
addEventListener('storage',e=>{
  if(!e.key||e.key.startsWith('asobiroom:next:')||e.key==='asobiroom.dev.progress.v2'||e.key==='asobiroom-player-v1'){
    prevBook();choose(selected,true);
    if(!document.hidden)mount();
  }
});
diagram();
choose(8,true);
labels();
mount();
