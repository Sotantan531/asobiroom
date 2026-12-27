import {readFileSync} from 'node:fs';
import {rig} from './rig.mjs';
import {lens} from './lens.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const dev='labs/steel-ball/',extra='next/steel-ball/';
export function apply(files){
  const edits={};
  for(const name of [
    'legacy.js','gauge.js','carriage.js','coupling.js','linkage.js','press.js','order.js','register.js',
    'fixtures.js','plant.js','gauges.js','shop.js','panel.js','inspection.js',
    'foundry.js','print.js','record.js','entrance.css','steel.css'
  ]){
    const k=extra+name;
    if(Object.hasOwn(files,k))throw Error('Steel conflict '+k);
    edits[k]=read(name);
  }
  const foundry=extra+'foundry.js',tag="'@steel-panel'";
  if(edits[foundry].split(tag).length!==2)throw Error('Steel panel');
  edits[foundry]=edits[foundry].replace(tag,()=>JSON.stringify(read('panel.html')));
  function change(name){
    const k=dev+name;
    return (a,b)=>{
      const current=edits[k]??files[k];
      if(!current||current.split(a).length!==2)throw Error('Steel review '+k+': '+a.slice(0,48));
      edits[k]=current.replace(a,()=>b);
    };
  }
  const page=change('index.html'),entry=change('game.js');
  page('    <link rel="stylesheet" href="./style.css" />',`    <link rel="stylesheet" href="./style.css" />
    <link rel="stylesheet" href="/dev/refresh/next/steel-ball/entrance.css" />`);
  page("            ['start', 'タイムに挑戦'],",`            ['start', 'タイムに挑戦'],
            ['smHow', '精密鋳造所の遊び方'],`);
  page("          ],\n          [\n            ['start',",`            '精密鋳造所は動く鋳型を狙う別競技です。開閉のタイミングと鋳型の初期位置を調整。手動でも挑戦できます。',
          ],
          [
            ['start',`);
  page('          <p id="best">',`          <button id="smOpen" disabled><i aria-hidden="true"></i>精密鋳造所 <small>可動12台・通信</small></button>
          <p id="best">`);
  page('            <button id="back">',`            <button id="smOldFilm" hidden>録画</button>
            <button id="back">`);
  page('        <p id="reason"></p>',`        <p id="reason"></p>
        <p id="smOldSave"></p>`);

  entry("  start(trial, room);","  start(trial, room, T, C);");
  entry("function start(trial, room) {",`import {retain,analysis,legacyFilm} from '../../next/steel-ball/legacy.js';
function start(trial, room, T, C) {
  let atelier,opening,skin;`);
  entry("  const persist = () => history.save(record);","  const persist=retain('asobiroom.steel-ball.local.v1',record);");
  entry("    hands.clear();","    hands.clear();\n    if(atelier){atelier.view.p=null;atelier.panel.pressId=null;atelier.last=now()}");
  entry("  common({\n    active: () => state !== 'intro' && state !== 'result',",`  window.AsobiRoom?.connect({online:()=>!!atelier?.online});
  common({
    active: () => state==='mill'?atelier.active:state!=='intro'&&state!=='result',`);
  entry("    if (state === 'play' && !clock.paused)", "    if ((state==='play'||state==='mill'&&atelier.active&&!atelier.online)&&!clock.paused)");
  entry("    const visible = state === 'intro'", "    const visible = state==='mill'?'mill':state === 'intro'");
  entry("    if (lost) return;\n    if (state === 'play') advance(t);",`    if(lost)return;
    if(state==='mill'){
      if(sized){atelier.view.resize();sized=false}
      if(atelier.frame(t))wake();
      return;
    }
    if (state === 'play') advance(t);`);
  entry("  function score() {","  function score() {\n    const prior=record.best;");
  entry("    put('again', mode === 'time'",`    put('smOldSave',mode!=='time'?'':persist.blocked?'保存できません。以前の記録は保持しました。':
      analysis(trial,trace,prior));
    put('again', mode === 'time'`);
  entry("  $('back').onclick = result;",`  $('back').onclick = result;
  reveal('smOldFilm',!!(canvas.captureStream&&window.MediaRecorder&&window.AsobiNext?.highlight));
  $('smOldFilm').onclick=()=>{
    if(state!=='replay'||clock.paused||lost)return;
    running=false;buttonText();
    legacyFilm(canvas,trace,index=>{
      clipTime=index;
      render(now());
      return trace.read(index,pose);
    },wake);
  };`);
  entry("  put('start', 'スタート');\n  title();",`  put('start', 'スタート');
  title();
  const opener=$('smOpen');
  opener.disabled=false;
  opener.onclick=()=>{
    if(state!=='intro'||opening||lost)return;
    const sub=opener.querySelector('small');
    opener.disabled=true;
    sub.textContent='準備中';
    skin??=new Promise((ok,fail)=>{
      const link=document.createElement('link');
      link.rel='stylesheet';
      link.onload=()=>ok();
      link.onerror=()=>fail(Error('Foundry CSS'));
      link.href='/dev/refresh/next/steel-ball/steel.css';
      document.head.append(link);
    });
    opening=Promise.all([import('../../next/steel-ball/foundry.js'),skin]).then(([{Foundry}])=>{
      sub.textContent='可動12台・通信';
      if(state!=='intro'||lost)return;
      atelier??=new Foundry({T,C,root,canvas,room,audio,wake,resize,title,show:()=>panel('mill')});
      atelier.open();
    }).catch(e=>{
      console.error(e);
      if(state==='mill'){
        atelier?.view.close();
        reveal('smMill',false);
        title();
      }
      sub.textContent='画面を再読込';
      opener.onclick=()=>{if(state==='intro')location.reload()};
    }).finally(()=>{opening=null;opener.disabled=false});
  };
  const api=window.AsobiNext;
  if(api?.challenge()||api?.roomInvite('forge-shift')||api?.roomInvite('forge-team')||
    /^#forge=(?:[0-9]|1[01]|shift|duel|team|club|pair-[0-5])$/.test(location.hash)) opener.click();`);
  rig(change);
  lens(change);
  Object.assign(files,edits);
}
