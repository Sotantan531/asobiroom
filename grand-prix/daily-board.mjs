import { events } from './rules.mjs';

const installKey = 'asobiroom.gp.daily.install.v1';
const pendingKey = 'asobiroom.gp.daily.pending.v1';

// This installation secret never leaves local storage. Rotate the public
// pseudonym every JST day and never use a profile, nickname or room token.
async function dailyToken(day) {
  let secret = localStorage.getItem(installKey);
  if (!secret) {
    secret = crypto.randomUUID();
    localStorage.setItem(installKey,secret);
  }
  if (!/^[a-f0-9-]{36}$/.test(secret)) throw Error();
  const bytes = new TextEncoder().encode(day+':'+secret);
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

async function post(m) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),9000);
  try {
    const response = await fetch('./daily',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(m),cache:'no-store',redirect:'error',
      mode:'same-origin',signal:controller.signal
    });
    if (!response.ok) throw Error(String(response.status));
    const result = await response.json();
    if (result.day!==m.day) throw Error('409');
    return result;
  } finally { clearTimeout(timer); }
}

function node(name,label,id) {
  const el = document.createElement(name);
  el.textContent = label;
  if (id) el.id = id;
  if (name==='button') el.type = 'button';
  return el;
}

export function mountBoard({slot,day,id,seed,practice,pocket,update,automatic,start}) {
  const entry = node('button','匿名でエントリー','dailyEnter');
  const refresh = node('button','ランキングを見る','dailyRefresh');
  const retry = node('button','結果を再送する','dailyRetry');
  const cancel = node('button','送信を取り消す','dailyCancel');
  const actions = node('div','');
  actions.className = 'row';
  actions.append(entry,retry,cancel,refresh);
  const status = node('p','','dailyNotice');
  status.setAttribute('aria-live','polite');
  const results = node('div','','dailyResults');
  slot.append(node('h3','本日のオンライン順位'),
    node('small','任意参加のカジュアル大会です。エントリー後の1回だけ、記録と日替わりの匿名ID、宝石の操作またはポチ袋の選択を送ります。名前は送らず、最高記録だけを公開します。日本時間の0時にオンライン記録を削除します。'),
    actions,status,results);

  let ticket, pending = automatic, busy = false, ownToken;
  if (!pending) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(pendingKey));
      if (saved?.day===day) pending = saved;
      else if (saved) sessionStorage.removeItem(pendingKey);
    } catch {}
  }
  function sync() {
    practice.disabled = pocket.disabled = !!ticket || busy;
    entry.hidden = !!ticket || !!pending || practice.checked;
    retry.hidden = !pending;
    cancel.hidden = !pending && !ticket;
    cancel.textContent = pending ? '再送をやめる' : 'エントリーを取り消す';
    entry.disabled = retry.disabled = cancel.disabled = refresh.disabled = busy;
    update(busy);
  }
  function forget() {
    ticket = pending = null;
    try { sessionStorage.removeItem(pendingKey); } catch {}
  }
  async function run(job) {
    if (busy) return;
    busy = true;
    status.textContent = '通信中…';
    sync();
    try { await job(); }
    catch (error) {
      if (['409','422','400'].includes(error.message)) {
        forget();
        status.textContent = '本日の大会条件と一致しません。ページを読み直して再挑戦してください。';
      } else if (error.message==='429') status.textContent = '少し待ってからもう一度お試しください。';
      else status.textContent = pending ?
        '送信を確認できませんでした。本日中は同じ結果を再送できます。' :
        '接続できませんでした。端末内の大会は引き続き遊べます。';
    } finally { busy = false; sync(); }
  }
  function show({top,count,own}) {
    results.replaceChildren(node('p','記録のある端末　'+count+'台'));
    const format = events[id].format;
    if (own) results.append(node('strong','あなた　'+(own.rank ? own.rank+'位' : '100位圏外')+'　'+format(own.score)));
    if (!count) results.append(node('p','まだ記録はありません。'));
    for (const row of top) results.append(node('p',row.rank+'位　'+format(row.score)));
  }
  entry.onclick = () => run(async () => {
    const result = await post({action:'begin',day,token:await dailyToken(day),envelope:Number(pocket.value)});
    if (result.seed!==seed || result.id!==id || !result.ticket) throw Error('409');
    ticket = result.ticket;
    if (slot.isConnected) start.scrollIntoView({block:'center'});
    status.textContent = 'エントリーしました。次の有効な結果を匿名で公開します。';
  });
  refresh.onclick = () => run(async () => {
    show(await post({action:'board',day,token:ownToken}));
    status.textContent = '上位10件まで表示。同じ記録は同順位です。';
  });
  cancel.onclick = () => {
    forget();
    sync();
    status.textContent = '端末内の大会を遊べます。';
  };
  retry.onclick = () => run(async () => {
    const {ticket,score,moves} = pending;
    const token = await dailyToken(day);
    const result = await post({action:'submit',day,token,ticket,score,moves});
    ownToken = token;
    forget();
    show(result);
    if (slot.isConnected) status.scrollIntoView({block:'center'});
    status.textContent = '記録を確認しました。端末ごとに最高記録を1件掲載します。';
  });
  practice.addEventListener('change',sync);
  if (pending) status.textContent = '未確認の記録があります。再送できるのは本日中です。';
  if (automatic) retry.onclick();
  else sync();
  return {
    get label() { return busy ? '通信中…' : ticket ? '挑戦して記録を公開' : ''; },
    ready: () => !busy,
    finish(score,moves) {
      if (!ticket || score===null) return;
      const value = {day,ticket,score,moves};
      try { sessionStorage.setItem(pendingKey,JSON.stringify(value)); } catch {}
      return value;
    }
  };
}
