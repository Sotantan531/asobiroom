import { legal, counts } from '../../reversi/rules.js?v=20261220';
import { coord, sideName, sequence } from '../../reversi/motion.js?v=20261220';
import { $, archive, chart, clock, clamp, download, jstDay, jstLabel, reduceMotion, stamp } from '../table-core/records.js';
import { analyse } from './engine.js';
import { origin, step, replay, valid, title, label, lineText, lesson, proof, series, swings,
  advantage, review, feedback } from './book.js';

const isOpen = () => document.body.dataset.page === 'study';
const tell = msg => { $('studyComment').textContent = msg; };
const enables = (id, yes) => { $(id).disabled = !yes; };

export function createStudy({ viewer, audio, page, restore }) {
  const games = archive('reversi', valid);
  const solved = archive('reversi-puzzle', r => Number.isInteger(r.day) && r.day > 0, 180);
  let guided=false;
  const board = $('scene');
  const graph = chart($('studyGraph'), value => jump(value));
  let caller, startPage, recent, rows = [], main, line, index, fork, values, turns;
  let exercise, day, currentDay, hints, solution, proofLine, seen, target, pointer;
  let worker, timer, auto = false, serial = 0, jobs, delay, suggestion;
  const active = () => isOpen() && !$('recordSheet').open && $('camera').hidden;
  const isSolving = () => exercise && !proofLine;
  const state = () => line[index];
  const current = () => rows.find(r => r.id === $('studyRecords').value);

  function dailyStatus() {
    const now = jstDay();
    $('dailyOpen').textContent = solved.list().some(x=>x.day===now) ? '今日の詰め ✓' : '今日の詰め';
    $('dailyOpen').title = '日本時間で毎日更新・' + jstLabel(now);
  }
  function record({ kind, player, level, moves, final, complete }) {
    recent = null;
    const game = complete && replay(moves);
    if (!game || !moves.length || game.at(-1).board.some((v,i) => v!==final[i])) {
      $('studyResult').hidden = true;
      $('studySaved').textContent = '途中の着手を確認できないため、棋譜の保存を見送りました。';
      return;
    }
    const stored = games.save({ kind, player, level, moves });
    if ((kind==='cpu'||kind==='online') && [1,-1].includes(player)) {
      const [black,white]=counts(final);
      const [mine,other]=player===1?[black,white]:[white,black];
      window.AsobiNext?.finish({mode:kind==='online'?'online':'cpu-'+level,score:mine,
        label:kind==='online'?'オンライン対局':'CPU Lv.'+level,unit:'石',won:mine>other,highlight:mine>=55});
    }
    recent = stored.item;
    $('studyResult').hidden = !recent;
    $('studySaved').textContent = stored.saved ? '棋譜を保存しました・直近30局' : stored.reason;
  }
  const animButton = () => {
    $('studyAuto').textContent = auto ? '停止' : '再生';
    $('studyAuto').setAttribute('aria-label', auto ? '自動再生を止める' : '棋譜を自動再生');
  };
  function stop() {
    serial++;
    clock().clearTimeout(timer);
    clock().clearTimeout(delay);
    auto = false;
    animButton();
    pointer = null;
    target = -1;
  }
  function close() {
    if (!isOpen()) return;
    if ($('recordSheet').open) $('recordSheet').close();
    stop();
    audio.stop();
    worker?.terminate();
    worker = null;
    board.style.cursor = '';
    if(guided){
      guided=false;
      $('guideBack').hidden=true;
      if(location.hash==='#study-corner')history.replaceState(history.state,'',location.pathname+location.search);
    }
    restore(startPage);
    caller?.focus({ preventScroll:true });
    dailyStatus();
  }
  function enter(button) {
    if (isOpen()) return;
    caller = button;
    startPage = document.body.dataset.page;
    if(!guided)audio.unlock();
    audio.stop();
    jobs = new WeakMap();
    page('study');
    $('study').scrollTop = 0;
    $('studyTitle').focus({ preventScroll:true });
    viewer.view('play');
  }
  function chooseRecords(id) {
    rows = games.list();
    if (recent && !rows.some(r=>r.id===recent.id)) rows.unshift(recent);
    const select = $('studyRecords');
    select.replaceChildren(new Option('初期配置から研究',''));
    for (const r of rows) select.add(new Option(stamp(r.at)+' '+title(r)+'・'+r.moves.length+'手',r.id));
    select.value = id ?? rows[0]?.id ?? '';
  }
  function setLine(parts) {
    line = parts;
    values = series(line);
    turns = swings(line, values, fork===null && current()?.kind === 'cpu' ? current().player : null);
    graph.redraw(values);
  }
  function load(result) {
    exercise = null;
    proofLine = false;
    fork = null;
    main = replay(current()?.moves ?? []);
    setLine(main);
    jump(result && turns.length ? turns[0].i : main.length - 1);
  }
  function mark(target = -1) {
    const here = state(), choices = available();
    const pointed = choices.find(m=>m.i===target);
    viewer.marks({ last:here.i, legal:choices.map(m=>m.i), hints:true, side:here.turn || 1,
      captured:pointed?.f ?? [], target:pointed ? target : -1 });
  }
  function available() {
    return !auto && !proofLine && state().turn && !(exercise && solution)
      ? legal(state().board,state().turn) : [];
  }
  function position(play) {
    const here = state();
    if (play && here.f.length && !reduceMotion()) {
      const seq = sequence(here.i, here.prev, here.f);
      let struck = false;
      viewer.play(here.board,seq,t=>{
        if (!struck && t>=seq.drop) {
          struck = true;
          audio.place(here.prev, here.i);
        }
      },null,1.25);
    } else viewer.reset(here.board);
    mark();
    const [b,w] = counts(here.board);
    $('studyPly').textContent = isSolving() ? sideName(here.turn)+'の番' :
      proofLine && index === 0 ? '出題図' : label(here,index);
    $('studyScore').textContent = '黒 '+b+'　白 '+w;
    $('studyEval').textContent = advantage(here,values[index]);
    graph.point(index,$('studyPly').textContent);
    $('studyTitle').textContent = proofLine ? '正解手順' : guided ? '角を守る' : exercise ? '詰めリバーシ' : fork!==null ? '分岐・'+(fork+1)+'手目から' : '棋譜研究';
    $('recordPicker').hidden = $('studyTools').hidden = $('studyHelp').hidden = !!exercise;
    $('studyTimeline').hidden = isSolving() || line.length<2;
    $('studyNav').hidden = isSolving() || line.length<2;
    $('studyTools').hidden = !!exercise || line.length<2;
    $('dailyTools').hidden = !exercise;
    $('dailyIntro').hidden = !exercise || proofLine;
    $('dailyHint').hidden = !!solution || proofLine;
    $('dailyRetry').hidden = !solution && !proofLine;
    $('dailyReplay').hidden = proofLine;
    $('dailyNext').hidden = guided || (!solution && !proofLine);
    if (line.length<2 && !exercise) $('studyHelp').textContent = 'H で候補選択、Enter で着手。左右キーで棋譜を移動します。';
    else $('studyHelp').textContent = here.turn ? sideName(here.turn)+'の番。盤に打つと分岐します。対局・成績には影響しません。' :
      '終局です。戻って盤に打つと、別の手順を研究できます。';
    enables('studyBegin', index>0);
    enables('studyPrev', index>0);
    enables('studyNext', index<line.length-1);
    enables('studyEnd', index<line.length-1);
    enables('studyAuto', line.length>1);
    enables('studyRevert', fork!==null);
    enables('studySwing', turns.length>1);
    enables('studySuggest',false);
    $('studySuggest').textContent = '別案を試す';
    suggestion = null;
    if (auto) tell('棋譜を再生中　'+(index)+' / '+(line.length-1)+'手');
    else if (proofLine) tell(index===line.length-1 ? '双方最善で'+advantage(here,values[index])+'。' : '双方最善の手順です。');
    else if (!exercise && index) analyseAt(index);
    else if (!exercise) tell(line.length === 1 ? '最初の一手を打ってみましょう。石の枚数よりも、次の置き場が大切です。' :
      'グラフを動かすか、転機へ進んで一手ずつ振り返れます。');
  }
  function jump(i, animate=false) {
    stop();
    index = clamp(i,0,line.length-1);
    position(animate);
  }
  function toggleAuto() {
    if (auto) return jump(index);
    stop();
    audio.unlock();
    auto = true;
    animButton();
    if (index===line.length-1) index = 0;
    position(false);
    function advance() {
      if (!auto || !active() || document.hidden) return;
      if (++index===line.length-1) return jump(index,true);
      position(true);
      timer = clock().setTimeout(advance,1000);
    }
    timer = clock().setTimeout(advance,650);
  }
  function analyseAt(i) {
    const before = line[i-1], after = line[i], id = serial;
    function present(result) {
      if (!active() || serial!==id || auto) return;
      jobs.set(before,result);
      tell(review(before,after,result));
      const alt = result.rows.find(x=>x.i!==after.i);
      if (alt) {
        suggestion = alt.i;
        enables('studySuggest',true);
        $('studySuggest').textContent = coord(alt.i)+'を試す';
      }
    }
    if (jobs.has(before)) return present(jobs.get(before));
    tell('候補手を比較しています…');
    const fallback = () => {
      if (serial!==id || !active()) return;
      present(analyse(before.board,before.turn,{depth:3,ms:24,maxNodes:8000}));
    };
    delay = clock().setTimeout(()=>{
      try {
        worker ??= new Worker(new URL('./analysis-worker.js',import.meta.url),{type:'module'});
        worker.onmessage = ({data}) => { if (data.id===id) present(data.result); };
        worker.onerror = e => {
          e.preventDefault();
          worker?.terminate();
          worker = null;
          fallback();
        };
        worker.postMessage({id,board:before.board,turn:before.turn});
      } catch { fallback(); }
    }, 75);
  }
  function branch(at, i) {
    const next = step(line[at],i);
    if (!next) return;
    const path = [...line.slice(0,at+1),next];
    fork = fork===null ? at : Math.min(at,fork);
    setLine(path);
    jump(at+1,true);
  }
  function puzzle(date) {
    day = date;
    exercise = lesson(day);
    fork = solution = null;
    proofLine = false;
    hints = 0;
    seen = solved.list().some(r=>r.day===day);
    $('dailyStamp').textContent = day===currentDay ? jstLabel(day)+'・今日の一問'+(seen?'（達成済み）':'')
      : '練習問題 '+(exercise.n+1)+' / '+exercise.total;
    const { board,turn } = exercise.state;
    $('dailyGoal').textContent = '空き'+board.filter(v=>!v).length+'マス。'+sideName(turn)+'が勝てる一手はどこ？';
    setLine([exercise.state]);
    jump(0);
    if(guided){
      $('dailyStamp').textContent='攻略ガイドの練習・成績対象外';
      $('dailyGoal').textContent='白の番。相手に下の角を渡さない一手は？';
      tell('B7、G7に打ったとき、斜めの先の角に黒が置けるかを確かめましょう。');
    }else tell('金色の印から一つ選んでください。通常の対局記録には残りません。');
  }
  function reveal() {
    proofLine = true;
    solution = { i:exercise.answer.rows[0].i };
    setLine(proof(exercise.state,solution.i));
    jump(0);
    toggleAuto();
  }
  function answer(i) {
    const { state,answer } = exercise;
    const best = answer.rows[0].i;
    tell(feedback(state,answer,i));
    if (i !== best) {
      audio.phrase('invalid');
      mark(i);
      return;
    }
    // A square with board index 0 must not be treated as an unsolved puzzle.
    solution = { i };
    audio.phrase('win');
    position(false);
    viewer.marks({ target:i, captured:step(state,i).f, legal:[i] });
    if(guided)tell('正解！ B1なら角を渡さず8石差で勝てます。B7はA8、G7はH8を黒に許します。');
    if (!guided && day===currentDay && !seen) {
      seen = true;
      const stored = solved.save({ day });
      $('dailyStamp').textContent = jstLabel(day)+(stored.saved?'・達成！':'・達成（端末保存なし）');
      try { window.AsobiNext?.finish({mode:'puzzle',label:'詰めリバーシ',score:1,unit:'問',id:'day-'+day,won:true,highlight:true}); } catch {}
    }
  }
  function play(i) {
    if (!active() || !available().some(m=>m.i===i)) return;
    audio.unlock();
    if (exercise) answer(i);
    else branch(index,i);
  }
  $('dailyOpen').onclick = e => {
    enter(e.currentTarget);
    currentDay = jstDay();
    puzzle(currentDay);
  };
  $('dailyHint').onclick = () => {
    const { answer } = exercise, best = answer.rows[0].i;
    if (!hints++) {
      const row = (best>>3)<4?'上半分':'下半分';
      tell('正解は盤の'+row+'（'+((best>>3)<4?'1〜4':'5〜8')+'段目）です。もう一度押すと候補を示します。');
    } else {
      mark(best);
      tell(coord(best)+'から何枚返り、次にどこが空くか考えてみましょう。');
    }
  };
  $('dailyReplay').onclick = reveal;
  $('dailyRetry').onclick = () => puzzle(day);
  $('dailyNext').onclick = () => puzzle(day+1);
  $('studyClose').onclick = close;
  $('studyOpen').onclick = e => { enter(e.currentTarget); chooseRecords(); load(false); };
  $('studyResult').onclick = e => { enter(e.currentTarget); chooseRecords(recent?.id); load(true); };
  $('studyRecords').onchange = () => load(false);
  $('studyBegin').onclick = () => jump(0);
  $('studyPrev').onclick = () => jump(index-1);
  $('studyNext').onclick = () => jump(index+1,true);
  $('studyEnd').onclick = () => jump(line.length-1);
  $('studyAuto').onclick = toggleAuto;
  $('studySwing').onclick = () => {
    const first = turns.slice(0,Math.min(5,turns.length));
    jump(first[(first.findIndex(x=>x.i===index)+1)%first.length].i);
  };
  $('studySuggest').onclick = () => { if (suggestion!==null) branch(index-1,suggestion); };
  $('studyRevert').onclick = () => {
    const returnTo = fork;
    fork = null;
    setLine(main);
    jump(returnTo);
  };
  $('studyFiles').onclick = () => {
    stop();
    $('recordTitle').textContent = (fork!==null?'分岐・':'')+(current()?title(current()):'自由研究')+'　'+(line.length-1)+'手';
    $('recordMoves').replaceChildren(...line.map((position,i)=>{
      const button = document.createElement('button');
      button.textContent = label(position,i);
      button.setAttribute('aria-current',String(index===i));
      button.onclick = () => { $('recordSheet').close(); jump(i); };
      return button;
    }));
    $('recordNote').textContent = '';
    enables('recordSave',line.length>1 && fork!==null);
    enables('recordExport',line.length>1);
    $('recordSheet').showModal();
    $('recordMoves').children[index].scrollIntoView({block:'nearest'});
  };
  $('sheetClose').onclick = () => $('recordSheet').close();
  $('recordSheet').onclose = () => { if (active()) jump(index); };
  $('recordSave').onclick = () => {
    const id = current()?.id ?? '';
    const stored = games.save({kind:'study',moves:line.slice(1).map(s=>s.i)});
    $('recordNote').textContent = stored.reason;
    enables('recordSave',false);
    chooseRecords(id);
  };
  $('recordExport').onclick = () => {
    const [b,w] = counts(line.at(-1).board);
    download('reversi-'+jstLabel(jstDay()).replaceAll('/','')+'.txt',
      'Asobiroom 3Dリバーシ\n'+$('recordTitle').textContent+'\n'+lineText(line)+'\n黒 '+b+'　白 '+w+'\n');
  };
  board.addEventListener('pointerdown',e=>{
    if (!active() || e.button!==0 || !e.isPrimary || e.defaultPrevented) return;
    const i = viewer.hit(e);
    if (!available().some(m=>m.i===i)) return;
    pointer = {i,id:e.pointerId,x:e.clientX,y:e.clientY};
    board.setPointerCapture(e.pointerId);
    e.preventDefault();
    mark(i);
  });
  board.addEventListener('pointermove',e=>{
    if (!active() || !e.isPrimary || e.defaultPrevented || pointer || e.pointerType==='touch') return;
    const i = viewer.hit(e), valid = available().some(m=>m.i===i);
    board.style.cursor = valid ? 'pointer' : '';
    if (valid || target!==-1) mark(target=valid?i:-1);
  });
  board.addEventListener('pointerup',e=>{
    if (!active() || pointer?.id!==e.pointerId) return;
    const start = pointer;
    pointer = null;
    if (viewer.hit(e)===start.i && Math.hypot(e.clientX-start.x,e.clientY-start.y)<15) play(start.i);
    else mark();
  });
  for (const name of ['pointercancel','lostpointercapture']) board.addEventListener(name,()=>{
    if (active() && pointer) { pointer=null; mark(); }
  });
  document.addEventListener('keydown',e=>{
    if (!active() || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==='Escape' && !e.repeat && !document.querySelector('dialog[open]')) { e.preventDefault(); close(); return; }
    if (e.target.matches('select,input') || document.querySelector('dialog[open]')) return;
    if (e.key.toLowerCase()==='h') {
      const opts=available();
      if (!opts.length) return;
      e.preventDefault();
      board.focus({preventScroll:true});
      target=opts[(opts.findIndex(x=>x.i===target)+1)%opts.length].i;
      mark(target);
      $('announcer').textContent = coord(target);
    } else if ((e.key==='Enter' || e.key===' ') && e.target===board && !e.repeat) {
      e.preventDefault();
      play(target);
    } else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      const delta=e.key==='ArrowLeft'?-1:1;
      jump(index+delta,delta>0);
    }
  });
  const pause = () => { if (active()) { if (auto) jump(index); pointer=null; } };
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); else dailyStatus(); });
  document.addEventListener('asobi:menuopen',pause);
  addEventListener('pagehide',()=>{ stop(); worker?.terminate(); worker=null; });
  dailyStatus();
  if(location.hash==='#study-corner')queueMicrotask(()=>{
    if(document.body.dataset.page!=='settings')return;
    guided=true;
    $('guideBack').hidden=false;
    enter($('dailyOpen'));
    puzzle(27);
  });
  return { record, close, pause, active:isOpen };
}
