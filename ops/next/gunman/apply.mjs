import {readFileSync} from 'node:fs';
import {sha} from '../assets.mjs';
import {readBest,drawTimes} from './classic.js';
import {wire} from './install.js';

const pins={
  'gunman-scene.js':'60bcd491263cedcc5d4fbcdfd61e3ccdf1826466f88293ff96ca7242ac53f93a',
  'gunman.css':'9294228cbdb3288ac2f783a8b5b9a76eb0c02b199876ad299ece4f8a153e6fd5',
  'gunman.html':'f88ee13f9904e976b3e7e4e7c12be7ed009befff2b67c9ca4e55933f929edb7f',
  'gunman.js':'4fd44b086528babe4b528fde279b67b75d94f2722792bb21f9edd351a91ee726'
};
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const check=s=>{if(!s)throw Error('Review latest Gunman game');};
const train=`<button type="button" id="expressStart">
<svg viewBox="0 0 50 40" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.3" stroke-linejoin="round">
<path d="M2 6h18M5 6v21h32V14H18V6m-4 4H9v7h5zM2 27h38l6 7h-9M31 14V9l-3-5h10l-3 5v5M23 14v12m13-9h4v6h-4M2 36h46"/>
<circle cx="11" cy="29" r="6" fill="#144643"/><circle cx="27" cy="31" r="4" fill="#144643"/><path d="m11 29 16 2M42 7q8-7 3-7"/>
</svg><span>夕映え急行<small>動く列車で印を狙う・全6駅</small></span></button>`;

function adapt(code){
  function one(a,b){
    check(code.split(a).length===2);
    code=code.replace(a,()=>b);
  }
  function cut(a,b,value=''){
    const first=code.indexOf(a),last=code.indexOf(b,first+a.length);
    check(first!==-1&&last>first);
    one(code.slice(first,last),value);
  }
  cut('const $ =','const store =',"const $=id=>document.getElementById(id);\n");
  cut('let client =',"$('playerName').value");
  one("      localStorage.setItem('gunman-' + k, JSON.stringify(v));",`      if(k!=='mute'||typeof v!=='boolean')return;
      const old=localStorage.getItem('gunman-'+k);
      if(old!==null&&typeof JSON.parse(old)!=='boolean')return;
      localStorage.setItem('gunman-'+k,JSON.stringify(v));`);
  cut('  boardRequest =','  activeFeint =');
  cut('let onlineCounted =','let mode =');
  cut('  runToken =','const rivals =',`  muted = store.get('mute',false)===true;
let cab;
`);
  cut('function saveName()', 'function menu()');
  one("    $('onlinePanel').hidden =\n",'');
  one("$('cancelOnline').onclick = menu;\n",'');
  code=code.replace(/^  (?:runToken = null|submission = null|bot = mock = false|closeNetwork\(\)|saveName\(\));\n/gm,'');
  one('function start(m) {',`function start(m) {
  if(m==='online'){void cab.open('match');return;}`);
  cut('  onlineCounted = false;', '  newRound();',"  window.asobiActivity?.play('gunman');\n");
  cut("  if (mode === 'online' && !onlineCounted)",'  playClock.clearTimeout(resultTimer);');
  one(" : mode === 'online' ? 2 : 0;"," : 0;");
  cut("        : mode === 'online'\n", "          : '';");
  cut("  if (mode === 'online' && !bot) {","  if (mode === 'practice' || mode === 'aim')");
  cut("        if (mode === 'online') {"," start(mode);","       ");
  one("  $('times').replaceChildren();","  $('times').replaceChildren();\n  $('timing').replaceChildren();");
  one("  for (const x of attempts) {", "  drawTimes($('timing'),attempts);\n  for (const x of attempts) {");
  cut("function offerRecord(","let aimKeyboard",readBest.toString()+'\n'+drawTimes.toString()+`
function boardOptions(mode){
  const reaction=mode==='reaction';
  return {mode,unit:reaction?'ms':'連勝',label:reaction?'早撃ち・最速反応（1 ms 単位）':'早撃ち・サバイバル'};
}
function offerRecord(category,value){
  const res=readBest(category,value);
  const options=boardOptions(category);
  const unit=options.unit;
  const text=res.problem?'保存データを保護しています。':(res.better?'自己ベスト更新':'端末ベスト')+'　'+res.best+' '+unit;
  const eligible=category==='reaction'?value<=5000:value<=120;
  $('submitArea').hidden=false;
  $('submitStatus').textContent=text;
  $('submit').hidden=!eligible;
  $('submit').onclick=()=>window.AsobiNext.league({...options,score:Math.round(value)});
}
`);
  cut("      if (mode === 'online' && !bot) {","        menu();","      {\n");
  one("  if (ws || phase === 'matching') menu();\n","");
  cut("$('joinRoom').onclick", "$('rankOpen').onclick",`function loadBoard(category) {
  const {unit,label}=boardOptions(category);
  const {problem,best}=readBest(category);
  $('reactionBoard').setAttribute('aria-pressed', String(category==='reaction'));
  $('survivalBoard').setAttribute('aria-pressed', String(category==='survival'));
  $('rankList').replaceChildren();
  $('rankStatus').textContent=problem?'保存データを保護しています。':best==null?'この端末に記録はありません。':'端末ベスト　'+best+' '+unit;
  $('openMonth').onclick=()=>{
    $('leaderboard').close();
    window.AsobiNext.league({mode:category,unit,label});
  };
}
`);
  one(" || (mode === 'online' && bot)",'');
  cut("    } else if (mode === 'online' && !bot && elapsed", "    }\n  }\n  if (flash > 0)");
  one("function frame(t) {","function frame(t) {\n  if(cab?.visible()){frameId=0;return;}");
  one("function resize() {","function resize() {\n  if(cab?.visible())return;");
  one("menu();\n\n// A cue",`menu();
cab=(${wire.toString()})({$,playClock,initAudio,muted:()=>muted,sound,menu,inMenu:()=>mode==='menu',refresh,motion});

// A cue`);
  one("active: () => mode !== 'menu'", "active: () => cab.active()||mode !== 'menu'");
  cut("  online: () => mode ===", "  notice: () =>", "  online:()=>cab.online(),\n");
  check(!/\b(?:ws|API|WSS|submission|runToken|netName|pendingMatch|mock|bot|onlineCounted|closeNetwork)\b/.test(code));
  return code;
}

export function apply(files){
  for(const [name,digest] of Object.entries(pins))check(sha(files[name])===digest);
  const code=adapt(files['gunman.js']);
  const css=files['gunman.css']+'\n'+read('entry.css');
  const html=files['gunman.html']
    .replace('    <div class="modeGrid">',train+'\n    <div class="modeGrid">')
    .replace('/dev/refresh/guides/gunman/','/dev/platform/features/guides/gunman/')
    .replace('合言葉・ランダム対戦','部屋番号・ランダム対戦')
    .replace(/<p class="fine">一人練習.*?<\/p>/,'<p class="fine">端末記録を保存。月間リーグは名前を送らずに結果画面から参加できます。</p>')
    .replace(/<section id="onlinePanel"[^\n]*\n/,'')
    .replace('<div id="times">','<div id="timing"></div><div id="times">')
    .replace(/<div id="submitArea".*?<\/div>/,'<div id="submitArea" hidden><p id="submitStatus" role="status"></p><button id="submit" type="button">月間リーグへ</button></div>')
    .replace('荒野の名手 TOP 20','荒野の名手')
    .replace('<ol id="rankList"></ol>','<ol id="rankList"></ol><button type="button" class="primary" id="openMonth">月間リーグを開く</button>')
    .replace('Bot・モック戦は対象外。','CPU戦と通信対戦は対象外です。')
    .replace('gunman.css?v=draw2','gunman.css?v='+sha(css).slice(0,12))
    .replace('gunman.js?v=drawroom','gunman.js?v='+sha(code).slice(0,12));
  check(!html.includes('自動')&&!html.includes('onlinePanel')&&html.includes('expressStart')&&html.includes('openMonth'));
  const next={'gunman.js':code,'gunman.css':css,'gunman.html':html};
  for(const name of ['express.js','express.css','line.js','duel.js','controls.js','contest.js','motion.js','steam.js','mesa.js','depot.js','paper.js']){
    const key='next/gunman/'+name;
    check(!Object.hasOwn(files,key));
    next[key]=name==='express.js'?read(name).replace("'__TRAIN__'",()=>JSON.stringify(read('express.html'))):read(name);
  }
  Object.assign(files,next);
}
export {adapt};
