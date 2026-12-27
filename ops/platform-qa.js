// Embedded only in the authenticated portal. The build tool supplies reviewed paths.
function platformQA() {
  const paths = /* catalog */ {};
  const revision = 'PLATFORM_REVISION';
  const root=document.querySelector('#builds');
  if (!root || root.dataset.qa) return;
  root.dataset.qa=revision;
  const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const style=make('style',`
    #builds .qa details{padding:8px 12px;font-size:13px}
    #builds .qa summary{cursor:pointer;padding:6px 0}
    #builds .qa label{display:flex;justify-content:space-between;align-items:center;gap:5px;margin-bottom:6px}
    #builds .qa textarea,#builds .qa select,#builds input[type=search]{font:inherit;box-sizing:border-box;padding:6px;border-radius:6px}
    #builds .qa textarea,#builds input[type=search]{width:100%}
    #builds .qa p{overflow-wrap:anywhere}
    #builds [hidden]{display:none!important}
  `);
  root.append(style);
  const search=document.createElement('input');
  search.type='search';
  search.placeholder='作品名・ジャンルで絞り込み';
  search.setAttribute('aria-label',search.placeholder);
  root.querySelector('h3').before(search);
  // Open the actual catalog target only after a tester asks. No beacon, network
  // instrumentation or access to profile state. Store aggregates on this device.
  function diagnostics(tile, details, data, save) {
    const target=new URL(tile.href,location.href);
    if(target.origin!==location.origin||!target.pathname.startsWith('/dev/'))return;
    const launch=make('button','別タブで15秒計測');
    launch.className='btn';
    const status=make('p','');
    const show=()=>{
      const m=data.sample;
      status.textContent=m?m.date+' · '+m.size+' · 読込 '+m.load+' ms · 受信本文 '+m.kib+' KiB · 平均 '+m.avg+' / 最低 '+m.low+' fps · エラー '+m.errors:'未計測';
    };
    show();
    details.append(launch,status,make('small','表示中のフレーム通知を計測。最低は1秒間平均の最小値。ゲーム内部の描画回数とは異なります。本文は同一オリジンの計測可能分、エラーは計測中に捕捉した件数です。'));
    launch.onclick=()=>{
      const tab=window.open('about:blank','_blank');
      if(!tab){status.textContent='ポップアップを許可して再試行してください。';return;}
      tab.opener=null;
      tab.location.replace(target.href);
      launch.disabled=true;
      status.textContent='読み込み中…';
      let active=true,started=false,errors=0;
      let handle, deadline, clean;
      const onerror=()=>{errors++};
      function finish(reason) {
        if(!active)return;
        active=false;
        clearInterval(handle);
        clearTimeout(deadline);
        clean?.();
        launch.disabled=false;
        try{
          tab.removeEventListener('error',onerror,true);
          tab.removeEventListener('unhandledrejection',onerror);
        }catch{}
        if(reason) status.textContent=reason;
        else show();
      }
      deadline=setTimeout(()=>finish('計測時間切れ。計測タブを表示したままお試しください。'),90000);
      let stamp;
      handle=setInterval(()=>{
        try{
          if(tab.closed)return finish('計測前にタブが閉じられました。');
          if(tab.location.href==='about:blank')return;
          if(tab.location.pathname!==target.pathname||stamp&&tab.performance.timeOrigin!==stamp)return finish('ページが移動したため計測を終了しました。');
          if(started)return;
          const nav=tab.performance.getEntriesByType('navigation')[0];
          if(!nav?.loadEventEnd)return;
          stamp=tab.performance.timeOrigin;
          started=true;
          tab.addEventListener('error',onerror,true);
          tab.addEventListener('unhandledrejection',onerror);
          status.textContent='計測中。ゲームのタブを表示してください。';
          let since=0,frames=0;
          const samples=[];
          const pause=()=>{since=frames=0};
          const doc=tab.document;
          doc.addEventListener('visibilitychange',pause);
          clean=()=>doc.removeEventListener('visibilitychange',pause);
          function frame(t) {
            if(!active)return;
            try{
              if(tab.performance.timeOrigin!==stamp)return finish('ページを再読み込みしたため計測を終了しました。');
              if(!tab.document.hidden) {
                if(!since)since=t;
                else {
                  frames++;
                  if(t-since>=1000) {
                  samples.push(1000*frames/(t-since));
                  frames=0;since=t;
                  }
                }
              }
              if(samples.length<15){tab.requestAnimationFrame(frame);return;}

              const bytes=[nav,...tab.performance.getEntriesByType('resource')].reduce((n,r)=>n+(new URL(r.name).origin===target.origin?r.encodedBodySize||0:0),0);
              data.sample={
                date:new Date().toLocaleString('ja-JP'),size:tab.innerWidth+'×'+tab.innerHeight,
                load:Math.round(nav.loadEventEnd),kib:Math.round(bytes/1024),errors,
                avg:(samples.reduce((a,b)=>a+b,0)/samples.length).toFixed(1),low:Math.min(...samples).toFixed(1)
              };
              save();finish();
            }catch{finish('このページは計測できません。');}
          }
          tab.requestAnimationFrame(frame);
        }catch{finish('このページは計測できません。');}
      },250);
    };
  }
  const rows=[];
  const checks=['PC','スマホ縦','スマホ横','タッチ','キーボード','開始','終了','リトライ','ホーム','音量','プロフィール','XP','実績','ランキング','オンライン','セーブ','不具合確認'];
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  for(const tile of root.querySelectorAll('a[data-id]')) {
    const id=tile.dataset.id, row=make('div',''), details=make('details','');
    row.className='qa';
    const summary=make('summary','品質チェック・メモ');
    details.append(summary);
    tile.before(row);
    row.append(tile,details);
    rows.push([row,normalize(tile.textContent+' '+id)]);
    details.ontoggle=()=>{
      if(!details.open||details.children.length>1)return;
      const key='asobiroom.qa.v1.'+id;
      let data={},writable=true;
      try{
        const raw=localStorage.getItem(key);
        if(raw!==null)data=JSON.parse(raw);
        if(!data||typeof data!=='object'||Array.isArray(data)) throw Error();
      }catch{data={};writable=false;}
      const info=make('p',writable?'このブラウザだけに保存・手動検証':'保存済みデータを読めません。上書きしません。');
      const version=make('input','');
      version.placeholder='検証した版・コミット';
      version.setAttribute('aria-label',version.placeholder);
      version.value=data.version||'';
      const save=()=>{
        if(!writable)return;
        try{
          data.time=new Date().toISOString();
          localStorage.setItem(key,JSON.stringify(data));
          info.textContent='端末に保存 · '+new Date(data.time).toLocaleString('ja-JP');
        }catch{info.textContent='端末に保存できませんでした';}
      };
      version.onchange=()=>{data.version=version.value;save()};
      if(paths[id]){
        const live=make('a','本番版 ↗');
        live.href='https://asobiroom.net'+paths[id];
        live.target='_blank';
        live.rel='noopener noreferrer';
        details.append(live);
      }
      if(id==='grand-prix')details.append(make('p','DEV '+revision.slice(0,10)));
      details.append(info,version);
      diagnostics(tile,details,data,save);
      if(data.time)details.append(make('p','前回の記入 '+new Date(data.time).toLocaleString('ja-JP')));
      for(const name of checks){
        const label=make('label',name);
        const select=make('select','');
        for(const level of ['未検証','PASS','FAIL','対象外']) select.add(new Option(level,level,false,data[name]===level));
        select.onchange=()=>{data[name]=select.value;save()};
        label.append(select);
        details.append(label);
      }
      const note=make('textarea','');
      note.placeholder='変更点・検証根拠・既知の不具合・修正予定';
      note.setAttribute('aria-label',note.placeholder);
      note.value=data.note||'';
      note.onchange=()=>{data.note=note.value;save()};
      details.append(note);
    };
  }
  search.oninput=()=>{
    const words=normalize(search.value).trim().split(/\s+/);
    for(const [row,terms] of rows) row.hidden=!words.every(w=>terms.includes(w));
    for(const head of root.querySelectorAll('h3[data-group]')){
      const count=head.nextElementSibling.querySelectorAll('.qa:not([hidden])').length;
      head.hidden=!count;
      head.querySelector('small').textContent=count+'作品';
    }
  };
}
