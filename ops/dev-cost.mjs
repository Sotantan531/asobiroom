// DEV-only. The browser uses exactly these pure functions, no Worker binding.
export function costModel() {
  // Transfer and growth are rounded samples from ops/PLATFORM-LOAD.md.
  const samples = {100:[0.63,0.12],1000:[6.31,1.18],10000:[63.14,12.30]};
  const budgets = [
    ['Workers リクエスト',100000,'件/日'],
    ['D1 読み取り',5000000,'行/日'],
    ['D1 書き込み',100000,'行/日'],
    ['D1 単一DB',500,'MB'],
    ['D1 全DB合計',5000,'MB']
  ];
  function estimate(n,burst) {
    if (!Number.isInteger(n) || !Object.hasOwn(samples,n)) throw RangeError('人数');
    const [transfer,growth] = samples[n];
    const opens = n/10;
    const requests = n*8 + opens;
    // ops/dev-xp-load.md. Everything except XP is identical across both paths.
    const common = n*(5+12*3)+opens*12;
    const current = burst ? opens*(n+1) : 5*opens*(opens+1)+opens;
    const candidate = burst ? n+4*opens : 14+(opens-1)*34;
    return {
      requests, writes:n*22, reads:common+current, trial:common+candidate,
      transfer, growth, perSecond:burst ? Math.ceil(requests/60) : requests/86400,
      // No retention or compaction assumed. Decimal D1 MB vs binary SQLite MiB.
      days:Math.ceil(500e6/(growth*1048576))
    };
  }
  function check(index,value) {
    const [name,limit,unit] = budgets[index];
    const raw = String(value??'').trim();
    if (raw==='') return null;
    const amount=Number(raw);
    if (!/^\d+(?:\.\d+)?$/.test(raw) || amount>Number.MAX_SAFE_INTEGER ||
        (index<3&&!Number.isSafeInteger(amount))) return {invalid:true};
    return {name,limit,unit,amount,pct:amount*100/limit,
      level:amount>=limit?'上限以上':amount>=limit*.9?'警告':amount>=limit*.8?'注意':'',
      left:Math.max(0,limit-amount)};
  }
  return {estimate,check,budgets};
}

function mountCost(root,model) {
  const {estimate,check,budgets}=model;
  const number=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:3});
  const get=s=>root.querySelector(s);
  const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
  function gauge(index,value,name) {
    const g=check(index,value);
    const row=make('div');
    row.className='dc-meter';
    if(!g)return row;
    if(g.invalid) {
      row.append(make('small',index<3?'0以上の整数を入力してください':'0以上の数値を入力してください'));
      return row;
    }
    const title=name||g.name;
    const pct=g.pct>0&&g.pct<.001?'<0.001':number(Math.floor(g.pct*1000)/1000);
    const bar=make('progress');
    bar.max=100;
    bar.value=Math.min(g.pct,100);
    bar.setAttribute('aria-label',title+' '+pct+'%');
    row.dataset.level=g.level;
    row.append(make('span',title),make('strong',[g.level,pct+'%'].filter(Boolean).join(' ')),bar,
      make('small',number(g.amount)+' / '+number(g.limit)+' '+g.unit+
        (g.level||!name?' · '+(g.amount>g.limit?'超過 '+number(g.amount-g.limit):'残り '+number(g.left)):'') ));
    return row;
  }
  const n=get('[data-dc-size]'),mode=get('[data-dc-mode]');
  function scenario() {
    const burst=mode.value==='burst';
    const m=estimate(Number(n.value),burst);
    get('[data-dc-rate]').textContent=(burst?'60秒集中 · 約':'1日平均 · 約')+
      number(m.perSecond)+' 件/秒 · 本文 '+number(m.transfer)+' MiB/日';
    get('[data-dc-meters]').replaceChildren(
      gauge(0,m.requests),gauge(2,m.writes),
      gauge(1,m.reads,'集計入力 · 現行'),gauge(1,m.trial,'集計入力 · 差分案'));
    get('[data-dc-note]').textContent=m.writes>=budgets[2][1]?
      '差分案でも書き込みは上限を超えます。イベントの保存方法と保持期間を再検討してください。':
      'この試算には他のサービスやプロフィール同期、再送などの負荷が含まれません。';
    get('[data-dc-growth]').textContent='保存量の目安 · +'+number(m.growth)+' MiB/日。空のDBで同じ量が毎日増えると約'+
      number(m.days)+'日で500 MBに達します。';
  }
  n.onchange=mode.onchange=scenario;
  scenario();
  const fields=[];
  budgets.forEach(([name,limit,unit],index)=>{
    const wrapper=make('div'),label=make('label',name+'（'+unit+'）'),input=make('input');
    input.type='text';
    input.inputMode=index<3?'numeric':'decimal';
    input.autocomplete='off';
    input.spellcheck=false;
    input.maxLength=22;
    const out=make('div');
    out.setAttribute('aria-live','polite');
    input.oninput=()=>{
      const g=check(index,input.value);
      input.setAttribute('aria-invalid',String(!!g?.invalid));
      out.replaceChildren(gauge(index,input.value));
    };
    label.append(input);
    wrapper.append(label,make('small','無料枠 '+number(limit)+' '+unit),out);
    get('[data-dc-fields]').append(wrapper);
    fields.push(input);
  });
  get('[data-dc-reset]').onclick=()=>{
    for(const field of fields){field.value='';field.oninput();}
    fields[0].focus();
  };
}

export function costPanel() {
  return `<details class="dev-cost">
<style>
.dev-cost{margin:14px 0;padding:12px;border:1px solid #8d9fac88;border-radius:10px;font-size:14px;line-height:1.6;overflow-wrap:anywhere;min-width:0}
.dev-cost summary{cursor:pointer;font-weight:700}
.dev-cost .dc-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));margin:10px 0}
.dev-cost :is(label,input,select){display:block;min-width:0;width:100%}
.dev-cost :is(input,select,button){font:inherit;color:inherit;background:transparent;box-sizing:border-box;border:1px solid #899dac;border-radius:7px;padding:7px;min-height:42px}
.dev-cost option{background:Canvas;color:CanvasText}
.dev-cost button{cursor:pointer}
.dev-cost small{display:block;font-size:12px;line-height:1.6}
.dev-cost .dc-meter:not(:empty){display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;padding:10px 0;border-top:1px solid #8699aa70}
.dev-cost .dc-meter :is(progress,small){grid-column:1/-1}
.dev-cost .dc-meter strong{font-size:13px;font-variant-numeric:tabular-nums;padding:0 4px;border-radius:4px}
.dev-cost progress{display:block;accent-color:#208a81;width:100%;height:12px}
.dev-cost [data-level="注意"] strong{color:white;background:#815000}
.dev-cost [data-level="注意"] progress{accent-color:#cb8000}
.dev-cost :is([data-level="警告"],[data-level="上限以上"]) strong{color:white;background:#9a2442}
.dev-cost :is([data-level="警告"],[data-level="上限以上"]) progress{accent-color:#c13350}
.dev-cost p{margin:8px 0}
.dev-cost .dc-manual{border-top:1px solid #8699aa70;margin-top:14px;padding-top:10px}
</style>
<summary>Cloudflare 無料枠 · 負荷試算と実測値の確認</summary>
<p><b>試算</b>　ホームとゲーム開始・終了の1日分。実際の利用量は取得していません。</p>
<div class="dc-grid">
<label>1日の人数<select data-dc-size><option value="100">100人</option><option value="1000" selected>1,000人</option><option value="10000">10,000人</option></select></label>
<label>アクセスの分布<select data-dc-mode><option value="steady">順次</option><option value="burst">集中（60秒換算）</option></select></label>
</div>
<p data-dc-rate></p>
<div class="dc-grid" data-dc-meters aria-live="polite"></div>
<p data-dc-note></p><p data-dc-growth></p>
<small>集計入力は読み取り500万行との参考比。D1の実際の読み取り行数は索引・結合・書き込み時の読み取りなどで変わります。差分案は未適用です。</small>
<details><summary>計算条件と注意点</summary>
<p>1人1訪問、開始とクリアが各1回。4回の送信、人気1回、速報3回、10人に1人が週間XPを表示。書き込みは1人22行と仮定しています。</p>
<p>順次は10人増すごとにXPを集計。集中は全員の記録が入った後にXPを取得し、差分案は初回集計を共有します。秒間件数は日計からの換算で、同時接続の上限や応答速度を示しません。</p>
<p>保存量は合成データのSQLite増分、通信は圧縮前の本文です。試算の根拠は PLATFORM-LOAD.md と dev-xp-load.md。無料枠は変更されるため、運用時に最新の公式情報とアカウント全体の使用量を確認してください。</p>
</details>
<details class="dc-manual"><summary>実測値を入力して残量を確認</summary>
<p>Cloudflareで確認した日計と現在の保存量を入力してください。未確認は空欄のまま。入力内容は送信・保存しません。</p>
<div class="dc-grid" data-dc-fields></div>
<button type="button" data-dc-reset>入力を消去</button>
</details>
<small>80%以上は注意、90%以上は警告、100%以上は上限到達または超過。無料枠で運用できる保証はありません。</small>
<script>(${mountCost.toString()})(document.currentScript.closest('.dev-cost'),(${costModel.toString()})());</script>
</details>`;
}
