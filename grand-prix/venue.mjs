import { events, championship } from './rules.mjs';
import { courseOK, withChoice } from './room-protocol.mjs';
import { mountBook } from './course-book.mjs';

const $=id=>document.getElementById(id);
export function el(tag,text='',cls=''){
  const n=document.createElement(tag);
  if(text)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
export function button(title,action,cls=''){
  const n=el('button',title,cls);
  n.type='button';n.onclick=action;
  return n;
}
export function cover(id){
  const image=el('img');
  image.alt=events[id].title;
  image.src='../thumbs/'+id+'-tile.webp';
  image.width=640;image.height=360;
  return image;
}
export function arena(name){
  document.body.dataset.arena=name;
  $('arenaNav').hidden=name!=='local';
}
export function installFull(){
  const full=$('fullArena'),stage=$('stage');
  if(!document.fullscreenEnabled||!stage.requestFullscreen||!document.exitFullscreen)return;
  const change=()=>{
    const active=document.fullscreenElement===stage;
    full.setAttribute('aria-pressed',active);
    full.setAttribute('aria-label',active?'全画面を終了':'全画面表示');
    full.title=full.getAttribute('aria-label');
  };
  full.hidden=false;
  change();
  document.addEventListener('fullscreenchange',change);
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement===stage)await document.exitFullscreen();
      else await stage.requestFullscreen();
    }catch{full.hidden=true;}
  };
}
export function closeFull(){
  if(document.fullscreenElement===$('stage'))document.exitFullscreen()?.catch(()=>{});
  $('clockLine').hidden=true;
}
function guide(id,include,manual){
  const dlg=el('dialog','','game-guide');
  dlg.setAttribute('aria-label',events[id].title);
  const close=()=>{dlg.close();dlg.remove();};
  const back=button('戻る',close);
  const top=el('div','','guide-heading');
  top.append(el('h2',events[id].title),back);
  dlg.append(cover(id),top,el('h3',events[id].mode),el('p',events[id].rules));
  if(manual)dlg.append(button('この種目を先頭にする',()=>{close();include(id);},'primary'));
  dlg.oncancel=e=>{e.preventDefault();close();};
  dlg.addEventListener('click',e=>{if(e.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  document.body.append(dlg);
  dlg.showModal();
}
export function recipe(){
  const master=$('selection'),luck=$('luck'),length=$('length'),manual=$('picks'),tiles=$('pool');
  const candidates=()=>Object.keys(events).filter(id=>luck.checked||!events[id].luck);
  const listed=()=>[...manual.querySelectorAll('select')].map(el=>el.value);
  const selected=()=>master.value==='random'?championship(Number(length.value),luck.checked):listed();
  function fill(course,keepLuck=false){
    master.value='manual';
    length.value=String(course.length);
    if(!keepLuck)luck.checked=course.some(id=>events[id].luck);
    update(course);
  }
  function lead(id){
    const pool=candidates();
    const rest=pool.filter(k=>k!==id);
    const other=Number(length.value)-1;
    const course=[id,...Array.from({length:other},(_,i)=>rest[i%rest.length])];
    fill(course,true);
    manual.querySelector('select')?.focus({preventScroll:true});
  }
  function update(custom){
    const pool=candidates(),auto=master.value==='random';
    const current=Array.isArray(custom)?custom:listed();
    tiles.replaceChildren();manual.replaceChildren();
    tiles.hidden=!auto;manual.hidden=auto;
    $('create').textContent=auto?'種目を抽選して開幕':'この種目で開幕';
    if(auto){
      const order=['kyudo','bowling','billiards','darts','gunman','crystal-pop','new-year-jump','otoshidama-gacha'];
      for(const id of order.filter(id=>pool.includes(id))){
        const action=button('',()=>guide(id,lead,true),'gp-tile');
        const mode=({bowling:'スペア3投',billiards:'3球リレー','crystal-pop':'5手勝負'})[id]||events[id].mode;
        action.append(cover(id),el('span',mode));
        action.setAttribute('aria-label',events[id].title+'のルール');
        tiles.append(action);
      }
      return;
    }
    const n=Number(length.value);
    for(let i=0;i<n;i++){
      const row=el('div','','gp-event-picker');
      const select=el('select'),label=el('label','','pick');
      pool.forEach(id=>select.add(new Option(events[id].title,id)));
      select.value=pool.includes(current[i])?current[i]:pool[i%pool.length];
      label.append(el('span','0'+(i+1)),select);
      const hint=button('',()=>guide(select.value,null,false),'gp-tile');
      const paint=()=>{
        hint.replaceChildren(cover(select.value));
        hint.setAttribute('aria-label',events[select.value].title+'のルール');
      };
      select.onchange=paint;
      paint();
      const up=button('↑',()=>{
        const course=listed();
        const j=i?i-1:n-1;
        [course[i],course[j]]=[course[j],course[i]];
        update(course);
        manual.querySelectorAll('.reorder')[j].focus({preventScroll:true});
      },'reorder');
      up.setAttribute('aria-label',(i+1)+'種目目を'+(i?'1つ前に':'最後に')+'移動');
      row.append(label,hint,up);
      manual.append(row);
    }
  }
  for(const control of [master,luck,length])control.onchange=()=>update();
  manual.addEventListener('change',()=>{for(const s of manual.querySelectorAll('select'))s.setCustomValidity('');});
  mountBook($('shelfLocal'),selected,rows=>fill(rows));
  update();
  return {selected,fill};
}

// A host may replace only the next event, never erase concluded turns.
// The local and online variants use the same ordered choices and rules.
export function nextPicker(game,luck,choice,select,options={}){
  const box=el('div','','next-event');
  const step=game.round+1;
  const image=el('img');
  const body=el('div');
  const tag=el('label',options.title||'次の種目');
  const field=el('select');
  const detail=el('small');
  const counts=options.votes;
  for(const [id,event] of Object.entries(events)){
    if(!withChoice(game,id,luck))continue;
    const count=counts?.[id];
    field.add(new Option(event.title+(count?' ・ '+count+'票':''),id));
  }
  field.value=choice||game.course[step];
  if(!field.value)field.selectedIndex=0;
  function paint(){
    const {title,mode,rules}=events[field.value];
    image.src='../thumbs/'+field.value+'-tile.webp';
    image.alt=title;
    detail.textContent=mode;
    detail.title=rules;
  }
  field.onchange=()=>{paint();select(field.value);};
  paint();
  tag.append(field);
  body.append(tag,detail);
  box.append(image,body);
  return box;
}
