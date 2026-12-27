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
