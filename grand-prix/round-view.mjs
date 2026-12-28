import { events } from './rules.mjs';
import { disciplines } from './sport-shared.mjs';
import { nextPicker, cover, el, button } from './venue.mjs';
import { appendChart, celebrate } from './awards.mjs';
import { nextSeason } from './room-menu.mjs';

function statusPanel(data,info,tools){
  const {turn}=data;
  const {id,next}=info;
  const event=events[id];
  const box=el('div','','next-player');
  box.append(cover(id));
  const seat=el('p',next.name+' の番　','tag');
  const clock=el('b');
  clock.id='turnTime';
  seat.append(clock);
  box.append(seat);
  if(turn.seed===undefined){
    box.append(el('small','プレイが始まると、観戦席に操作の様子が届きます。'));
    return box;
  }
  const unit=disciplines[id]?.unit;
  const played=turn.accepted?.length||0;
  const all=played===disciplines[id]?.attempts;
  box.append(el('p',event.rules));
  if(played)box.append(el('small',played+unit+'分の記録をルームに保存しました。'));
  const row=el('div','','row');
  const start=button(tools.pending?'送信中…':all?'結果を確認':played?'続きから':'プレイ開始',()=>tools.start(id,turn.key,turn.seed),'primary');
  start.id='netStart';
  start.disabled=tools.pending;
  const pass=button('パス',()=>tools.pass(turn.key));
  pass.disabled=tools.pending;
  pass.id='netPass';
  row.append(start,pass);
  const retire=button('今回の大会を棄権',()=>tools.withdraw(turn.key),'subtle');
  retire.id='netWithdraw';
  retire.disabled=tools.pending;
  box.append(row,el('small','4分以内に結果を送信しないと、この大会は棄権になります。'),retire);
  return box;
}

function scoreboard(host,info){
  const event=events[info.id];
  if(info.results.length){
    const results=el('div','','net-results');
    for(const row of info.results){
      const line=el('div','','score');
      line.append(el('b',row.rank?row.rank+'位':'—'),
        el('strong',row.player.name),el('span',row.retired?'棄権':row.score===null?'記録なし':event.format(row.score)));
      if(row.points!==undefined)line.append(el('b','+'+row.points+'pt'));
      results.append(line);
    }
    host.append(results);
  }
  if(!info.races.length)return;
  host.append(el('h3','総合順位'));
  const totals=el('div','','net-results');
  for(const g of info.table){
    const line=el('div','','score');
    line.append(el('b',g.rank?g.rank+'位':'—'),el('strong',g.name),
      el('span',g.out?'棄権':g.sprint===undefined?'':'決着戦 '+g.sprint+'pt'),el('b',g.total+' pt'));
    totals.append(line);
  }
  host.append(totals);
  appendChart(host,info);
}

// Keep an unsubmitted course choice while a vote or reconnect repaints
// the roster. A new match or a new round discards only that choice.
export function rounds(tools){
  let active,season,choice,ballot,final,disposeAward,disposeShare;
  function cleanup(){
    disposeAward?.();
    disposeShare?.();
    disposeAward=disposeShare=null;
  }
  function clear(){
    cleanup();
    active=season=choice=ballot=final=null;
  }
  function intermission(panel,data,info){
    const {game,you,host}=data;
    const person=data.members.find(p=>p.id===you);
    const lead=you===host;
    const mayVote=!person.watch&&!info.players.find(p=>p.name===person.name)?.retired;
    const actions=el('div','','row net-votes');
    const {seed:match,round}=game;
    const sudden=game.round+1===game.course.length;
    if(sudden){
      panel.append(el('h3','総合首位が同点です。'),el('p','早撃ちガンマンで決着戦。再び並べば同時優勝です。'));
    }else if(lead||mayVote){
      const original=game.course[round+1];
      const selected=(lead?choice:ballot)||data.vote||original;
      if(lead)choice=selected;
      else ballot=selected;
      panel.append(nextPicker(game,data.luck,selected,id=>{
        if(lead)choice=id;else ballot=id;
      },{title:lead?'次の種目を決める':'次に遊びたい種目',votes:data.votes}));
      panel.append(el('small',lead?'今の予定は'+events[original].title+'。投票を参考に次の種目を決めてください。':
        '投票は変更できます。最後にホストが次の種目を決めます。'));
      if(data.vote)panel.append(el('small','投票済み　'+events[data.vote].title));
      if(mayVote){
        const vote=button('この種目に投票',()=>tools.send({type:'vote',round,match,id:lead?choice:ballot}));
        vote.id='netVote';
        actions.append(vote);
      }
    }
    if(lead){
      const next=button(sudden?'決着戦へ':'次の種目へ',()=>
        tools.send({type:'advance',round,match,choice:sudden?undefined:choice}),'primary');
      next.id='netNext';
      actions.append(next);
    }else panel.append(el('small','ホストの開始をお待ちください。'));
    if(actions.childElementCount)panel.append(actions);
  }
  function paint(data,info){
    cleanup();
    const game=data.game;
    const key=game.seed+'/'+game.round;
    if(active!==key){
      clear();
      active=key;
    }
    const panel=el('div','','turn');
    const event=events[info.id];
    const current=info.sprint?'決着戦':game.single?'1種目勝負':'第'+(game.round+1)+'種目';
    if(info.decided){
      const spectator=!!data.members.find(p=>p.id===data.you)?.watch;
      disposeAward=celebrate(panel,game,info,final!==key,{local:false,spectator});
      final=key;
      if(data.host===data.you&&!game.single){
        season??=nextSeason(data,tools.send,tools.status);
        panel.append(season);
      }
    }
    panel.append(el('h3',current+' ・ '+event.title+(info.next?'':' の結果')));
    if(info.next)panel.append(statusPanel(data,info,tools));
    scoreboard(panel,info);
    if(info.decided){
      const slot=el('div');
      panel.append(slot);
      import('./share.mjs').then(({mountPictures})=>{
        if(slot.isConnected)disposeShare=mountPictures(slot,info,tools.photos);
      }).catch(()=>{slot.textContent='画像共有を読み込めませんでした。';});
    }else if(!info.next)intermission(panel,data,info);
    return panel;
  }
  return {paint,clear};
}
