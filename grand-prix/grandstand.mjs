import { events } from './rules.mjs';
import { disciplines, sport } from './sport-shared.mjs';
import { el, button } from './venue.mjs';
import { watch } from './replay.mjs';

// At most this turn and the latest turn per seat. No image or video frame
// crosses the wire. A late joiner can view the last verified turn directly.
export function grandstand(){
  let view;
  const clear=()=>{view?.dispose();view=null;};
  return {
    clear,
    paint(data,info){
      if(view?.match!==data.game.seed)clear();
      view??=open(data.game.seed);
      return view.paint(data,info);
    },
    action:m=>view?.action(m),
    signal:text=>view?.signal(text),
    pause:()=>view?.pause()
  };
}
const unit=id=>disciplines[id]?.unit||({'crystal-pop':'手',darts:'投'})[id]||'回';
const moves=film=>film?.accepted||film?.moves||[];
const canRead=film=>!!film&&film.score!==null;
function open(match){
  const box=el('section','','broadcast');
  box.setAttribute('aria-label','観戦席');
  const header=el('div','','cast-title');
  const light=el('b','観戦席');
  const control=el('button');
  control.type='button';control.id='netAuto';
  header.append(light,control);
  const panel=el('div','','cast-container');
  const canvas=el('canvas');
  canvas.width=760;canvas.height=428;
  canvas.setAttribute('aria-label','参加者のプレイを再現するカメラ');
  const line=el('p','','cast-caption');
  const banner=el('div','','cast-message');
  const frame=el('div','','cast-camera');
  const stamp=el('span','','cast-stamp');
  const expand=button('拡大',zoom,'cast-zoom');
  const caption=el('div','','cast-toolbar');
  caption.append(line,expand);
  frame.append(canvas,banner,stamp);
  panel.append(frame,caption);
  const note=el('small','操作データから再現。確定した得点は結果欄に表示されます。');
  const order=el('div','','cast-order');
  const actions=el('div','','cast-replay');
  box.append(header,panel,order,actions,note);

  const records=new Map();
  const limited=matchMedia('(prefers-reduced-motion: reduce)');
  let automatic=!limited.matches&&!navigator.connection?.saveData;
  let live,current,round,stopReplay,zoomed,choice,timeout;
  let generation=0,animation=0,ready=false,lastKey,selected,showing;
  let visible=true,held=false;
  const ctrl=new AbortController();
  const options={signal:ctrl.signal};
  const appears=window.IntersectionObserver?new IntersectionObserver(entries=>{
    const was=visible;
    visible=!!entries.at(-1)?.isIntersecting;
    if(!visible&&!zoomed)halt();
    if(!was&&visible)refresh();
  }):null;
  appears?.observe(box);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)halt();else refresh();
  },options);
  limited.addEventListener?.('change',()=>{
    if(limited.matches){automatic=false;refresh();}
  },options);
  function signal(text){
    clearTimeout(timeout);
    stamp.textContent=text;
    timeout=setTimeout(()=>{stamp.textContent='';},3300);
  }
  function zoom(){
    if(zoomed){
      const active=zoomed;
      zoomed=null;
      panel.remove();
      active.close();active.remove();
      order.before(panel);
      expand.textContent='拡大';
      return;
    }
    const dlg=zoomed=el('dialog','','cast-dialog');
    dlg.setAttribute('aria-label','観戦席の拡大画面');
    dlg.oncancel=e=>{e.preventDefault();zoom();};
    dlg.append(panel);document.body.append(dlg);
    expand.textContent='戻る';
    dlg.showModal();
    if(canRead(showing))run(showing,choice,true);
    else refresh();
  }
  function halt(){
    generation++;
    cancelAnimationFrame(animation);
    animation=0;
  }
  function pause(){
    held=true;
    halt();
    stopReplay?.();
    if(zoomed)zoom();
  }
  function dispose(){
    pause();
    clearTimeout(timeout);
    ctrl.abort();
    appears?.disconnect();
    records.clear();
    canvas.width=canvas.height=1;
  }
  function empty(message){
    halt();
    frame.dataset.phase='idle';
    banner.textContent=message;
    banner.hidden=false;
    canvas.hidden=true;
  }
  function mark(film,index){
    showing=film;choice=index;
    if(!film)return;
    const recorded=film.score!==undefined;
    const amount=recorded?(film.score===null?'記録なし':events[film.id].format(film.score)):'';
    const turn=moves(film).length?'第'+(index+1)+unit(film.id):'';
    line.textContent=[film.seat,events[film.id].title,turn,amount].filter(Boolean).join(' ・ ');
    light.textContent=recorded?'リプレイ':'観戦中';
    light.dataset.live=String(!recorded);
  }
  async function run(film,index,force=false){
    if(!canRead(film)||held)return;
    halt();
    mark(film,index);
    if(!force&&!automatic){
      empty('自動再生はオフです');return;
    }
    if(document.hidden||!visible&&!zoomed&&!force)return;
    const token=generation;
    try{
      const simulation=sport(film.id)?
        (await import('./cast-sport.mjs')).sportFilm:
        (await import('./cast-classics.mjs')).classicFilm;
      if(token!==generation)return;
      // Normal gallery previews stay compact. Only the expanded camera
      // gets a larger backing buffer, retaining the 760 × 428 coordinates.
      const scale=zoomed?2:1;
      if(canvas.width!==760*scale){
        canvas.width=760*scale;canvas.height=428*scale;
        canvas.getContext('2d').setTransform(scale,0,0,scale,0,0);
      }
      const paint=await simulation(canvas,film,index,film.tag);
      if(token!==generation)return;
      canvas.hidden=false;
      banner.hidden=true;
      frame.dataset.phase='motion';
      frame.dataset.event=film.id;
      frame.dataset.attempt=index;
      frame.dataset.player=film.seat;
      let start,previous=-100;
      function draw(now){
        if(token!==generation)return;
        if(now-previous<31){animation=requestAnimationFrame(draw);return;}
        previous=now;
        start??=now;
        try{
          const rolling=paint((now-start)/1000);
          if(rolling&&now-start<13000)animation=requestAnimationFrame(draw);
          else{animation=0;frame.dataset.phase='end';}
        }catch{empty('記録を表示できませんでした。');}
      }
      draw(performance.now());
    }catch{
      if(token===generation)empty('次の記録を待っています。');
    }
  }
  async function theatre(film,index){
    const title=events[film.id].title,seat=Number(film.seat.slice(1));
    let clip;
    if(sport(film.id)){
      const {move,points}=film.accepted[index];
      clip={id:film.id,seed:film.seed,move,points,index,round:film.round,seat,prior:film.accepted.slice(0,index)};
    }else if(film.id==='darts'){
      const {dartFilms}=await import('./dart-round.mjs');
      clip={...dartFilms(film.moves)[index],round:film.round,seat};
    }
    if(!clip||ctrl.signal.aborted)return;
    halt();
    stopReplay?.();
    stopReplay=watch(clip,title,()=>{stopReplay=null;});
  }
  function controls(){
    control.textContent=automatic?'自動再生 オン':'自動再生 オフ';
    control.setAttribute('aria-pressed',automatic);
    order.replaceChildren();
    actions.replaceChildren();
    if(!records.size&&!current)return;
    const available=[...records.values()].reverse();
    if(current)available.unshift(current);
    const select=el('select');
    select.id='watchSeat';
    select.setAttribute('aria-label','観戦する手番');
    for(const film of available){
      const name=film===current?'進行中':events[film.id].title;
      select.add(new Option(film.seat+' ・ '+name,film.key));
    }
    if(available.length>1){
      order.append(select);
      select.value=selected||available[0].key;
      select.onchange=()=>{
        selected=select.value===available[0].key?null:select.value;
        const chosen=available.find(f=>f.key===select.value);
        mark(chosen,Math.max(0,moves(chosen).length-1));
        controls();
        run(chosen,choice,true);
      };
    }
    const film=available.find(f=>f.key===selected)||available[0];
    if(!canRead(film))return;
    const shots=moves(film);
    const pick=el('select');
    if(shots.length){
      pick.id='watchShot';
      pick.setAttribute('aria-label','観戦する場面');
      shots.forEach((row,index)=>{
        if(!row)return;
        const points=film.score!==undefined&&Number.isInteger(row.points)?'　'+row.points+'点':'';
        pick.add(new Option((index+1)+unit(film.id)+'目'+points,String(index)));
      });
      pick.value=String(film===showing?choice:shots.length-1);
      if(pick.selectedIndex===-1)pick.selectedIndex=pick.options.length-1;
      pick.onchange=()=>run(film,+pick.value,true);
      order.append(pick);
    }
    const index=()=>shots.length?+pick.value:0;
    const replay=button('再生',()=>run(film,index(),true));
    replay.id='watchPlay';
    actions.append(replay);
    if(film.score!==undefined&&(sport(film.id)||film.id==='darts')&&shots.length){
      const full=button('競技画面で再生',()=>theatre(film,index()));
      full.id='watchFull';
      actions.append(full);
    }
  }
  control.onclick=()=>{
    automatic=!automatic;selected=null;
    const latest=current||[...records.values()].at(-1);
    if(latest)update(latest);else refresh();
  };
  function refresh(){
    if(held)return;
    if(!showing){
      empty('最初のプレイを待っています。');
      line.textContent='選手の操作が届くと、ここに表示されます。';
    }else if(!canRead(showing))empty('記録なし');
    else run(showing,choice);
    controls();
  }
  function update(film){
    mark(film,Math.max(0,moves(film).length-1));
    refresh();
  }
  function action(m){
    if(m.key!==live)return;
    if(!current||m.tag==='start'&&!sport(m.id)){
      current={key:m.key,id:m.id,seat:m.seat,seed:m.layout,round,moves:[],accepted:sport(m.id)?[]:undefined};
    }
    current.tag=m.tag;
    if(m.layout!==undefined)current.seed=m.layout;
    if(m.tag==='stroke')current.accepted[m.index]={move:m.move,points:m.points};
    if(m.tag==='dart'||m.tag==='swap')current.moves[m.index]=m.move;
    selected=null;
    update(current);
  }
  function paint(data,info){
    const nextKey=data.turn?.key;
    const changed=!ready||live!==nextKey||lastKey!==data.last?.key;
    const wasHeld=held;
    held=false;
    if(changed){
      current=null;
      live=nextKey;
      selected=null;
      if(data.last?.key!==lastKey&&data.last){
        lastKey=data.last.key;
        const film={...data.last,round:data.last.round||round||data.game.round+1};
        if(canRead(film)){
          records.delete(film.seat);
          records.set(film.seat,film);
          update(film);
        }else{
          showing=null;
          refresh();
        }
      }else if(showing?.score===undefined){
        const prior=[...records.values()].at(-1);
        if(prior)update(prior);
        else{showing=null;refresh();}
      }
    }
    round=data.game.round+1;
    const shots=data.turn?.accepted;
    if(shots?.length&&info.next&&(!current||current.accepted.length<shots.length)){
      current={id:info.id,key:live,seed:data.turn.layout,seat:info.next.name,round,accepted:shots.slice()};
      update(current);
    }else if(!ready||wasHeld)refresh();
    ready=true;
    return box;
  }
  return {match,paint,action,signal,pause,dispose};
}
