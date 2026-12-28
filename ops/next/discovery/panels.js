// Inside startLibrary. Use the existing popularity reader, trend rules, card
// images and detail dialog. Fetch either extra aggregate only on selection.
export function launch(games,paint,screens){
  const titles=new Map(games.filter(g=>!g.dev).map(g=>[g.id,g.title]));
  const labels={
    starts:['プレイ回数','選んだ期間のプレイ開始数。1回以上の作品を表示します。'],
    playing:['今遊ばれている作品','直近90秒にプレイ中と通知したブラウザ数。3件以上の作品が対象です。'],
    hours:['過去24時間','直近24時間のプレイ開始数です。'],
    rising:['週間急上昇','直近7日とその前の7日を比べた増加率。今週20回、前週10回以上で増加した作品を対象に、公開14日未満の作品を除きます。'],
    new:['新作','公開から7日以上30日未満と確認できる作品を、直近7日の開始数で比較します。'],
    repeat:['リピート率','過去24時間に遊んだブラウザのうち、2回以上遊んだ割合。10件以上が対象です。通常は1時間、混雑時は6時間ごとに集計します。']
  };
  let selected='starts';
  const artwork=new Map();
  const local=new Map(),pending=new Map();
  const valid=(entry,kind)=>entry&&entry.at<=Date.now()+30000&&
    entry.kind===kind&&entry.at+entry.ttl>Date.now();
  function read(kind){
    const cached=local.get(kind);
    if(valid(cached,kind))return Promise.resolve(cached);
    if(pending.has(kind))return pending.get(kind);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
    const load=fetch('/dev/refresh/next/discovery/'+kind,{
      credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal
    }).then(async res=>{
      if(!res.ok)throw Error('Unavailable');
      const data=await res.json();
      if(data?.v!==1||data.kind!==kind||!Number.isSafeInteger(data.at)||
        !(kind==='playing'?[30000,90000]:[3600000,21600000]).includes(data.ttl)||!Array.isArray(data.rows)||
        !['complete','limited'].includes(data.coverage)||
        data.coverage==='limited'&&data.rows.length||new Set(data.rows.map(r=>r.game)).size!==data.rows.length||
        !data.rows.every(r=>titles.has(r.game)&&Number.isSafeInteger(r.people)&&
          r.people>=(kind==='repeat'?10:3)&&(kind==='playing'||Number.isSafeInteger(r.repeats)&&
          r.repeats>=0&&r.repeats<=r.people)))throw Error('Unexpected totals');
      local.set(kind,data);
      return data;
    }).finally(()=>{clearTimeout(timer);pending.delete(kind);});
    pending.set(kind,load);
    return load;
  }
  function element(type,text,cls){
    const e=document.createElement(type);
    e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }

  function layout(periods){
    return '<section class="ap-charts" aria-label="作品の人気"><div class="ap-methods">'+
      '<label>集計方法<select id="apRankMetric">'+Object.keys(labels).map(k=>
        '<option value="'+k+'">'+labels[k][0]+'</option>').join('')+'</select></label>'+
      '<label>集計期間'+periods+'</label><div>'+Object.keys(labels).map(k=>
        '<button type="button" data-rank-kind="'+k+'">'+labels[k][0]+'</button>').join('')+
      '</div></div><div class="ap-reports"><h2></h2><p></p>'+
      '<div class="ap-report" aria-live="polite"></div></div></section>';
  }
  function rows(chart,arr,caption,empty,again){
    const list=element('div','','ranklist');
    let rank=0,last;
    arr.forEach(({id,score,text},i)=>{
      if(last!==score)rank=i+1;
      last=score;
      const row=element('button','','rankrow');
      row.type='button';
      row.dataset.open=id;
      let icon=artwork.get(id);
      if(!icon){
        icon=element('img','');
        icon.alt='';
        icon.width=76;
        icon.height=46;
        icon.decoding='async';
        icon.onerror=()=>{artwork.delete(id);icon.removeAttribute('src');};
        artwork.set(id,icon);
        if(screens[id])paint(id,icon,screens[id],false);
      }
      row.append(element('strong',String(rank)),icon,element('span',titles.get(id)),element('small',text));
      list.append(row);
    });
    const footer=element('footer','');
    if(caption)footer.append(element('small',caption));
    if(again){
      const retry=element('button',again[0]);
      retry.type='button';
      retry.onclick=again[1];
      footer.append(retry);
    }
    chart.replaceChildren(arr.length?list:element('p',empty||'条件を満たす記録がまだありません。','empty'),footer);
  }
  async function people(chart,kind){
    chart.setAttribute('aria-busy','true');
    chart.textContent='記録を確認中…';
    try{
      const data=await read(kind);
      if(!chart.isConnected)return;
      const playing=kind==='playing';
      const time=new Date(data.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',
        day:'numeric',hour:'2-digit',minute:'2-digit'});
      const arr=data.rows.map(({game,people,repeats})=>({
        id:game,score:playing?people:repeats/people,
        text:playing?people.toLocaleString('ja-JP')+' 件':
          (100*repeats/people).toFixed(1)+'%（'+repeats+' / '+people+'）'
      }));
      rows(chart,arr,'公開版の集計 · '+time+' 時点（日本時間）',
        data.coverage==='limited'?'集計できる範囲を超えたため、順位を表示していません。':'',
        playing&&['再確認',()=>people(chart,kind)]);
    }catch{
      rows(chart,[],'','記録を取得できませんでした。',['もう一度試す',()=>people(chart,kind)]);
    }finally{chart.removeAttribute('aria-busy');}
  }
  function mount(counts,trend,status,reload){
    const zone=document.querySelector('#main .ap-charts');
    if(!zone)return;
    const menu=zone.querySelector('#apRankMetric'),buttons=zone.querySelectorAll('[data-rank-kind]');
    const summary=zone.querySelector('.ap-reports');
    function choose(kind){
      if(!Object.hasOwn(labels,kind))return;
      menu.value=selected=kind;
      for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn.dataset.rankKind===kind));
      zone.querySelector('#period').closest('label').hidden=kind!=='starts';
      summary.querySelector('h2').textContent=labels[kind][0];
      summary.querySelector('p').textContent=labels[kind][1];
      // Replace the old target when switching to keep a late response from
      // overwriting a different tab and to clear stale assistive state.
      const chart=element('div','','ap-report');
      chart.setAttribute('aria-live','polite');
      summary.querySelector('.ap-report').replaceWith(chart);
      if(kind==='playing'||kind==='repeat'){void people(chart,kind);return;}
      if(!counts){
        rows(chart,[],'',status.includes('取得中')?status:'人気データを取得できませんでした。',
          !status.includes('取得中')&&['もう一度試す',reload]);
        return;
      }
      let arr;
      if(kind==='starts'){
        arr=[...titles.keys()].filter(k=>Number.isSafeInteger(counts[k])&&counts[k]>0)
          .map(id=>({id,score:counts[id],text:counts[id].toLocaleString('ja-JP')+' 回'}))
          .sort((a,b)=>b.score-a.score);
      }else{
        arr=window.asobiTrends.rows(games,trend?.periods,kind,trend?.at).map(({game,count,before,value})=>({
          id:game.id,score:value,text:kind==='rising'?
            '+'+(value*100).toFixed(1)+'%（'+before.toLocaleString('ja-JP')+' → '+count.toLocaleString('ja-JP')+' 回）':
            count.toLocaleString('ja-JP')+' 回'
        }));
      }
      rows(chart,arr,status,kind==='starts'?'この期間のプレイ記録はまだありません。':'');
    }
    menu.onchange=()=>choose(menu.value);
    for(const button of buttons)button.onclick=()=>choose(button.dataset.rankKind);
    choose(selected);
  }
  return {layout,mount};
}

// A single, time-limited label. Only use the real publication and update
// dates or a qualified trend. No locally simulated counts enter these rules.
export function mark(game,update,hot,now=Date.now()){
  if(game.dev)return null;
  const day=86400000;
  const age=date=>now-Date.parse(date);
  const since=age(game.publishedAt);
  if(since>=0&&since<7*day)return {key:'new',label:'NEW',help:'公開から7日以内'};
  if(update&&/^\d{4}-\d\d-\d\d$/.test(update.date)){
    const span=age(update.date+'T00:00:00+09:00');
    if(span>=0&&span<14*day)return {key:'update',label:'UPDATE',help:update.date+' 更新'};
  }
  if(hot?.includes(game.id))return {key:'hot',label:'HOT',help:'前週比20%以上で週間急上昇の上位3作品'};
  return null;
}
export function showLabel(node,badge){
  const old=node.querySelector('[data-news-mark]');
  if(!badge){old?.remove();return;}
  if(old?.dataset.newsMark===badge.key&&old.title===badge.help)return;
  const el=document.createElement('span');
  el.className='ap-updated ap-news-mark';
  el.textContent=badge.label;
  el.dataset.newsMark=badge.key;
  el.title=badge.help;
  el.setAttribute('aria-label',badge.help);
  if(old)old.replaceWith(el);
  else node.querySelector('.ap-cover')?.append(el);
}

// Delegate through the existing lazy loader. Selecting a chart never starts
// a network profile, changes consent or writes a public result.
export function rankingLink(load){
  document.addEventListener('click',event=>{
    const btn=event.target.closest('[data-player-rank]');
    if(!btn||btn.disabled)return;
    const open=()=>!document.dispatchEvent(new Event('dev:open-rank',{cancelable:true}));
    if(open())return;
    load();
    const script=document.getElementById('journey-loader');
    if(!script)return;
    const done=()=>{
      script.removeEventListener('error',failed);
      btn.disabled=false;
      if(btn.isConnected&&!open())failed();
    };
    const failed=()=>{
      script.removeEventListener('load',done);
      btn.disabled=false;
      btn.textContent='個人順位を再読み込み';
    };
    btn.disabled=true;
    script.addEventListener('load',done,{once:true});
    script.addEventListener('error',failed,{once:true});
  });
}
