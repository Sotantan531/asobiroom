// Accept either the original private map or the old broadcast overlay as input.
// Only the warehouse is playable in the output.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {series} from '../sector-common/series.mjs';
import {retired03} from './retired.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
function replace(source,from,to){
  if(source.split(from).length!==2)throw Error('Review Sector 03 anchor: '+from);
  return source.replace(from,()=>to);
}
function between(src,start,end,body){
  const before=src.indexOf(start),after=src.indexOf(end,before+start.length);
  if(before<0||after<0)throw Error('Missing Sector 03 section: '+start);
  return replace(src,src.slice(before,after),body);
}
export function buildEscape(base){
  const out=Object.fromEntries(Object.entries(base).filter(([name])=>!retired03(name)));
  for(const name of ['escape.js','escape-scene.js','warehouse.js','figures.js','pursuit.js','escape.css']){
    if(Object.hasOwn(base,name))throw Error('Review existing '+name);
    out[name]=read(name);
  }
  const html=base['index.html'];
  out['style.css']=replace(base['style.css'],"#071010 url('covers/play.webp') 70% center / cover no-repeat",
    'radial-gradient(ellipse at 72% 40%,#283230,#071010 68%)');
  // Keep the collision footprints but drop the store directory, light-based
  // pathfinding and texture atlas. The warehouse has its own navigation.
  const floor=between(base['floor.js'],'export const shops =','export const obstacles=',`export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const posts=[[1.45,10],[-10,8.5],[-8.5,0],[-10,-8.5],[1.5,-10],[10,-8.5],[8.5,0],[10,8.5]];
`);
  const parts=floor.split('// A reverse flood');
  if(parts.length!==2)throw Error('Review Sector 03 navigation');
  out['floor.js']=replace(parts[0],
    "for (const {i,panel} of shops) fixture('switch',panel.x,panel.z,.68,.68,2.2,i);",
    "posts.forEach(([x,z],i)=>fixture('switch',x,z,.68,.68,2.2,i));");
  out['prints.js']=replace(between(base['prints.js'],'const serif=', 'export function grain()', ''),
    'import {shops,obstacles}', 'import {obstacles}');
  let page=between(html,'  <title>','  <meta property="og:type"',`  <title>隔離区画03｜無音倉庫 - asobiroom</title>
  <meta name="description" content="無数のマネキンが並ぶ保管倉庫。音もなく追ってくる個体を振り返って止め、鍵を3本集めて脱出する一人称3Dホラー。">
  <meta property="og:title" content="隔離区画03｜無音倉庫">
  <meta property="og:description" content="振り返ると、そこにいる。">
  `);
  page=between(page,'  <meta property="og:image"','  <link rel="icon"','');
  if(page.includes('id="transfer"')){
    page=between(page,'  <link rel="stylesheet" href="/dev/refresh/next/sector-03/duty.css"', '</head>','');
    page=between(page,'  <div id="transfer"','  <div id="cinema"','');
    page=replace(page,'<p id="late-ledger" hidden></p>\n  ','');
  }
  page=replace(page,'</head>','  <link rel="stylesheet" href="escape.css">\n<script data-game="sector-03" src="/dev/refresh/next/core/start.js"></script></head>');
  page=between(page,'  <symbol id="i-lamp"','  <symbol id="i-go"',`  <symbol id="i-key" viewBox="0 0 24 24"><circle cx="16" cy="8" r="5"/><path d="M12.5 11.5 3 21m2-2 3 3m0-6 3 3"/></symbol>
`);
  page=series(page,'03');
  page=between(page,'      <button id="lamp"','    </div>\n    <div id="keys"','');
  page=between(page,'<dialog id="logBook"','<dialog id="guideDialog">','');
  page=between(page,'    <small>03　 /　 NIGHT DUTY','    <button class="primary">閉じる',`    <small class="series-tag">FIELD GUIDE</small><h2>操作ガイド</h2>
    <div class="steps">
      <h3>鍵を３本集める</h3>
      <p>地図の金色の印は中央・北西・北東の鍵。近づくと自動で拾う。全部揃ったら、南の緑の搬出口に戻ろう。</p>
      <h3>通り過ぎたら、振り返る</h3>
      <p>白い顔のマネキンの中には、すれ違った後や目を離した隙に顔が変わり、走り出すものがいる。足音はしない。ダッシュでも追いつかれる。</p>
      <p>追ってきた個体を一度でも見れば、もう動かない。動き出す前に見ただけでは安心できない。捕まったら即ゲームオーバー。</p>
    </div>
    <p class="instructions">スマホは左スティックで移動、画面をドラッグして視点を操作。「ダッシュ」を長押ししたままドラッグしても振り向ける。地図をタップすると中断して拡大。</p>
    <p class="instructions">PCは WASD で移動、画面をクリックしてマウスで視点操作（ドラッグや ← → も可）、Shift でダッシュ、M で地図、Esc で中断。</p>
`);
  for(const [a,b] of [
    ['room-guide.js','escape-guide.js'],['閉店後の銀嶺百貨店、3階の売場','銀嶺保管倉庫'],
    ['data-home="/dev/"','data-home="/dev/home-library/"'],['<div class="fallback"><a href="/dev/"','<div class="fallback"><a href="/dev/home-library/"'],['href="/dev/">ホーム','href="/dev/home-library/">ホーム'],
    ['<span id="area"></span>','<span id="area">倉庫地図</span>'],
    ['#i-bulb','#i-key'],['売場を消灯','鍵を探す'],['0 / 8','0 / 3'],['id="ticks"></div>','id="ticks"><i></i><i></i><i></i></div>'],
    ['<b id="lives"></b>',''],['<i>◆</i>','<i>↑</i>'],['    <div id="bearing" aria-hidden="true"></div>',''],
    ['<div id="cue"></div>',''],['<span>走る</span><kbd>Shift</kbd><i></i>','<span>ダッシュ</span><kbd>Shift</kbd>'],
    ['巡回設定</h2>','探索設定</h2>\n    <label>難易度<select name="level"><option value="easy">やさしい</option><option value="normal">ふつう</option><option value="hard">むずかしい</option></select></label>'],
    [' / ドラッグ 視点',' / マウス 視点'],
    ['    <label>音の手がかりを表示<input type="checkbox" name="captions"></label>',''],
    ['<small>03　 /　 SETTINGS','<small class="series-tag">SECTOR 03　 /　 SETTINGS'],
    ['<small>03　 /　 GINREI','<small class="series-tag">SILENT WAREHOUSE'],
    ['GINREI　 /　 3F','GINREI　 /　 B1'],
    ['◆ スイッチ</span>　● 消灯済み　▰ 出口','◆ 鍵</span>　▰ 搬出口'],['巡回に戻る','倉庫に戻る'],
    ['src="game.js"','src="escape.js"']
  ])page=replace(page,a,b);
  out['index.html']=page;
  out['escape-guide.js']=`window.AsobiGuides ??= {};
window.AsobiGuides['sector-03'] = [
  '隔離区画 03', [
    '金色の鍵を3本集めて南の搬出口へ。鍵は近づくと自動で拾います。',
    '追い始めたマネキンを見れば永久に停止。捕まると一度でゲームオーバー。',
    '左スティックで移動、ドラッグで視点、ダッシュは長押し。PCはWASD、クリック後のマウス操作かドラッグ、Shift。',
  ], [['settings','ゲーム設定'],['pause','中断メニュー']], 'guide',
];`;
  let input=between(base['input.js'],'    KeyE:','    Escape:','');
  input=replace(input,"['use',()=>game.use()],['lamp',()=>game.lamp()],",'');
  // A phone swipe of half the screen should be enough to look behind.
  input=replace(input,"run.classList.add('down');",`run.classList.add('down');
    if(!gesture)gesture={id:sprint,x:e.clientX,y:e.clientY};`);
  input=replace(input,"if(!active()||gesture||e.button!==0)return;","if(!active()||document.pointerLockElement||gesture||e.button!==0)return;");
  input=replace(input,"bind(look,'pointermove',","for(const surface of [run,look])bind(surface,'pointermove',");
  out['escape-input.js']=replace(input,".0058:3.75/Math.min(690,look.clientWidth)",".007:6.4/Math.min(690,look.clientWidth)");
  return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const files=buildEscape(JSON.parse(readFileSync(process.argv[2],'utf8')));
  writeFileSync(process.argv[3],JSON.stringify(files));
}
