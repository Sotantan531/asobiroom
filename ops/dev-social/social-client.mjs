// Self-contained browser entrypoint served under the same DEV session as its JSON feed.
export function dashboard(){
  const $=id=>document.getElementById(id);
  const labels={instagram:'Instagram',x:'X',youtube:'YouTube'};
  const icons={
    instagram:'<g stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="3" width="18" height="18" rx="5.3"/><circle cx="12" cy="12" r="4.2"/></g><circle cx="17.6" cy="6.6" r="1.2"/>',
    x:'<path d="M3 3h5.7l5.1 7L20 3h2l-7.3 8.3L22 21h-5.8l-5.4-7.3L4.3 21H2l7.9-8.6L3 3zm3.1 1.5 10.8 15H19L8 4.5z"/>',
    youtube:'<rect x="1" y="4.3" width="22" height="15.4" rx="4.9"/><path fill="white" d="M10 8v8l6.5-4z"/>'
  };
  const stamp=new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'});
  const when=t=>t?stamp.format(new Date(t)):'—';
  function el(tag,cls='',value=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;
  }
  function group(cls,...children){const n=el('div',cls);n.append(...children);return n;}
  function icon(p){
    const n=el('span','icon '+p);n.setAttribute('aria-hidden','true');
    // Only static SVG constants are used as markup. API text always goes through textContent.
    n.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor">'+icons[p]+'</svg>';return n;
  }
  const controls=(target,items,cls,change)=>{
    for(const [id,name] of Object.entries(items)){
      const button=el('button',cls,name);button.dataset.id=id;
      if(cls==='tab')button.append(el('span'));
      button.onclick=()=>change(id);$(target).append(button);
    }
  };
  let data,tab='all',filter='all',busy=false,expanded=new Set();
  controls('tabs',{all:'すべて',scheduled:'予約済み',published:'公開済み',failed:'失敗'},'tab',id=>{tab=id;showList();});
  controls('filters',{all:'全媒体',...labels},'filter',id=>{filter=id;showList();});
  function showList(){
    if(!data)return;
    const {social:s}=data;
    const rows=[...s.scheduled,...s.history].filter(p=>filter==='all'||filter===p.platform);
    const states={all:rows,scheduled:rows.filter(p=>p.success===undefined),published:rows.filter(p=>p.success===true),failed:rows.filter(p=>p.success===false)};
    for(const b of $('tabs').children){
      b.setAttribute('aria-pressed',String(b.dataset.id===tab));
      b.lastChild.textContent=s.at?states[b.dataset.id].length:'—';
    }
    for(const b of $('filters').children)b.setAttribute('aria-pressed',String(b.dataset.id===filter));
    const list=$('list'), focus=list.contains(document.activeElement)?document.activeElement.dataset.focus:null;
    const entries=states[tab].map(p=>{
      const row=el('article','post'), key=p.platform+p.time;
      const planned=p.success===undefined;
      const badge=planned?['warn','予約済み']:p.success?['ok','公開済み']:['fail','投稿失敗'];
      const t=el('time','',when(p.time));t.dateTime=p.time;
      row.append(group('line',group('platform',icon(p.platform),labels[p.platform]),el('span','tag '+badge[0],badge[1]),t));
      const body=el('p','',p.title||'本文なし'), actions=group('line');
      row.append(body,actions);
      if(body.textContent.length>35||body.textContent.split('\n').length>2){
        const more=el('button','more');more.dataset.focus='more'+key;
        function toggle(){
          row.classList.toggle('open',expanded.has(key));more.setAttribute('aria-expanded',String(expanded.has(key)));
          more.textContent=expanded.has(key)?'折りたたむ ↑':'本文を表示 ↓';
        }
        more.onclick=()=>{if(expanded.has(key))expanded.delete(key);else expanded.add(key);toggle();};toggle();actions.append(more);
      }
      if(p.url){
        const a=el('a','jump','投稿を開く ↗');a.href=p.url;a.rel='noopener noreferrer';a.target='_blank';
        a.dataset.focus='url'+key;actions.append(a);
      }
      return row;
    });
    if(!entries.length){
      const title=!s.at?'投稿データを取得できません':({scheduled:'予約はありません',published:'公開済みの投稿はありません',failed:'失敗した投稿はありません',all:'該当する投稿はありません'})[tab];
      entries.push(group('blank',el('h3','',title),el('p','',!s.at?'連携設定を確認してください。':filter!=='all'?'「全媒体」でほかの媒体も確認できます。':'Upload-Post 経由の投稿がここに表示されます。')));
    }
    list.replaceChildren(...entries);
    if(focus)Array.from(list.querySelectorAll('[data-focus]')).find(n=>n.dataset.focus===focus)?.focus({preventScroll:true});
  }
  function showSocial(s){
    const live=s.mode==='live';
    const alerts={'missing-key':'自動取得にはDEVのキー設定が必要です。',auth:'連携の認証を確認してください。','rate-limit':'取得制限中です。次の更新を待ってください。',network:'投稿情報を取得できませんでした。'};
    const status=$('notice');status.className='notice '+(live?'good':s.at?'attention':'bad');
    status.replaceChildren(el('b',live?'ok':s.at?'warn':'fail',live?'自動更新中':s.at?'保存データ':'取得できません'),
      el('span','',s.at?'投稿情報　'+when(s.at)+' 取得':''),el('span','',live?'表示中は約1分ごとに更新':alerts[s.issue]||''));
    $('setup').hidden=live;
    $('accounts').replaceChildren(...s.accounts.map(a=>{
      const name=el('div');name.append(el('b','',labels[a.platform]),el('small','',a.handle?'@'+a.handle:''));
      return group('channel line',group('identity',icon(a.platform),name),
        el('span','tag '+(a.connected?'ok':'warn'),a.connected?'接続済み':a.reauth?'要再認証':'未接続'));
    }));
    const first=s.scheduled[0],q=s.queue;
    const head=first?'次の予約　'+when(first.time):s.at?'次の予約はありません':'次の予約を確認できません';
    const tail=first?s.scheduled.filter(r=>r.time===first.time).map(r=>labels[r.platform]).join('・'):s.at?(q.configured?'投稿時間を設定済み':'定期投稿の時間は未設定'):'';
    $('agenda').replaceChildren(el('b','',head),el('small','',tail));
    const u=s.usage,box=$('usage'),known=u.remaining!==null;
    box.replaceChildren(el('h2','','残りの投稿枠'),group('stat',el('b','warn',u.unlimited?'無制限':known?String(u.remaining):'—'),el('span','sub',u.limit!=null?'/ '+u.limit+' 枠':'')));
    if(u.limit>0&&known){
      const meter=group('meter'),bar=el('i');bar.style.width=Math.min(100,u.remaining/u.limit*100)+'%';meter.append(bar);box.append(meter);
      const msg=el('p','',u.remaining>=3?'3媒体同時なら、あと'+Math.floor(u.remaining/3)+'本':'3媒体同時の投稿には3枠必要です');msg.id='summary';box.append(msg);
    }
    if(u.reset)box.append(el('small','','次回リセット　'+when(u.reset)));
    box.append(el('p','note','1媒体につき1枠。予約分は使用済みに含まれます。'));
    if(u.xLinks===false)box.append(el('p','note','Xのリンク付き投稿は利用できません。'));
    if(q.configured){
      const days=q.days.map(v=>'月火水木金土日'[v]).join('・');
      box.append(el('h3','divider','定期投稿の時間'),el('p','note',days+'　'+q.slots.map(t=>t.hour+':'+String(t.minute).padStart(2,'0')).join(' / ')+'（'+q.timezone+'）'));
    }
  }
  function showTraffic(t){
    const box=$('traffic');
    if(!t){box.replaceChildren(el('p','note','サイトの集計を取得できません。'));return;}
    const sum=k=>t.days.reduce((v,d)=>v+d[k],0);
    const total=(k,label)=>{const n=el('div');n.append(el('small','',label),el('b',k==='visits'?'':'ok',String(sum(k))));return n;};
    const max=Math.max(1,...t.days.map(d=>d.visits));
    const chart=group('chart');
    for(const d of t.days){
      const bars=group('bars');
      for(const k of ['visits','playing']){
        const bar=el('i');bar.style.height=String(d[k]/max*78)+'%';bar.append(el('span','',d[k]>99?'':String(d[k])));bars.append(bar);
      }
      const day=group('day',bars,el('small','',d.date.slice(5).replace('-','/')));
      day.title=d.date+' 訪問'+d.visits+'、プレイ開始'+d.playing;day.setAttribute('role','img');day.setAttribute('aria-label',day.title);chart.append(day);
    }
    const legend=group('legend');
    for(const [cls,label] of [['','訪問'],['mint','プレイ開始']]){
      const s=el('span');s.append(el('i',cls),label);legend.append(s);
    }
    box.replaceChildren(group('totals',total('visits','訪問セッション'),total('playing','うちプレイ開始')),chart,legend,
      el('p','note','参照元がSNSと判定された訪問と、その後同じ日に遊んだ訪問を集計。特定の投稿による効果は未判定です。'),
      el('p','note','サイト集計　'+when(t.at)+' 更新'));
  }
  async function update(){
    if(busy||document.hidden)return;
    busy=true;$('refresh').disabled=true;$('refresh').setAttribute('aria-busy','true');
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),12500);
    try{
      const res=await fetch('/dev/control/social/state',{cache:'no-store',signal:ctrl.signal,credentials:'same-origin'});
      if(!res.ok||!res.headers.get('Content-Type')?.includes('application/json'))throw new Error('session');
      const result=await res.json();
      const same=data&&JSON.stringify([data.social.scheduled,data.social.history,!!data.social.at])===
        JSON.stringify([result.social.scheduled,result.social.history,!!result.social.at]);data=result;
      showSocial(data.social);showTraffic(data.traffic);if(!same)showList();
    }catch{
      $('notice').className='notice bad';
      $('notice').textContent=(data?'前回の内容を表示中です。':'')+'更新できません。通信とDEVのログイン状態を確認してください。';
      if(!data)$('agenda').textContent='予約情報を取得できません。';
    }finally{clearTimeout(timeout);busy=false;$('refresh').disabled=false;$('refresh').removeAttribute('aria-busy');}
  }
  $('refresh').onclick=update;
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pageshow',e=>{if(e.persisted)update();});
  setInterval(update,60000);update();
}
