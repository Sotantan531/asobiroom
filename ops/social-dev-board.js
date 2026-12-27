// Private DEV drawer, mounted only after the user's DEV profile has synced.
const seasons={week:'今週',month:'今月',last:'先月',all:'累計'};
const count=n=>n.toLocaleString('ja-JP');
function node(tag,cls,text) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (text!==undefined) el.textContent=text;
  return el;
}
function button(label,action) {
  const el=node('button','',label);
  el.type='button';
  el.addEventListener('click',action);
  return el;
}
function row(data) {
  const line=node('li',data.mine?'sb-row sb-self':'sb-row');
  const [icon,frame]=data.avatar.split('|');
  const avatar=node('span','sb-avatar',icon);
  avatar.dataset.frame=frame;
  avatar.setAttribute('aria-hidden','true');
  const who=node('span','sb-name',data.name);
  if (data.mine) who.append(node('small','',' あなた'));
  line.append(node('b','',count(data.rank)+'位'),avatar,who,node('strong','',count(data.xp)+' XP'));
  return line;
}
function mySummary(me) {
  const box=node('section','sb-summary');
  box.setAttribute('aria-label','自分の順位');
  const delta=me.change==null?'—':me.change===0?'変動なし':(me.change>0?'↑ ':'↓ ')+count(Math.abs(me.change))+'位';
  box.append(node('strong','',count(me.rank)+'位　'+count(me.xp)+' XP'),
    node('p','','上位 '+me.top+'%　前日比 '+delta+'　最高 '+count(me.best)+'位'),
    node('p','sb-needed',me.needed==null?'現在トップです':'次の得点を超えるまで あと '+count(me.needed)+' XP'));
  return box;
}

export function mountBoard(player,root) {
  const identity=player.credentials();
  const owns=()=>{
    const current=player.credentials();
    return identity.playerId===current.playerId && identity.sessionToken===current.sessionToken &&
      !player.get?.().loggedOut;
  };
  if (!owns() || !identity.playerId || !identity.sessionToken) return;
  const panel=node('section','social-board');
  const state=node('p','sb-state');
  state.setAttribute('role','status');
  const controls=node('div','sb-controls');
  const periods=node('div','sb-periods');
  periods.setAttribute('role','group');
  periods.setAttribute('aria-label','集計期間');
  const consent=node('div','sb-consent');
  const board=node('div','sb-body');
  const help=node('details','sb-help');
  help.append(node('summary','','集計と公開について'),
    node('p','','DEVの自己申告ランキングです。同期で確認した参加後のプレイ開始に10 XP、同じ作品のクリアに25 XP。ミッション報酬は含みません。自分のレベル用XPは変わりません。'),
    node('p','','同じ種類の操作は3秒に1回まで。1日300件、1作品60件まで。開始から24時間以内にクリアした記録が対象です。重複や不正な値、24時間を超えて届いた記録は加算しません。'),
    node('p','','日本時間の同期日で集計。週は月曜、月は1日の0時に更新します。同点は同順位で、その人数分だけ次の順位が進みます。上位割合は順位を参加人数で割り、切り上げます。'),
    node('p','','前日比は現在の表示対象者の昨日終了時点との比較です。先月や比較できない場合は「—」。最高順位は各期間・条件で一覧を表示したときの記録です。'),
    node('p','','公開を停止すると一覧から外れます。以前の得点は保持し、再参加時に引き継ぎます。停止中の増分は加算しません。フレンド限定は表示の絞り込みです。'));
  let period='week',friends=false,busy=false;
  const options=new Map();
  for (const [key,title] of Object.entries(seasons)) {
    const option=button(title,()=>{ if(key!==period) void update('read',key); });
    options.set(key,option);
    periods.append(option);
  }
  const filter=node('input');
  filter.type='checkbox';
  filter.onchange=()=>void update('read',period,filter.checked);
  const label=node('label');
  label.append(filter,'フレンド限定');
  controls.append(label,button('更新',()=>void update('read')));
  panel.append(periods,controls,state,consent,board,help);
  root.replaceChildren(panel);

  function draw(data) {
    period=data.period;
    friends=data.friends;
    for (const [key,opt] of options) opt.setAttribute('aria-pressed',String(key===period));
    const when=period==='all'?'参加後の累計':period==='week'?data.season+' から':data.season+' シーズン';
    state.textContent=when+'　·　'+count(data.size)+'人';
    consent.replaceChildren();
    if (data.enabled) {
      consent.append(node('span','','参加中 · DEV内で公開'),button('公開を停止',()=>void update('leave')));
    } else {
      consent.append(node('p','','現在は非公開です。参加するとニックネーム・アイコン・フレームと参加後の対象XPが、DEVの利用者に表示されます。'),
        button('公開して参加する',()=>void update('join')));
    }
    board.replaceChildren();
    if (data.me) board.append(mySummary(data.me));
    else if (data.enabled) board.append(node('p','sb-note',period==='last'?'先月の記録はありません。':'対象のプレイが同期されると順位が付きます。'));
    if (!data.size) {
      board.append(node('p','sb-empty','この条件の記録はまだありません。'));
      return;
    }
    const list=node('ol','sb-list');
    list.setAttribute('aria-label','上位10人とあなたの前後2人');
    data.rows.forEach((person,index)=>{
      if (index===10) list.append(node('li','sb-divider','あなたの周辺'));
      list.append(row(person));
    });
    board.append(list);
  }
  async function update(action,nextPeriod=period,nextFriends=friends) {
    if (busy) return;
    if (!owns()) { panel.remove(); return; }
    busy=true;
    const ctrl=new AbortController();
    const deadline=setTimeout(()=>ctrl.abort(),9000);
    panel.setAttribute('aria-busy','true');
    for (const input of panel.querySelectorAll('button,input')) input.disabled=true;
    state.textContent='集計を確認中…';
    try {
      const response=await fetch('/dev/platform/social/leaderboard',{
        method:'POST',headers:{'Content-Type':'application/json'},mode:'same-origin',
        credentials:'same-origin',cache:'no-store',redirect:'error',signal:ctrl.signal,
        body:JSON.stringify({playerId:identity.playerId,sessionToken:identity.sessionToken,action,period:nextPeriod,friends:nextFriends})
      });
      if (response.status===401 || !owns()) {
        panel.replaceChildren(node('p','sb-note','プロフィールを再接続してください。'));
        return;
      }
      if (!response.ok) throw Error();
      const data=await response.json();
      if (data.version!==1 || !Array.isArray(data.rows)) throw Error();
      if (owns()) draw(data);
      else panel.remove();
    } catch {
      board.replaceChildren();
      consent.replaceChildren();
      state.textContent='公開状態と順位を確認できませんでした。「更新」で再確認してください。';
    } finally {
      busy=false;
      filter.checked=friends;
      clearTimeout(deadline);
      panel.removeAttribute('aria-busy');
      for (const input of panel.querySelectorAll('button,input')) input.disabled=false;
    }
  }
  return update('read');
}
