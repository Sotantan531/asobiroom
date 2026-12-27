import {labels} from './match.js';
import {remember} from './memory.js';
import {text,reason} from './score.js';
import {add,btn,format} from './menu.js';

const untimed=new Set(['last','practice','again','relay']);
const colors=['A','B'];

// Keep the quiz clock independent of rendering frequency. In a remote room
// use a wall clock, so a local pause cannot pause the other participants.
export function round(state,context){
  const {m,remote,invitation}=state;
  const {$,api,questions,art,sound,game,finish,scroll}=context;
  const {kind,rush}=m,relay=kind==='relay',study=['practice','again'].includes(kind);
  const clock=!remote&&globalThis.AsobiRoom?.clock||window;
  const now=()=>clock.performance.now();
  const sprint=kind==='sprint';
  const budget=untimed.has(kind)?0:sprint?60000:rush?12000:kind==='sudden'?24000:90000;
  const hud=$('play'),answers=$('answers'),feedback=$('answerText'),next=$('next'),meter=hud.querySelector('.meter div');
  let due=now()+budget,pending=0,raf=0,phase='',inFlight=false,skin=-1;
  let prev=-1,players=Array.from({length:remote?.count||1},(_,i)=>i);
  const stack=[];
  const mine=()=>!relay||remote.index===turn();
  const turn=()=>relay?players.find(i=>i>prev)??players[0]:m.active;
  const cache='asobiroom:next:quiz:seat:'+game;
  const stamp=remote&&[m.seed,remote.turn,remote.index].join('/');
  // On reload, a private duel needs the answers and *absolute* deadline.
  // Relay answers are restored from the ordered server log instead.
  function save(){
    if(kind!=='duel')return;
    try{
      sessionStorage.setItem(cache,JSON.stringify({stamp,until:Date.now()+Math.max(0,due-now()),slots:m.steps.map(s=>s.slot)}));
    }catch{}
  }
  function restore(){
    if(kind!=='duel')return;
    try{
      const saved=JSON.parse(sessionStorage.getItem(cache));
      if(!saved||saved.stamp!==stamp||!Number.isFinite(saved.until)||!Array.isArray(saved.slots)||saved.slots.length>30)return;
      for(const slot of saved.slots)if(!m.answer(slot))break;
      due=now()+Math.max(0,Math.min(budget,saved.until-Date.now()));
    }catch{}
  }
  function dispose(){
    phase='disposed';
    clock.clearTimeout(pending);
    clock.cancelAnimationFrame(raf);
    stack.length=0;
    next.onclick=null;
    next.hidden=true;
  }
  function complete(){
    if(phase==='disposed')return;
    dispose();
    finish();
  }
  function stats(){
    $('score').textContent=format(m.single?m.score:m.player.score)+'点';
    $('index').textContent=(m.index+1)+' / '+m.deck.length;
    if(relay)$('turn').textContent=(turn()+1)+'P'+(mine()?'・あなた':' の番');
    else if(kind==='duel')$('turn').textContent=(remote.index+1)+'P';
    else if(!m.single)$('turn').textContent=(turn()+1)+'P の番';
    else if(kind==='survival')$('turn').textContent='残り '+m.energy+(m.guards?' ＋盾':'');
    else if(invitation)$('turn').textContent='目標 '+format(invitation.score);
    else if(!rush&&kind!=='sudden')$('turn').textContent=m.used.length+' / 10個';
    else $('turn').textContent='';
    const streak=m.player.streak;
    $('streak').textContent=streak>1?(streak>=5?'FEVER ':'')+streak+'連続':'';
    $('streak').classList.toggle('hot',streak>=5);
  }
  function tick(){
    if(phase!=='answer')return;
    const time=Math.max(0,due-now());
    const t=budget?time/budget:1;
    hud.classList.toggle('urgent',budget>0&&time<3500);
    meter.style.transform='scaleX('+t+')';
    const out=budget?(time<5000?(time/1000).toFixed(1):Math.ceil(time/1000))+'秒':'∞';
    if($('clock').textContent!==out)$('clock').textContent=out;
    if(!budget)return;
    if(time<=0){
      if(sprint){m.ended=true;complete();return;}
      reveal(-1);
    }else raf=clock.requestAnimationFrame(tick);
  }
  function disable(){
    for(const el of answers.children)el.disabled=true;
  }
  function sync(){
    if(phase!=='answer')return;
    stats();
    for(const [i,el] of [...answers.children].entries()){
      el.disabled=!mine()||inFlight||m.used.includes(i);
    }
    if(relay)feedback.textContent=inFlight?'回答を送信中…':mine()?'あなたの番です。':(turn()+1)+'P が回答しています。';
  }
  function prompt(){
    if(phase==='disposed')return;
    if(m.done){complete();return;}
    phase='answer';
    inFlight=false;
    const item=m.current,q=questions[item.id];
    const changed=skin!==m.index;
    const pit=kind==='sudden';
    art.update({mode:'play',filled:[...m.used],seat:turn(),signal:null,fever:m.player.streak>=5});
    next.hidden=true;
    if(changed){
      skin=m.index;
      $('theme').textContent=q.theme+'　'+(rush?'難易度 '+q.difficulty+'/10':pit?'外れを1つ探す':'当てはまる10個を選ぶ');
      $('ask').textContent=q.q;
      const pair=$('pair');pair.replaceChildren();
      if(['same','meaning'].includes(q.format)){
        add(pair,'span',q.a);add(pair,'i');add(pair,'span',q.b);
      }
      feedback.textContent=state.options.lesson&&!rush?'最後の2択。条件に合うほうを選んでください。':rush?study?'選んだ後に解説を読めます。':'正しいゲートを選ぼう。':
        pit?'逆ルールです。条件に合わないものを1つ選んでください。':'間違いは1つだけ。正しいものを選び続けよう。';
      scroll.scrollTop=0;
    }
    answers.replaceChildren();
    item.positions.forEach((pos,i)=>{
      const b=btn(answers,'',()=>input(i));
      const spent=m.used.includes(i);
      add(b,'small',spent?'✓':rush?colors[i]:String(i+1).padStart(2,'0'));
      add(b,'span',text(q,pos));
      if(spent)b.className='spent';
    });
    sync();
    if(stack.length){
      const ev=stack.shift();
      consume(ev);
      return;
    }
    tick();
  }
  function advance(){
    if(phase!=='feedback')return;
    clock.clearTimeout(pending);
    const last=m.steps.at(-1);
    if(m.done||sprint&&now()>=due){complete();return;}
    if(!sprint&&last.round!==m.index)due=now()+budget;
    save();prompt();
  }
  function reveal(slot){
    if(phase!=='answer')return;
    const item=m.current,q=questions[item.id];
    const s=m.answer(slot);
    if(!s)return;
    phase='feedback';clock.cancelAnimationFrame(raf);
    disable();inFlight=false;
    if(!remote&&m.single&&(rush||s.cleared||!s.correct)&&!(state.options.lesson&&!rush)){
      remember(game,q.uid,s.correct);
    }
    const done=rush||!s.correct||s.cleared;
    if(kind==='duel'){
      if(done)due=now()+budget;
      save();
    }
    const key=item.key;
    function mark(i,ok,caption){
      const b=answers.children[i];
      b.className=ok?'good':'bad';
      b.querySelector('small').textContent=caption;
    }
    if(slot>=0)mark(slot,s.correct,s.correct?'正解':'不正解');
    if(done&&!(s.correct&&slot===key)){
      mark(key,rush||kind==='sudden',rush?'正解':'外れ');
    }
    feedback.replaceChildren();
    const prefix=slot<0?'時間切れ':s.guarded?'盾でガード':s.cleared?'クリア！':s.correct?'正解！':kind==='last'?(s.seat+1)+'P 脱落':'不正解';
    add(feedback,'b',prefix+(s.points?' ＋'+format(s.points)+'点':'')+'　',s.correct?'':'fail');
    const expl=rush?reason(q):done?'外れは「'+q.bad+'」。'+reason(q):q.notes[item.positions[slot]];
    feedback.append(document.createTextNode(expl));
    $('score').textContent=format(m.players[s.seat].score)+'点';
    const streak=m.players[s.seat].streak;
    $('streak').textContent=s.correct?(s.fever?'FEVER ':'')+(streak>=2?streak+'連続':'＋'+s.points):s.guarded?'GUARD':rush?'MISS':'ドボン！';
    $('streak').classList.toggle('hot',!!s.fever);
    art.hit(Math.max(0,slot),s.correct,s.fever);sound.play(s.correct,s.fever);
    const manual=study||!m.single;
    const wait=stack.length?0:sprint?260:!done?560:s.correct?1080:2100;
    if(!manual)pending=clock.setTimeout(advance,wait);
    if(manual||(!sprint&&done&&!remote)){
      next.textContent=m.done?'結果へ':m.single?'次へ':(m.active+1)+'P に交代';
      next.onclick=advance;next.hidden=false;
    }
    if(manual&&scroll.scrollHeight-scroll.clientHeight>2)scroll.scrollTop=scroll.scrollHeight;
  }
  function input(slot){
    if(phase!=='answer'||!mine()||inFlight||clock.paused||!m.valid(slot)||slot<0)return;
    sound.prime();
    if(budget&&now()>=due){tick();return;}
    if(relay){
      inFlight=true;
      const sent=api.move({slot,ply:m.steps.length});
      sync();
      if(!sent)feedback.textContent='再接続を待っています。';
      return;
    }
    reveal(slot);
  }
  function consume(ev){
    if(phase==='disposed'||!relay||ev.move.ply<m.steps.length)return;
    if(phase!=='answer'||ev.move.ply!==m.steps.length){
      stack.push(ev);
      if(phase==='feedback'&&stack.length>1)advance();
      return;
    }
    prev=ev.index;reveal(ev.move.slot);
  }
  function seats(msg){
    players=msg.players.filter(p=>!p.out).map(p=>p.index);
    if(relay)sync();
  }
  function key(e){
    if(clock.paused||e.repeat||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
    if(['Enter',' '].includes(e.key)&&phase==='feedback'&&!next.hidden){
      e.preventDefault();advance();return;
    }
    const key=e.key.toLowerCase();
    const i=rush?['a','arrowleft','1'].includes(key)?0:['b','arrowright','2'].includes(key)?1:-1:
      /^[1-9]$/.test(key)?Number(key)-1:key==='0'?9:key==='-'?10:-1;
    if(i>=0){e.preventDefault();input(i);}
  }
  restore();
  if(m.done)clock.setTimeout(complete,0);
  else{save();prompt();}
  return {dispose,consume,seats,key,input};
}
