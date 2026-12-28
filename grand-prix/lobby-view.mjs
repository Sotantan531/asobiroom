import {el,button,cover} from './venue.mjs';
import {events,payouts} from './rules.mjs';
import {courseOK} from './room-protocol.mjs';
import {customize} from './room-menu.mjs';
import {catalogue,choice,optionFor,optionName,series,seated} from './lobby-games.mjs';

export const groups={series:'大会',single:'1種目',table:'ボード',match:'対戦',coop:'協力'};
export const myself=data=>data.members.find(p=>p.id===data.you);
export const named=(data,n)=>data.members.find(p=>p.slot===n)?.name||'退出';
// Scoreboards never leave the active room. Keep them collapsed unless
// somebody has explicitly opened the results while waiting.
export function roomScore(container,data,open=false){
  if(!data.hall?.totals?.length)return;
  const rows=data.hall.totals.slice().sort((a,b)=>b.points-a.points||a.slot-b.slot);
  const box=el('details','','gs-totals');
  box.dataset.net='totals';
  box.open=open;
  box.append(el('summary','この部屋の通算'));
  const list=el('ol');
  const mine=myself(data)?.slot;
  for(const row of rows){
    const item=el('li');
    const name=named(data,row.slot)+(row.slot===mine?'（あなた）':'');
    const rank=row.games?1+rows.filter(p=>p.points>row.points).length:0;
    const line=el('div');
    line.append(el('b',name),el('small',row.games+'戦 '+row.wins+'勝 ・ 協力 '+row.coops+'回'));
    item.dataset.first=rank===1;
    item.append(el('span',rank?rank+'位':'—'),line,el('strong',row.games?row.points.toLocaleString('ja-JP')+' pt':''));
    list.append(item);
  }
  box.append(list,el('small','完走した対戦を集計。大会は総合順位で1戦、チームは同じ得点です。1〜4位に'+
    payouts.join('・')+' pt。同順位は該当点を分けて四捨五入し、単独の1位を勝利とします。'+
    '協力は回数のみ。退室するとこの通算から外れます。'));
  container.append(box);
}
const leader=data=>data.host===data.you;
const note=spec=>spec.kind==='single'?events[spec.game].rules:spec.note;
const pictures=new Map();
const coverURL='/dev/refresh/next/';
function fetchPicture(key,path){
  if(!pictures.has(key))pictures.set(key,fetch(coverURL+path,{mode:'same-origin'})
    .then(res=>{if(!res.ok)throw Error();return res.json();})
    .catch(error=>{pictures.delete(key);throw error;}));
  return pictures.get(key);
}
export function portrait(spec){
  if(spec.kind==='single'){
    const node=cover(spec.game,'manual');
    node.alt='';
    return node;
  }
  const node=el('img');
  const game=spec.game||'grand-prix';
  node.alt='';
  node.width=320;node.height=180;
  node.decoding='async';
  node.hidden=true;
  async function populate(){
    const index=await fetchPicture('index','lobby/pictures.json');
    const row=index[game];
    if(!/^row-[0-9a-f]{20}\.json$/.test(row))return;
    const images=await fetchPicture(row,'hub/covers/'+row),source=images[game];
    if(!node.isConnected||!source?.startsWith('data:image/webp;base64,'))return;
    node.onload=()=>{node.hidden=false;};
    node.src=source;
  }
  populate().catch(()=>{});
  return node;
}

export function sheet(title){
  const modal=el('dialog','','gp-switch');
  const head=el('div','','gs-head');
  const name=el('h2',title),content=el('div','','gs-body');
  const dismiss=button('閉じる',()=>modal.close());
  head.append(name,dismiss);
  modal.setAttribute('aria-label',title);
  modal.append(head,content);
  modal.addEventListener('close',()=>modal.remove(),{once:true});
  return {
    modal,content,open(){
      document.body.append(modal);
      modal.showModal();
    },
    close(){if(modal.open)modal.close();else modal.remove();}
  };
}

function tableForm(spec,where,data){
  const {key,setup}=spec,current=data.hall.selection;
  const values=optionFor(key,current.key===key?current.options:undefined);
  const people=seated(data.members);
  const opts=el('div','','gs-settings');
  const controls=[];
  if(setup==='size'){
    const label=el('label','盤の大きさ');
    const size=el('select');
    for(const n of [9,13,19])size.add(new Option(n+'路盤'+(n===9?' ・ 短時間':''),n));
    size.value=values.size;
    size.onchange=()=>{values.size=+size.value;};
    size.id='gsSize';
    label.append(size);
    opts.append(label,el('small','石と地の合計で競います。白コミ6.5。'));
  }else if(setup!=='standard'){
    const label=el('label','','tick'),input=el('input');
    input.type='checkbox';input.id='gsRule';
    input.checked=values[setup];
    input.onchange=()=>{values[setup]=input.checked;};
    label.append(input,optionName(key,{[setup]:true}));
    opts.append(label,el('small','オフの場合は'+optionName(key,{[setup]:false})+'。'));
  }
  if(people.length>=2){
    const pair=el('div','','pair');
    const automatic=el('label','','tick'),auto=el('input');
    auto.type='checkbox';auto.id='gsAuto';auto.checked=true;
    auto.onchange=()=>{pair.hidden=auto.checked;};
    automatic.append(auto,'対局者を自動で交代');
    opts.append(automatic,el('small','待機中の人を優先し、同じ組は先手と後手を入れ替えます。'));
    for(const i of [0,1]){
      const label=el('label',i?'後手':'先手');
      const select=el('select');
      for(const p of people){
        const suffix=p.online?p.id===data.you?'（あなた）':'':'（離席中）';
        select.add(new Option(p.name+suffix,p.slot));
      }
      select.value=current.seats?.[i]??people[i].slot;
      label.append(select);
      pair.append(label);
      controls.push(select);
    }
    pair.hidden=true;
    opts.append(pair);
  }
  where.append(opts);
  return ()=>{
    const manual=controls.length&&!opts.querySelector('#gsAuto').checked;
    const seats=manual?controls.map(s=>+s.value):undefined;
    if(seats&&seats[0]===seats[1])throw Error('先手と後手は別の人を選んでください。');
    return {options:values,seats};
  };
}
function grandPrixForm(data,where){
  const form=el('div');
  const {previous}=data.hall,plan=previous?.course||data.course;
  const pick=customize(form,plan,previous?.luck??data.luck);
  const team=el('input');
  team.type='checkbox';team.checked=previous?.team??data.team;
  if(data.limit===4){
    const label=el('label','','tick');
    label.append(team,'チーム戦 ・ P1とP3 対 P2とP4');
    where.append(label);
  }
  where.append(form);
  return ()=>{
    const menu=pick();
    if(!courseOK(menu.course))throw Error('異なる種目を2つ以上選んでください。');
    return {...menu,team:team.checked};
  };
}

export function selector(first,send,initial){
  const view=sheet(leader(first)?'次に遊ぶゲーム':'遊びたいゲーム');
  const board=view.content;
  const {revision:rev}=first.hall;
  let data=first;
  function choose(spec){
    const {kind,key}=spec,lead=leader(data);
    const stage=el('div','','gs-choice');
    const title=el('div');
    title.append(el('small',groups[kind]),el('h3',spec.title),el('p',note(spec)));
    stage.append(portrait(spec),title);
    const back=button('‹ 一覧に戻る',()=>browse(kind),'subtle');
    board.replaceChildren(back,stage);
    let selected=()=>({});
    if(lead&&kind==='table')selected=tableForm(spec,board,data);
    if(lead&&kind===series)selected=grandPrixForm(data,board);
    if(kind==='table'){
      board.append(el('small','2人の対局を同室で観戦できます。ここで段級位やレートは変動しません。'));
    }else if(kind!=='single'&&kind!==series){
      board.append(el('small','開始後は全員の読み込みが揃うとプレイ開始。通信が切れたら90秒以内に同じタブで復帰してください。'));
    }
    const error=el('p','','gs-error');
    error.setAttribute('role','alert');
    board.append(error);
    if(!myself(data).watch){
      const confirm=button(lead?'このゲームに決定':data.nomination===key?'提案を取り消す':'みんなに提案する',()=>{
        let config;
        try{config=selected();}catch(e){error.textContent=e.message;return;}
        if(send({type:lead?'select':'nominate',key,rev,...config}))view.close();
        else error.textContent='再接続したらもう一度お試しください。';
      },'primary');
      confirm.id='gsConfirm';
      board.append(confirm,el('small',lead?'決定後は各自、もう一度準備完了を押してください。':'提案は1人1つ。最後にホストが決めます。'));
    }else board.append(el('small','観戦中です。ゲームはホストが選びます。'));
    board.scrollTop=0;
    back.focus({preventScroll:true});
  }
  function counts(){
    for(const b of board.querySelectorAll('[data-offer]')){
      const n=data.hall.nominations[b.dataset.offer]||0;
      b.querySelector('.gs-count').textContent=n?n+'票':'';
    }
    for(const group of board.querySelectorAll('[data-category]')){
      const picked=catalogue.some(q=>q.kind===group.dataset.category&&data.hall.nominations[q.key]>0);
      group.dataset.voted=picked;
    }
  }
  function browse(chosen){
    const bar=el('div','','gs-tabs');
    const rail=el('div','','gs-rail');
    for(const [kind,label] of Object.entries(groups)){
      const action=button(label,()=>browse(kind));
      action.dataset.category=kind;
      action.setAttribute('aria-pressed',kind===chosen);
      bar.append(action);
    }
    for(const spec of catalogue.filter(q=>q.kind===chosen)){
      const tile=button('',()=>choose(spec),'gs-tile');
      tile.dataset.offer=spec.key;
      const title=el('span');
      title.append(el('b',spec.title),el('small',spec.note));
      tile.append(portrait(spec),title,el('strong','','gs-count'));
      if(spec.key===data.hall.selection.key)tile.setAttribute('aria-current','true');
      rail.append(tile);
    }
    const intro=chosen==='table'?'2人ずつ交代。他のメンバーは盤面を観戦できます。':
      chosen===series?'2・3・5種目からコースを選び、合計ポイントで競います。':
      chosen==='coop'?'一手ずつ交代しながら全員でひとつの記録を目指そう。':
      chosen==='match'?'いっせいにスタート。同じ問題で競います。':'一人ずつ順番にプレイ。同点なら早撃ちで決着。';
    board.replaceChildren(bar,el('p',intro),rail);
    counts();
    board.scrollTop=0;
    bar.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  const active=choice(data.hall.selection.key);
  if(initial)choose(initial);
  else browse(active.kind===series?'single':active.kind);
  view.open();
  const roster=m=>m.members.filter(p=>!p.watch).map(p=>p.slot+'/'+p.name).join(';');
  return {...view,update(next){
    if(!next.hall||rev!==next.hall.revision||next.host!==first.host||roster(first)!==roster(next)){
      view.close();
      return;
    }
    data=next;
    counts();
  }};
}

function title(row){
  if(row.kind===series)return row.games.length+'種目の大会';
  return catalogue.find(q=>q.game===row.games[0])?.title||'記録';
}
export function resultText(kind,game,row,complete){
  if(!complete)return '途中終了';
  if(kind==='table')return row.score===3?'勝ち':row.score===1?'引き分け':'負け';
  if(kind==='coop')return '協力 '+row.score.toLocaleString('ja')+' 点';
  const total=kind==='single'?events[game]?.format(row.score):
    row.score.toLocaleString('ja')+(kind===series?' pt':' 点');
  return row.rank+'位 ・ '+total;
}
export function historyPanel(book){
  const view=sheet('この端末の対戦履歴');
  const rows=book.past(),box=view.content;
  box.append(el('small','自分が参加した試合の結果を最大60件、このブラウザだけに保存します。観戦や部屋番号は記録しません。'));
  if(!book.available)box.append(el('p','保存した履歴を確認できません。既存の記録を保護しています。'));
  else if(!rows.length)box.append(el('p','まだ記録がありません。対戦や協力を終えるとここに並びます。'));
  const date=new Intl.DateTimeFormat('ja',{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
  for(const row of rows){
    const entry=el('div','','gs-history');
    const label=el('div');
    label.append(el('small',date.format(row.at)+' ・ '+row.count+'人'+(row.team?' ・ チーム戦':'')),el('b',title(row)));
    entry.append(label,el('strong',resultText(row.kind,row.games[0],row,row.complete)));
    if(row.kind===series){
      entry.append(el('small',row.games.map(id=>choice(id)?.title).join(' → ')));
    }
    box.append(entry);
  }
  view.open();
  return view;
}
