// The same-origin DEV launcher runs only after successful profile sync.
const games={darts:'ダーツ',billiards:'ビリヤード',kyudo:'弓道'};
const stamps=['よろしく！','もう一回！','ナイス！','ありがとう！','おつかれ！','ちょっと待って！'];
// Draw the six original seals locally from fixed line art. No user text,
// markup or asset URLs can be embedded in a sticker.
const marks=[
  'M7 16V7a1.5 1.5 0 013 0v5-8a1.5 1.5 0 013 0v8-6a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v7a7 7 0 01-13 3l-3-6q1-2 4 1',
  'M19 8a8 8 0 10.5 7M19 3v5h-5M12 8v8m-2-6 2-2',
  'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
  'M12 21 4 13C-2 5 7 1 12 7c5-6 14-2 8 6zM8 8q-2 0-2 2',
  'M4 10h13v5a6 6 0 01-6 6h-1a6 6 0 01-6-6zM17 11h2a3 3 0 010 6h-2M8 7Q5 6 8 3M13 7Q10 6 13 3',
  'M12 3a9 9 0 110 18 9 9 0 010-18zM12 7v5l4 2',
];
function sticker(index){
  const frame=el('span',stamps[index],'friend-stamp');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',marks[index]);
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.append(path);
  frame.prepend(svg);
  return frame;
}
const preferences={
  requests:'コードからの申請を受け付ける',
  invites:'フレンドの対戦招待とスタンプを受け取る',
  activity:'フレンドにこの一覧の利用状況を表示する（2分間）',
  scores:'ボウリングの公開自己ベストをフレンドと比較する',
};
const statuses={incoming:'届いた申請',accepted:'フレンド',outgoing:'申請中',blocked:'ブロック中'};
function el(tag,text,cls){
  const item=document.createElement(tag);
  if(text!==undefined)item.textContent=text;
  if(cls)item.className=cls;
  return item;
}
function button(text,action){
  const btn=el('button',text);
  btn.type='button';
  btn.addEventListener('click',action);
  return btn;
}
function section(label){
  const item=el('details');
  item.append(el('summary',label));
  return item;
}
function row(...items){
  const line=el('div',undefined,'friend-row');
  line.append(...items);
  return line;
}
function picker(label,items){
  const menu=el('select');
  menu.setAttribute('aria-label',label);
  for(const [value,name] of Object.entries(items))menu.add(new Option(name,value));
  return menu;
}
function input(label,count){
  const field=el('input');
  field.type='text';
  field.autocomplete='off';
  field.autocapitalize='characters';
  field.maxLength=count;
  field.spellcheck=false;
  field.placeholder=label;
  field.setAttribute('aria-label',label);
  return field;
}
const normalize=s=>s.normalize('NFKC').replace(/[\s-]/g,'').toUpperCase();
const note=text=>el('p',text,'arcade-small');
const byTime=n=>new Date(n).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});

export function mountFriends(player,profile,publicAvatar,invite){
  const root=section('フレンド');
  root.id='arcadeFriends';
  root.className='journey-panel';
  const status=note('');
  status.setAttribute('role','status');
  const body=el('div');
  root.append(status,body);
  let identity,controller,style,timer,activity=false;
  const stillMe=()=>player.confirmedName() && identity?.sessionToken===player.credentials().sessionToken && identity?.playerId===player.credentials().playerId;
  const say=message=>{status.textContent=message;};
  function forget(){
    controller?.abort();
    controller=identity=null;
    clearTimeout(timer);
    root.remove();
    root.open=false;
    body.replaceChildren();
    say('');
  }
  function open(){
    if(identity && !stillMe()){forget();invite=null;}
    if(identity || !player.confirmedName() || location.hash!=='#arcadeProfile')return;
    identity=player.credentials();
    void send('state');
  }
  async function send(action,args={}){
    if(controller || !stillMe())return;
    const token=controller=new AbortController();
    const timeout=setTimeout(()=>token.abort(),8000);
    body.inert=true;
    say('確認中…');
    try {
      const r=await fetch('/api/friends',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...identity,action,...args}),cache:'no-store',credentials:'omit',
        mode:'same-origin',redirect:'error',referrerPolicy:'same-origin',signal:token.signal});
      if(token!==controller || !stillMe())return;
      if(r.status===401||r.status===404){forget();return;}
      if(!r.ok)throw Error(String(r.status));
      const data=await r.json();
      if(token!==controller || !stillMe())return;
      if(data?.version!==1 || typeof data.enabled!=='boolean')throw Error();
      if(action==='request')invite=null;
      draw(data);
      if(!root.isConnected){
        if(!style){
          style=el('link');
          style.rel='stylesheet';
          style.href=new URL('home-friends.css',import.meta.url).href;
          document.head.append(style);
        }
        profile.querySelector('.arcade-game-history').before(root);
        if(invite){root.open=true;root.scrollIntoView({block:'start'});}
      }
      say(['state','refresh'].includes(action)?'最終更新 '+byTime(Date.now()):'反映しました');
    } catch(error) {
      if(token!==controller)return;
      if(!root.isConnected){forget();return;}
      say(error.message==='429'?'10秒ほど待ってからもう一度送ってください。':
        error.message==='409'?'この操作は利用できません。コードや受信設定を確認し、一覧を更新してください。':
        '確認できませんでした。通信状況を確認してから一覧を更新してください。');
    } finally {
      clearTimeout(timeout);
      if(token===controller){controller=null;body.inert=false;}
    }
  }
  function copy(label,value){
    const btn=button(label,async()=>{
      try{await navigator.clipboard.writeText(value);say('コピーしました');}
      catch{const field=input(label,value.length);field.readOnly=true;field.value=value;btn.replaceWith(field);field.select();say('選択した文字をコピーしてください。');}
    });
    return btn;
  }
  function settings(data){
    const card=section('受信と公開設定');
    const checks={};
    for(const [key,text] of Object.entries(preferences)){
      const label=el('label');
      const check=checks[key]=el('input');
      check.type='checkbox';
      check.checked=data[key];
      label.append(check,text);
      card.append(label);
    }
    card.append(button('設定を保存',()=>send('settings',Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,v.checked])))));
    return card;
  }
  function sharing(code){
    const card=section('自分のコード・招待URL');
    const url=location.origin+'/#friend='+code;
    const canvas=el('canvas');
    canvas.hidden=true;
    canvas.width=canvas.height=164;
    canvas.setAttribute('aria-label','フレンド招待用QRコード');
    const qr=button('QRコード',async()=>{
      try{
        const {paintQR}=await import('./grand-prix/qr.mjs');
        paintQR(canvas.getContext('2d'),url,0,0,4);
        canvas.hidden=!canvas.hidden;
      }catch{say('QRコードを表示できません。招待URLをご利用ください。');}
    });
    card.append(note('知り合いだけに送ってください。再発行すると以前のコードと招待URLは無効になります。'),
      el('code',code),row(copy('コードをコピー',code),copy('招待URLをコピー',url),qr,
      button('再発行',()=>{if(confirm('今のコードと招待URLを無効にしますか？'))send('rotate');})),canvas);
    return card;
  }
  function timed(item,time){
    item.dataset.expires=time;
    return item;
  }
  function expire(){
    clearTimeout(timer);
    let next=Infinity;
    for(const item of body.querySelectorAll('[data-expires]')){
      const delay=Number(item.dataset.expires)-Date.now();
      if(delay<=0)item.remove();
      else next=Math.min(next,delay);
    }
    if(Number.isFinite(next))timer=setTimeout(expire,next+10);
  }
  function person(p){
    const card=el('div',undefined,'friend-card');
    const name=player.publicName(p.name);
    const top=row(el('strong',name));
    if(p.avatar)top.prepend(publicAvatar('arcade-rank-avatar',p.avatar));
    if(p.recentUntil)top.append(timed(el('small','2分以内に一覧を利用'),p.recentUntil));
    card.append(top);
    const act=(label,action,warn)=>button(label,()=>{
      if(!warn || confirm(name+' を'+label+'しますか？'))send(action,{ref:p.ref});
    });
    const actions=row();
    if(p.status==='incoming')actions.append(act('承認','approve'),act('拒否','reject',true));
    if(p.status==='outgoing')actions.append(act('申請取消','remove',true));
    if(p.status==='blocked')actions.append(act('ブロック解除','unblock',true));
    if(p.status==='accepted'){
      actions.append(act('フレンド解除','remove',true));
      if(p.stamp && stamps[p.stamp.index])card.append(timed(sticker(p.stamp.index),p.stamp.expires));
      const message=p.invite;
      if(message && Object.hasOwn(games,message.game)){
        const link=el('a',games[message.game]+'を開く');
        link.href=player.GAMES[message.game].href;
        link.target='_blank';
        link.rel='noopener noreferrer';
        card.append(timed(row(el('code',message.room),copy('番号をコピー',message.room),link,note('オンライン対戦で番号を入力 · 招待は'+byTime(message.expires)+'まで')),message.expires));
      }
      if(p.canInvite){
        const form=section('対戦に招待・スタンプ');
        const game=picker('作品',games),room=input('ルーム番号8文字',8);
        const stamp=picker('スタンプ',stamps);
        let sample=sticker(0);
        stamp.addEventListener('change',()=>{
          const next=sticker(Number(stamp.value));
          sample.replaceWith(next);
          sample=next;
        });
        form.append(note('別タブで作成したルームの番号を送ってください。招待は10分、スタンプは3分で消えます。'),
          row(game,room,button('招待を送る',()=>{
            const code=normalize(room.value);
            if(!(game.value==='kyudo'?/^[A-HJ-NP-Z2-9]{8}$/:/^[0-9A-F]{8}$/).test(code))return say('作品に合ったルーム番号を8文字で入力してください。');
            send('invite',{ref:p.ref,game:game.value,room:code});
          })),row(sample,stamp,button('スタンプを送る',()=>send('stamp',{ref:p.ref,stamp:Number(stamp.value)}))));
        card.append(form);
      }
    }
    if(p.status!=='blocked')actions.append(act('ブロック','block',true));
    card.append(actions);
    return card;
  }
  function draw(data){
    activity=!!data.settings?.activity;
    body.replaceChildren(button('一覧を更新',()=>send('refresh')));
    if(!data.enabled){
      body.append(note('利用を始めるとコードから申請を受け付け、申請相手とニックネーム・アイコン・フレームを共有します。招待受信、利用状況とスコアの共有はオフです。'),
        button('利用を始める',()=>send('create')));
      return;
    }
    const field=input('フレンドコード20文字',24);
    field.value=invite||'';
    body.append(settings(data.settings),sharing(data.code),
      row(field,button('申請する',()=>{
        const code=normalize(field.value);
        if(!/^[A-F0-9]{20}$/.test(code))return say('20文字のフレンドコードを確認してください。');
        if(code===data.code)return say('自分のコードは使えません。');
        send('request',{code});
      })),note('申請は7日間有効です。招待・申請・利用状況は「一覧を更新」で確認できます。'));
    if(data.settings.scores){
      const board=section('フレンド順位 · ボウリング');
      const rows=[...data.people.filter(p=>p.status==='accepted'),{name:'あなた',bowling:data.bowling}]
        .filter(p=>Number.isInteger(p.bowling)).sort((a,b)=>b.bowling-a.bowling);
      board.append(note('通常ルールの公開自己ベスト。双方が比較を許可した場合のみ表示します。同点は同順位です。'));
      if(!rows.length)board.append(note('対象の記録はまだありません。'));
      let rank=0;
      rows.forEach((p,i)=>{
        if(p.bowling!==rows[i-1]?.bowling)rank=i+1;
        board.append(row(el('b',rank+'位'),el('span',p.name),el('strong',p.bowling+'点')));
      });
      body.append(board);
    }
    if(!data.people.length)body.append(note('フレンドはまだいません。コードを交換して申請しましょう。'));
    for(const [key,label] of Object.entries(statuses)){
      const list=data.people.filter(p=>p.status===key);
      if(!list.length)continue;
      const group=section(label+' · '+list.length);
      group.open=key==='incoming'||key==='accepted';
      group.append(...list.map(person));
      body.append(group);
    }
    expire();
  }
  root.addEventListener('toggle',()=>{
    if(root.open && activity && !document.hidden)send('refresh');
  });
  addEventListener('hashchange',open);
  addEventListener('online',open);
  addEventListener('asobi:player-updated',open);
  addEventListener('asobi:session-revoked',forget);
  document.addEventListener('visibilitychange',expire);
  open();
}
