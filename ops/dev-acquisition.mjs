// Mounted only inside the authenticated DEV control route. Never expose the GSC secret.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':Number(v).toLocaleString('ja-JP');
const pct=(n,d)=>d>0?(100*n/d).toFixed(2)+'%':'—';
const DAY=86400000;
const games={
  'ore-sushi':'俺は回転寿司。',
  yacht:'ヨット',
  '':'ホーム','otoshidama-gacha':'お年玉ガチャ','new-year-jump':'年越しジャンプ 2027',
  'gravity-crash':'GRAVITY CRASH',shogi:'3D将棋',reversi:'3Dリバーシ',
  kyudo:'弓道','zero-dive':'深海ゼロダイブ',darts:'ダーツ','dobon-quiz':'ドボンクイズ','sector-09':'隔離区画01','sector-01':'隔離区画01','sector-02':'隔離区画02','sector-03':'隔離区画03｜無音倉庫',
  billiards:'ビリヤード',bowling:'ボウリング','crystal-pop':'クリスタル・ポップ','homerun-impact':'ホームラン',gunman:'早撃ちガンマン','choice-ten':'2択ラッシュ','hanger-toss':'HANGER TOSS'
};
const label=g=>games[g]||g;
const src={search:'検索エンジン（推定）',direct:'直接・参照元なし',social:'SNS',other:'その他',internal:'内部・初回不明'};
const panel=(t,b)=>'<section class="panel"><h2>'+esc(t)+'</h2>'+b+'</section>';
const note=t=>'<p class="note">'+esc(t)+'</p>';
const kpi=(t,v)=>'<div class="kpi"><small>'+esc(t)+'</small><b>'+esc(v)+'</b></div>';
const kpis=(...r)=>'<div class="kpis">'+r.join('')+'</div>';
const table=(h,r)=>r.length?'<div class="scroll"><table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':note('該当する計測記録がありません。');
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const enc=x=>b64(new TextEncoder().encode(JSON.stringify(x)));
let cachedToken=null;
async function accessToken(secret){
  const sa=typeof secret==='string'?JSON.parse(secret):secret;
  if(!sa?.client_email||!sa?.private_key)throw Error('invalid credential');
  if(cachedToken?.email===sa.client_email&&cachedToken.expires>Date.now()+60000)return cachedToken.token;
  const now=Math.floor(Date.now()/1000);
  const assertion=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:sa.client_email,scope:'https://www.googleapis.com/auth/webmasters.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const pem=sa.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),x=>x.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const sig=b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(assertion))));
  const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion+'.'+sig}),signal:AbortSignal.timeout(7000)});
  if(!res.ok)throw Error('oauth failure');
  const data=await res.json();if(!data.access_token)throw Error('oauth failure');
  cachedToken={email:sa.client_email,token:data.access_token,expires:Date.now()+Math.min(Number(data.expires_in)||3600,3600)*1000};return cachedToken.token;
}
function ptDay(now){const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const a=Object.fromEntries(p.map(x=>[x.type,x.value]));return a.year+'-'+a.month+'-'+a.day;}
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
export async function googleReport(env,days,now=new Date()){
  if(!env.GSC_SERVICE_ACCOUNT)return {status:'unconnected'};
  try{
    const token=await accessToken(env.GSC_SERVICE_ACCOUNT);
    const end=shift(ptDay(now),-3),start=shift(end,1-days);
    const property='sc-domain:asobiroom.net';
    const url='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/searchAnalytics/query';
    const get=async(dimensions,rowLimit)=>{const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({startDate:start,endDate:end,type:'web',dataState:'final',dimensions,rowLimit}),signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('search console request failed');const j=await r.json();return Array.isArray(j.rows)?j.rows:[];};
    const [total,dates,queries,pages]=await Promise.all([get([],1),get(['date'],days),get(['query'],50),get(['page'],50)]);
    return {status:'connected',start,end,total:total[0]||null,dates,queries,pages};
  }catch{return {status:'error'};}
}
// Share one snapshot across all four panels. Limit the time scan to this window,
// but reject a returning session even when its original page was much earlier.
const LOCAL_REPORT_SQL=`
WITH pages AS MATERIALIZED (
  SELECT session_id,source,game,created,id FROM dev_telemetry
  WHERE kind='page' AND created>=? AND created<? AND session_id!=''
), ranked AS (
  SELECT *,ROW_NUMBER() OVER(PARTITION BY session_id ORDER BY created,id) rn FROM pages
), session_games AS MATERIALIZED (
  SELECT DISTINCT e.session_id,e.source,e.game AS landing,e.created,t.game AS played_game
  FROM ranked e LEFT JOIN dev_telemetry t
    ON t.session_id=e.session_id AND t.kind='start' AND t.created>=e.created AND t.created<?
  WHERE e.rn=1 AND NOT EXISTS (
    SELECT 1 FROM dev_telemetry prior
    WHERE prior.session_id=e.session_id AND prior.kind='page' AND prior.created<?
  )
), sessions AS MATERIALIZED (
  SELECT session_id,source,landing,created,MAX(played_game IS NOT NULL) AS played
  FROM session_games GROUP BY session_id,source,landing,created
), report AS (
  SELECT 'sources' AS panel,source AS label,COUNT(*) AS sessions,SUM(played) AS played
    FROM sessions GROUP BY source
  UNION ALL
  SELECT 'landings',landing,COUNT(*),SUM(played)
    FROM sessions WHERE source='search' GROUP BY landing
  UNION ALL
  SELECT 'played',played_game,COUNT(*),NULL
    FROM session_games WHERE source='search' AND played_game IS NOT NULL GROUP BY played_game
  UNION ALL
  SELECT 'trend',date(created/1000,'unixepoch','+9 hours') AS day,COUNT(*),SUM(played)
    FROM sessions WHERE source='search' GROUP BY day
)
SELECT * FROM report
ORDER BY panel,CASE WHEN panel='trend' THEN label END,sessions DESC,label DESC`;

export async function localReport(db,days,now=Date.now()){
  const lo=Math.floor((now+32400000)/DAY)*DAY-32400000-(days-1)*DAY;
  const {results}=await db.prepare(LOCAL_REPORT_SQL).bind(lo,now,now,lo).all();
  const report={lo,sources:[],landings:[],played:[],trend:[]};
  for(const {panel,label,sessions,played} of results){
    if(panel==='sources') report.sources.push({source:label,sessions,played});
    if(panel==='landings') report.landings.push({game:label,sessions,played});
    if(panel==='played') report.played.push({game:label,sessions});
    if(panel==='trend') report.trend.push({day:label,sessions,played});
  }
  return report;
}
function bars(rows,key,name){
  if(!rows.length)return note('該当データなし');
  const max=Math.max(1,...rows.map(r=>Number(r[key])||0));
  return rows.map(r=>'<div style="display:grid;grid-template-columns:95px minmax(30px,1fr) 60px;align-items:center;gap:8px;margin:5px 0"><span>'+esc(r.day||r.keys?.[0])+'</span><div style="background:#293748;border-radius:4px;height:12px"><div style="width:'+Math.max(0,Math.min(100,100*Number(r[key]||0)/max)).toFixed(2)+'%;height:12px;background:#83b9ff;border-radius:4px"></div></div><span style="text-align:right">'+esc(fmt(r[key]))+'</span></div>').join('')+note(name);
}
export async function acquisition(req,env){
  const requested=Number(new URL(req.url).searchParams.get('days')),days=[7,28,90].includes(requested)?requested:28;
  const filters='<p>'+[7,28,90].map(n=>'<a class="btn'+(n===days?' primary':'')+'" href="?days='+n+'">'+n+'日</a>').join(' ')+'</p>';
  const [local,gsc]=await Promise.all([localReport(env.DB,days).catch(()=>null),googleReport(env,days)]);
  let b='<p>ACQUISITION / SEO　検索流入と実際のゲーム利用を確認</p>'+filters;
  if(gsc.status==='connected'){
    const t=gsc.total;
    const row=r=>[r.keys?.[0],fmt(r.clicks),fmt(r.impressions),pct(r.clicks,r.impressions),r.impressions>0?Number(r.position).toFixed(1):'—'];
    b+=panel('Google検索パフォーマンス（確定データ）',note(gsc.start+' ～ '+gsc.end+' / 太平洋時間・Web検索')+kpis(kpi('クリック',fmt(t?.clicks)),kpi('表示回数',fmt(t?.impressions)),kpi('CTR',pct(t?.clicks,t?.impressions)),kpi('平均掲載順位',t?.impressions>0?Number(t.position).toFixed(1):'—'))+bars(gsc.dates,'clicks','日別クリック数。欠測日は表示しません。')+note('上位行はGoogleの集計制限があるため、合計値とは一致しない場合があります。'));
    b+=panel('検索キーワード（上位50件）',table(['検索語','クリック','表示','CTR','順位'],gsc.queries.map(row)))+panel('検索流入ページ（上位50件）',table(['ページ','クリック','表示','CTR','順位'],gsc.pages.map(row)));
  }else{
    b+=panel('Google Search Console',kpis(kpi('クリック','—'),kpi('表示回数','—'),kpi('CTR','—'),kpi('平均掲載順位','—'))+note(gsc.status==='error'?'取得失敗：Google APIの有効化、読み取り権限、Workerの認証設定を確認してください。':'未接続：Google側で所有権確認・読み取り権限を設定し、WorkerのGSC_SERVICE_ACCOUNTを登録すると表示されます。')+'<a class="btn" href="https://search.google.com/search-console/">Search Consoleを開く</a>');
  }
  if(!local)return b+panel('サイト内の集客分析',note('取得失敗。DEVのデータベース設定を確認してください。'));
  const all=local.sources.reduce((a,r)=>a+Number(r.sessions),0),search=local.sources.find(r=>r.source==='search');
  const s=Number(search?.sessions||0),p=Number(search?.played||0);
  b+=panel('サイト内の集客・プレイ移行（JST）',kpis(kpi('計測新規セッション',fmt(all)),kpi('検索推定セッション',fmt(s)),kpi('プレイ開始セッション',fmt(p)),kpi('検索→プレイ移行率',pct(p,s)))+note('期間内に初回ページを記録したセッションのみ。検索判定は参照元分類に基づく推定で、Googleクリックとは別指標です。期間内のプレイ開始を計測した割合です。')+bars(local.trend,'sessions','日別検索推定セッション。記録のない日は表示しません。'));
  b+=panel('流入チャネル別',table(['チャネル','セッション','プレイ開始セッション','移行率'],local.sources.map(r=>[src[r.source]||r.source,fmt(r.sessions),fmt(r.played),pct(r.played,r.sessions)])));
  b+=panel('検索ユーザーの入口（計測ゲームID）',table(['入口','セッション','プレイ開始セッション','移行率'],local.landings.map(r=>[label(r.game),fmt(r.sessions),fmt(r.played),pct(r.played,r.sessions)]))+note('ガイド・ジャンルの固有URLは既存テレメトリでは区別できません。'));
  b+=panel('検索流入後に遊ばれたゲーム',table(['ゲーム','プレイ開始セッション'],local.played.map(r=>[label(r.game),fmt(r.sessions)]))+note('同一セッションで複数のゲームを遊べば、それぞれに集計されます。個人を追跡する情報は表示しません。'));
  return b;
}

