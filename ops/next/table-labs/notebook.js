import {$,actionUnit,archive,chart,clock as appClock,download,jstDay,stamp} from '../table-core/records.js';
import {controls,openRules,lessons,aids} from './library.js';
import {history,replay,valid,textFile,accepts,describeOptions} from './record.js';
import {equal} from './position.js';

const show=(id,on)=>{$(id).hidden=!on;};
const set=(id,label)=>{$(id).textContent=label;};
const labelMode={cpu:'CPU対戦',local:'ふたりで対戦',online:'対局室',study:'研究譜'};

function computation(slug) {
  let worker=null,ticket=0,timer=0;
  function cancel(){
    ticket++;
    clearTimeout(timer);
    if(worker)worker.terminate();
    worker=null;
  }
  function assess(position,ms,accept){
    cancel();
    const id=ticket;
    let settled=false;
    const finish=response=>{
      if(settled||id!==ticket)return;
      settled=true;
      clearTimeout(timer);
      worker?.terminate();
      worker=null;
      accept(response);
    };
    try{
      worker=new Worker(new URL('./thinker.js',import.meta.url),{type:'module'});
      worker.onerror=e=>{e.preventDefault();finish(null);};
      worker.onmessage=e=>{if(e.data?.id===id)finish(e.data);};
      worker.postMessage({slug,position,id,ms});
      timer=setTimeout(()=>finish(null),ms+4800);
    }catch{queueMicrotask(()=>finish(null));}
  }
  return {cancel,assess};
}

function areaText(p,total) {
  const {stones,land,area,diff}=total;
  return '黒 '+area[1]+'（石'+stones[1]+'＋地'+land[1]+'）／ 白 '+area[2]+'（石'+stones[2]+'＋地'+land[2]+'＋コミ6.5）。'+
    (diff>0?'黒':'白')+'が'+Math.abs(diff)+'目リード。中立 '+land[0]+'。'+
    (!p.passes?'囲いが開いている序盤は大きく変動します。':'');
}

export async function createJournal({spec,state,reset,restore,update,status,sound,cancelCpu,scheduleCpu,canAct}) {
  const {slug,players,name}=spec;
  const game=await openRules(slug);
  const clock=appClock();
  const kept=game.restoreFrames?8:24;
  const store=archive('table.'+slug,valid,kept);
  const search=computation(slug);
  const unit=actionUnit(slug);
  const graph=chart($('deskChart'),seek,unit);
  const seenDays=new Set();
  let chancePanel=null;
  const player=n=>players[n-1]?.[1]||'';
  const plain=()=>describeOptions({size:$('size').value,level:$('clubLevel').value,restricted:$('clubRule').value==='1'});
  let prefs=plain(),doc,back=null,bank=[],drill=null;
  let problem=-1,waiting=false,answered=false,solved=false,hinted=false,suggested=null;
  let playingTimer=null,replyTimer=null,rendered=null,engineBusy=false,recorded=false;
  let heading='',graphPath=null,counting=false,dead=new Set(),pending=false,modalText='';
  const study=()=>state.mode==='study';
  const puzzle=()=>!!drill&&!drill.notes;
  const trying=()=>puzzle()&&!answered;
  const current=()=>doc.position;
  const friendly=p=>p.last===null?'開始局面':game.label(p);
  const checkedAction=(p,row)=>row&&game.play(p,row.action)?row.action:null;
  const canMove=()=>!waiting&&!solved&&!answered&&!counting&&!$('coachSheet').open;
  const locked=()=>state.initializing||state.busy||pending;
  const caption=s=>{set('deskCaption',s);$('deskCaption').scrollTop=0;};
  function stopAuto(){
    clock.clearTimeout(playingTimer);
    playingTimer=null;set('deskAuto','再生');
  }
  function invalidate(){
    stopAuto();
    clock.clearTimeout(replyTimer);
    replyTimer=null;waiting=false;
    search.cancel();
    engineBusy=false;rendered=null;suggested=null;
  }
  function halt() {
    invalidate();
    if($('coachSheet').open)$('coachSheet').close();
  }
  function configure(plan) {
    halt();
    if(plan)state.mode=plan.mode;
    prefs=plan?.prefs||plain();
    state.size=String(prefs.size);
    $('size').value=state.size;
    window.AsobiNext?.activity?.('cancel');
    counting=solved=hinted=answered=recorded=false;
    dead.clear();graphPath=null;
    doc=plan?.doc??history(game,prefs);
    if(!study()){back=null;drill=null;problem=-1;}
    $('play').classList.toggle('in-study',study());
    show('desk',study());
    show('clubCoach',!study());
    show('tip',!study());
    if(study())selectMenu();
  }
  function attach(plan){
    if(!plan)return;
    const p=current();
    Object.assign(state,{turn:p.turn,moves:p.ply,over:p.win!==null||!!plan.over,selection:null});
    state.game.restore(p);
    if(plan.result)show('result',true);
  }
  async function switchTo(plan,start=true) {
    if(locked())return;
    // A newly populated lesson selector can become visible while the game
    // is still rebuilding its physics. Do not accept a second lesson yet.
    pending=true;
    $('deskSource').disabled=true;
    $('desk').inert=true;
    try{await reset(start,plan);}finally{
      pending=false;
      $('deskSource').disabled=false;
      $('desk').inert=false;
    }
  }
  function returnTicket(){
    return {doc,prefs,mode:state.mode,over:state.over,result:!$('result').hidden,
      started:state.started,menu:!$('menu').hidden,options:plain()};
  }
  async function enter(kind) {
    if(locked()||study())return;
    const ticket=returnTicket();
    cancelCpu();search.cancel();
    if(kind==='drill'){
      pending=true;
      try {bank=await lessons(slug,game);}catch{
        status('教材を開けませんでした。通信を確認してもう一度お試しください。');
        show('clubMessage',true);set('clubMessage','教材を開けませんでした。再度お試しください。');
        pending=false;scheduleCpu();return;
      }
      pending=false;
    }
    back=ticket;
    drill=null;problem=-1;
    if(kind==='drill'){
      problem=bank[0].notes?0:jstDay()%bank.length;
      await chooseDrill(problem);
    }else{
      const items=store.list();
      let options=plain(), next=history(game,options);
      heading=kind==='review'?'対局の分析':'棋譜・研究';
      if(kind==='review'){
        options=prefs;
        const row=doc.record('study');
        next=history(game,prefs,doc.path[0],row.moves,row.frames);
        next.seek(next.max);
      }else if(items.length){
        try{next=replay(game,items[0]);options=describeOptions(items[0]);}catch{}
      }
      await switchTo({mode:'study',prefs:options,doc:next});
    }
  }
  async function leave(){
    if(locked()||!study())return;
    const target=back;
    if(!target)return;
    const options=target.options;
    $('clubLevel').value=String(options.level);
    $('clubRule').value=options.restricted?'1':'0';
    $('size').value=String(options.size);
    await switchTo(target,target.started);
    if(target.menu&&target.started){
      $('menu').hidden=false;
      $('resume').hidden=target.over;
      $('start').textContent=target.over?'対局を始める':'新しい対局';
      cancelCpu();
      update();
    }
  }
  function selectMenu(){
    const list=$('deskSource');
    list.replaceChildren();
    if(drill){
      for(const [i,row] of bank.entries())list.add(new Option(row.title,String(i)));
      list.value=String(problem);
    }else{
      const items=store.list();
      if(heading==='対局の分析')list.add(new Option('いまの対局','current'));
      for(const row of items)list.add(new Option(stamp(row.at)+' '+labelMode[row.mode]+'・'+row.moves.length+unit,row.id));
      list.add(new Option('新しい研究譜','empty'));
      const item=items.find(x=>x.moves.length===doc.max&&x.moves.every((m,i)=>equal(m,doc.path[i+1].last)));
      if(heading!=='対局の分析')list.value=item?.id||'empty';
    }
  }
  async function chooseDrill(i) {
    if(!bank[i]||locked())return;
    problem=i;drill=bank[i];
    const options=describeOptions({size:drill.size});
    const path=history(game,options,drill.init(),drill.notes?drill.proof:[],drill.frames);
    heading=controls[slug];
    await switchTo({mode:'study',prefs:options,doc:path});
  }
  async function chooseSource(){
    if(locked())return;
    const key=$('deskSource').value;
    if(drill)return chooseDrill(+key);
    let options=prefs,next;
    if(key==='current'){
      options=back.prefs;
      const row=back.doc.record('study');
      next=history(game,options,back.doc.path[0],row.moves,row.frames);
      next.seek(next.max);
    }else if(key==='empty'){
      next=history(game,options);
    }else{
      const a=store.list().find(x=>x.id===key);
      try{next=replay(game,a);options=describeOptions(a);}catch{
        caption('この棋譜は再生できません。保存済みの記録は変更していません。');return;
      }
    }
    await switchTo({mode:'study',doc:next,prefs:options});
    $('deskSource').value=key;
  }
  function answer(){
    if(locked()||!puzzle())return;
    invalidate();counting=false;answered=true;solved=false;
    doc=history(game,prefs,drill.init(),drill.proof);
    seek(0);
  }
  function hint(){
    if(locked()||!trying()||solved||waiting)return;
    hinted=true;
    const a=drill.proof[doc.at];
    const next=game.play(current(),a);
    if(next)caption('候補　'+friendly(next)+'。'+(game.explain?.(current(),a)||''));
  }
  function challenge(q){
    if(!trying())return true;
    const expected=drill.proof[doc.at];
    if(waiting||solved||expected===undefined)return false;
    const last=doc.at===drill.proof.length-1;
    if(drill.strict?equal(q,expected):accepts(game,current(),q,expected,last))return true;
    const after=game.play(current(),q);
    if(!after)return false;
    let reason='別の手を試しましょう。';
    if(drill.retry)reason=drill.retry(current(),q,after);
    if(slug==='chess')reason=after.check?'そのチェックでは詰みが延びるか、キングが逃げられます。':'連続チェックで詰める手を探しましょう。';
    else if(game.geometry){
      const threat=game.actions(after).find(m=>game.judge(after,m)==='five');
      reason=threat!==undefined?game.notation(threat)+' に置かれると負けてしまいます。':'選んだ列以外の狙いも探しましょう。';
    }
    caption('もう一度。'+reason);
    sound('deny');
    return false;
  }
  function puzzleReply(){
    if(doc.at===drill.proof.length){
      solved=true;
      const key='task-'+problem;
      if(!hinted&&!seenDays.has(key)){
        seenDays.add(key);
        window.AsobiNext?.finish({mode:'puzzle',label:controls[slug],id:key,won:true,score:1,unit:'問',highlight:true});
      }
      sound('win');
      return;
    }
    if(current().turn===doc.path[0].turn)return;
    waiting=true;
    const ticket=state.epoch,m=drill.proof[doc.at];
    replyTimer=clock.setTimeout(()=>{
      if(ticket!==state.epoch||!study()||!waiting)return;
      waiting=false;
      state.game.execute(m);
      update();
    },615);
  }
  function move(q,frame=null){
    const p=current();
    if(!canMove()||p.turn!==state.turn||!challenge(q))return null;
    const next=doc.put(q,study()&&!puzzle());
    if(!next){
      status(game.rejected?.(p,q)||'その手は選べません。');
      sound('deny');return null;
    }
    if(doc.at===1&&(state.mode==='cpu'||trying()))window.AsobiNext?.activity?.('start');
    if(frame&&game.restoreFrames)next.frame=frame;
    invalidate();
    if(trying())puzzleReply();
    return next;
  }
  function cpu(){
    if(engineBusy)return;
    const p=current();
    function act(action){
      if(p!==current()||study()||state.over||state.turn!==2||!$('menu').hidden||$('coachSheet').open||clock.paused)return;
      if(action===null||action===undefined)state.game.ai();
      else state.game.execute(action);
      update();
    }
    if(prefs.level===1||slug==='backgammon'&&!p.dice.length){act(null);return;}
    if(prefs.level===0){
      const list=game.actions(p).filter(m=>slug!=='go'||m!==-1);
      const pick=list[Math.floor(Math.random()*list.length)];
      act(pick??null);
      return;
    }
    engineBusy=true;
    search.assess(p,395,res=>{
      engineBusy=false;
      act(checkedAction(p,res?.rows?.[0]));
    });
  }
  function seek(index,auto=false) {
    if(locked()||trying()||!study())return;
    if(!auto)stopAuto();
    counting=false;dead.clear();suggested=null;
    doc.seek(index);rendered=null;search.cancel();
    restore(current());
  }
  function advance(){
    if(!playingTimer||locked()||!study()){stopAuto();return;}
    if(doc.at===doc.max){stopAuto();rendered=null;render();return;}
    seek(doc.at+1,true);
    playingTimer=clock.setTimeout(advance,930);
  }
  function toggleAuto(){
    if(locked())return;
    if(playingTimer){stopAuto();rendered=null;render();return;}
    if(doc.at===doc.max)seek(0);
    set('deskAuto','停止');
    playingTimer=clock.setTimeout(advance,140);
  }
  function save(mode=state.mode,winner=current().win) {
    return store.save(doc.record(mode,winner));
  }
  function saveStudy() {
    if(locked()||drill||!study())return;
    const result=save();
    caption(result.reason);
    if(result.item){selectMenu();$('deskSource').value=result.item.id;}
  }
  function finish(message,{winner}={}) {
    if(study())return true;
    if(recorded)return false;
    recorded=true;
    const outcome=winner??current().win;
    if(doc.max){
      const rec=save(state.mode,outcome);
      set('clubSaved',rec.saved?'棋譜を保存しました・直近'+kept+'局':rec.reason);
      if(state.mode==='cpu'&&current().win!==null){
        const won=outcome===1;
        window.AsobiNext?.finish({mode:'cpu',label:'CPU対戦',score:won?1:0,unit:'勝',won,highlight:won,difficulty:prefs.level+1});
      }
    }else set('clubSaved','着手前の終局は記録しません');
    return false;
  }
  function assess() {
    const p=current(),i=doc.at,previous=doc.path[i-1];
    const before=previous??p,actual=previous?p.last:null;
    if(slug==='backgammon'&&!before.dice.length){
      caption('出目は予測できません。「確率」でヒット・復帰・ゴールの可能性を確認できます。');
      return;
    }
    const short=previous?friendly(p)+'。':'';
    caption(short+'候補を比較しています…');
    search.assess(before,235,res=>{
      if(current()!==p||!study()||rendered!==p||counting)return;
      const row=res?.rows?.[0],choice=checkedAction(before,row);
      if(choice===null){
        caption(short+'候補の比較は利用できません。別の手を試すには盤面を選択してください。');return;
      }
      suggested={i:Math.max(0,i-1),choice};
      const trial=game.play(before,choice),same=actual!==null&&equal(actual,choice);
      $('deskTry').disabled=same;
      set('deskTry',same?'候補と一致':'候補を試す');
      const note=game.explain?.(before,choice)||'';
      const prefix=(res.depth>0?res.depth+'手読み':'局面評価')+'の目安。';
      if(same)caption(prefix+'本譜は第一候補です。'+note);
      else caption(prefix+(previous?'別の候補　':'候補　')+friendly(trial)+'。'+note);
    });
  }
  function tryMove(){
    if(locked()||!suggested||drill||!study()||counting)return;
    const {i,choice}=suggested;
    seek(i);
    state.game.execute(choice);update();
  }
  function drawTools() {
    const p=current(),trial=trying();
    set('deskTitle',doc.branch?'分岐研究':answered?'解答手順':heading);
    show('deskHome',!trial);show('deskEnd',!trial);
    show('deskChart',!trial);show('deskControl',!trial);
    show('deskReset',doc.branch);
    show('deskSave',!drill);
    show('deskHint',trial&&!solved);show('deskShow',trial&&!solved);
    show('deskMore',trial&&solved);show('deskAgain',puzzle());
    show('deskTry',!drill&&!counting);
    show('deskPoints',slug==='go'&&!trial);
    show('deskFile',!puzzle());
    $('deskTry').disabled=true;set('deskTry','候補を試す');
    $('deskSave').disabled=!doc.max;
    $('deskFile').disabled=!doc.max;
    $('deskAuto').disabled=!doc.max;
    $('deskPrev').disabled=$('deskHome').disabled=!doc.at;
    $('deskNext').disabled=$('deskEnd').disabled=doc.at===doc.max;
    set('deskMove',doc.at?doc.at+unit+'目　'+friendly(p):'開始局面');
    if(trial){
      set('deskEval',solved?'正解':player(p.turn)+(waiting?'の応手':'の番'));
      caption(solved?'正解！ '+(hinted?'ヒントを使って解きました。':'手順を読み切りました。'):
        waiting?'相手の応手を待っています…':drill.note);
      return;
    }
    if(graphPath!==doc.path){
      graph.redraw(doc.path.map(p=>game.measure(p)/100));
      graphPath=doc.path;
    }
    graph.point(doc.at,$('deskMove').textContent);
    const v=game.measure(p);
    set('deskEval',p.win!==null?p.win?player(p.win)+'の勝ち':'引き分け':
      Math.abs(v)<10?'互角の目安':player(v>0?1:2)+'寄り');
    if(counting){
      show('deskTry',false);
      set('deskPoints','計算を終える');
      caption(areaText(p,game.count(p,dead))+' 死石はタップで一連を除外・復元。検討用です。');return;
    }
    set('deskPoints','目数を数える');
    if(drill?.notes&&!doc.branch){
      set('deskEval',player(p.turn)+'の番');
      caption(drill.notes[doc.at]||'手順はここまでです。盤面で続きも試せます。');return;
    }
    if(answered){
      set('deskEval',p.win?'決着':player(p.turn)+'の番');
      const next=doc.path[doc.at+1];
      caption(next?(player(p.turn)+'　'+friendly(next)+'。'+(game.explain?.(p,next.last)||'')):'ここまでが解答です。');
      return;
    }
    if(playingTimer){caption('再生中。盤面を選ぶと、その局面から分岐できます。');return;}
    if(doc.max===0){caption('盤面を選んで研究を始めましょう。'+game.method);return;}
    assess();
  }
  function render() {
    if(!doc)return;
    $('clubCoach').disabled=state.busy;
    if(!study())return;
    $('settingsBtn').disabled=true;
    set('turn',state.over?'終局':player(current().turn)+'の番');
    if(state.over)$('turn').dataset.count=state.moves+'手';
    for(const n of [1,2])set('p'+n+'Name',player(n));
    show('resign',false);show('tip',false);
    if(trying()||answered){
      $('moves').inert=state.over||waiting||solved||answered;
    }
    if(rendered===current())return;
    rendered=current();drawTools();
  }
  function countMode(){
    if(locked()||!game.count||!study())return;
    invalidate();dead.clear();counting=!counting;
    update();
  }
  function inspect(q){
    if(!study())return false;
    if(counting){
      const p=current();
      dead=game.toggle(p,dead,q[0]*p.n+q[1]);
      rendered=null;update();return true;
    }
    return answered;
  }
  function coach(){
    if(locked()||$('coachSheet').open)return;
    cancelCpu();search.cancel();engineBusy=false;
    const panel=$('coachSheet');
    const rows=doc.path.slice(1,(trying()?doc.at:doc.max)+1);
    $('coachMoves').replaceChildren();
    for(const [i,r] of rows.entries()){
      const line=document.createElement('div');
      line.textContent=(i+1)+'　'+player(doc.path[i].turn)+'　'+game.label(r);
      if(doc.at===i+1)line.setAttribute('aria-current','step');
      $('coachMoves').append(line);
    }
    if(!rows.length)set('coachMoves','まだ手がありません。');
    set('coachTitle',study()?'棋譜と形勢':'対局の記録');
    const count=unit==='手'?'':slug==='backgammon'?'出目と駒の移動を別々の操作として記録します。':
      '連続ジャンプの途中も1操作ずつ記録します。';
    set('coachBody',count+game.method+' 上が'+player(1)+'、下が'+player(2)+'の目安。拡大中はShift＋ドラッグか2本指で移動します。');
    show('coachActions',!study());
    show('coachCount',!study()&&!!game.count);
    show('coachStudy',!study());
    $('coachSave').disabled=$('coachUndo').disabled=!doc.max;
    set('coachMessage',modalText);
    modalText='';
    panel.showModal();
    $('coachMoves').scrollTop=$('coachMoves').scrollHeight;
  }
  function install() {
    show('clubRuleWrap',slug==='gomoku'||slug==='backgammon'||!!aids[slug]);
    const rule=$('clubRule');
    if(aids[slug]){
      $('clubRuleWrap').firstChild.textContent='補助';
      rule.options[1].text='あり';
      set('clubRules',aids[slug]);
    }
    if(slug==='backgammon'){
      $('clubRuleWrap').firstChild.textContent='出目';
      rule.options[0].text='自由';rule.options[1].text='両方優先';
      set('clubRules','両方使えるときは両方を使い、どちらか一つなら大きい目を優先します。ゾロ目は最大数を使います。');
    }
    rule.onchange=()=>show('clubRules',rule.value==='1');
    $('clubCoach').onclick=coach;
    $('clubDrill').onclick=()=>enter('drill');
    set('clubDrill',controls[slug]);
    $('clubLibrary').onclick=()=>enter('library');
    $('clubReview').onclick=()=>enter('review');
    $('deskSource').onchange=chooseSource;
    $('deskList').onclick=coach;
    $('deskExit').onclick=leave;
    $('deskHome').onclick=()=>seek(0);
    $('deskEnd').onclick=()=>seek(doc.max);
    $('deskPrev').onclick=()=>seek(doc.at-1);
    $('deskNext').onclick=()=>seek(doc.at+1);
    $('deskAuto').onclick=toggleAuto;
    $('deskReset').onclick=()=>{if(!locked()){doc.revert();seek(doc.at);}};
    $('deskSave').onclick=saveStudy;
    $('deskFile').onclick=()=>{
      const [ext,text]=game.file?.(doc.path)??textFile(game,name,players,doc.path);
      download('asobiroom-'+slug+'.'+ext,text);
    };
    $('deskHint').onclick=hint;
    $('deskShow').onclick=answer;
    $('deskAgain').onclick=()=>chooseDrill(problem);
    $('deskMore').onclick=()=>chooseDrill((problem+1)%bank.length);
    $('deskTry').onclick=tryMove;
    $('deskPoints').onclick=countMode;
    $('coachClose').onclick=()=>$('coachSheet').close();
    $('coachSheet').onclose=()=>{
      search.cancel();
      if(!study()&&!pending)scheduleCpu();
      else if(study()){rendered=null;render();}
    };
    $('coachUndo').onclick=()=>{
      if(!doc.at||study())return;
      doc.undo(state.mode);
      $('coachSheet').close();
      restore(current());status('一つ前に戻しました。');
    };
    $('coachSave').onclick=()=>set('coachMessage',save().reason);
    $('coachStudy').onclick=()=>{$('coachSheet').close();enter('review');};
    $('coachCount').onclick=()=>set('coachMessage',areaText(current(),game.count(current())));
    $('coachHint').onclick=()=>{
      const p=current();
      if(slug==='backgammon'&&!p.dice.length){
        set('coachMessage','まだ出目が決まっていません。画面下の「確率」で36通りを調べられます。');return;
      }
      set('coachMessage','考えています…');
      search.assess(p,270,res=>{
        if(p!==current()||!$('coachSheet').open)return;
        const choice=checkedAction(p,res?.rows?.[0]);
        set('coachMessage',choice===null?'候補を表示できません。':
          '候補　'+game.label(game.play(p,choice))+'。'+(game.explain?.(p,choice)||''));
      });
    };
    addEventListener('pagehide',e=>{if(!e.persisted)halt();});
  }
  if(slug==='backgammon'){
    chancePanel=(await import('./odds.js')).chancesPanel({
      current,study,allow:()=>canAct()&&!locked(),execute:q=>{state.game.execute(q);update();}
    });
    addEventListener('pagehide',()=>chancePanel.stop());
  }
  install();
  return {move,cpu,game,current,configure,attach,canMove,inspect,finish,render,halt,
    coaching:()=>!!aids[slug]&&!trying()&&(study()||prefs.restricted),
    drillTarget:()=>trying()?drill?.target:undefined,
    studying:study,settings:()=>prefs,
    counted:()=>counting?{dead,score:game.count(current(),dead)}:null,
  };
}
