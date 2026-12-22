// Mounted by the authenticated DEV control handler only. GET/HEAD have no write side effects.
import {socialData} from './social-data.mjs';
import {dashboard} from './social-client.mjs';

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
};
const route='/dev/control/social';
export async function socialResponse(req,env){
  const send=(text,type='text/plain',status=200)=>new Response(req.method==='HEAD'?null:text,{
    status, headers:{...headers,'Content-Type':type+'; charset=utf-8'}
  });
  if(!['GET','HEAD'].includes(req.method))return send('Method not allowed','text/plain',405);
  const path=new URL(req.url).pathname;
  if(path===route||path===route+'/')return send(html,'text/html');
  if(path===route+'/client.js')return send('('+dashboard.toString()+')();','text/javascript');
  if(path!==route+'/state')return send('Not found','text/plain',404);
  if(req.method==='HEAD')return send('','application/json');
  if(req.headers.get('Sec-Fetch-Site')==='cross-site')return send('Forbidden','text/plain',403);
  try{return send(JSON.stringify(await socialData(env)),'application/json');}
  catch{return send('{"error":"unavailable"}','application/json',503);}
}

const html=`<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>SNS投稿管理｜asobiroom DEV</title>
<style>
:root{color-scheme:dark;--paper:#0b111c;--surface:#121d2c;--edge:#28384b;--sub:#a6b8cd;--fg:#f1f5fa;--mint:#65e2bd;--amber:#f5cc75;--pink:#ff99a3;--blue:#86bdff}
*{box-sizing:border-box}body{margin:0;font:14px/1.6 system-ui,-apple-system,"Noto Sans JP",sans-serif;color:var(--fg);background:var(--paper);font-variant-numeric:tabular-nums}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0}
button:disabled{opacity:.6;cursor:progress}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--amber);outline-offset:4px}
small,.sub{color:var(--sub);font-size:12px}h1,h2,h3,p{margin:0}h1{font-size:clamp(23px,4vw,29px);letter-spacing:.015em}
h2{font-size:17px}h3{font-size:15px}strong,b{font-weight:700}main,nav{max-width:1200px;margin:auto;padding:0 26px}
header{background:#0e1725;border-bottom:1px solid var(--edge)}nav,.line,.actions,.identity,.stat,.tag,.platform,.refresh,.notice,.boardtop,.brand,.mini{display:flex;align-items:center;gap:10px}
nav{height:64px;gap:28px;color:var(--sub);font-size:13px}.brand{font-size:18px;font-weight:800;letter-spacing:-.5px;color:white;gap:6px}.brand b{font-size:12px;color:var(--amber);letter-spacing:1px}
nav a:hover,summary:hover,.jump:hover{color:var(--amber)}nav .right{margin-left:auto}
main{padding-bottom:max(40px,env(safe-area-inset-bottom))}.line,.boardtop{justify-content:space-between}.boardtop{margin:22px 0 16px}
.refresh{border:1px solid #405269;border-radius:8px;padding:8px 15px;background:#182639;font-size:13px;font-weight:650;min-height:42px}
.refresh:hover,.tab:hover,.filter:hover{background:#25374c}.refresh svg{width:16px;height:16px}
.notice{font-size:13px;color:var(--sub);gap:8px 14px;flex-wrap:wrap;padding:10px 14px;background:#101b29;border-left:3px solid #6e839e;margin-bottom:18px}
.notice.good{border-color:var(--mint)}.notice.attention{border-color:var(--amber)}.notice.bad{border-color:var(--pink)}
.good,.ok{color:var(--mint)}.warn{color:var(--amber)}.fail{color:var(--pink)}.notice span{color:#bdcad9}
.channels{display:grid;grid-template-columns:repeat(3,1fr);border-block:1px solid var(--edge);margin-bottom:20px}
.channel{padding:17px 17px 17px 0;min-width:0}.channel+.channel{padding-left:18px;border-left:1px solid var(--edge)}
.channel:last-child{padding-right:0}.identity{min-width:0;gap:12px}.identity>div{min-width:0}.identity small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.icon{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border-radius:10px;background:#222e40}
.icon svg{width:21px;height:21px}.icon.instagram{color:#ff91b8;background:#392339}.icon.youtube{color:#ff6368;background:#3d202b}
.tag{font-size:12px;white-space:nowrap;gap:6px}.tag:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.grid{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(330px,1fr);gap:18px;align-items:start}
.panel{background:var(--surface);border:1px solid var(--edge);border-radius:14px;overflow:hidden;min-width:0}
.panelhead,.block{padding:18px 21px}.panelhead{padding-bottom:0}.panelhead h2{margin-bottom:10px}
.jump{color:var(--blue);font-size:13px;white-space:nowrap}.tabs,.filters{display:flex;align-items:center;gap:17px;border-bottom:1px solid var(--edge);padding:0 20px}
.tab{padding:13px 0;white-space:nowrap;border-bottom:2px solid transparent;color:var(--sub);font-weight:600}
.tab[aria-pressed=true]{color:var(--amber);border-bottom-color:var(--amber)}.tab span{font-size:12px;margin-left:5px}
.filters{gap:6px;padding:13px 18px;border:0;flex-wrap:wrap}.filter{padding:6px 11px;font-size:12px;color:#b7c8dd;border-radius:7px}
.filter[aria-pressed=true]{background:#2b415e;color:white}.post{padding:18px 21px;border-top:1px solid var(--edge)}
.post .line{font-size:13px;gap:6px;flex-wrap:wrap}.platform{font-weight:670;gap:7px}.post .icon{width:26px;height:26px;border-radius:6px}.post svg{width:17px;height:17px}
.post time{color:var(--sub);font-size:12px;margin-left:auto}.post p{margin:9px 0 5px;white-space:pre-line;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;line-height:1.75}
.post.open p{display:block}.more{font-size:12px;color:var(--sub);padding:6px 0}.more:hover{color:white}
.blank{padding:30px 15px 40px;border-top:1px solid var(--edge);text-align:center}.blank p{font-size:13px;color:var(--sub);margin:6px 0}
#summary{font-weight:650;font-size:15px;margin:2px 0 4px}.agenda{background:#152438;padding:13px 20px;margin:0 -21px;border-top:1px solid var(--edge);display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}
#usage{padding-bottom:15px}.stat{align-items:baseline;gap:7px;margin:7px 0}.stat b{font-size:30px;line-height:1.3;font-variant-numeric:tabular-nums}
.meter{height:8px;border-radius:3px;overflow:hidden;background:#2c4056;margin:12px 0}.meter i{display:block;height:100%;background:var(--amber)}
#next,.divider{padding-top:15px;margin-top:15px;border-top:1px solid var(--edge)}
.stack{display:grid;gap:16px;min-width:0}.legend{font-size:12px;display:flex;gap:14px;margin-top:10px;color:var(--sub)}
.legend i{display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--blue);margin-right:6px}.legend i.mint{background:var(--mint)}
.totals{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.totals b{font-size:25px;font-variant-numeric:tabular-nums;display:block}
.chart{display:flex;gap:6px;margin-top:4px;justify-content:space-between}.day{flex:1;min-width:0;display:grid;text-align:center;gap:5px}
.bars{height:104px;display:flex;align-items:flex-end;justify-content:center;gap:3px;border-bottom:1px solid #425169}
.bars i{display:block;width:12px;max-width:40%;position:relative;min-height:1px;background:var(--blue);border-radius:3px 3px 0 0}
.bars i+i{background:var(--mint)}.bars i span{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);font:11px/19px system-ui;color:var(--sub)}
.day:last-child small{color:var(--fg)}.note{font-size:12px;color:var(--sub);margin-top:10px;overflow-wrap:anywhere}
details{padding:15px 20px;font-size:13px;color:var(--sub);line-height:1.7}summary{cursor:pointer;color:var(--fg)}details p{margin-top:10px}code{color:var(--amber);overflow-wrap:anywhere}
footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin:24px 0;color:var(--sub);font-size:12px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:920px){.grid{grid-template-columns:1fr}.stack{grid-template-columns:repeat(2,minmax(0,1fr))}.stack details{grid-column:1/-1}.channels .line{flex-wrap:wrap}.channel{padding:12px 10px 12px 0}.channel+.channel{padding-left:11px}}
@media(max-width:620px){main,nav{padding-inline:14px}nav{height:55px;gap:15px;font-size:12px}nav .hide{display:none}.brand{font-size:16px}
.boardtop{margin:16px 0 10px}.notice{margin-bottom:12px;padding:9px 10px;font-size:12px;gap:3px 12px}.channels{grid-template-columns:1fr;margin-bottom:14px}
.channel,.channel+.channel{border-left:0;padding:9px 4px}.channel+.channel{border-top:1px solid #1b2a3c}.identity>div{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}.identity{gap:8px}
.icon{width:28px;height:28px;border-radius:8px}.icon svg{width:18px;height:18px}.identity b{font-size:13px}.identity small,.tag{font-size:11px}
.panelhead,.block,.post{padding:14px}.panelhead{padding-bottom:0}.agenda{margin-inline:-14px;padding:10px 14px}.stack{grid-template-columns:1fr}.filters,.tabs{padding-inline:11px;gap:7px}.filters{padding-block:9px}.filter{padding:7px 10px}
.tabs{justify-content:space-around}.tab{font-size:13px;padding:12px 0}.grid,.stack{gap:13px}.post time{font-size:11px}.post p{font-size:13px}.refresh{padding:8px 11px}#summary{font-size:14px}
.page-stamp{font-size:11px}.stat b{font-size:25px}}
@media(max-width:370px){.identity>div{display:block}.channel,.channel+.channel{padding:7px 1px}.filter{padding:6px}.tab{font-size:12px}.tag{font-size:10px}nav{gap:10px}.brand{font-size:14px}}
</style></head>
<body><header><nav><a href="/dev/" class="brand">asobiroom <b>DEV</b></a><a href="/dev/control/" class="hide">運営管理</a><a class="right" href="/dev/">DEVトップ</a><a href="/dev/logout">ログアウト</a></nav></header>
<main><div class="boardtop"><div><h1>SNS投稿管理</h1><small class="page-stamp">Instagram ・ X ・ YouTube　／　日本時間</small></div>
<button id="refresh" class="refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 5v6h-6M20 11a8 8 0 1 0-1.4 6"/></svg>更新</button></div>
<div id="notice" role="status" class="notice">投稿状況を確認中…</div>
<section class="channels" aria-label="連携アカウント" id="accounts"></section>
<div class="grid"><section class="panel"><div class="panelhead"><div class="line"><h2>投稿一覧</h2><a class="jump" href="https://app.upload-post.com/" target="_blank" rel="noopener noreferrer">Upload-Post ↗</a></div>
<div class="agenda" id="agenda">次の予約を確認中…</div></div>
<div class="tabs" id="tabs" role="group" aria-label="投稿ステータス"></div><div id="filters" class="filters" role="group" aria-label="媒体を選択"></div>
<div id="list"></div></section>
<aside class="stack"><section class="panel block" id="usage"><h2>残りの投稿枠</h2></section>
<section class="panel block"><div class="line"><h2>SNSからの流入</h2><small>直近7日間</small></div><div id="traffic"></div></section>
<details class="panel"><summary>データの取得方法</summary>
<p>Upload-Post の default から3媒体の予約（最大100件）と直近20件の投稿履歴を取得します。手動で各SNSに直接投稿した内容は含まれない場合があります。予約件数は媒体ごとに数えます。</p>
<p>この画面は閲覧専用です。開いている間は約1分ごとに更新を試みます。保存データの表示中は、取得時点の内容です。</p>
<p id="setup">Cloudflare の asobiroom-dev に <code>UPLOAD_POST_API_KEY</code> をシークレットとして設定すると、投稿状況の自動取得が有効になります。キーはチャットや公開コードに貼らないでください。</p>
</details></aside></div>
<footer><span>asobiroom DEV　／　閲覧専用</span><a class="jump" href="/dev/control/acquisition/">集客・検索分析を開く →</a></footer>
<noscript>この画面の閲覧にはJavaScriptを有効にしてください。</noscript></main>
<script src="/dev/control/social/client.js" defer></script></body></html>`;
