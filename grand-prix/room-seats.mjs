import { el, button } from './venue.mjs';

function consent(data,send){
  const {members,you,offer}=data;
  const box=el('aside','','consent');
  const from=members.find(p=>p.id===offer.from);
  const to=members.find(p=>p.id===offer.to);
  if(!from||!to)return box;
  const time=el('b');
  time.id='offerTime';
  const title=el('h3',from.name+' と '+to.name+' の席を交代　');
  title.append(time);
  box.append(title,el('small',data.game?'得点とチームは席に残ります。投票はリセットされます。':'交代後は全員で再び準備完了を押してください。'));
  const row=el('div','','row');
  function answer(yes){
    send({type:'answer',key:offer.key,yes});
  }
  if(to.id===you){
    row.append(button('交代する',()=>answer(true),'primary'),button('断る',()=>answer(false)));
  }else if(from.id===you){
    row.append(button('取り消す',()=>answer(false)));
  }else row.append(el('small','本人の返事を待っています。'));
  box.append(row);
  return box;
}

export function roster(data,info,send,goHome){
  const {you,host,members,limit,game,team}=data;
  const leader=host===you;
  const players=members.filter(p=>!p.watch),watchers=members.filter(p=>p.watch);
  const me=members.find(p=>p.id===you);
  const pair=data.hall?.selection.seats;
  const included=p=>!pair||pair.includes(p.slot);
  const expected=pair?2:limit;
  const readyCount=players.filter(p=>included(p)&&p.online&&p.ready).length;
  const retired=name=>info?.players.find(row=>row.name===name)?.retired;
  const exchange=!info||!info.next&&!info.decided;
  const box=el('div','','net-roster');
  const panel=el('div','','net-people');
  const names=[...players,...watchers];
  if(data.offer)box.append(consent(data,send));
  if(!game&&!me.watch){
    const row=el('div','','row net-ready');
    const ready=button(me.ready?'準備を取り消す':'準備完了',()=>send({type:'ready',ready:!me.ready}),me.ready?'':'primary');
    ready.id='netReady';
    ready.setAttribute('aria-pressed',me.ready);
    if(included(me))row.append(ready);
    else row.append(el('small','今回は観戦です。次の対局で交代できます。'));
    if(leader){
      const start=button(pair?'対局開始':data.hall?.selection.key&&data.hall.selection.key!=='series'?'スタート':'開幕',()=>send({type:'start'}),'primary');
      start.id='netOpen';
      start.disabled=readyCount!==expected;
      row.append(start);
    }
    box.append(row);
  }
  if(!game){
    const count=readyCount;
    const caption=count===expected?(leader?'全員が揃いました。開始できます。':'ホストの開始を待っています。'):
      '準備完了　'+count+' / '+expected+' 人　・　観戦　'+watchers.length+' / 4 人';
    box.append(el('small',caption,'seat-count'));
  }
  for(const p of names){
    const row=el('div','','member');
    row.dataset.seat=p.name;
    row.dataset.self=p.id===you;
    row.dataset.online=p.online;
    if(team&&!p.watch)row.dataset.team=['P1','P3'].includes(p.name)?'A':'B';
    const badge=el('strong',p.name,'net-seat');
    const group=el('div','','seat-info');
    const title=[p.id===you?'あなた':'',p.id===host?'ホスト':'',
      row.dataset.team?'チーム'+row.dataset.team:'',!p.watch&&pair&&included(p)?(pair.indexOf(p.slot)?'後手':'先手'):''].filter(Boolean).join(' ・ ');
    if(title)group.append(el('b',title));
    const state=!p.online?'離席中':p.watch?'観戦中':!included(p)?'観戦・交代待ち':!game?p.ready?'準備完了':'準備中':
      retired(p.name)?'棄権':info.next?.name===p.name?'プレイ中':'接続中';
    group.append(el('small',state));
    const actions=el('div','','seat-actions');
    row.append(badge,group,actions);
    if(leader&&!p.watch&&p.id!==you&&p.online){
      actions.append(button('ホスト移譲',()=>send({type:'transfer',id:p.id})));
    }
    if(leader&&!p.online&&!game){
      actions.append(button('席を空ける',()=>send({type:'remove',id:p.id})));
    }
    if(exchange&&p.watch!==me.watch&&p.online&&!data.offer&&!retired(me.watch?p.name:me.name)){
      const offer=button('交代を提案',()=>send({type:'offer',id:p.id}));
      offer.dataset.swap=p.name;
      actions.append(offer);
    }
    panel.append(row);
  }
  box.append(panel);
  if(!game&&(me.watch?players.length<limit:
      watchers.length<4&&(!leader||players.some(p=>p.id!==you&&p.online)))){
    const role=button(me.watch?'選手として参加':'観戦席へ移る',()=>send({type:'role',watch:!me.watch}));
    role.id='netRole';
    box.append(role);
  }
  return box;
}

export function exits(data,info,send,goHome){
  const me=data.members.find(p=>p.id===data.you);
  const row=el('div','','net-exits');
  row.append(button('一時退出',goHome,'subtle'));
  if(!data.game||me.watch||info.decided)row.append(button('退出',()=>send({type:'leave'}),'subtle'));
  if(data.host===data.you){
    row.append(button('解散',()=>{
      if(confirm('全員のルームを解散しますか？'))send({type:'disband'});
    },'subtle'));
  }
  return row;
}
