// Embedded only in the authenticated portal. The build tool supplies reviewed paths.
function platformQA() {
  const paths = /* catalog */ {};
  const builds = /* dev builds */ {};
  const revision = 'PLATFORM_REVISION';
  const root=document.querySelector('#builds');
  if (!root || root.dataset.qa) return;
  root.dataset.qa=revision;
  const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const style=make('style',`
    #builds .qa,#builds .qa-tools{min-width:0;overflow-wrap:anywhere}
    #builds .qa-tools{display:grid;gap:9px;margin-top:16px;font-size:13px;line-height:1.6}
    #builds .qa-tools .qa-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:8px}
    #builds .qa-tools :is(input,select,button),#builds .qa :is(input,select,textarea,button){box-sizing:border-box;font:inherit;max-width:100%;min-width:0;min-height:38px;border:1px solid #8396a5;border-radius:7px;padding:6px 8px;background:transparent;color:inherit}
    #builds :is(.qa,.qa-tools) option{background:Canvas;color:CanvasText}
    #builds :is(.qa,.qa-tools) button{cursor:pointer;font-weight:650}
    #builds :is(.qa,.qa-tools) button:disabled{opacity:.55;cursor:default}
    #builds .qa-tools .qa-counts,#builds .qa-tools .qa-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    #builds .qa-counts span,#builds .qa-badge{font-size:12px;padding:2px 6px;border-radius:5px;border:1px solid #8598a880;font-variant-numeric:tabular-nums}
    #builds .qa-badge{display:inline-block;margin:3px 4px 0 0}
    #builds .qa-fail{background:#92283b;color:#fff}
    #builds .qa-old{background:#724900;color:#fff}
    #builds .qa-current{background:#156552;color:#fff}
    #builds .qa small{font-size:12px;line-height:1.6}
    #builds .qa .qa-step{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:7px 0}
    #builds .qa .qa-step label{flex:auto;margin:0}
    #builds .qa .qa-step small{flex-basis:100%;overflow-wrap:anywhere}
    #builds .qa .qa-step select{width:90px;flex:none}
    #builds .qa details input{width:100%;margin:5px 0}
    #builds .qa textarea{resize:vertical;min-height:115px}
    #builds .qa details p{margin:9px 0}
    #builds .qa summary{font-weight:650}
    #builds .qa .qa-build{padding:9px 0;border-block:1px solid #8aa4b34a;white-space:pre-wrap}
    #builds .qa .qa-links{display:flex;flex-wrap:wrap;gap:12px}
    #builds .qa details{padding:8px 12px;font-size:13px}
    #builds .qa summary{cursor:pointer;padding:6px 0}
    #builds .qa label{display:flex;justify-content:space-between;align-items:center;gap:5px;margin-bottom:6px}
    #builds .qa textarea,#builds .qa select,#builds input[type=search]{font:inherit;box-sizing:border-box;padding:6px;border-radius:6px}
    #builds .qa textarea,#builds input[type=search]{width:100%}
    #builds .qa p{overflow-wrap:anywhere}
    #builds [hidden]{display:none!important}
  `);
  root.append(style);
  // Open the actual catalog target only after a tester asks. No beacon, network
  // instrumentation or access to profile state. Store aggregates on this device.
  function diagnostics(tile, details, data, save, latest) {
    const target=new URL(tile.href,location.href);
    if(target.origin!==location.origin||!target.pathname.startsWith('/dev/'))return;
    const launch=make('button','別タブで15秒計測');
    launch.className='btn';
    launch.type='button';
    const status=make('p','');
    const show=()=>{
      const m=data.sample;
      status.textContent=m?m.date+' · '+m.size+' · 読込 '+m.load+' ms · 受信本文 '+m.kib+' KiB · 平均 '+m.avg+' / 最低 '+m.low+' fps · エラー '+m.errors+(latest?' · '+freshness(m.revision,latest):''):'未計測';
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
                revision:latest,date:new Date().toLocaleString('ja-JP'),size:tab.innerWidth+'×'+tab.innerHeight,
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
  const levels=['未検証','PASS','FAIL','対象外'];
  const versions=['最新','旧版','版未確認'];
  const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const string=v=>typeof v==='string'||typeof v==='number'?String(v):'';
  const sha=v=>/^[a-f\d]{7,40}$/i.test(v);
  const short=v=>sha(v)?v.slice(0,10):v;
  const action=(text,fn)=>{
    const button=make('button',text);
    button.type='button'; button.onclick=fn;
    return button;
  };
  const picker=(title,items)=>{
    const field=make('select','');
    field.setAttribute('aria-label',title);
    field.add(new Option(title,''));
    for(const name of items) field.add(new Option(name,name));
    field.onchange=filter;
    return field;
  };
  function freshness(checked,latest) {
    const value=string(checked).trim();
    if(!value||!latest)return '版未確認';
    if(sha(value)&&sha(latest)){
      const a=value.toLowerCase(),b=latest.toLowerCase();
      return a.startsWith(b)||b.startsWith(a)?'最新':'旧版';
    }
    return value===latest?'最新':'旧版';
  }
  function buildData(id) {
    const entry=Object.hasOwn(builds,id)?builds[id]:null;
    const revision=string(entry?.revision).trim();
    const notes=entry?.changes;
    const render=x=>x && typeof x==='object'?JSON.stringify(x):string(x);
    return {
      revision,updated:string(entry?.updated),
      changes:Array.isArray(notes)?notes.map(render).join('\n'):render(notes),
      bytes:Number.isSafeInteger(entry?.bytes)&&entry.bytes>=0?entry.bytes:'',
      commit:sha(revision)?'https://github.com/Sotantan531/asobiroom/commit/'+revision:''
    };
  }
  const headerGroups=[...root.querySelectorAll('h3[data-group]')];
  if(!headerGroups.length)return;
  const sections=headerGroups.map(header=>({header,grid:header.nextElementSibling,
    name:header.textContent.replace(/\d+作品\s*$/,'').trim()}));
  const tools=make('section','');
  tools.className='qa-tools';
  tools.setAttribute('aria-label','全作品の品質管理');
  const search=make('input','');
  search.type='search';
  search.placeholder='作品・メモ・項目・判定・検証版で検索';
  search.setAttribute('aria-label',search.placeholder);
  search.oninput=filter;
  const filters=make('div','');
  filters.className='qa-filters';
  const group=picker('すべての開発状態',sections.map(s=>s.name));
  const item=picker('すべての確認項目',checks);
  const status=picker('すべての判定',levels);
  const version=picker('すべての検証版',versions);
  filters.append(group,item,status,version);
  const totals=make('div','');
  totals.className='qa-counts';
  totals.setAttribute('role','status');
  const actions=make('div','');
  actions.className='qa-actions';
  const clear=action('条件を解除',()=>{
    for(const el of [search,group,item,status,version])el.value='';
    filter();search.focus();
  });
  const visibleCSV=action('表示中をCSV出力',()=>download(rows.filter(r=>!r.row.hidden),'filtered'));
  actions.append(clear,visibleCSV,action('全件をCSV出力',()=>download(rows,'all')));
  const empty=make('p','条件に合う作品はありません。条件を解除して再検索してください。');
  tools.append(search,filters,totals,
    make('small','件数は条件に一致する手動判定です。旧版・版未確認は判定の内数です。最新の結果だけを見るには検証版を「最新」にしてください。メモと検証結果はこのブラウザに保存します。'),
    actions,empty);
  headerGroups[0].before(tools);

  function assess(r) {
    const {data,build}=r;
    r.tests=checks.map(name=>{
      const level=levels.includes(data[name])?data[name]:'未検証';
      const recorded=data.qaHistory?.[name];
      const tested=level==='未検証'?'':string(recorded?.version??data.version);
      const state=level==='未検証'?'':freshness(tested,build.revision);
      return {name,level,tested,at:string(recorded?.time),state,terms:normalize([name,level,tested,state].join(' '))};
    });
    r.terms=normalize([r.id,r.title,r.genre,r.group,string(data.version),string(data.note),build.revision,build.changes].join(' '));
    const counts=tally(r.tests);
    r.badges.replaceChildren();
    const badge=(label,cls='')=>{
      const s=make('span',label);s.className='qa-badge '+cls;r.badges.append(s);
    };
    if(!r.writable)badge('保存不可','qa-fail');
    if(counts.FAIL)badge('FAIL '+counts.FAIL,'qa-fail');
    if(counts['旧版'])badge('旧版 '+counts['旧版'],'qa-old');
    if(counts['版未確認'])badge('版未確認 '+counts['版未確認']);
    if(counts['未検証'])badge('未検証 '+counts['未検証']);
    if(!counts['未検証']&&!counts.FAIL&&!counts['版未確認']&&!counts['旧版'])badge('判定済 '+checks.length,'qa-current');
    for(const test of r.tests) {
      const line=r.lines?.get(test.name);
      if(!line)continue;
      line.stamp.hidden=!test.state;
      line.stamp.textContent=[test.state,short(test.tested)].filter(Boolean).join(' · ');
      line.stamp.className=test.state==='旧版'?'qa-old':'';
      line.again.hidden=!test.state||!r.editor.value.trim()||freshness(test.tested,r.editor.value.trim())==='最新';
    }
  }

  function tally(list) {
    const counts=Object.fromEntries([...levels,...versions].map(k=>[k,0]));
    for(const test of list){counts[test.level]++;if(test.state) counts[test.state]++;}
    return counts;
  }

  function filter(){
    const words=normalize(search.value).trim().split(/\s+/);
    const matched=[];
    let found=0;
    for(const r of rows) {
      const active=!group.value||r.group===group.value;
      const testWords=words.filter(w=>!r.terms.includes(w));
      const picked=active?r.tests.filter(t=>testWords.every(w=>t.terms.includes(w))&&(!item.value||t.name===item.value) &&
        (!status.value||t.level===status.value)&&(!version.value||t.state===version.value)):[];
      r.row.hidden=!picked.length;
      if(!picked.length)continue;
      found++;
      matched.push(...picked);
    }
    for(const {header,grid} of sections){
      const count=grid.querySelectorAll('.qa:not([hidden])').length;
      header.hidden=grid.hidden=!count;
      if(header.querySelector('small'))header.querySelector('small').textContent=count+'作品';
    }
    empty.hidden=!!found;
    visibleCSV.disabled=!found;
    const counts=tally(matched);
    totals.replaceChildren(make('strong',found+' / '+rows.length+'作品 · '+matched.length+'項目'));
    for(const name of ['未検証','FAIL','対象外','PASS','旧版','版未確認']) {
      const label=make('span',name+' '+counts[name]);
      if(counts[name])label.className=name==='FAIL'?'qa-fail':name==='旧版'?'qa-old':'';
      totals.append(label);
    }
  }

  function displayBuild(r) {
    const {build,details,tile}=r;
    const links=make('div','');
    links.className='qa-links';
    const link=(title,href)=>{
      const anchor=make('a',title+' ↗');
      anchor.href=href;anchor.target='_blank';anchor.rel='noopener noreferrer';
      links.append(anchor);
    };
    link('DEV版',tile.href);
    if(r.live)link('本番版',r.live);
    if(build.commit)link('コミット',build.commit);
    details.append(links);
    const facts=[];
    if(build.revision)facts.push('最新DEV版 '+build.revision);
    if(build.updated)facts.push('最終更新 '+build.updated);
    if(build.bytes!=='')facts.push('専用容量 '+build.bytes.toLocaleString('ja-JP')+' B（共有資産を除く）');
    if(build.changes)facts.push('変更点\n'+build.changes);
    if(facts.length){
      const block=make('p',facts.join('\n'));
      block.className='qa-build';
      details.append(block);
    }
  }

  function edit(r) {
    const {details,key,data,build}=r;
    displayBuild(r);
    const info=make('p','');
    info.setAttribute('role','status');
    const timestamp=()=>data.time?'端末に保存 · '+new Date(data.time).toLocaleString('ja-JP'):'このブラウザだけに保存・手動検証';
    const editor=r.editor=make('input','');
    editor.placeholder='検証した版・コミット';
    editor.setAttribute('aria-label',editor.placeholder);
    editor.value=string(data.version);
    details.append(info,editor);
    const lock=reason=>{
      r.writable=false;
      info.textContent=reason;
      for(const field of details.querySelectorAll('input,textarea,select,button'))field.disabled=true;
      assess(r);filter();
    };
    function save() {
      if(!r.writable)return;
      try {
        if(localStorage.getItem(key)!==r.raw) {
          lock('別のタブでデータが変更されました。上書きせずに記入を停止しました。再読み込みしてください。');
          return;
        }
        data.time=new Date().toISOString();
        const raw=JSON.stringify(data);
        localStorage.setItem(key,raw);
        r.raw=raw;
        info.textContent=timestamp();
      } catch { lock('端末に保存できませんでした。CSVに退避し、ブラウザの保存設定をご確認ください。');return; }
      assess(r);filter();
    }
    function setVersion(){
      if(!r.writable||editor.value===data.version)return;
      // Freeze every pre-existing manual result before changing the default
      // version, including old records that predate per-check timestamps.
      data.qaHistory??={};
      for(const test of r.tests)if(test.state&&!Object.hasOwn(data.qaHistory,test.name))
        data.qaHistory[test.name]={version:test.tested};
      data.version=editor.value;
      save();
    }
    editor.onchange=setVersion;
    if(build.revision)details.append(action('最新の版を記入',()=>{editor.value=build.revision;setVersion();}));
    details.append(make('p','検証版はこれから入力する項目に適用します。以前の判定を同じ結果で更新する場合は、その項目を実際に確認して「再確認済み」を押してください。'));
    diagnostics(r.tile,details,data,save,build.revision);
    r.lines=new Map();
    for(const name of checks){
      const wrap=make('div',''),label=make('label',name),select=make('select',''),stamp=make('small','');
      wrap.className='qa-step';
      for(const level of levels)select.add(new Option(level,level,false,data[name]===level));
      function record(){
        if (!r.writable)return;
        data[name]=select.value;
        data.qaHistory??={};
        data.qaHistory[name]={version:editor.value.trim(),time:new Date().toISOString()};
        save();
      }
      select.onchange=record;
      const again=action('再確認済み',record);
      again.setAttribute('aria-label',name+'を再確認済み');
      label.append(select);
      wrap.append(label,again,stamp);
      details.append(wrap);
      r.lines.set(name,{stamp,again});
    }
    const note=make('textarea','');
    note.placeholder='変更点・検証根拠・既知の不具合・修正予定';
    note.setAttribute('aria-label',note.placeholder);
    note.value=string(data.note);
    note.onchange=()=>{data.note=note.value;save();};
    details.append(note);
    if(!r.writable)lock('保存済みデータを読めません。上書きしません。');
    else {info.textContent=timestamp();assess(r);}
  }

  function csvCell(v) {
    let text=string(v);
    // A tester can paste spreadsheet formulas or line breaks into free text.
    if (/^[\t\n\r]|^[\s\u0000-\u001f]*[=+@-]/u.test(text.normalize('NFKC'))) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  function download(list,scope) {
    const matrix=[['作品ID','作品名','開発状態','ジャンル','DEV版','本番版','最新DEV版','コミット',
      '最終更新','専用容量（共有資産を除く・bytes）','変更点','検証版入力欄','最終記入','QAメモ','端末保存',
      ...[...levels,...versions].map(k=>k+'件数'),
      ...checks.flatMap(k=>[k,k+' 検証版',k+' 版照合',k+' 検証日時']),
      '計測版','計測日時','画面サイズ','初期読込ms','受信本文KiB','平均fps','最低fps','エラー数']];
    for(const r of list){
      const {data,build}=r,m=data.sample||{},counts=tally(r.tests);
      const url=new URL(r.tile.href,location.href);
      matrix.push([r.id,r.title,r.group,r.genre,url.origin+url.pathname,r.live,build.revision,build.commit,
        build.updated,build.bytes,build.changes,data.version,data.time,data.note,r.writable?'利用可':'利用不可',
        ...[...levels,...versions].map(k=>counts[k]),
        ...r.tests.flatMap(t=>[t.level,t.tested,t.state,t.at]),
        m.revision,m.date,m.size,m.load,m.kib,m.avg,m.low,m.errors]);
    }
    const csv='\uFEFF'+matrix.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
    const link=make('a','');
    link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    link.download='asobiroom-dev-qa-'+scope+'-'+new Date().toISOString().slice(0,10)+'.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }

  for(const {grid,name} of sections)for(const tile of grid.querySelectorAll('a[data-id]')) {
    const id=tile.dataset.id, row=make('div',''), details=make('details','');
    const summary=make('summary','品質チェック・メモ '), badges=make('span','');
    row.className='qa';
    summary.append(badges);
    details.append(summary);
    tile.before(row);
    row.append(tile,details);
    const live=Object.hasOwn(paths,id)?'https://asobiroom.net'+paths[id]:'';
    const key='asobiroom.qa.v1.'+id;
    let raw=null,data={},writable=true;
    try{
      raw=localStorage.getItem(key);
      if(raw!==null)data=JSON.parse(raw);
      if(!data||typeof data!=='object'||Array.isArray(data)||
         (data.qaHistory!=null && (typeof data.qaHistory!=='object'||Array.isArray(data.qaHistory))))throw Error();
    }catch{data={};writable=false;}
    const r={row,tile,details,badges,id,group:name,title:tile.querySelector('b')?.textContent||id,
      genre:tile.querySelector('small')?.textContent||'',live,build:buildData(id),key,raw,data,writable};
    rows.push(r);
    assess(r);
    details.ontoggle=()=>{if(details.open&&!r.editor)edit(r);};
  }
  filter();
}
