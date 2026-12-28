import {el,button} from './venue.mjs';
import {choice,optionName} from './lobby-games.mjs';
import {myself,named,sheet,portrait,groups,resultText,roomScore} from './lobby-view.mjs';
import {relay} from './lobby-link.mjs';

const leader=data=>data.host===data.you;
const formatTime=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
const reason={finish:'終局',resign:'投了',draw:'合意による引き分け',clock:'時間切れ',offline:'通信切れ',abandoned:'両者が離席',limit:'規定手数'};
function scorePanel(data,spec,entry){
  const panel=el('section','','gs-result');
  panel.append(el('small',spec.title+' ・ '+groups[spec.kind]));
  const match=data.hall.table?.state.match;
  const head=match?reason[match.reason]:entry.complete?'全員の結果が揃いました':'途中終了';
  const mine=entry.players.find(p=>p.slot===myself(data).slot);
  const team=spec.kind==='coop';
  const phrase=!entry.complete?'途中終了':mine?resultText(spec.kind,spec.game,mine,true):
    team?resultText(spec.kind,spec.game,entry.players[0],true):'観戦結果';
  panel.append(el('h2',phrase));
  if(phrase!==head)panel.append(el('small',head));
  const list=el('ol');
  for(const row of entry.players.slice().sort((a,b)=>a.rank-b.rank)){
    const who=named(data,row.slot);
    const line=el('li');
    line.dataset.self=mine?.slot===row.slot;
    const player=data.hall.arena?.players[data.hall.arena.slots.indexOf(row.slot)];
    const label=player?.out?'記録なし':match?
      row.score===3?'勝ち':row.score===1?'引き分け':'負け':team?'協力':row.rank+'位';
    line.append(el('b',label),el('strong',who+(mine?.slot===row.slot?' ・ あなた':'')));
    if(!match&&player?.done)line.append(el('span',row.score.toLocaleString('ja')+' 点'));
    list.append(line);
  }
  panel.append(list);
  if(!entry.complete)panel.append(el('small','中断を含む試合です。完走した試合とは分けて記録されます。'));
  return panel;
}
function people(data,send,links){
  const {members,hall}=data,arena=hall.arena,table=hall.table,at=arena||table;
  const names=el('div','','gs-members');
  for(const p of members){
    const member=el('div');
    const self=p.id===data.you;
    const index=at.slots.indexOf(p.slot);
    const state=arena?.players[index];
    const status=!p.online?'離席中':p.watch?'観戦':index<0?'交代待ち':
      table?(index?'後手':'先手'):
      state.out?'棄権':state.done?'終了':!state.ready?'読み込み中':arena.status==='loading'?'準備完了':'プレイ中';
    member.append(el('b',p.name),el('span',[self?'あなた':'',p.id===data.host?'ホスト':'',status].filter(Boolean).join(' ・ ')));
    if(links&&leader(data)&&!self&&!p.watch&&p.online)
      member.append(button('ホスト移譲',()=>send({type:'transfer',id:p.id})));
    names.append(member);
  }
  return names;
}
function procession(data){
  const match=data.hall.arena;
  const path=el('div','','gs-path');
  const {progress}=match;
  const order=progress?.actors||[];
  const unit=match.game==='trick-shot'?'投':match.game==='five-bomber'?'両':'問';
  if(progress){
    const who=match.slots[progress.next];
    const completed=match.players.some(p=>p.done);
    const light=el('strong',completed?'みんなの結果を確認中':named(data,who)+' の番');
    path.append(light,el('span',order.length+unit+' 確定'));
    const rail=el('div');
    rail.setAttribute('aria-label','直近の手番');
    for(const [i,seat] of order.slice(-6).entries()){
      const tick=el('small');
      tick.dataset.tone=seat;
      tick.append(el('b',named(data,match.slots[seat])),String(Math.max(1,order.length-5)+i)+unit);
      rail.append(tick);
    }
    path.append(rail);
  }else{
    const done=match.players.filter(p=>p.done).length;
    const bar=el('progress');
    bar.max=match.players.length;
    bar.value=done;
    bar.setAttribute('aria-label','終了した人数');
    path.append(el('strong','記録の到着'),el('span',done+' / '+match.players.length+'人'),bar);
  }
  return path;
}

function outcomeLabel(data,at){
  if(at.ended)return '結果を見る';
  const {table}=data.hall;
  const index=at.slots.indexOf(myself(data).slot);
  if(table){
    const match=table.state.match;
    if(match.offer&&index>=0&&match.offer!==index+1)return '引き分けの提案';
    if(match.seats.some(id=>table.state.members.find(p=>p.id===id)?.away!=null))return '復帰待ち';
    const name=index===match.turn-1?'あなた':named(data,at.slots[match.turn-1]);
    return name+'の番';
  }
  if(index>=0&&at.players[index].done)return '仲間を待っています';
  if(at.status==='loading')return '準備 '+at.players.filter(p=>p.ready).length+'/'+at.players.length;
  const unit=at.game==='trick-shot'?'投':at.game==='five-bomber'?'両':'問';
  return choice(data.hall.selection.key).kind==='coop'?at.steps+unit+' 確定':
    at.players.filter(p=>p.done).length+'/'+at.players.length+'人 終了';
}

export function air(first,net,tools){
  const spec=choice(first.hall.selection.key);
  const active=data=>data.hall.table||data.hall.arena;
  const {id}=active(first);
  const shell=el('section','','gp-air');
  const head=el('header');
  const about=el('div','','gs-line');
  const who=el('strong'),current=el('span'),clock=el('time');
  const menu=button('ルーム',open,'gs-menu');
  menu.id='gsMenu';
  const rejoin=button('再接続',()=>net.resume(true));
  const next=button('次のゲーム',()=>tools.select());
  next.id='gsNext';
  about.append(who,current,clock);
  head.append(about,rejoin,next,menu);
  const surface=el('div','','gs-surface');
  const viewport=el('div','','gs-viewport');
  const curtain=el('div','','gs-curtain');
  const intro=el('div','','gs-intro');
  const toast=el('div','','gs-toast');
  toast.hidden=true;
  toast.setAttribute('role','status');
  curtain.append(intro);
  surface.append(viewport,curtain);
  shell.append(head,surface,toast);
  let data,tray,summary,frame,bannerTimer,callout,offset=0,issue,restored=false,firstPaint=true;
  function note(text){
    clearTimeout(bannerTimer);
    toast.textContent=text;
    toast.hidden=!text;
    if(callout){callout.textContent=text;callout.hidden=!text;}
    if(text)bannerTimer=setTimeout(()=>{toast.hidden=true;if(callout)callout.hidden=true;},4200);
  }
  const port=relay(first,net,{
    open,note,home:tools.list,
    problem(text){issue=text;paint();},
    ready(){issue='';paint();},
    mount(element){
      issue='';
      frame=element;
      viewport.replaceChildren(element);
      paint();
    }
  });
  function exitButtons(where){
    const me=myself(data);
    const match=active(data),canLeave=match.ended||!match.slots.includes(me.slot)||
      data.hall.arena?.players[match.slots.indexOf(me.slot)]?.out;
    const row=el('div','','row gs-exits');
    row.append(button('一時退出',tools.home));
    if(canLeave)row.append(button('退出',()=>tools.send({type:'leave'})));
    if(leader(data))row.append(button('解散',()=>{
      if(confirm('全員のルームを解散しますか？'))tools.send({type:'disband'});
    }));
    where.append(row,el('small',match.ended?'同じメンバーで次のゲームを選べます。':
      '一時退出した場合は90秒以内に同じタブで戻ってください。制限時間は進みます。'));
  }
  function concede(where){
    const match=active(data),i=match.slots.indexOf(myself(data).slot);
    if(i<0||match.ended)return;
    const box=el('div','','row gs-actions');
    if(data.hall.table){
      const table=match.state.match,seq=table.index,asked=table.offer;
      const act=op=>{if(port.send(op,{seq}))tray.close();};
      if(asked){
        if(asked===i+1)box.append(el('small','引き分けを提案中です。'));
        else box.append(button('引き分けに同意',()=>act('draw'),'primary'),button('続ける',()=>act('decline')));
      }else{
        box.append(button('引き分けを提案',()=>act('draw')));
      }
      box.append(button('投了',()=>{if(confirm('この対局は投了しますか？'))act('resign');}));
    }else if(!match.players[i].done&&!match.players[i].out){
      const team=spec.kind==='coop'||match.status==='loading';
      box.append(button(team?'みんなの試合を中断':'今回の試合を棄権',()=>{
        if(confirm(team?'全員の試合が終了します。中断しますか？':'自分だけ今回の試合を棄権しますか？')){
          if(port.send('quit'))tray.close();
        }
      }));
    }
    if(box.childElementCount)where.append(box);
  }
  function nextGame(where){
    const row=el('div','','row gs-next');
    const pick=button(leader(data)?'次のゲームを選ぶ':'次のゲームを提案',()=>tools.select(),'primary');
    if(myself(data).watch)pick.textContent='ゲーム一覧';
    row.append(pick);
    if(leader(data)){
      const replay=button(spec.kind==='table'?'交代して再戦':'もう一度',()=>{
        tools.send({type:'select',rev:data.hall.revision,key:spec.key,options:data.hall.selection.options});
      });
      replay.id='gsAgain';
      row.append(replay);
    }
    where.append(row);
    tools.nominations(where,data);
  }
  function refreshTray(){
    if(!tray?.modal.isConnected)return;
    const {hall,code}=data;
    const surface=summary;
    const expanded=!!surface.querySelector('.gs-totals[open]');
    const match=active(data);
    const done=hall.recent.find(q=>q.id===match.id);
    surface.replaceChildren(el('small','ルーム '+code+' ・ '+myself(data).name+'（あなた）'));
    if(done){
      surface.append(scorePanel(data,spec,done));
      nextGame(surface);
      roomScore(surface,data,expanded);
    }else{
      surface.append(el('h3',spec.title+' ・ '+outcomeLabel(data,match)));
      if(hall.table)surface.append(el('small',optionName(spec.key,hall.selection.options)+' ・ '+match.state.match.index+'手'));
      concede(surface);
    }
    surface.append(people(data,tools.send,true));
    const actions=el('div','','row gs-tools');
    if(!match.ended&&frame)actions.append(button('画面を復元',()=>{
      if(confirm('ゲーム画面を読み込み直します。未送信の操作は失われる場合があります。')){
        tray.close();
        port.mount();
      }
    }));
    if(!net.online)actions.append(button('再接続',()=>net.resume(true)));
    actions.append(button('自分の履歴',tools.history));
    surface.append(actions);
    exitButtons(surface);
  }
  function open(){
    if(document.fullscreenElement===frame&&frame&&document.exitFullscreen){
      document.exitFullscreen().catch(()=>{});
    }
    if(tray?.modal.open)return;
    tray=sheet('ルームメニュー');
    summary=el('div');
    const signal=tools.stamps();
    const invitation=tools.invite(data.code);
    callout=el('div','','gs-callout');
    callout.setAttribute('role','status');callout.hidden=true;
    tray.content.append(callout,summary,signal,invitation);
    tray.open();
    refreshTray();
  }
  function tick(){
    if(!data)return;
    const match=active(data);
    const table=match.state?.match;
    const limit=table?.deadline||match.expires;
    const left=limit?Math.ceil((limit-offset-performance.now())/1000):0;
    clock.hidden=!limit||!!match.ended;
    if(!clock.hidden){
      clock.textContent=formatTime(Math.max(0,left));
      clock.dataset.low=left<=20;
    }
  }
  function paint(){
    const {hall}=data,me=myself(data);
    const match=active(data);
    const free=!!match.ended;
    const onlook=match.slots.indexOf(me.slot)<0;
    who.textContent=me.name+(onlook&&!me.watch?'・観戦':'')+'　'+spec.title;
    current.textContent=!net.online?'再接続中':outcomeLabel(data,match);
    const draw=hall.table?.state.match.offer;
    const attention=draw&&draw===2-match.slots.indexOf(me.slot)&&!onlook;
    menu.dataset.offer=!!attention;
    menu.textContent=free?'結果':attention?'返事':'ルーム';
    menu.setAttribute('aria-label',free?'結果とルームメニュー':attention?'引き分けの提案に返事':'ルームメニュー');
    current.dataset.ended=free;
    current.hidden=free;
    rejoin.hidden=net.online;
    next.hidden=!free||me.watch;
    tick();
    const blocked=!!issue||!port.ready||!!hall.arena&&(onlook||match.status==='loading'||data.participant.index<0||
      match.players[data.participant.index].out||match.players[data.participant.index].done&&!free);
    viewport.inert=!!blocked;
    viewport.style.visibility=blocked?'hidden':'';
    curtain.hidden=!blocked;
    if(blocked){
      const result=hall.recent.find(q=>q.id===id);
      if(result){
        const expanded=!!intro.querySelector('.gs-totals[open]');
        intro.replaceChildren(scorePanel(data,spec,result));
        nextGame(intro);
        roomScore(intro,data,expanded);
      }else{
        const title=issue?'ゲームを復元':onlook?'観戦席':!port.ready?'ゲームを準備中':
          match.status==='loading'?'仲間の準備を待っています':'他の選手がプレイ中です';
        const content=el('div');
        content.append(el('small',groups[spec.kind]+' ・ '+spec.title),el('h2',title));
        const caption=issue||(!net.online?'再接続中です。試合の制限時間は進みます。':
          onlook&&hall.arena?'問題や解答は公開されません。進行と結果をこの画面で確認できます。':spec.note);
        content.append(el('p',caption));
        const lead=el('div','','gs-lead');
        lead.append(portrait(spec),content);
        intro.replaceChildren(lead);
        if(issue)intro.append(button('再読み込み',()=>port.mount(),'primary'));
        if(hall.arena){
          intro.append(people(data,tools.send,false));
          if(match.status==='play')intro.append(procession(data));
        }
        if(leader(data)&&onlook&&!hall.arena)intro.append(el('small','2人の準備が揃うと対局を観戦できます。'));
      }
    }
    refreshTray();
  }
  function update(packet,fresh){
    data=packet;
    offset=data.server-performance.now();
    port.update(data,fresh);
    const who=data.participant?.index;
    if(firstPaint){
      firstPaint=false;
      const show=!!data.hall.table||who>=0&&!data.hall.arena.players[who].out&&!data.hall.arena.players[who].done;
      if(show)port.mount();
    }
    paint();
    if(!restored&&active(data).ended){
      restored=true;
      if(frame&&document.fullscreenElement===frame)document.exitFullscreen?.().catch(()=>{});
      note('試合終了。上の「結果」から次のゲームへ進めます。');
    }
  }
  function lost(){port.lost();paint();}
  function dismiss(){
    clearInterval(ticker);clearTimeout(bannerTimer);
    port.close();
    tray?.close();
    shell.remove();
    document.body.classList.remove('gp-in-frame');
    for(const p of inactive)p.inert=false;
    data=frame=null;
  }
  const ticker=setInterval(tick,1000);
  const inactive=[...document.querySelectorAll('main,.top')].filter(p=>!p.inert);
  for(const p of inactive)p.inert=true;
  document.body.append(shell);
  document.body.classList.add('gp-in-frame');
  return {update,dismiss,lost,note,id,declined:port.declined};
}
