import {panel,button,el,invite as shareInvite} from '../core/sheet.js';
import {names,player,phrase,entry,ruleNote,rankDetails,variant,className} from './common.js';
import {recall} from './keys.js';
import {stone} from './icons.js';
import {actionUnit} from '../table-core/records.js';

const labels={
  home:'対局室',create:'部屋を作る',join:'部屋に入る',resume:'席に戻る',
  lobby:'対局室',setup:'次の対局を設定',transfer:'次の作品へ',host:'ホストを交代',
  invite:'対戦に招待',watch:'観戦に招待',chat:'スタンプを送る',
  resign:'投了しますか？',leave:'退室しますか？',close:'部屋を解散しますか？',lost:'接続を確認'
};
const issues={
  network:'接続できませんでした。通信とDEVのログイン状態を確認してください。',
  bad:'入力した番号と設定を確認してください。',missing:'部屋番号と合言葉を確認してください。終了した部屋には入れません。',
  locked:'合言葉の照合を一時停止しました。30秒後にお試しください。',spectators:'この部屋では観戦できません。',
  expired:'席の保持時間が過ぎました。部屋番号を入力してもう一度参加してください。',
  forbidden:'DEV版にログインしてからお試しください。',ticket:'入室の有効時間が過ぎました。',
  busy:'混み合っています。少し待ってからお試しください。',full:'満席です。空くまでお待ちください。',
  duplicateRank:'この端末のレートは同室で使用中です。レートを外して参加してください。',
  duplicate:'すでにこの部屋に参加中です。',storage:'レート用の識別子を保存できません。保存設定をご確認ください。',
  turn:'相手の手番です。',illegal:'その手は指せません。',away:'対局相手の接続を待っています。',
  stale:'局面が変わりました。盤面を合わせます。',ready:'両方の席の準備完了を待っています。',
  slow:'少し待ってからお試しください。',active:'対局終了後にお試しください。',
  seat:'対局者のみが選べます。',host:'この操作はホストが行います。',
  ended:'部屋が終了しました。',moved:'別の画面でこの席に戻りました。',sync:'盤面の同期に失敗しました。「同期」をお試しください。',
  wrongGame:'別の作品で対局中です。'
};
const outcomes={finish:'決着',resign:'投了',left:'退室',offline:'接続切れ',
  abandoned:'両者接続切れ・無効局',limit:'手数上限・無効局',clock:'時間切れ',draw:'合意の引き分け'};
const impact={short:'開始直後の終局・無効局はレート対象外',pending:'レートを計算中',
  unavailable:'今回はレートを反映できませんでした。',expired:'レートの集計期限外',daily:'この相手との本日の集計は終了しました。'};
const option=(parent,text,on=false)=>{
  const label=el('label',text,parent,'option'),input=el('input',null,null);
  input.type='checkbox';input.checked=on;label.prepend(input);return input;
};
function menu(parent,text,items,value){
  const lab=el('label',text,parent);
  const select=el('select',null,lab);
  for(const [k,v] of items)select.add(new Option(v,String(k)));
  select.value=String(value);return select;
}
function digits(parent,text,n,secret=false,fallback=''){
  const lab=el('label',text,parent),input=el('input',null,lab);
  input.inputMode='numeric';input.type=secret?'password':'text';input.maxLength=n;
  input.autocomplete='off';input.value=fallback;
  input.addEventListener('input',()=>{
    input.value=input.value.normalize('NFKC').replace(/[^0-9]/g,'').slice(0,n);
  });
  return input;
}
function prefs(parent,game,original={}){
  const values=variant(game,original);
  if(game==='go'){
    const n=menu(parent,'盤の大きさ',[9,13,19].map(i=>[i,i+'路']),values.size);
    return ()=>({size:+n.value});
  }
  if(game==='shogi'){
    const timed=option(parent,'持ち時間3分と秒読み30秒',values.timed);
    el('small','オンラインではメニューや切断中も時計が進みます。',parent);
    return ()=>({timed:timed.checked});
  }
  if(['gomoku','backgammon'].includes(game)){
    const restricted=option(parent,game==='gomoku'?'黒の三三・四四・長連を禁じる':'両目の使用と大きい目の優先を適用',values.restricted);
    return ()=>({restricted:restricted.checked});
  }
  return ()=>({});
}
function rating(parent){
  const box=option(parent,'匿名レートに参加する');
  const about=el('details',null,parent);
  el('summary','レートの仕組みと保存について',about);
  el('small',rankDetails,about);
  el('small','両者が参加した場合だけ集計。初期値1200で、対戦相手のレートと勝敗から更新します。5局で段級位が付きます。',about);
  el('small','同じ相手は日本時間で1日3局まで。3手未満、囲碁で着手3回未満、両者切断や手数上限による無効局は除外します。端末を変えると別の記録になります。',about);
  return box;
}
function target(game,code,watch){
  return new URL(entry(game),location.origin).href+'#table='+code+(watch?'.watch':'');
}
function joinLink(node,game,code,watch,label){
  const a=el('a',label,node,'primary wide');
  a.href=target(game,code,watch);
  return a;
}
function who(m){
  const age=m.rating;
  return age?(age.games?age.value+'・'+className(age.value,age.games):'1200・未対局'):'レートなし';
}

export function lobby({game,context,wire,send,invite}){
  let sheet=null,screen=null,focus=null,loadButton=null,notice=null,hintTimer=null,connect=null;
  function flash(text,icon){
    clearTimeout(hintTimer);
    notice?.remove();
    notice=el('div',null,document.body);
    const shadow=notice.attachShadow({mode:'open'});
    const note=el('div',text,shadow);
    note.setAttribute('role','status');
    note.style.cssText='position:fixed;z-index:2147483000;top:max(64px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);font:700 14px/1.45 system-ui;color:#173a3b;background:#fff9e3;border:1px solid #b39d62;box-shadow:0 6px 20px #0c1b2850;padding:8px 15px;min-width:min(130px,65vw);width:max-content;max-width:72vw;border-radius:16px;pointer-events:none;display:flex;align-items:center;gap:8px';
    if(Number.isInteger(icon)){
      stone(note,icon);
      note.firstChild.style.cssText='width:38px;height:38px;flex:none';
    }
    hintTimer=setTimeout(()=>{notice?.remove();notice=null;},icon==null?3800:2200);
  }
  function note(text){
    if(sheet)sheet.log.textContent=text;
    else flash(text);
  }
  function stamp(from,id){
    const label=player(from)+'　'+phrase[id];
    if(sheet)note(label);else flash(label,id);
  }
  function error(id,other){
    if(loadButton){loadButton.disabled=false;loadButton.textContent=connect;}
    if(sheet&&screen==='join'&&id==='expired'&&focus?.code){
      invite={code:focus.code,watch:!!focus.watch};
      open('join');
    }
    const why=issues[id]||issues.bad;
    if(id==='wrongGame'&&names[other]&&sheet&&focus){
      sheet.log.replaceChildren(document.createTextNode(why));
      joinLink(sheet.log,other,focus.code,focus.watch,names[other]+'へ移動');
    }else note(why);
  }
  function dismiss(){
    if(!sheet)return;
    const {dlg}=sheet;
    sheet=null;screen=null;loadButton=null;
    if(dlg.isConnected&&!dlg.open)dlg.showModal();
    dlg.close();
  }
  function blockClose(){
    const c=context();
    return !!(c&&(!c.match||!c.attached||!wire.online))||wire.busy;
  }
  function back(){
    if(!context()){
      if(wire.busy)wire.cancel();
      open('home');
    }else open('lobby');
  }
  function open(view='lobby'){
    const c=context();
    if(view==='lobby'&&!c)view=invite?'join':'home';
    if(view==='lobby'&&c&&!c.attached)view='transfer';
    if(!sheet){
      const item=sheet=panel('対局室');
      item.dlg.classList.add('table-room');
      item.dlg.setAttribute('data-game',game);
      const style=el('link',null,item.dlg.getRootNode());
      style.rel='stylesheet';style.href=new URL('./room.css',import.meta.url);
      item.dlg.addEventListener('close',()=>{if(sheet===item)sheet=null;});
      item.dlg.addEventListener('cancel',e=>{
        if(blockClose()||!['lobby','home'].includes(screen)){
          e.preventDefault();item.close.click();
        }
      });
    }
    const {dlg,body,log,close}=sheet;
    screen=view;
    dlg.dataset.page=view;
    dlg.querySelector('h2').textContent=labels[view];
    dlg.querySelector('header small').textContent=names[game]+'  /  ONLINE';
    const sub=!['home','lobby','transfer'].includes(view);
    close.textContent=sub?'戻る':blockClose()?'退室':'閉じる';
    close.onclick=sub?back:blockClose()?()=>open('leave'):dismiss;
    log.textContent='';body.replaceChildren();loadButton=null;
    if(view==='home')home(body);
    else if(view==='create'||view==='join')form(body,view);
    else if(view==='lobby')overview(body,c);
    else if(view==='invite'||view==='watch')showInvite(body,c,view==='watch');
    else if(view==='chat')showStamps(body);
    else if(view==='setup')setup(body,c);
    else if(view==='host')host(body,c);
    else if(view==='transfer')transfer(body,c);
    else confirm(body,c,view);
    dlg.scrollTop=0;
  }

  function home(body){
    el('p','友達と2人で対局。次の作品へ移っても、同じメンバーで対局を続けられます。',body);
    button(body,'新しい部屋を作る',()=>open('create'),'primary wide').id='tableCreate';
    button(body,'部屋番号で参加・観戦',()=>{invite=null;open('join');},'wide').id='tableJoin';
    el('small','番号や招待リンクを知っているDEV参加者だけが入れます。合言葉を設定するとより安心です。',body,'guide');
  }
  function form(body,view){
    const create=view==='create';
    let watch,code,capacity,watchers,read=()=>({});
    if(create){
      capacity=menu(body,'対局メンバーの定員',[2,3,4,5,6].map(i=>[i,i+'人'+(i>2?'・交代制':'')]),2);
      watchers=option(body,'観戦者を受け入れる（最大6人）');
      read=prefs(body,game);
    }else{
      code=digits(body,'6桁の部屋番号',6,false,invite?.code||'');
      code.id='tableCode';
      watch=option(body,'観戦のみで入る',invite?.watch===true);
    }
    const pin=digits(body,create?'合言葉（任意・数字4〜8桁）':'合言葉（設定されている場合）',8,true);
    pin.id='tablePin';
    const area=el('div',null,body);
    const rank=rating(area);
    rank.id='tableRank';
    const desc=el('small',null,body);
    function go(){
      if(!create&&!/^\d{6}$/.test(code.value)){note('部屋番号は数字6桁です。');code.focus();return;}
      if(pin.value&&!/^\d{4,8}$/.test(pin.value)){note('合言葉は数字4〜8桁です。');pin.focus();return;}
      const old=code&&recall(code.value);
      focus={code:code?.value,watch:watch?.checked};
      wire.connect({
        action:create?'create':old?'resume':watch.checked?'watch':'join',
        code:code?.value,pin:pin.value,watchers:watchers?.checked,ranked:!area.hidden&&rank.checked,
        capacity:capacity?+capacity.value:undefined,options:read()
      });
    }
    loadButton=button(body,'',go,'primary wide');
    loadButton.id='tableConnect';
    function label(){
      const old=code&&recall(code.value);
      if(old){watch.checked=old.watch;pin.value='';}
      if(watch)watch.disabled=!!old;
      area.hidden=!!watch?.checked;
      pin.parentElement.hidden=!!old;
      desc.textContent=old?'このタブで参加した席に戻ります。対局中のレート設定は変更されません。':
        create?'合言葉は招待URLに含まれません。別の方法で共有してください。':'';
      loadButton.textContent=connect=create?'部屋を作る':old?'席に戻る':watch.checked?'観戦を始める':'部屋に入る';
    }
    if(code){code.oninput=label;watch.onchange=label;}
    label();
    el('small','対局室は30分間操作がないと終了します。切断から90秒以内は同じタブで席に戻れます。',body,'guide');
  }

  function overview(body,c){
    const {room:r,self,match:m,seat,me,active}=c;
    invite=null;
    const owner=r.host===self;
    const row=el('div',null,body,'sub');
    const plate=el('div',null,row);
    el('small',(r.locked?'合言葉あり':'合言葉なし')+' ・ '+(r.watchers?'観戦可':'観戦なし'),plate);
    el('strong',r.code,plate,'code').id='tableNumber';
    el('span',player(self)+(me.watch?' 観戦':owner?' ホスト':' 自分'),row,'badge');
    if(!wire.online){
      el('p',wire.busy?'再接続しています…':'接続が切れました。90秒以内は現在の席に戻れます。',body,'away');
      const tryAgain=button(body,'再接続',()=>wire.resume(),'primary wide');
      tryAgain.disabled=wire.busy;
      button(body,'この画面を離れる',()=>wire.clear('left',false),'wide');
      return;
    }
    if(!wire.persisted)el('p','このタブの席を保存できません。ページを閉じたり作品を移動したりすると復帰できません。',body,'away');
    const options=active?m.options:r.options;
    if(m){
      const result=el('div',null,body,'room-result');
      const outcome=active?player(m.seats[m.turn-1])+' の手番':
        (m.win?player(m.seats[m.win-1])+' の勝ち':m.reason==='limit'||m.reason==='abandoned'?'無効局':'引き分け');
      el('small','第'+m.round+'局　'+m.index+actionUnit(r.game)+'・'+(m.rated?'レート対戦':'フリー対戦'),result);
      el('strong',outcome,result);
      if(!active){
        el('small',outcomes[m.reason]||'終局',result);
        if(m.rating?.status==='ok'){
          for(const [i,id] of m.seats.entries()){
            const delta=m.rating.after[i]-m.rating.before[i];
            el('small',player(id)+'　'+m.rating.before[i]+' → '+m.rating.after[i]+'（'+(delta>=0?'+':'')+delta+'）',result);
          }
        }else if(m.rating)el('small',impact[m.rating.status],result);
      }
      if(active&&m.offer===3-seat&&seat){
        el('p','相手が引き分けを提案しています。',result);
        const row=el('div',null,result,'two');
        button(row,'同意する',()=>send('draw'),'primary');
        button(row,'断る',()=>send('decline'));
      }
    }
    const plan=active?m.seats:r.plan;
    const byId=id=>r.members.find(v=>v.id===id);
    const seats=plan.map(byId);
    const rated=active?m.rated:seats.length===2&&seats.every(p=>p?.ranked);
    const list=el('ol',null,body,'compact');
    const group=[...seats,...r.members.filter(p=>!p.watch&&!plan.includes(p.id))].filter(Boolean);
    for(const p of group){
      const place=plan.indexOf(p.id),mine=p.id===self;
      const line=el('li',null,list,mine?'me':'');
      const pos=el('div',null,line);
      el('strong',player(p.id),pos);
      el('small',place===0?'先手':place===1?'後手':'控え',pos);
      const label=el('div',null,line);
      const status=p.away!==null?'接続切れ':!p.here?'移動待ち':place<0?'観戦中':active?'対局中':p.ready?'準備完了':'準備中';
      el('b',status+(mine?'・自分':'')+(p.id===r.host?'・主催':''),label);
      el('small',who(p),label);
      const total=el('div',null,line,'right');
      el('strong',p.points+' pt',total);
      el('small',p.games+'局 '+p.wins+'勝',total);
    }
    const watchers=r.members.filter(p=>p.watch).length;
    el('small',group.length+' / '+r.capacity+'人'+(watchers?'　観戦 '+watchers+'人':'')+'　勝ち3 pt・引き分け1 pt',body);
    el('p',(!active&&m?'次の対局　':'')+ruleNote(game,options),body);
    if(active){
      button(body,seat?'盤面に戻る':'観戦に戻る',dismiss,'primary wide');
      if(seat){
        const actions=el('div',null,body,'two');
        const propose=button(actions,m.offer===seat?'引き分け提案中':'引き分けを提案',()=>send('draw'));
        propose.disabled=!!m.offer;
        button(actions,'投了',()=>open('resign'),'danger');
      }
    }else{
      if(!me.watch&&r.plan.includes(self)){
        el('small',rated?'両者のレートが変動します。':me.ranked?'両者の同意がないためレートは変動しません。':'この対局はレート対象外です。',body);
        const ready=button(body,me.ready?'準備を取り消す':seats.length<2?'参加を待っています':'準備完了',
          ()=>send('ready',{value:!me.ready}),me.ready?'wide':'primary wide');
        ready.id='tableReady';
        ready.disabled=seats.length!==2||m?.rating?.status==='pending';
      }else el('small','対局の開始を待っています。',body);
      if(owner){
        const start=button(body,m?'次の対局を始める':'対局開始',()=>send('start'),'primary wide');
        start.id='tableBegin';
        start.disabled=seats.length!==2||!seats.every(p=>p?.here&&p.ready&&p.away===null)||m?.rating?.status==='pending';
      }
    }
    if(!me.watch){
      const tools=el('div',null,body,'tools');
      button(tools,'招待・QR',()=>open('invite')).id='tableInvite';
      button(tools,'スタンプ',()=>open('chat'));
      if(owner&&!active)button(tools,'作品・席',()=>open('setup')).id='tableSetup';
      if(r.watchers)button(tools,'観戦招待',()=>open('watch'));
      if(owner&&group.length>1)button(tools,'主催交代',()=>open('host'));
      button(tools,'同期',()=>send('sync'));
    }
    const footer=el('div',null,body,'row');
    if(owner&&!active)button(footer,'解散する',()=>open('close'),'danger');
    button(footer,'退室する',()=>open('leave'));
    el('small','操作がないと30分で部屋が終了します。切断中も持ち時間は進み、90秒で席を離れます。',body,'guide');
  }

  function showStamps(body){
    const grid=el('div',null,body,'stamp-row');
    for(const [i,label] of phrase.entries()){
      const b=button(grid,label,()=>{if(send('chat',{id:i}))back();});
      stone(b,i);
    }
    el('small','次のスタンプは3秒後に送れます。',body);
  }
  async function showInvite(body,c,watch){
    const url=target(game,c.room.code,watch);
    if(c.room.locked)el('p','合言葉はこのリンクに含まれません。別の方法で伝えてください。',body);
    const canvas=el('canvas',null,body);
    canvas.width=canvas.height=196;
    canvas.setAttribute('aria-label','招待URLのQRコード');
    shareInvite(body,sheet.log,url,names[game]+'の'+(watch?'観戦':'対戦')+'に招待');
    el('small','このリンクを開くにはDEVログインが必要です。',body);
    try{
      const {paintQR}=await import('../core/qr.js');
      paintQR(canvas.getContext('2d'),url,0,0,4);
    }catch{canvas.hidden=true;}
  }
  function setup(body,c){
    const r=c.room,players=r.members.filter(m=>!m.watch).map(m=>[m.id,player(m.id)+(m.id===c.self?' 自分':'')]);
    const id=menu(body,'作品',Object.entries(names),game);
    id.id='tableGame';
    const sides=el('div',null,body,'two');
    const inputs=r.plan.map((n,i)=>menu(sides,i?'後手':'先手',players,n));
    const fields=el('div',null,body);
    let read;
    function change(){
      fields.replaceChildren();
      read=prefs(fields,id.value,id.value===game?r.options:{});
    }
    id.onchange=change;change();
    el('small','作品や席を変えると準備が解除されます。3人以上は控えから自動で交代します。',body);
    button(body,'全員に知らせる',()=>{
      const seats=inputs.map(n=>+n.value);
      if(new Set(seats).size!==seats.length){note('先手と後手は別の人を選択してください。');return;}
      if(send('setup',{game:id.value,seats,options:read()}))back();
    },'primary wide');
  }
  function host(body,c){
    el('p','接続中のメンバーから新しいホストを選びます。',body);
    for(const m of c.room.members)if(!m.watch&&m.id!==c.self&&m.away===null&&m.here){
      button(body,player(m.id)+'に交代',()=>{if(send('host',{to:m.id}))back();},'wide');
    }
  }
  function transfer(body,c){
    const id=c.room.game;
    if(!wire.persisted)el('p','席を保存できないため、移動後は新しい席で参加する必要があります。',body,'away');
    el('p','同じ部屋番号・メンバーで次の作品に移ります。移動後に「席に戻る」を押してください。',body);
    el('strong',names[id],body,'score');
    el('p',ruleNote(id,c.room.options),body);
    const link=joinLink(body,id,c.room.code,c.me.watch,names[id]+'へ移動');
    if(link.href===location.href)link.onclick=e=>{e.preventDefault();location.reload();};
    el('small','席は切断後90秒間保持されます。',body);
  }
  function confirm(body,c,view){
    const active=c.active&&c.seat;
    const text=view==='close'?'全員が退室し、対局室の記録を消去します。':
      view==='resign'||active?'相手の勝利になります。':
      c.room.host===c.self?'ほかのメンバーがいれば主催を引き継ぎます。':'この席と部屋での得点を手放します。';
    el('p',text,body);
    const actions=el('div',null,body,'two');
    button(actions,'キャンセル',back);
    button(actions,view==='close'?'解散する':view==='resign'?'投了する':'退室する',()=>{
      if(!wire.online){wire.clear('left',false);return;}
      if(send(view)&&view==='resign')back();
    },'danger');
  }
  function refresh(){
    if(!sheet)return;
    const c=context();
    if(!c&&loadButton){
      loadButton.disabled=wire.busy;
      loadButton.textContent=wire.busy?'接続中…':connect;
      return;
    }
    if(!c)return;
    if(!wire.online||c.room.game!==game||!c.attached){open('lobby');return;}
    const stale=screen==='resign'&&!c.active||screen==='setup'&&c.active;
    if(screen==='lobby'||stale){
      const old=sheet.dlg.scrollTop;
      open('lobby');
      sheet.dlg.scrollTop=old;
    }
  }
  return {open,refresh,note,error,stamp,dismiss};
}
