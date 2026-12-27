import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {sha} from '../assets.mjs';
import {expand} from './readings.js';
import {charts} from './atlas.js';
import {lookup} from './answers.js';
import {stops} from './rail.js';
import {modules} from '../standalone/modules.mjs';

const root='next/five-bomber/';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
export function dictionary(src){
  const before=src.indexOf('const A=(term,aliases=');
  const end=src.indexOf('const state={mode:');
  if(before<0||end<=before)throw Error('Review classic sheet boundaries');
  const raw=src.slice(before,end);
  if(sha(raw)!=='c656f0c08fbcad6d799e803722f757a930eadc39f432bf83a14bfb8240544a49')throw Error('Classic answers changed');
  // The selected literal is pinned independently of the source document.
  const legacy=runInNewContext(raw+'\nJSON.stringify(bank)',Object.create(null),{
    timeout:300,contextCodeGeneration:{strings:false,wasm:false}});
  const basic=expand(JSON.parse(legacy));
  const bank=basic.concat(charts(basic));
  if(bank.length!==100||new Set(stops.map(x=>x.id)).size!==100)throw Error('Station order');
  for(const q of bank){
    const s=stops.find(x=>x.id===q.id);
    if(!s||!q.why||!q.h||!q.cat||s.count!==q.answers.length||s.tier!==q.tier||s.count<5)
      throw Error('Check stop '+q.id);
    for(const [i,a] of q.answers.entries())for(const v of [a.term,...a.aliases])
      if(lookup(q,v)!==i)throw Error('Invalid answer: '+q.id);
  }
  return {bank,raw};
}
export function apply(files){
  const path=root+'index.html';
  let html=files[path];
  const edit=(a,b)=>{
    if(html.split(a).length!==2)throw Error('Classic anchor '+a.slice(0,38));
    html=html.replace(a,()=>b);
  };
  const {bank,raw}=dictionary(html);
  if(Object.hasOwn(files,root+'night.css'))throw Error('Review night.css');
  files[root+'night.css']=read('night.css');
  modules(files,'five-bomber',['rail-app.js','postcard.js']);
  const norm=read('answers.js').replaceAll('export ','');
  edit(raw,'const bank='+JSON.stringify(bank).replaceAll('<','\\u003c')+';\n'+norm);
  const old=html.slice(html.indexOf('const normalize=v=>String(v||'),html.indexOf('function updateBest()'));
  edit(old,'const match=value=>lookup(state.question,value);\n');
  edit('<body>',`<body><script>if(location.hash!=='#classic')document.documentElement.dataset.boarding='';</script>
<div id="fbLoading" role="status">星継ぎ鉄道　／　乗車準備中</div>
`);
  edit('const $=id=>document.getElementById(id);',`const $=id=>document.getElementById(id);
const {clock}=window.AsobiRoom;
const {requestAnimationFrame,cancelAnimationFrame,setTimeout,clearTimeout,performance}=clock;`);
  edit('o.connect(g).connect(ac.destination);',"o.connect(g).connect(AsobiRoom.output(ac,'effects'));");
  edit("if(state.phase!=='playing')return;const txt=", "if(clock.paused||state.phase!=='playing')return;const txt=");
  edit("if(i<0){setFeedback", "if(i<0){$('answer-input').value=txt;setFeedback");
  edit('const dt=Math.min((t-state.lastTick)/1000,.3);','const dt=Math.max(0,(t-state.lastTick)/1000);');
  edit('const isLast=state.round===2;',`const isLast=state.round===2;
if(isLast) AsobiNext.finish({mode:'classic-'+state.mode,label:'FIVE BOMBER! '+state.mode.toUpperCase(),score:state.total,won:state.results.every(r=>r.clear),highlight:state.total===state.limit*30});`);
  edit("$('next-btn').textContent=isLast?",`const note=document.createElement('div');note.textContent=state.question.why;note.className='fb-why';summary.append(note);
$('next-btn').textContent=isLast?`);
  const bestText=html.slice(html.indexOf('function updateBest()'),html.indexOf('function tone('));
  edit(bestText,read('classic.inc'));
  edit('<main class="shell"',read('platform.html')+'<main class="shell"');
  edit('<div class="eyebrow">ASOBIROOM PRESENTS</div>',
    '<div class="fb-options"><button type="button" class="small-btn rail-open" id="railOpen">星継ぎ鉄道へ</button><button type="button" class="small-btn fb-info" id="railRules">遊び方</button><button type="button" class="small-btn fb-info" id="railSound">音 ON</button></div>');
  edit('<button id="sound-btn"','<button id="railClassic" class="small-btn">選び直す</button><button id="sound-btn"');
  edit('<div class="titlebar">','<div class="titlebar"><button type="button" id="railQuit" class="small-btn">中断</button>');
  edit('<footer class="footer">© asobiroom · オリジナルのクイズ・UI・効果音を使用したファイブボンバー風ゲーム</footer>',
    '<footer class="footer">Asobiroom　·　100問のことばクイズ</footer>');
  edit('</head>',`<style>
#fbLoading{display:none}
[data-boarding] #app{display:none}
[data-boarding] #fbLoading{min-height:100dvh;display:grid;place-items:center;background:#0c172c;color:#ffe6ab;font:bold 16px system-ui}
</style><link rel="stylesheet" href="./night.css" id="railSheet">
<link rel="modulepreload" href="./rail-app.js">
</head>`);
  edit("updateBest();state.phase='menu';paintLanes();updateHUD();",read('bridge.inc'));
  files[path]=html;
}
