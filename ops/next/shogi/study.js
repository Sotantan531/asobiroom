import { legal, kanji, signIndex, types, repetition, base } from '../../shogi/rules.js?v=20261220';
import { name, mark, square, player } from '../../shogi/notation.js?v=20261220';
import { plan } from '../../shogi/movement.js?v=20261220';
import { dimensions } from '../../shogi/craft.js?v=20261220';
import { $, archive, chart, clamp, clock, download, jstDay, reduceMotion, stamp } from '../table-core/records.js';
import { decode, valid, serialize, notation, recordName, root, step, graphValue, advantage,
  explain, portable, usi } from './record.js';
import { openings, openingLine } from './openings.js';
import { analyse } from './engine.js';
import { editor, handsText } from './editor.js';
import { lessons, lessonPath, lessonReason } from './tsume.js';

const visible=()=>!$('salon').hidden;
const focused=()=>visible()&&!document.querySelector('dialog[open]');
const note=message=>{ $('salonComment').textContent=message; };
const enable=(id,yes)=>{ $(id).disabled=!yes; };

export function createStudy({ viewer, audio, panel, restore }) {
  const games=archive('shogi',valid);
  const cleared=archive('shogi-mate',item=>Number.isInteger(item.n)&&item.n>=0&&item.n<500,250);
  let guided=false;
  const host=$('scene');
  const graph=chart($('salonGraph'),n=>jump(n));
  const composer=editor({viewer,note,adopt,cancel:()=>{ editing=false; jump(index); }});
  let source,caller,recent,mode,rows=[],day,problem,opening,proof=false,hint=0;
  let line=[root()],main=line,fork=null,index=0,values=[0],editing=false,saved=false;
  let generation=0,cache,worker,task,auto=false,delay,pointer,here=-1,drop=null,aim=-1;
  let options=[],candidates=[],suggestion=null,locked=false,wrong=false;
  const now=()=>line[index];
  const solving=()=>mode==='mate'&&!proof;
  const currentPuzzle=()=>lessons[problem];
  const title=()=>editing?'局面編集':solving()?'詰将棋':mode==='mate'?'解答手順':
    fork!==null?'分岐検討':mode==='opening'?'定跡研究':'感想戦';

  function saveMatch(positions,kind,near,level,winner,reason) {
    if(positions.length<2){
      recent=null;
      $('shogiRecordInfo').textContent='指し手がないため棋譜は保存しません。';
      $('shogiReview').hidden=true;
      return;
    }
    if((kind==='cpu'||kind==='online') && reason!=='時間切れ'){
      const won=winner===near;
      window.AsobiNext?.finish({mode:kind==='online'?'online':'cpu-'+level,score:won?1:0,
        label:kind==='online'?'オンライン対局':'CPU Lv.'+level,unit:'勝',won,highlight:won&&reason==='詰み'});
    }
    const result=games.save(serialize(positions,kind,near,level));
    recent=result.item;
    $('shogiRecordInfo').textContent=result.saved?'棋譜を保存しました・直近30局':result.reason;
    $('shogiReview').hidden=!recent;
  }
  function enter(button,nextMode) {
    caller=button;
    mode=nextMode;
    source=$('result').hidden?'settings':'result';
    panel('salon');
    $('salonTitle').focus({preventScroll:true});
    viewer.view(1,'play');
    if(!guided)audio.unlock();
    audio.stop();
    day=jstDay();
    cache=new WeakMap();
    fillList(nextMode,guided?0:button.id==='shogiReview'?recent?.id:null);
    changeSource();
  }
  function close(){
    if(!visible())return;
    stop();
    audio.stop();
    worker?.terminate();
    worker=null;
    editing=false;
    viewer.update({ target:-1, selected:-1, moves:[] });
    if(guided){
      guided=false;
      $('guideBack').hidden=true;
      if(location.hash==='#study-mate')history.replaceState(history.state,'',location.pathname+location.search);
    }
    restore(source);
    caller?.focus({preventScroll:true});
  }
  function fillList(type,key) {
    const list=$('salonList');
    list.replaceChildren();
    list.disabled=false;
    if(type==='archive'){
      rows=games.list();
      if(recent&&!rows.some(r=>r.id===recent.id))rows.unshift(recent);
      list.add(new Option('平手から研究',''));
      for(const row of rows)list.add(new Option(stamp(row.at)+' '+recordName(row)+'・'+row.moves.length+'手',row.id));
      list.value=key??rows[0]?.id??'';
    }else if(type==='opening'){
      openings.forEach((o,i)=>list.add(new Option(o.name,String(i))));
    }else if(type==='mate'){
      if(guided){
        list.add(new Option('ガイド練習　金を打つ1手詰','0'));
        list.disabled=true;
        $('salonChoiceName').textContent='問題';
        return;
      }
      const done=new Set(cleared.list().map(r=>r.n));
      const daily=day%lessons.length;
      lessons.forEach((l,i)=>list.add(new Option((i===daily?'今日・':'')+
        '第'+(i+1)+'問　'+l.path.length+'手詰'+(done.has(i)?' ✓':''),String(i))));
      list.value=String(key??daily);
    }else{
      list.add(new Option('読み込んだ研究譜',''));
      list.disabled=true;
    }
    $('salonChoiceName').textContent=type==='mate'?'問題':type==='opening'?'戦型':'記録';
  }
  function setLine(next) {
    line=next;
    values=line.map(graphValue);
    graph.redraw(values);
  }
  function reset(next,i) {
    main=next;
    fork=null;
    editing=proof=wrong=false;
    saved=mode==='archive'&&!!$('salonList').value;
    hint=0;
    setLine(next);
    jump(i);
  }
  function changeSource(){
    const key=$('salonList').value;
    if(mode==='archive'){
      const item=rows.find(x=>x.id===key);
      try{
        const next=item?decode(item):[root()];
        reset(next,next.length-1);
      }catch{
        $('salonList').value='';
        reset([root()],0);
        note('この棋譜は復元できません。保存内容を変更せずに初期局面を開きました。');
      }
    }else if(mode==='opening'){
      opening=openings[+key];
      const next=[root()];
      for(const m of openingLine(opening))next.push(step(next.at(-1).st,m));
      reset(next,0);
    }else if(mode==='mate'){
      problem=+key;
      reset(lessonPath(currentPuzzle()),0);
    }
  }
  function adopt(next) {
    mode='custom';
    fillList('custom');
    reset(next,next.length-1);
  }
  function stop() {
    clock().clearTimeout(task);
    clock().clearTimeout(delay);
    generation++;
    locked=auto=false;
    pointer=null;
    here=aim=-1;
    drop=null;
    candidates=[];
  }
  function markings() {
    const position=now();
    const king=position.check?position.st.b.findIndex(p=>p?.t==='K'&&p.s===position.st.turn):-1;
    viewer.update({ selected:here, target:aim, moves:options.filter(m=>drop?m.drop===drop:m.from===here).map(m=>m.to),
      last:position.m, check:king });
    for(const b of $('salonHand').querySelectorAll('button'))
      b.setAttribute('aria-pressed',String(drop===b.dataset.type));
  }
  function rack() {
    const { st }=now();
    const hand=st.h[signIndex(st.turn)];
    $('salonTurn').textContent=mark(st.turn)+' '+player(st.turn)+'番';
    $('salonOther').textContent=solving()?'残りの駒は後手持ち':handsText(st,-st.turn);
    const box=$('salonHand');
    box.replaceChildren();
    for(const type of types){
      if(!hand[type])continue;
      const b=document.createElement('button');
      b.type='button';
      b.dataset.type=type;
      b.disabled=locked||auto||!options.length||proof;
      b.setAttribute('aria-label','持駒の'+name(type,st.turn)+' '+hand[type]+'枚');
      b.textContent=kanji[type]+(hand[type]>1?hand[type]:'');
      b.onclick=()=>{
        audio.unlock();
        select(-1,type);
      };
      box.append(b);
    }
    $('salonRack').classList.toggle('empty',!box.childElementCount);
    if(!box.childElementCount)box.textContent='持駒なし';
  }
  function pieces(animate) {
    const position=now();
    if(!animate||!index||reduceMotion()){
      viewer.reset(position.st.b);
      markings();
      return;
    }
    const animation=plan(line[index-1].st,position.m,position.check,false);
    const id=generation;
    let landed=false;
    viewer.play(position.st.b,animation,time=>{
      if(!landed&&time>=animation.contact) {
        landed=true;
        audio.strike(animation,dimensions[base(position.desc.type)]);
      }
    },()=>{if(generation===id)markings();});
  }
  function comment() {
    if(auto){note('再生中　'+index+' / '+(line.length-1)+'手');return;}
    if(mode==='mate'){
      if(guided&&!proof){note('先手番。角の利きを生かし、持駒の金で詰ませましょう。成績の対象外です。');return;}
      if(proof)note(index===line.length-1?'詰み。玉の逃げ道をどの駒が押さえているか確認しましょう。':
        '最長防御の手順です。着手を前後して駒の利きを確かめられます。');
      else note(index?'続けて王手を。残り'+(line.length-index-1)+'手です。':'先手番。王手を続けて'+(line.length-1)+'手で詰ませましょう。');
      return;
    }
    if(mode==='opening'&&fork===null){
      note(index?'この手順の狙い　'+opening.notes[Math.floor((index-1)/2)]:
        '「再生」で流れを確認。途中で盤に指すと、自分の手を試せます。');
      return;
    }
    if(index===0){
      note('駒を選び、行き先を選択します。研究した手順は通常の成績には入りません。');
      return;
    }
    analyseMove();
  }
  function info() {
    const hidden=solving()||line.length<2;
    $('salonTitle').textContent=title();
    $('salonEditor').hidden=$('editorTools').hidden=!editing;
    $('salonChoice').hidden=$('salonView').hidden=editing;
    $('salonTools').hidden=editing||mode==='mate'||(mode==='opening'&&fork===null);
    $('tsumeTools').hidden=mode!=='mate';
    $('salonFile').hidden=editing||solving();
    $('salonEdit').hidden=mode==='mate';
    $('salonGraph').hidden=$('salonNav').hidden=hidden;
    $('salonRack').hidden=proof;
    $('salonPly').textContent=notation(now(),index);
    $('salonEval').textContent=solving()?'':advantage(values[index]);
    $('salonAuto').textContent=auto?'停止':'再生';
    $('tsumeHint').hidden=$('tsumeAnswer').hidden=proof;
    $('tsumeNext').hidden=guided||!proof;
    $('tsumeRetry').hidden=!proof&&!index&&!wrong;
    enable('tsumeHint',!locked);
    enable('salonPrev',index>0);
    enable('salonBegin',index>0);
    enable('salonNext',index<line.length-1);
    enable('salonEnd',index<line.length-1);
    $('salonRevert').hidden=fork===null;
    $('salonTry').hidden=!index;
    enable('salonRevert',fork!==null);
    enable('salonSave',!saved);
    enable('salonTry',false);
    $('salonTry').textContent='候補を試す';
    suggestion=null;
    graph.point(index,$('salonPly').textContent);
  }
  function render(animate) {
    const position=now();
    options=auto||locked||proof||repetition(line.slice(0,index+1))?[]:legal(position.st);
    info();
    rack();
    pieces(animate);
    comment();
  }
  function jump(to,animate=false){
    stop();
    index=clamp(to,0,line.length-1);
    render(animate);
  }
  function playLine(){
    if(auto)return jump(index);
    stop();
    audio.unlock();
    auto=true;
    if(index===line.length-1)index=0;
    render(false);
    function next(){
      if(!auto||!visible())return;
      if(++index===line.length-1)return jump(index,true);
      render(true);
      task=clock().setTimeout(next,1220);
    }
    task=clock().setTimeout(next,680);
  }
  function analyseMove() {
    const before=line[index-1], after=now(), id=generation;
    function show(result) {
      if(!visible()||generation!==id||auto||editing)return;
      cache.set(before,result);
      note(explain(before,after,result));
      const trial=result.rows.find(row=>usi(row.m)!==usi(after.m));
      if(trial) {
        suggestion=trial.m;
        $('salonTry').textContent=square(suggestion.to)+'を試す';
        enable('salonTry',true);
      }
    }
    if(cache.has(before))return show(cache.get(before));
    note('候補手を比較しています…');
    const fallback=()=>{
      if(id===generation)show(analyse(before.st,{depth:1,ms:18,maxNodes:400}));
    };
    delay=clock().setTimeout(()=>{
      try{
        worker??=new Worker(new URL('./analysis-worker.js',import.meta.url),{ type:'module' });
        worker.onmessage=({data})=>{ if(data.id===id)show(data.result); };
        worker.onerror=e=>{
          e.preventDefault();worker?.terminate();worker=null;fallback();
        };
        worker.postMessage({id,st:before.st});
      }catch{fallback();}
    },75);
  }

  function branch(at,m) {
    const next=step(line[at].st,m);
    fork=fork===null?at:Math.min(fork,at);
    saved=false;
    setLine([...line.slice(0,at+1),next]);
    jump(at+1,true);
  }
  function puzzleMove(m){
    if(usi(m)!==usi(line[index+1].m)){
      wrong=true;
      $('tsumeRetry').hidden=false;
      audio.phrase('invalid');
      note(lessonReason(now().st,m));
      here=aim=-1;
      drop=null;
      markings();
      return;
    }
    stop();
    index++;
    if(index===line.length-1){
      proof=true;
      render(true);
      audio.phrase('win');
      const already=cleared.list().some(row=>row.n===problem);
      if(!guided&&!already) {
        const result=cleared.save({n:problem});
        if(result.saved) {
          const item=$('salonList').selectedOptions[0];
          item.textContent+=' ✓';
        }
        try{window.AsobiNext?.finish({mode:'puzzle',label:'詰将棋',won:true,score:index,unit:'手詰',id:'mate-'+problem,highlight:true});}catch{}
      }
      if(guided){note('正解！ ７二金打。６三の角が金を支え、玉は金を取れません。');return;}
      note('正解！ '+index+'手で詰みました。手順を再生して振り返れます。');
    }else{
      locked=true;
      render(true);
      note('王手です。後手は最長の応手を選びます。');
      task=clock().setTimeout(()=>jump(index+1,true),720);
    }
  }
  function choose(m) {
    if(locked || !m)return;
    if(solving())puzzleMove(m);
    else branch(index,m);
  }
  function select(from,type=null) {
    if(auto||locked||proof)return;
    audio.phrase('select');
    here=from;
    aim=-1;
    drop=type;
    markings();
    const list=options.filter(m=>drop?m.drop===drop:m.from===here);
    const count=new Set(list.map(m=>m.to)).size;
    note((type?'持駒の'+name(type,now().st.turn):square(from)+name(now().st.b[from].t,now().st.turn))+
      (count?'。行き先を選択（'+count+'か所）。':'は動かせません。'));
  }
  function pick(i) {
    if(!focused()||i<0||i>=81||locked||auto||proof)return;
    audio.unlock();
    if(editing)return composer.put(i);
    const st=now().st;
    if(st.b[i]?.s===st.turn)return select(i);
    candidates=options.filter(m=>m.to===i&&(drop?m.drop===drop:m.from===here));
    if(!candidates.length)return note(drop==='P'?'二歩、打ち歩詰め、行き所のない歩は打てません。':'行き先の印を確認してください。');
    if(candidates.length===1)return choose(candidates[0]);
    $('salonPromote').showModal();
  }
  function promote(flag){
    $('salonPromote').close();
    choose(candidates.find(m=>m.promote===flag));
  }
  function puzzleHint(){
    const m=line[index+1].m;
    if(!m||locked)return;
    const piece=m.drop||now().st.b[m.from]?.t;
    select(m.from??-1,m.drop??null);
    if(++hint%2===1)note((m.drop?'持駒の':square(m.from)+'の')+name(piece,1)+'を使います。次のヒントで行き先を示します。');
    else {
      aim=m.to;
      markings();
      note(square(m.to)+'へ'+(m.drop?'打ちます。':m.promote?'進んで成ります。':'進みます。'));
    }
  }
  function edit() {
    stop();
    editing=true;
    info();
    composer.open(now().st);
  }
  function save(){
    const result=games.save(serialize(line));
    saved=!!result.item;
    enable('salonSave',!saved);
    note(result.reason);
    if(saved && mode==='archive'){
      const key=$('salonList').value;
      fillList(mode,key);
    }
  }
  function showSheet(){
    if(auto)jump(index);
    const box=$('salonMoves');
    box.replaceChildren(...line.map((position,i)=>{
      const b=document.createElement('button');
      b.type='button';
      b.textContent=notation(position,i);
      b.setAttribute('aria-current',String(index===i));
      b.onclick=()=>{$('salonSheet').close();jump(i);};
      return b;
    }));
    $('salonSheet').showModal();
    box.children[index].scrollIntoView({block:'nearest'});
  }
  function bind(id,fn){ $(id).onclick=fn; }
  bind('salonYes',()=>promote(true));
  bind('salonNo',()=>promote(false));
  bind('salonCancel',()=>$('salonPromote').close());
  bind('salonBegin',()=>jump(0));
  bind('salonPrev',()=>jump(index-1));
  bind('salonNext',()=>jump(index+1,true));
  bind('salonEnd',()=>jump(line.length-1));
  bind('salonAuto',playLine);
  bind('salonFile',showSheet);
  bind('salonSheetClose',()=>$('salonSheet').close());
  bind('salonImport',()=>{$('salonSheet').close();composer.importGame();});
  bind('salonDownload',()=>download('asobiroom-shogi.txt',portable(line)));
  bind('salonTry',()=>{ if(suggestion)branch(index-1,suggestion); });
  bind('salonRevert',()=>{
    const to=fork;
    fork=null;
    saved=mode==='archive'&&!!$('salonList').value;
    setLine(main);
    jump(to);
  });
  bind('salonEdit',edit);
  bind('salonSave',save);
  bind('salonExit',close);
  bind('tsumeHint',puzzleHint);
  bind('tsumeAnswer',()=>{proof=true;jump(0);playLine();});
  bind('tsumeRetry',changeSource);
  bind('tsumeNext',()=>{fillList('mate',(problem+1)%lessons.length);changeSource();});
  bind('shogiReview',e=>enter(e.currentTarget,'archive'));
  bind('shogiArchive',e=>enter(e.currentTarget,'archive'));
  bind('shogiOpening',e=>enter(e.currentTarget,'opening'));
  bind('shogiTsume',e=>enter(e.currentTarget,'mate'));
  $('salonList').onchange=changeSource;

  host.addEventListener('pointerdown',e=>{
    if(!focused()||e.button!==0||!e.isPrimary||locked||auto||proof)return;
    const i=viewer.pointer(e);
    if(i<0)return;
    e.preventDefault();
    pointer={id:e.pointerId,i,x:e.clientX,y:e.clientY};
    host.setPointerCapture(e.pointerId);
  },true);
  host.addEventListener('pointerup',e=>{
    if(!focused()||pointer?.id!==e.pointerId)return;
    const start=pointer;
    pointer=null;
    const i=viewer.pointer(e);
    if(i===start.i&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<=15)pick(i);
    else if(!editing&&options.some(m=>m.from===start.i&&m.to===i)) {
      select(start.i);
      pick(i);
    }
  },true);
  host.addEventListener('pointercancel',()=>{ pointer=null; });
  host.addEventListener('lostpointercapture',()=>{ pointer=null; });
  document.addEventListener('keydown',e=>{
    if(!focused()||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'&&!e.repeat){
      e.preventDefault();
      if(editing){editing=false;jump(index);}
      else close();
      return;
    }
    if(e.target.matches('select,input,textarea')||locked||proof||auto)return;
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(directions[e.key]){
      e.preventDefault();
      host.focus({preventScroll:true});
      const at=aim>=0?aim:40,[dx,dy]=directions[e.key];
      aim=clamp(at%9+dx,0,8)+9*clamp(Math.floor(at/9)+dy,0,8);
      viewer.update({target:aim});
      $('readout').textContent=square(aim);
    }else if((e.key==='Enter'||e.key===' ')&&e.target===host&&!e.repeat){
      e.preventDefault();
      pick(aim<0?40:aim);
    }
  });
  const suspend=()=>{
    if(!visible())return;
    pointer=null;
    if(auto)jump(index);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  document.addEventListener('asobi:pause',suspend);
  addEventListener('pagehide',()=>{suspend();worker?.terminate();worker=null;});
  if(location.hash==='#study-mate')queueMicrotask(()=>{
    if($('settings').hidden)return;
    guided=true;
    $('guideBack').hidden=false;
    enter($('shogiTsume'),'mate');
  });
  return { visible, saveMatch, close };
}
