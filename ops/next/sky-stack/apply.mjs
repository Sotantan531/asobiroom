import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
export function apply(files){
  const changes={};
  for(const name of ['cities.js','lift.js','district.js','scene-kit.js','harbour.js','island.js','worksite.js','skyship.js',
    'training.js','town.js','dock.js','crew.js','studio.js','dock.css']){
    const key='next/sky-stack/'+name;
    if(Object.hasOwn(files,key))throw Error('Sky Stack conflict '+key);
    changes[key]=file(name);
  }
  function edit(filename,a,b){
    const key='labs/sky-stack/'+filename;
    const code=changes[key]??files[key];
    if(!code||code.split(a).length!==2)throw Error('Sky Stack review '+key+' '+a.slice(0,32));
    changes[key]=code.replace(a,()=>b);
  }
  const page=(a,b)=>edit('index.html',a,b),entry=(a,b)=>edit('game.js',a,b);
  page('<link rel="stylesheet" href="./style.css" />',`<link rel="stylesheet" href="./style.css" />
    <link rel="stylesheet" href="/dev/refresh/next/sky-stack/dock.css" />`);
  page('          <div class="quick">\n            <button id="history">',`          <button id="skOpen"><span>スカイ工務店</span><small>街づくり・通信</small></button>
          <div class="quick">
            <button id="history">`);
  page('<h2 id="verdict"></h2>',`<h2 id="verdict"></h2>
          <button id="skSaveLegacy" hidden>動画を保存</button>`);
  page('    </main>',file('dock.html')+'\n    </main>');
  page("            ['history', 'プレイ記録'],",`            ['skHow', '工務店の遊び方'],
            ['history', 'プレイ記録'],`);
  page('          ],\n          [\n            [\'skHow\'',`            'スカイ工務店はクレーンから放します。メーターの針が緑に入ったらタップ。中央の黄色を狙いましょう。',
          ],
          [
            ['skHow'`);
  entry('function title() {','function title() {\n  town?.close();');
  entry("function strike(event) {",`function strike(event) {
  if (state === 'port') { town.tap(event); return; }`);
  entry('  if (!view) return;',`  if (!view) return;
  if (state === 'port') { if (town.frame(view,t)) queue(); return; }`);
  entry("e.target.closest?.('button,input,dialog,a,textarea')","e.target.closest?.('button,input,dialog,a,textarea,select')");
  entry("  if (state === 'play') strike(e);","  if (state === 'play' || state === 'port') strike(e);");
  entry('common({\n  active: () =>',`let town, loading;
function townOpen() {
  if (state !== 'menu' || loading) return;
  const button=$('skOpen');
  const hint=button.querySelector('small');
  hint.textContent='読み込み中';
  button.disabled=true;
  loading=import('../../next/sky-stack/town.js').then(({Town})=>{
    hint.textContent='街づくり・通信';
    if(state!=='menu') return;
    town ??= new Town({music,scene,title,change,queue});
    town.open();
  }).catch(err=>{
    console.error(err);
    // A failed static dependency stays failed in the module map.
    // Reload from this menu only after an explicit second gesture.
    hint.textContent='画面を再読込';
    button.onclick=()=>{if(state==='menu')location.reload()};
  }).finally(()=>{ loading=null;button.disabled=false; });
}
$('skOpen').onclick=townOpen;
$('skSaveLegacy').hidden=!(scene.captureStream && window.MediaRecorder && window.AsobiNext?.highlight);
$('skSaveLegacy').onclick=()=>{
  if(!film || state!=='replay')return;
  const original=film;
  const canvas=document.createElement('canvas');
  canvas.width=scene.width;
  canvas.height=scene.height;
  const renderer=makeTower(), ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
  const box={...view,c:ctx}, duration=Math.min(11500,original.duration);
  let raf;
  window.AsobiNext.highlight({canvas,label:'SKY STACK　最後の一手',duration,
    start(){
      const began=performance.now();
      const next=()=>{
        const age=performance.now()-began,at=mix(original.first,original.last,clamp(age/duration));
        renderer(box,{s:original.s,state:'replay',t:began+age,at,reduced,cover:false});
        if(age<duration)raf=requestAnimationFrame(next);
      };
      next();
      if(film===original){setHead(0);play(true)}
    },
    end(){cancelAnimationFrame(raf);canvas.width=1;}
  });
};
room?.connect({online:()=>!!town?.online});
common({
  active: () => town?.active ||`);
  entry("notice: () => (state === 'replay'", "notice: () => town?.notice || (state === 'replay'");
  entry('title();\nresize();',`title();
resize();
if(/^#town=[0-5]$/.test(location.hash) || window.AsobiNext?.challenge() || window.AsobiNext?.roomInvite('sky-route') || window.AsobiNext?.roomInvite('sky-crew')) townOpen();`);
  Object.assign(files,changes);
}
