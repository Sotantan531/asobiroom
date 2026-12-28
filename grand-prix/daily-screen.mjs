// Load the solo event on demand. Local play and practice must remain usable
// without a network board, room, profile or installation identifier.
import {events} from './rules.mjs';
import {sport} from './sport-shared.mjs';
import {cover,el,button} from './venue.mjs';
import {challenge,dailyKey,addDaily,restoreDaily,expandedAt,practicePouch} from './daily.mjs';

const display=(id,n)=>n===null?'記録なし':events[id].format(n);
const shortName=id=>id==='darts'?'ダーツ':events[id].title;
const motifs={
  bowling:['#b4374c','M22 13c-4 0-4 3-3 6 3 6-5 8-3 16h12c2-8-6-10-3-16 1-3 1-6-3-6M18 23h8M18 26h9M28 32a5 5 0 1 0 10 0 5 5 0 1 0-10 0M33 30v.1'],
  billiards:['#126a59','M13 25a11 11 0 1 0 22 0 11 11 0 1 0-22 0M21 22a3 3 0 1 0 6 0 3 3 0 1 0-6 0M21 28a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
  kyudo:['#754799','M15 15q19-1 19 19zM15 34l18-18M27 16h6v6'],
  darts:['#1b6487','M13 24a11 11 0 1 0 22 0 11 11 0 1 0-22 0M18 24a6 6 0 1 0 12 0 6 6 0 1 0-12 0M24 24l12-12M31 12v5h5'],
  gunman:['#9b4d15','M15 24a9 9 0 1 0 18 0 9 9 0 1 0-18 0M24 12v6M24 30v6M12 24h6M30 24h6M24 24v.2'],
  'new-year-jump':['#345eb5','M13 29h22M14 33h20M17 29a7 7 0 0 1 14 0M24 14v4M14 18l3 3M34 18l-3 3'],
  'crystal-pop':['#6e449b','M13 21l6-6h10l6 6-11 13zM13 21h22M19 15l-1 6 6 13 6-13-1-6'],
  'otoshidama-gacha':['#b53236','M15 14h18v20H15zM15 23h18M23 23q-5-7-5-2 0 2 5 2M25 23q5-7 5-2 0 2-5 2M24 23l-4 5M24 23l4 5']
};
function badge(id){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const [colour,ink]=motifs[id];
  svg.setAttribute('viewBox','0 0 48 52');
  svg.setAttribute('aria-hidden','true');
  function path(d,fill,stroke,width=2){
    const p=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({d,fill,stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'}))p.setAttribute(k,v);
    svg.append(p);
  }
  path('M12 33 7 50l10-4 4 4 3-12 3 12 4-4 10 4-5-17','#344e77','none');
  path('M24 3 34 6l8 8 3 10-3 10-8 8-10 3-10-3-8-8-3-10 3-10 8-8z','#ffdf88','#a46919',1);
  path('M6 24a18 18 0 1 0 36 0 18 18 0 1 0-36 0',colour,'#fff4ce',1.5);
  path(ink,'none','#fff8e6');
  return svg;
}
function honours(records,today,id){
  const shelf=el('details','','daily-shelf');
  shelf.id='dailyHall';
  shelf.append(el('summary','大会履歴と参加バッジ'+(records?.length?' ・ '+records.length+'件':'')));
  if(!records?.length)shelf.append(el('p',records?'参加記録はまだありません。':'保存した大会履歴を保護しています。'));
  for(const r of records||[]){
    const medal=el('div','','day-record');
    const copy=el('div');
    copy.append(el('small',r.day),el('strong',shortName(r.id)));
    medal.append(badge(r.id),copy,el('span',r.scores.length?display(r.id,r.scores[0]):'参加済み'));
    shelf.append(medal);
  }
  const best=el('div','','daily-best');
  if(!today)return {shelf,best};
  const copy=el('div');
  copy.append(el('strong',today.day+'　参加バッジ獲得'));
  if(today.scores.length){
    const list=el('details');
    list.append(el('summary','本日の記録 TOP 5 ・ この端末'));
    for(const n of today.scores)list.append(el('p',(today.scores.indexOf(n)+1)+'位　'+display(id,n)));
    copy.append(el('span','自己ベスト　'+display(id,today.scores[0])),list);
  }
  best.append(badge(id),copy);
  return {shelf,best};
}
function dates(day){
  const wrap=el('details','','daily-week');
  wrap.append(el('summary','これからの1週間 ・ 日本時間'));
  const days=el('ol');
  for(let i=1;i<=7;i++){
    const next=challenge(Date.parse(day)+86400000*i);
    const item=el('li');
    const date=new Date(next.day);
    item.append(el('small',(date.getUTCMonth()+1)+'月'+date.getUTCDate()+'日（'+'日月火水木金土'[date.getUTCDay()]+'）'),
      el('span',shortName(next.id)));
    days.append(item);
  }
  wrap.append(days);
  return wrap;
}
function quiz(target,onPractice){
  const box=el('div','','daily-quiz-host');
  const open=button('大会の一問に挑戦',async()=>{
    open.disabled=true;
    open.textContent='問題を準備中…';
    try{
      const {render}=await import('./daily-puzzle.mjs');
      if(!target.isConnected)return;
      await render(box,{onPractice});
      open.hidden=true;
      if(box.isConnected)box.scrollIntoView({block:'nearest'});
    }catch{open.textContent='問題の読み込みを再試行';}
    finally{open.disabled=false;}
  });
  open.id='dailyQuizOpen';
  target.append(open,box);
}
function save(at,score){
  const raw=localStorage.getItem(dailyKey);
  const records=addDaily(restoreDaily(raw),at,score);
  const value=raw==null?{version:1}:JSON.parse(raw);
  if(raw!==localStorage.getItem(dailyKey))throw Error('大会履歴が更新されました。');
  localStorage.setItem(dailyKey,JSON.stringify({...value,records}));
}

export function screen({target,preferences,warning,launch,again,message='',automatic,requested}){
  const {day,id,seed}=challenge();
  const event=events[id];
  if(preferences.day!==day)Object.assign(preferences,{day,training:false,envelope:'0'});
  if(requested){
    preferences.training=true;
    if(event.luck)preferences.envelope=String(practicePouch(seed));
    message=requested===day?'大会と同じ条件で練習します。':'日付が変わりました。新しい種目で練習します。';
  }else if(automatic&&automatic.day!==day){
    automatic=undefined;
    message+='　日付が変わったため、前日のオンライン受付は終了しました。';
  }
  let records;
  try{records=restoreDaily(localStorage.getItem(dailyKey));}
  catch{warning('大会履歴の読み込みに失敗しました。保存内容の保護のため練習のみ利用できます。');}
  const today=records?.find(r=>r.day===day&&r.id===id);
  const {shelf,best}=honours(records,today,id);
  const intro=el('div','','daily-intro'),copy=el('div');
  copy.append(el('span',day+' ・ 日本時間 0時更新','day-label'),el('h2',event.title),el('h3',event.mode));
  intro.append(cover(id),copy);
  const body=el('div','','daily-main');
  const left=el('section','','daily-game');
  const right=el('section','','daily-board');
  const details=el('p',event.rules,'day-instructions');
  left.append(intro);
  if(message){
    const result=el('p',message,'day-outcome');
    result.role='status';
    left.append(result);
  }
  if(today)left.append(best);
  left.append(details);
  const toggle=el('input'),practice=el('label','','tick');
  toggle.type='checkbox';toggle.id='practice';
  toggle.disabled=!records;toggle.checked=!records||preferences.training;
  practice.append(toggle,'練習する（記録・バッジなし）');
  const pocket=el('select');
  if(event.luck){
    const label=el('label','今日のポチ袋を選ぶ。中身は全員共通です。');
    ['梅','竹','松'].forEach((s,i)=>pocket.add(new Option(s,i)));
    pocket.value=preferences.envelope;
    pocket.onchange=()=>{preferences.envelope=pocket.value;};
    label.append(pocket);left.append(label);
  }
  const start=button('準備中…',null,'primary');
  start.id='startDaily';start.disabled=true;
  const hint=el('small','','day-hint');
  left.append(practice,start,hint);
  const slot=el('section');
  const enabled=records&&document.querySelector('meta[name="asobi-daily"][content="v1"]');
  if(enabled)right.append(slot);
  body.append(left,right);
  target.replaceChildren(body);
  let board,started,training,result='',submission;
  const label=()=>toggle.checked?'練習スタート':board?.label||'記録に挑戦';
  function update(busy=false){
    const earlier=left.querySelector('.day-outcome');
    if(earlier)earlier.hidden=!!board?.entered||!!requested&&!toggle.checked;
    if(busy)start.setAttribute('aria-disabled','true');
    else start.removeAttribute('aria-disabled');
    if(!start.disabled)start.textContent=busy?'通信中…':label();
    hint.textContent=toggle.checked?'練習の成績は保存・送信しません。':board?.entered?
      'エントリー中です。今回の記録を確認後、匿名の最高記録を掲載します。':
      'この端末だけに直近90大会を保存します。挑戦は何度でもできます。';
  }
  if(enabled){
    import('./daily-board.mjs').then(({mountBoard})=>{
      if(!slot.isConnected)return;
      board=mountBoard({slot,day,id,seed,practice:toggle,pocket,update,automatic,start,
        interrupt:()=>again('競技を中断しました。')});
      update(!board.ready());
    }).catch(()=>{slot.textContent='オンライン順位は利用できません。端末内で遊べます。';});
  }else{
    right.append(el('h3','今日のコツ'));
  }
  toggle.onchange=()=>{preferences.training=toggle.checked;update();};
  update();
  quiz(right,quizDay=>{
    if(challenge().day!==day||quizDay!==day)return again('',undefined,quizDay);
    if(toggle.disabled&&!toggle.checked){
      const reason=right.querySelector('#dailyNotice');
      if(reason)reason.textContent='練習に切り替えるには先にエントリーを取り消してください。';
      reason?.scrollIntoView({block:'center'});
      return;
    }
    if(event.luck){
      pocket.value=String(practicePouch(seed));
      pocket.onchange();
    }
    toggle.checked=true;
    toggle.onchange();
    start.scrollIntoView({block:'center'});start.focus({preventScroll:true});
  });
  if(Date.now()<expandedAt&&expandedAt-Date.now()<=7*86400000){
    const note=el('small','12月30日 0時から8種目に拡大。保存済みの大会履歴と参加バッジは引き継がれます。','day-expansion');
    right.append(note);
  }
  right.append(dates(day),shelf);
  launch(id,'デイリー大会',seed,start,(score,moves)=>{
    result=(training?'練習':'大会結果')+' ・ '+display(id,score);
    if(training)return;
    submission=board?.finish(score,moves);
    try{save(started,score);}catch{result+='（保存できませんでした）';}
  },()=>again(result,submission),{
    get label(){return label();},
    before(attempt,relay){
      if(board&&!board.ready())return false;
      started=Date.now();
      if(day!==challenge(started).day){
        again('日付が変わり、新しい大会になりました。');
        return false;
      }
      training=toggle.checked;
      if(!training&&sport(id))Object.assign(relay,board?.sport?.()||{});
      if(event.luck)attempt.choose(Number(pocket.value));
      return true;
    }
  });
}
