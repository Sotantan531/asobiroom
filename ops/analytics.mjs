import {countsRows,readCache} from './dev-read-queries.mjs';
import { historyView } from './play-history.mjs';

const GAMES={yacht:'ヨット','otoshidama-gacha':'お年玉ガチャ','kyudo':'弓道','zero-dive':'深海ゼロダイブ',darts:'FLIGHTLINE DARTS','dobon-quiz':'ドボンクイズ','sector-09':'隔離区画 01','sector-02':'隔離区画 02','sector-03':'隔離区画03｜無音倉庫',billiards:'ビリヤード',bowling:'ボウリング','crystal-pop':'クリスタルポップ','homerun-impact':'ホームランインパクト',gunman:'ガンマン','choice-ten':'2択ラッシュ'};
const H={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('ja-JP');
const dt=n=>n?new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(n)):'—';
const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?Date.parse(s+'T00:00:00+09:00'):NaN;
const opts=(vals,sel)=>vals.map(([v,l])=>'<option value="'+esc(v)+'"'+(sel===v?' selected':'')+'>'+esc(l)+'</option>').join('');
const safeName=s=>{s=String(s||'');return /[\p{Cc}\p{Cf}<>]/u.test(s)||/(?:https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s()-]?){9,})/iu.test(s)?'非公開ユーザー':s;};
const css=":root{color-scheme:dark;--bg:#0d1522;--card:#152132;--line:#29394d;--muted:#a7b7ca;--gold:#f5ce75;--green:#6ee7b7;--blue:#83b9ff}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:#eff5ff;font:14px/1.6 system-ui,sans-serif}a{color:inherit;text-decoration:none}button,input,select{font:inherit}main{max-width:1160px;margin:auto;padding:24px 24px 55px}header,.head,.panelhead,.tools,.pager{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}header{margin-bottom:20px}.brand{font-size:20px;font-weight:850;letter-spacing:-.5px}.brand small{display:block;font-size:10px;letter-spacing:1.8px;color:var(--muted)}.mark{display:inline-grid;place-items:center;width:34px;height:34px;margin-right:8px;background:var(--gold);color:#122032;border-radius:9px}.tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;background:#111c2a;padding:5px;border:1px solid var(--line);border-radius:13px;margin-bottom:24px}.tabs a{text-align:center;padding:12px 5px;border-radius:9px;color:var(--muted);font-weight:750}.tabs a[aria-current=page]{background:#263344;color:var(--gold)}.head{margin-bottom:20px;align-items:flex-end}.eyebrow{color:var(--gold);font-size:11px;letter-spacing:2px;font-weight:700}h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:7px 0;letter-spacing:-.04em}h2{font-size:17px;margin:0}p{color:var(--muted);margin:5px 0 12px}.head p{margin:0}.btn,button{display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line);background:var(--card);color:#eff5ff;border-radius:8px;padding:8px 13px;min-height:40px;font-weight:650;white-space:nowrap;cursor:pointer}.primary{background:var(--gold);color:#17202b;border-color:var(--gold)}.tools{justify-content:flex-end}.switch{display:flex;gap:5px;align-items:center;font-size:12px}.switch input{accent-color:var(--green);width:17px;height:17px}.status{font-size:12px;color:var(--muted)}.status[data-state=ok]{color:var(--green)}.status[data-state=error]{color:#ffbba8}.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:15px;min-width:0}.panelhead{margin-bottom:14px}.panelhead .sub{color:var(--muted);font-size:12px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:16px}.kpi{background:var(--card);border:1px solid var(--line);border-radius:13px;padding:15px;min-width:0}.kpi span,.kpi small{display:block;color:var(--muted);font-size:12px;line-height:1.4}.kpi strong{display:block;font-size:clamp(25px,4vw,38px);line-height:1.25;margin:6px 0;color:var(--gold);font-variant-numeric:tabular-nums;letter-spacing:-.04em;overflow-wrap:anywhere}.kpi.green strong{color:var(--green)}.kpi.blue strong{color:var(--blue)}.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:15px;align-items:start}.game{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 12px;padding:11px 0;border-bottom:1px solid var(--line)}.game:last-child,.event:last-child,.record:last-child{border-bottom:0}.game b{overflow-wrap:anywhere}.value{font-size:19px;font-weight:800;font-variant-numeric:tabular-nums}.value small{font-size:11px;color:var(--muted);font-weight:500}.meta{grid-column:1/-1;color:var(--muted);font-size:12px;display:flex;flex-wrap:wrap;gap:5px 15px}.meta strong{color:#eff5ff}.bar{grid-column:1/-1;background:#29394d;height:5px;border-radius:5px;overflow:hidden}.bar i{display:block;background:var(--gold);height:100%;border-radius:5px}.bar.green i{background:var(--green)}.badge{display:inline-flex;align-items:center;background:#223753;color:#b9d4ff;border:1px solid #3e5674;padding:3px 8px;border-radius:6px;font-size:11px;white-space:nowrap}.badge.clear{background:#19372e;color:var(--green);border-color:#345d53}.event{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:9px;align-items:center;padding:11px 0;border-bottom:1px solid var(--line)}.avatar{display:grid;place-items:center;background:#27394f;border-radius:10px;width:34px;height:34px;font-size:19px;flex:none}.event b,.who b{display:block;overflow-wrap:anywhere}.event small,.who small,.event time,.record time{display:block;color:var(--muted);font-size:12px;overflow-wrap:anywhere}.event .right{text-align:right;display:grid;justify-items:end;gap:4px}.event time{font-variant-numeric:tabular-nums;font-size:11px;white-space:nowrap}.quick{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:13px}.quick a{border:1px solid var(--line);border-radius:8px;padding:7px 12px;color:var(--muted);font-size:12px}.quick a[aria-current=page]{color:var(--gold);border-color:#827046;background:#302d28}.filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.filters label{display:grid;gap:4px;color:var(--muted);font-size:12px;min-width:0}.filters input,.filters select{width:100%;min-width:0;min-height:42px;padding:8px;background:#101b2a;color:#eff5ff;border:1px solid #3b4e64;border-radius:8px}.filteractions{display:flex;gap:7px;grid-column:1/-1}.note{font-size:12px;color:var(--muted);line-height:1.6}.empty{padding:22px 12px;border:1px dashed var(--line);border-radius:9px;text-align:center;color:var(--muted)}.chart{display:grid;gap:10px}.chartrow{display:grid;grid-template-columns:65px minmax(0,1fr);gap:8px;align-items:center}.chartrow time{font-size:12px;color:var(--muted)}.pair{display:grid;gap:4px}.series{display:grid;grid-template-columns:minmax(0,1fr) 38px;gap:6px;align-items:center}.track{height:7px;border-radius:5px;background:#29394d;overflow:hidden}.track i{height:100%;display:block;background:var(--blue)}.series.play .track i{background:var(--gold)}.series b{text-align:right;font-size:11px;font-variant-numeric:tabular-nums}.legend{display:flex;gap:14px;font-size:12px;color:var(--muted);margin-bottom:13px}.legend span:before{content:\"\";display:inline-block;width:8px;height:8px;background:var(--blue);margin-right:5px;border-radius:2px}.legend span+span:before{background:var(--gold)}details{margin-top:14px;color:var(--muted);font-size:12px}summary{cursor:pointer;padding:7px 0;font-weight:700}.daily{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;border-top:1px solid var(--line);padding:8px 0}.daily b{color:#eff5ff;text-align:right}.record,.record-head{display:grid;grid-template-columns:138px minmax(0,1.3fr) minmax(0,1fr) 64px 55px;gap:10px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}.record-head{font-size:11px;color:var(--muted);padding:0 0 10px}.who{display:flex;align-items:center;gap:8px;min-width:0}.record-game{overflow-wrap:anywhere}.xp{color:var(--muted);font-size:12px;text-align:right;white-space:nowrap}.pager{margin-top:16px}.pager p{margin:0;font-size:12px}.pager .btn{min-height:34px;padding:5px 10px}.foot{font-size:11px;color:var(--muted)}@media(max-width:760px){main{padding:14px 12px 40px}.brand{font-size:17px}.tabs{position:sticky;top:0;z-index:5;margin-bottom:18px}.tabs a{font-size:12px;padding:10px 3px}.head{gap:12px}.head p{font-size:12px}.tools{width:100%;justify-content:space-between}.panel{padding:14px;margin-bottom:12px}.kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.kpi{padding:12px}.kpi strong{font-size:30px}.kpi span,.kpi small{font-size:11px}.split{grid-template-columns:1fr;gap:0}.filters{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.record-head{display:none}.record{grid-template-columns:minmax(0,1fr) auto;gap:5px 9px}.record time{grid-column:1/-1}.record .who{grid-column:1}.record-game{grid-column:1;padding-left:42px;font-size:12px;color:var(--muted)}.record .badge{grid-column:2;grid-row:2;justify-self:end}.record .xp{grid-column:2;grid-row:3}.quick a{padding:6px 9px}}";

const BASE='/dev/stats/';
const NAV=[['live','リアルタイム',BASE],['overview','利用分析',BASE+'overview/'],['history','プレイ履歴',BASE+'history/']];
const kpi=(l,v,d='',tone='')=>'<div class="kpi '+tone+'"><span>'+esc(l)+'</span><strong>'+esc(v)+'</strong>'+(d?'<small>'+esc(d)+'</small>':'')+'</div>';
const box=(title,body,extra='')=>'<section class="panel"><div class="panelhead"><h2>'+esc(title)+'</h2>'+extra+'</div>'+body+'</section>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const badge=a=>'<span class="badge '+(a==='clear'?'clear':'')+'">'+esc(a==='start'?'開始':a==='clear'?'クリア':a)+'</span>';
const av=a=>esc(String(a||'🎮').split('|')[0].slice(0,12));
const bar=(v,max,tone='')=>'<div class="bar '+tone+'"><i style="width:'+Math.min(100,Math.max(0,max?100*v/max:0)).toFixed(2)+'%"></i></div>';
const dateKey=n=>new Date(n+32400000).toISOString().slice(0,10);
const timeOnly=n=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(n));
function shell(req,mode,title,desc,body){
 const nav=NAV.map(([key,label,url])=>'<a href="'+url+'"'+(mode===key?' aria-current="page"':'')+'>'+label+'</a>').join('');
 const tools='<div class="tools"><span id="live-status" class="status" aria-live="polite">更新準備中</span><label class="switch"><input id="live-toggle" type="checkbox" checked> 自動更新</label><button id="live-refresh" type="button">更新</button></div>';
 const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><title>'+esc(title)+' | asobiroom DEV</title><style>'+css+'</style></head><body data-page="'+mode+'"><main><header><a class="brand" href="/dev/"><span class="mark">&gt;_</span>asobiroom DEV<small>ANALYTICS WORKSPACE</small></a><a class="btn" href="/dev/">← DEVトップ</a></header><nav class="tabs" aria-label="利用統計メニュー">'+nav+'</nav><div class="head"><div><div class="eyebrow">'+(mode==='live'?'LIVE MONITOR':mode==='overview'?'PERIOD REPORT':'PLAYER ACTIVITY')+'</div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'+tools+'</div>'+body+'<footer class="foot">管理者専用 / 本番の記録のみ / 日本時間（JST）</footer></main><script src="/dev/stats/live.js" defer></script></body></html>';
 return new Response(req.method==='HEAD'?null:html,{headers:{...H,'Content-Type':'text/html; charset=utf-8'}});
}
const periods=[['today','今日'],['yesterday','昨日'],['week','今週'],['month','今月'],['all','全期間'],['custom','指定期間']];
function filterBox(path,period,from,to,fields='',other={}){
 const quick=periods.map(([v,l])=>'<a href="'+path+'?'+esc(new URLSearchParams({...other,period:v}).toString())+'"'+(period===v&&!from&&!to?' aria-current="page"':'')+'>'+l+'</a>').join('');
 return box('期間・絞り込み','<div class="quick">'+quick+'</div><form method="get" action="'+path+'" class="filters"><label>集計期間<select name="period">'+opts(periods,period)+'</select></label><label>開始日<input type="date" name="from" value="'+esc(from)+'"></label><label>終了日<input type="date" name="to" value="'+esc(to)+'"></label>'+fields+'<div class="filteractions"><button class="primary" type="submit">適用</button><a class="btn" href="'+path+'">リセット</a></div></form>');
}
export function history(req,env){
  return historyView(req,env,{H,GAMES,esc,fmt,opts,safeName,kpi,box,empty,badge,av,shell,filterBox});
}

const grains=[['auto','自動'],['hour','1時間'],['day','1日'],['week','1週間'],['month','1か月']];
const metrics=[['counts','延べ訪問・プレイ回数'],['unique','訪問・プレイブラウザ数'],['history','プレイ開始・クリア履歴']];
function graphConfig(q,period,lo,hi){
 const requested=grains.some(([v])=>v===q.get('grain'))?q.get('grain'):'auto';
 const span=(hi-lo)/86400000;
 return {requested,grain:requested==='auto'?((period==='today'||period==='yesterday'||(lo>0&&span<=2))?'hour':lo>0&&span<=62?'day':lo>0&&span<=730?'week':'month'):requested,metric:metrics.some(([v])=>v===q.get('metric'))?q.get('metric'):'counts',type:q.get('chart')==='bar'?'bar':'line',game:Object.hasOwn(GAMES,q.get('chartGame')||'')?q.get('chartGame'):''};
}
function graphParams(c){return {grain:c.requested,metric:c.metric,chart:c.type,chartGame:c.game};}
const hiddenFields=o=>Object.entries(o).map(([k,v])=>'<input type="hidden" name="'+k+'" value="'+esc(v)+'">').join('');
function graphForm(c,period,from,to){
 return box('グラフ設定','<form method="get" action="'+BASE+'overview/" class="filters">'+hiddenFields({period,from,to})+'<label>集計単位<select name="grain">'+opts(grains,c.requested)+'</select></label><label>表示データ<select name="metric">'+opts(metrics,c.metric)+'</select></label><label>グラフ形式<select name="chart">'+opts([['line','折れ線グラフ'],['bar','棒グラフ']],c.type)+'</select></label><label>対象ゲーム<select name="chartGame">'+opts([['','全ゲーム'],...Object.entries(GAMES)],c.game)+'</select></label><div class="filteractions"><button class="primary" type="submit">グラフに反映</button></div></form><p class="note">ゲーム指定時、訪問数はサイト全体、プレイ数は選択ゲームの記録です。</p>');
}
const J=32400000,D=86400000;
function bucket(n,g){const j=new Date(n+J),d=Math.floor((n+J)/D)*D-J;return g==='hour'?Math.floor((n+J)/3600000)*3600000-J:g==='day'?d:g==='week'?d-((j.getUTCDay()+6)%7)*D:Date.UTC(j.getUTCFullYear(),j.getUTCMonth(),1)-J;}
function nextBucket(n,g,k=1){const j=new Date(n+J);return g==='month'?Date.UTC(j.getUTCFullYear(),j.getUTCMonth()+k,1)-J:n+k*(g==='hour'?3600000:g==='day'?D:7*D);}
function bkey(n,g){const s=new Date(n+J).toISOString();return g==='hour'?s.slice(0,13)+':00':g==='month'?s.slice(0,7):s.slice(0,10);}
function bsql(col,g){const t=col+"/1000,'unixepoch','+9 hours'";return g==='hour'?"strftime('%Y-%m-%dT%H:00',"+t+")":g==='day'?"date("+t+")":g==='week'?"date("+t+",'weekday 0','-6 days')":"strftime('%Y-%m',"+t+")";}
// The three event logs are append-only. Probe their tails before reading the
// report so a concurrent append cannot be mistaken for an already-rendered row.
// The browser still forces a complete refresh every minute (aliases, edits, etc.).
async function overviewVersion(db) {
 const row=await db.prepare(`SELECT
   (SELECT id FROM zero_events ORDER BY rowid DESC LIMIT 1) AS counts,
   (SELECT id FROM community_events ORDER BY rowid DESC LIMIT 1) AS events,
   (SELECT id FROM dev_usage_events ORDER BY rowid DESC LIMIT 1) AS usage`).first();
 return JSON.stringify([row.counts,row.events,row.usage]);
}

async function graphWindow(db,c,lo,hi) {
 if(hi<=lo)return null;
 const oldest=lo ? null : await db.prepare("SELECT MIN(t) oldest FROM (SELECT MIN(created) t FROM zero_events UNION ALL SELECT MIN(created) FROM community_events UNION ALL SELECT MIN(created) FROM dev_usage_events)").first();
 const effective=lo||Math.min(Number(oldest?.oldest||hi-1),hi-1);
 let g=c.grain;if(c.requested==='auto'&&!lo){const span=(hi-effective)/D;g=span<=2?'hour':span<=62?'day':span<=730?'week':'month';}
 const first=bucket(effective,g),last=bucket(hi-1,g),cut=Math.max(first,nextBucket(last,g,-119)),start=Math.max(effective,cut);
 return {first,last,cut,start,g};
}

// One range scan and one JSON expansion. Older events share a NULL bucket
// so totals still span the entire selection when the chart clips at 120 points.
async function readCounts(db,lo,hi,c,window,keyMap) {
 const keys=['site_visit',...Object.keys(keyMap)];
 const chart=c.metric==='counts' && window;
 const key=chart ? "CASE WHEN e.created>=? THEN "+bsql('e.created',window.g)+" END" : 'NULL';
 const query=`SELECT ${key} k, j.key metric, SUM(CAST(j.value AS INTEGER)) n
   FROM zero_events e, json_each(e.delta_json) j
   WHERE e.created>=? AND e.created<? AND j.key IN (${keys.map(()=>'?').join(',')})
   GROUP BY k,j.key`;
 const {results}=await countsRows(db,lo,hi,keys,chart?window.g:null,chart?window.start:null,()=>db.prepare(query).bind(...(chart?[window.start]:[]),lo,hi,...keys).all());
 const totals={}, buckets=new Map();
 for(const {k,metric,n} of results){
   totals[metric]=(totals[metric]||0)+Number(n);
   if(k==null)continue;
   const point=buckets.get(k)||{k,a:0,b:0};
   if(metric==='site_visit')point.a+=Number(n);
   else if(!c.game||keyMap[metric]===c.game)point.b+=Number(n);
   buckets.set(k,point);
 }
 return {totals,points:[...buckets.values()]};
}

// Group once by browser, without returning IDs. A play of an unlisted game
// still contributes to the overall player count. Game keys are bound parameters.
async function browserReport(db,lo,hi,games) {
 const flags=games.map((_,i)=>`MAX(kind='play' AND game=?) AS g${i}`);
 const columns=games.map((_,i)=>`COUNT(*) FILTER(WHERE g${i}) AS p${i},
   COUNT(*) FILTER(WHERE g${i} AND visited) AS m${i}`);
 const row=await db.prepare(`WITH browsers AS (
   SELECT MAX(kind='visit') AS visited, MAX(kind='play') AS played,${flags.join(',')}
   FROM dev_usage_events WHERE created>=? AND created<? GROUP BY browser_id
 ) SELECT COUNT(*) FILTER(WHERE visited) AS visits,
   COUNT(*) FILTER(WHERE played) AS players,
   COUNT(*) FILTER(WHERE visited AND played) AS matched,${columns.join(',')}
   FROM browsers`).bind(...games,lo,hi).first();
 const browserGames=Object.fromEntries(games.map((game,i)=>[game,{players:row['p'+i],matched:row['m'+i]}]));
 return {anonymous:row,browserGames};
}

async function trendGraph(env,c,hi,window,points,coverage){
 if(!window)return box('利用状況の推移',empty('開始日と終了日を確認してください。'));
 const {first,last,cut,start,g}=window,pts=[];
 for(let n=cut;n<=last&&pts.length<120;n=nextBucket(n,g))pts.push({key:bkey(n,g),n,end:nextBucket(n,g),a:0,b:0});
 const ex=bsql(c.metric==='counts'?'e.created':c.metric==='unique'?'created':'c.created',g);
 let r,labels;
 if(c.metric==='counts'){
 r={results:points};
 labels=['延べ訪問数',c.game?GAMES[c.game]+' プレイ回数':'延べプレイ数'];
 }else if(c.metric==='unique'){
 r=await env.DB.prepare("SELECT "+ex+" k,COUNT(DISTINCT CASE WHEN kind='visit' THEN browser_id END) a,COUNT(DISTINCT CASE WHEN kind='play' AND (?='' OR game=?) THEN browser_id END) b FROM dev_usage_events WHERE created>=? AND created<? GROUP BY k").bind(c.game,c.game,start,hi).all();
 labels=['訪問ブラウザ数',c.game?GAMES[c.game]+' プレイブラウザ数':'プレイブラウザ数'];
 }else{
 r=await env.DB.prepare("SELECT "+ex+" k,SUM(c.action='start') a,SUM(c.action='clear') b FROM community_events c WHERE c.created>=? AND c.created<? AND (?='' OR c.game=?) GROUP BY k").bind(start,hi,c.game,c.game).all();
 labels=['プレイ開始履歴','クリア履歴'];
 }
 const rows=Object.fromEntries(r.results.map(p=>[p.k,p]));
 for(const p of pts){if(c.metric==='unique'&&(!coverage?.n||Math.min(p.end,hi)<=coverage.first)){p.a=null;p.b=null;}else{p.a=Number(rows[p.key]?.a||0);p.b=Number(rows[p.key]?.b||0);}}
 const vals=pts.flatMap(p=>[p.a,p.b]).filter(v=>v!==null),max=Math.max(1,...vals),step=Math.max(1,Math.ceil(max/4)),top=step*4;
 const W=Math.max(580,Math.min(1500,pts.length*(c.type==='bar'?24:13))),H=274,L=55,R=15,T=15,B=35,iw=W-L-R,ih=H-T-B,dx=iw/Math.max(1,pts.length),x=i=>L+(i+.5)*dx,y=n=>T+ih-n/top*ih,colors=['#83b9ff','#f5ce75'];
 const grid=Array.from({length:5},(_,i)=>{const v=step*i,yy=y(v);return '<line x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'" stroke="#29394d"/><text x="'+(L-7)+'" y="'+(yy+4)+'" text-anchor="end" fill="#a7b7ca" font-size="11">'+fmt(v)+'</text>';}).join('');
 const every=Math.max(1,Math.ceil(pts.length/Math.max(4,Math.floor(iw/82))));
 const ticks=pts.map((p,i)=>i%every===0?'<text x="'+x(i)+'" y="'+(H-10)+'" text-anchor="middle" fill="#a7b7ca" font-size="10">'+esc(g==='hour'?p.key.slice(5,10).replace('-','/')+' '+p.key.slice(11):g==='month'?p.key:p.key.slice(5).replace('-','/'))+'</text>':'').join('');
 let marks='';
 for(const [s,k] of ['a','b'].entries()){
  if(c.type==='bar'){const bw=Math.max(1,Math.min(14,dx*.34));marks+=pts.map((p,i)=>p[k]===null?'':'<rect x="'+(x(i)+(s===0?-bw-1:1))+'" y="'+y(p[k])+'" width="'+bw+'" height="'+Math.max(0,T+ih-y(p[k]))+'" rx="2" fill="'+colors[s]+'"><title>'+esc(p.key+' '+labels[s]+': '+fmt(p[k]))+'</title></rect>').join('');}
  else{let d='',prev=false;for(let i=0;i<pts.length;i++){const p=pts[i];if(p[k]===null){prev=false;continue;}d+=(prev?' L ':' M ')+x(i)+' '+y(p[k]);prev=true;}marks+='<path d="'+d+'" fill="none" stroke="'+colors[s]+'" stroke-width="2.5" stroke-linejoin="round"/>'+pts.map((p,i)=>p[k]===null?'':'<circle cx="'+x(i)+'" cy="'+y(p[k])+'" r="'+(pts.length>60?2:3)+'" fill="'+colors[s]+'"><title>'+esc(p.key+' '+labels[s]+': '+fmt(p[k]))+'</title></circle>').join('');}
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="'+esc(labels.join('と')+'の推移')+'">'+grid+ticks+marks+'</svg>';
 const table=pts.slice().reverse().map(p=>'<div class="daily"><span>'+esc(p.key.replace('T',' '))+'</span><b>'+esc(p.a===null?'未計測':fmt(p.a))+'</b><b>'+esc(p.b===null?'未計測':fmt(p.b))+'</b></div>').join('');
 const note=(cut>first?'最新120区間を表示。期間を狭めるか集計単位を変更してください。 ':'')+(pts.length&&hi<pts[pts.length-1].end?'最後の区間は集計途中。 ':'')+(c.metric==='unique'?'区間ごとに重複を除外。計測開始以前は未計測、開始を含む区間は途中からの記録です。':c.metric==='history'?'公開記録に参加したプレイヤーの履歴のみ。':'従来の匿名回数記録。未送信の記録は含みません。');
 return box('利用状況の推移','<div class="legend"><span>'+esc(labels[0])+'</span><span>'+esc(labels[1])+'</span></div><div style="overflow-x:auto;max-width:100%">'+(vals.length?svg:empty('この期間の計測データはありません。'))+'</div><p class="note">'+esc(note)+'</p><details><summary>数値データ（'+pts.length+'区間）</summary><div class="daily"><span>区間開始（JST）</span><b>'+esc(labels[0])+'</b><b>'+esc(labels[1])+'</b></div>'+table+'</details>','<span class="sub">'+esc(grains.find(([v])=>v===g)[1]+'ごと・'+(c.type==='bar'?'棒':'折れ線'))+'</span>');
}
const overviewCache=readCache({ttl:10000,max:16}),versionCache=readCache({ttl:5000,max:1}),liveCache=readCache({ttl:2000,max:1});
 export async function overview(req,env){
   // Manual navigation and refresh always recompute; simultaneous automatic
   // requests for identical filters share the aggregate response.
   if(req.method!=='GET'||req.headers.get('X-Asobi-Auto')!=='1')return overviewRender(req,env);
   const u=new URL(req.url); const key=u.pathname+u.search;
   if(key.length>2048)return overviewRender(req,env);
   try {
     const value=await overviewCache(key,async()=>{
       const r=await overviewRender(req,env);
       if(!r.ok){const e=new Error('overview failed');e.response=r;throw e;}
       return {body:await r.text(),status:r.status,headers:[...r.headers]};
     });
     return new Response(value.body,{status:value.status,headers:value.headers});
   }catch(e){return e.response||new Response('統計の取得に失敗しました。再読み込みしてください。',{status:500,headers:H});}
 }
 async function overviewRender(req,env){
 if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers:H});
 const u=new URL(req.url);try{
 const q=u.searchParams;const name=(q.get('name')||'').trim().slice(0,80),game=(q.get('game')||'').slice(0,64),action=['start','clear'].includes(q.get('action'))?q.get('action'):'';
 const from=q.get('from')||'',to=q.get('to')||'',sort=['old','name','game','xp'].includes(q.get('sort'))?q.get('sort'):'new';
 const limit=[25,50,100].includes(Number(q.get('size')))?Number(q.get('size')):50;
 const period=['today','week','month','all','yesterday','custom'].includes(q.get('period'))?q.get('period'):'today';
 const now=Date.now(),j=new Date(now+32400000),today=Math.floor((now+32400000)/86400000)*86400000-32400000;
 const since=period==='yesterday'?today-86400000:period==='today'?today:period==='week'?today-((j.getUTCDay()+6)%7)*86400000:period==='month'?Date.UTC(j.getUTCFullYear(),j.getUTCMonth(),1)-32400000:0;
 const keyMap={yacht_play:'yacht',otoshidama_gacha_play:'otoshidama-gacha',plays:'zero-dive',kyudo_play:'kyudo',darts_play:'darts',dobon_play:'dobon-quiz',sector_play:'sector-09',sector02_play:'sector-02',sector03_play:'sector-03',billiards_play:'billiards',bowling_play:'bowling',crystal_pop_play:'crystal-pop',homerun_impact_play:'homerun-impact',gunman_play:'gunman',choice_ten_play:'choice-ten'};
 const lo=Math.max(since,Number.isFinite(day(from))?day(from):0),hi=Math.min(period==='yesterday'?today:now+1,Number.isFinite(day(to))?day(to)+86400000:Infinity);
 if(req.method==='HEAD')return new Response(null,{headers:{...H,'Content-Type':'text/html; charset=utf-8'}});
 const cfg=graphConfig(q,period,lo,hi);
 const [version,window]=await Promise.all([overviewVersion(env.DB),graphWindow(env.DB,cfg,lo,hi)]);
 const [{totals,points},{anonymous,browserGames},coverage,gamePeople]=await Promise.all([
 readCounts(env.DB,lo,hi,cfg,window,keyMap),
 browserReport(env.DB,lo,hi,Object.values(keyMap)),
 env.DB.prepare('SELECT created AS first,1 AS n FROM dev_usage_events ORDER BY created LIMIT 1').first(),
 env.DB.prepare("SELECT c.game,COUNT(DISTINCT CASE WHEN c.action='start' THEN COALESCE(a.player_id,c.player_id) END) players,SUM(c.action='start') starts,SUM(c.action='clear') clears FROM community_events c LEFT JOIN player_aliases a ON a.alias_id=c.player_id WHERE c.created>=? AND c.created<? GROUP BY c.game").bind(lo,hi).all()
 ]);

 const hasCoverage=!!coverage?.n&&hi>coverage.first;
 const percent=(n,d)=>d>0?(100*n/d).toFixed(1)+'%':'—';
 const coverageNote=coverage?.n?'匿名計測の初回記録：'+esc(dt(coverage.first))+'。その日以前は未計測。':'匿名ブラウザ計測は新設済み。初回の記録を受信するまでは未計測です。';

 const people=Object.fromEntries(gamePeople.results.map(x=>[x.game,x]));
 const playTotal=Object.keys(keyMap).reduce((n,k)=>n+Number(totals[k]||0),0),visits=Number(totals.site_visit||0);

 const max=Math.max(1,...Object.keys(keyMap).map(k=>Number(totals[k]||0)));
 const gameCards=Object.entries(keyMap).sort((a,b)=>(totals[b[0]]||0)-(totals[a[0]]||0)).map(([k,g])=>'<div class="game"><b>'+esc(GAMES[g]||g)+'</b><div class="value">'+fmt(totals[k])+' <small>回</small></div>'+bar(totals[k]||0,max)+'<div class="meta"><span>プレイブラウザ <strong>'+esc(hasCoverage?fmt(browserGames[g]?.players):'—')+'</strong></span><span>利用率 <strong>'+esc(hasCoverage?percent(browserGames[g]?.matched||0,anonymous.visits):'—')+'</strong></span><span>記録のあるプレイヤー <strong>'+fmt(people[g]?.players)+'</strong></span><span>クリア <strong>'+fmt(people[g]?.clears)+'</strong></span></div></div>').join('');
 const graph=await trendGraph(env,cfg,hi,window,points,coverage);
 const content='<div class="kpis">'+kpi('延べ訪問数',fmt(visits),'従来の訪問記録','blue')+kpi('延べプレイ数',fmt(playTotal),'従来のプレイ記録')+kpi('訪問ブラウザ数',hasCoverage?fmt(anonymous.visits):'—','匿名・重複除外','blue')+kpi('プレイブラウザ数',hasCoverage?fmt(anonymous.players):'—','匿名・重複除外')+kpi('訪問→ゲーム利用率',hasCoverage?percent(anonymous.matched,anonymous.visits):'—','同一期間の匿名計測','green')+'</div><p class="note">'+esc(coverageNote)+'　匿名計測と従来の回数は別の集計です。ブラウザ数は実人数ではありません。</p>'+graph+box('ゲーム別ランキング',gameCards,'<span class="sub">プレイ回数順</span>');
 return shell(req,'overview','利用分析','期間ごとの利用状況と、ゲームの人気を確認。',filterBox(BASE+'overview/',period,from,to,hiddenFields(graphParams(cfg)),graphParams(cfg))+graphForm(cfg,period,from,to)+'<div id="page-data" data-version="'+esc(version+'|'+dateKey(now))+'">'+content+'</div>');
 }catch(e){console.error('DEV analytics query failed',e?.message);return new Response('統計の取得に失敗しました。再読み込みしてください。',{status:500,headers:H});}
}
export async function live(req,env){
   if(req.method!=='GET'||req.headers.get('X-Asobi-Auto')!=='1'||new URL(req.url).searchParams.get('check')==='overview')return liveRender(req,env);
   try{
     const value=await liveCache('live',async()=>{
       const r=await liveRender(req,env);
       if(!r.ok){const e=new Error('live failed');e.response=r;throw e;}
       return await r.json();
     });return Response.json(value,{headers:H});
   }catch(e){return e.response||Response.json({error:'unavailable'},{status:503,headers:H});}
 }
 async function liveRender(req,env){
 if(req.method!=='GET')return new Response('Method not allowed',{status:405,headers:H});
 try{
 if(new URL(req.url).searchParams.get('check')==='overview'){
   return Response.json({version:await versionCache("overview",()=>overviewVersion(env.DB),{force:req.headers.get("X-Asobi-Auto")!=="1"})},{headers:H});
 }
 const now=Date.now(),since=now-90000;
 const [presence,latest,versions]=await Promise.all([
 env.DB.prepare("SELECT game,COUNT(*) n,COALESCE(SUM(playing),0) playing FROM dev_presence WHERE seen>=? GROUP BY game").bind(since).all(),
 env.DB.prepare("SELECT c.id,c.name recorded_name,COALESCE(p.name,c.name) name,c.game,c.action,c.created,c.avatar FROM community_events c LEFT JOIN player_aliases a ON a.alias_id=c.player_id LEFT JOIN player_profiles p ON p.player_id=COALESCE(a.player_id,c.player_id) ORDER BY c.created DESC,c.id DESC LIMIT 12").all(),
 env.DB.batch([env.DB.prepare('SELECT id,created FROM zero_events ORDER BY created DESC LIMIT 1'),env.DB.prepare('SELECT id,received FROM dev_usage_events ORDER BY received DESC LIMIT 1')])
 ]);
 const online=presence.results.reduce((n,r)=>n+Number(r.n),0),playing=presence.results.reduce((n,r)=>n+Number(r.playing),0);
 const games=Object.keys(GAMES).map(g=>{const row=presence.results.find(r=>r.game===g);return {game:g,n:Number(row?.n||0),playing:Number(row?.playing||0)};}).sort((a,b)=>b.playing-a.playing||b.n-a.n);

 const gameCards=games.filter(r=>r.n>0).map(r=>'<div class="game"><b>'+esc(GAMES[r.game])+'</b><div class="value">'+fmt(r.playing)+' <small>プレイ中</small></div>'+bar(r.playing,Math.max(1,playing),'green')+'<div class="meta">ゲーム画面閲覧中 <strong>'+fmt(r.n)+'</strong></div></div>').join('');
 const idle=games.filter(r=>r.n===0).map(r=>'<div class="game"><b>'+esc(GAMES[r.game])+'</b><span class="value">0</span></div>').join('');
 const feed=latest.results.map(r=>'<div class="event"><span class="avatar">'+av(r.avatar)+'</span><div><b>'+esc(safeName(r.name))+'</b><small>'+esc(GAMES[r.game]||r.game)+'</small></div><div class="right">'+badge(r.action)+'<time>'+esc(dt(r.created))+'</time></div></div>').join('');
 const html='<div class="kpis">'+kpi('オンライン',fmt(online),'直近90秒の接続','green')+kpi('ゲーム画面閲覧中',fmt(games.reduce((n,r)=>n+r.n,0)),'ブラウザ単位','blue')+kpi('プレイ中（推定）',fmt(playing),'開始・操作状況から推定')+'</div><div class="split">'+box('現在のゲーム利用状況',(gameCards||empty('現在、接続を確認できたゲームはありません。'))+'<details><summary>利用者0のゲーム（'+games.filter(r=>r.n===0).length+'件）</summary>'+idle+'</details>')+box('最新のプレイ速報',feed||empty('記録なし'),'<a class="btn" href="'+BASE+'history/">全履歴 →</a>')+'</div><p class="note">最新12件の履歴を表示。過去の記録も含みます。オンライン・プレイ中は匿名のブラウザ単位の推定値で、未対応・計測拒否の端末は含みません。0は接続確認がない状態です。</p>';
 const head=latest.results[0];
 const version=[versions[0].results[0]||null,head?{id:head.id,created:head.created}:null,versions[1].results[0]||null];
 return Response.json({html,version:JSON.stringify(version)},{headers:H});
 }catch(e){console.error('DEV live query failed',e?.message);return Response.json({error:'live_failed'},{status:500,headers:H});}
}
export async function livePage(req,env){if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers:H});let data;try{const r=await live(new Request(req.url,{method:'GET'}),env);if(r.ok)data=await r.json();}catch{}return shell(req,'live','リアルタイム','今の接続状況と最新のプレイ速報。5秒間隔で更新。','<div id="page-data">'+(data?.html||empty('最新情報を取得できません。更新ボタンで再試行してください。'))+'</div>');}
export function liveScript(){return new Response("if(document.body.dataset.page==='history'){(function monitorHistory() {\n  const toggle = document.getElementById('live-toggle');\n  const status = document.getElementById('live-status');\n  const button = document.getElementById('live-refresh');\n  const message = document.getElementById('history-message');\n  let data = document.getElementById('page-data');\n  if (!toggle || !status || !button || !message || !data) return;\n\n  const key = 'asobiroom-dev-live';\n  const period = 30000;\n  const formatter = new Intl.DateTimeFormat('ja-JP', {\n    timeZone: 'Asia/Tokyo',\n    hour: '2-digit',\n    minute: '2-digit',\n    second: '2-digit',\n    hourCycle: 'h23',\n  });\n  const initial = data.dataset.state;\n  const disclosure = document.getElementById('history-filters');\n  if (initial === 'ready' && disclosure && window.matchMedia('(min-width: 860px)').matches) {\n    disclosure.open = true;\n  }\n  const form = document.querySelector('form.filters');\n  let active,\n    timer,\n    due = 0,\n    failures = 0,\n    signedOut = false,\n    suspended = false;\n  let lastSuccess = initial === 'ready' ? formatter.format(Date.now()) : '';\n  let issue = initial === 'limit' ? '本日の利用上限' : initial === 'retry' ? '再試行待ち' : '';\n  try {\n    toggle.checked = localStorage.getItem(key) !== 'off';\n  } catch {}\n  // Selecting a preset after a date search should not keep an old range.\n  form?.addEventListener('change', ({ target }) => {\n    if (target.name === 'period' && target.value !== 'custom') {\n      form.elements.from.value = form.elements.to.value = '';\n    }\n    if (['from', 'to'].includes(target.name) && target.value) form.elements.period.value = 'custom';\n  });\n  if (initial === 'invalid') {\n    toggle.disabled = button.disabled = true;\n    status.textContent = '日付を確認してください';\n    return;\n  }\n  function display() {\n    status.dataset.state = issue ? 'error' : toggle.checked ? 'ok' : '';\n    status.textContent =\n      issue || (toggle.checked ? '自動更新中' : '自動更新停止中') + (lastSuccess ? ' · ' + lastSuccess : '');\n  }\n  function schedule(delay) {\n    clearTimeout(timer);\n    if (delay !== undefined) due = Date.now() + delay;\n    if (!toggle.checked || active || document.hidden || suspended || signedOut || !navigator.onLine) return;\n    timer = setTimeout(() => refresh(false), Math.max(0, due - Date.now()));\n  }\n  function signIn() {\n    signedOut = true;\n    data.replaceChildren();\n    issue = 'ログインを確認してください';\n    toggle.disabled = true;\n    button.textContent = '再ログイン';\n    message.hidden = false;\n    message.textContent = 'DEVに再度ログインして履歴を開いてください。';\n  }\n  function stale(reason, details) {\n    issue = reason;\n    message.hidden = false;\n    message.textContent = (lastSuccess ? lastSuccess + ' 時点の履歴を表示中です。' : '') + details;\n  }\n  function healthy(doc) {\n    if (doc) {\n      data.replaceWith(doc);\n      data = doc;\n    }\n    failures = 0;\n    issue = '';\n    lastSuccess = formatter.format(Date.now());\n    message.textContent = '';\n    message.hidden = true;\n  }\n  async function refresh(force) {\n    if (signedOut) return location.reload();\n    if (active || document.hidden || suspended || (!force && !toggle.checked)) return;\n    clearTimeout(timer);\n    const controller = new AbortController();\n    active = controller;\n    button.disabled = true;\n    status.textContent = '確認中…';\n    const timeout = setTimeout(() => controller.abort(), 15000);\n    let delay = period;\n    try {\n      const headers = {};\n      if (!force && data.dataset.version) headers['X-Asobi-History'] = data.dataset.version;\n      const response = await fetch(location.href, {\n        credentials: 'same-origin',\n        cache: 'no-store',\n        redirect: 'manual',\n        signal: controller.signal,\n        headers,\n      });\n      if (response.status === 204 && headers['X-Asobi-History']) return healthy();\n      if ([401, 403].includes(response.status) || response.type === 'opaqueredirect') return signIn();\n      if (!response.headers.get('Content-Type')?.includes('text/html')) throw Error('unavailable');\n      const page = new DOMParser().parseFromString(await response.text(), 'text/html');\n      const fresh = page.querySelector('body[data-page=\"history\"] #page-data');\n      if (!fresh && response.ok) return signIn();\n      if (response.status === 503 && fresh?.dataset.state === 'limit') {\n        delay = Math.max(1000, Number(response.headers.get('Retry-After') || fresh.dataset.retry || 60) * 1000);\n        const reset = fresh.querySelector('strong')?.textContent || '利用枠のリセット時刻';\n        if (!lastSuccess) {\n          data.replaceWith(fresh);\n          data = fresh;\n          issue = '本日の利用上限';\n          message.hidden = true;\n        } else stale('本日の利用上限', reset + '以降に更新できます。');\n        return;\n      }\n      if (!response.ok || fresh?.dataset.state !== 'ready') throw Error('unavailable');\n      healthy(fresh);\n    } catch {\n      if (suspended || document.hidden) return;\n      delay = Math.min(300000, 60000 * 2 ** Math.min(3, failures++));\n      stale('更新できませんでした', '接続を確認してから「更新」を押してください。');\n    } finally {\n      clearTimeout(timeout);\n      button.disabled = false;\n      active = null;\n      display();\n      schedule(delay);\n    }\n  }\n  toggle.addEventListener('change', () => {\n    try {\n      localStorage.setItem(key, toggle.checked ? 'on' : 'off');\n    } catch {}\n    display();\n    schedule();\n  });\n  button.addEventListener('click', () => refresh(true));\n  document.addEventListener('visibilitychange', () => schedule());\n  window.addEventListener('online', () => schedule());\n  window.addEventListener('offline', () => clearTimeout(timer));\n  window.addEventListener('pagehide', () => {\n    suspended = true;\n    clearTimeout(timer);\n    active?.abort();\n  });\n  window.addEventListener('pageshow', () => {\n    suspended = false;\n    schedule();\n  });\n  display();\n  // The server already sent the first page. No immediate second fetch.\n  schedule(Number(data.dataset.retry) * 1000 || period);\n})()}else "+"\n(()=>{const t=document.getElementById('live-toggle'),s=document.getElementById('live-status'),b=document.getElementById('live-refresh'),d=document.getElementById('page-data');if(!t||!s||!b||!d)return;const mode=document.body.dataset.page;let busy=false,version=d.dataset.version||null,last=Date.now();try{t.checked=localStorage.getItem('asobiroom-dev-live')!=='off'}catch{}const stamp=()=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());async function refresh(force=false){if(busy||(!force&&(!t.checked||document.hidden)))return;busy=true;try{const r=await fetch(mode==='overview'?'/dev/stats/live?check=overview':'/dev/stats/live',{cache:'no-store',credentials:'same-origin',headers:force?{}:{'X-Asobi-Auto':'1'}});if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('login');const a=await r.json();if((mode==='live'&&typeof a.html!=='string')||typeof a.version!=='string')throw Error('invalid');const v=a.version+'|'+new Date(Date.now()+32400000).toISOString().slice(0,10);if(mode==='live'){const doc=new DOMParser().parseFromString(a.html,'text/html');const opened=[...d.querySelectorAll('details')].map(e=>e.open);d.replaceChildren(...doc.body.childNodes);d.querySelectorAll('details').forEach((e,i)=>e.open=!!opened[i]);}else if(force||(Date.now()-last>=30000&&version!==v)||Date.now()-last>=60000){const response=await fetch(location.href,{cache:'no-store',credentials:'same-origin',headers:force?{}:{'X-Asobi-Auto':'1'}});if(!response.ok)throw Error('data');const parsed=new DOMParser().parseFromString(await response.text(),'text/html').getElementById('page-data');if(!parsed)throw Error('login');const opened=[...d.querySelectorAll('details')].map(e=>e.open);d.replaceChildren(...parsed.childNodes);d.querySelectorAll('details').forEach((e,i)=>e.open=!!opened[i]);last=Date.now();version=v;}if(mode==='live')version=v;s.dataset.state='ok';s.textContent=(t.checked?'自動更新中':'手動更新')+' · '+stamp();}catch{s.dataset.state='error';s.textContent='更新失敗・接続を確認';}finally{busy=false}}t.addEventListener('change',()=>{try{localStorage.setItem('asobiroom-dev-live',t.checked?'on':'off')}catch{}if(t.checked)void refresh(true);else{s.dataset.state='';s.textContent='自動更新停止中'}});b.addEventListener('click',()=>refresh(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()});setInterval(()=>refresh(),mode==='overview'?15000:5000);s.textContent=t.checked?'自動更新中 · '+stamp():'自動更新停止中';})();\n",{headers:{...H,'Content-Type':'application/javascript; charset=utf-8'}});}
