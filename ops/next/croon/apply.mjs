import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const dev='labs/croon/',extra='next/croon/';
export function apply(files){
  const edits={};
  for(const name of [
    'classic.js','mechanics.js','drive.js','stars.js','album.js','sessions.js',
    'motor.js','brass.js','table.js','path.js','calibrate.js','menus.js','workshop.js','memories.js','interior.css','cabinet.css'
  ]){
    const k=extra+name;
    if(Object.hasOwn(files,k))throw Error('Croon conflict '+k);
    edits[k]=read(name);
  }
  const workshop=extra+'workshop.js';
  const tag="'@croon-exhibit'";
  if(edits[workshop].split(tag).length!==2)throw Error('Croon workshop exhibit');
  edits[workshop]=edits[workshop].replace(tag,()=>JSON.stringify(read('exhibit.html')));
  function change(name){
    const k=dev+name;
    return (a,b)=>{
      const current=edits[k]??files[k];
      if(!current||current.split(a).length!==2)throw Error('Croon review '+k+': '+a.slice(0,48));
      edits[k]=current.replace(a,()=>b);
    };
  }
  const page=change('index.html'),entry=change('game.js'),film=change('book.js');
  const lens=change('optics.js'),cabinet=change('machine.js'),flat=change('plans.js');
  page('    <link rel="stylesheet" href="./style.css" />',`    <link rel="stylesheet" href="./style.css" />
    <link rel="stylesheet" href="/dev/refresh/next/croon/cabinet.css" />`);
  page("            ['start', '台を開く'],",`            ['start', '台を開く'],
            ['crHelp', '星時計工房の遊び方'],`);
  page("          ],\n          [\n            ['start',",`            '通常の台では銀玉のタップか「追う」で好きな玉を追跡できます。星時計工房では、ばね・傾斜・歯車を決めて赤い穴を狙いましょう。',
          ],
          [
            ['start',`);
  page('          <p id="lifetime">',`          <button id="crOpen" disabled><i aria-hidden="true"></i>星時計工房 <small>12星座・通信</small></button>
          <p id="lifetime">`);
  page('<span id="queue">台上 0球</span>','<button id="queue" disabled title="次の銀玉を追う">台上 0球</button>');
  page('          <button id="resume">',`          <button id="crFilmClassic" hidden>軌跡動画</button>
          <button id="resume">`);
  film("function paint(r, fraction) {\n  const canvas = $('trail'),\n    c = canvas.getContext('2d');",
    "import {legacyFilm} from '../../next/croon/classic.js';\nfunction paint(r, fraction, canvas=$('trail')) {\n  const c = canvas.getContext('2d');");
  film("  put(\n    'angles',","  if(canvas.id!=='trail')return;\n  put(\n    'angles',");
  film("  $('animate').onclick = ",`  $('crFilmClassic').onclick = ()=>legacyFilm(records[selected],paint);
  $('animate').onclick = `);
  film("    reveal('memory', records.length > 0);",`    reveal('memory', records.length > 0);
    reveal('crFilmClassic',!!(records.length&&$('trail').captureStream&&window.MediaRecorder&&window.AsobiNext?.highlight));`);
  entry("  const save = () => store.save(bank);", "  const save=retain('asobiroom.croon.record.v1',bank);");
  entry("      bank.balls ? ", "      save.protected ? 'この画面のみで集計・保存中の記録は保持' : bank.balls ? ");
  entry("      record.open();", `      record.open();
      if(save.protected)$('info').append('（新しい集計はこの画面のみ）');`);
  entry('  begin(model, lens);','  begin(model, lens, T);');
  entry('function begin(game, lens) {',`import {retain,tracker} from '../../next/croon/classic.js';
function begin(game, lens, T) {
  let atelier,opening,skin;`);
  entry("  const live = () => state !== 'intro' && game.active;",`  const live = () => state==='clock' ? atelier.active : state !== 'intro' && game.active;
  const track=tracker(canvas,game,lens,id=>{
    viewTo('auto');
    hint(id+'球目の銀玉を追跡します',3,1.3);
  },available,()=>focus);`);
  entry(" + ',' + game.queue;\n    if (signature", " + ',' + game.queue + ',' + track.id;\n    if (signature");
  const dollar='$';
  entry("    put('queue', `台上 "+dollar+"{game.balls.length}球` + (game.queue ? ` ・ 待ち "+dollar+"{game.queue}球` : ''));",
    '    track.caption();');
  entry('  function leader() {',`  function leader() {
    const followed=track.current();
    if(followed)return followed;`);
  entry("    if (state === 'record') {\n      if (record.draw",`    if(state==='clock'){if(atelier.frame(t))run();return;}
    if (state === 'record') {
      if (record.draw`);
  entry('    fx.resize();',"    fx.resize();\n    if(state==='clock')atelier.resize();");
  entry("    root.dataset.state = name === 'intro' ?", "    root.dataset.state = name === 'clock' ? 'clock' : name === 'intro' ?");
  entry("    size();\n    if (name === 'record')", "    size();\n    if (name === 'clock') return;\n    if (name === 'record')");
  entry("      viewTo(b.dataset.v);","      track.clear();\n      viewTo(b.dataset.v);\n      track.caption();");
  entry('    game.reset();','    track.clear();\n    game.reset();');
  entry("    if (pointer || state === 'record'", "    if (pointer || state === 'clock' || state === 'record'");
  entry('  common({\n    active: live,',`  window.AsobiRoom?.connect({online:()=>!!atelier?.online});
  common({
    active: live,`);
  entry('    notice: () =>\n      live() ?', "    notice: () =>\n      state==='clock' ? atelier.notice : live() ?");
  entry("  put('start', 'スタート');",`  put('start', 'スタート');
  const opener=$('crOpen');
  opener.disabled=false;
  opener.onclick=()=>{
    if(state!=='intro'||opening)return;
    const sub=opener.querySelector('small');
    opener.disabled=true;
    sub.textContent='準備中';
    skin??=new Promise((ok,fail)=>{
      const link=document.createElement('link');
      link.rel='stylesheet';
      link.onload=()=>ok();
      link.onerror=()=>fail(Error('Workshop CSS'));
      link.href='/dev/refresh/next/croon/interior.css';
      document.head.append(link);
    });
    opening=Promise.all([import('../../next/croon/workshop.js'),skin]).then(([{Workshop}])=>{
      sub.textContent='12星座・通信';
      if(state!=='intro')return;
      atelier??=new Workshop({T,model:game,lens,canvas,root,music,run,show});
      atelier.open();
    }).catch(e=>{
      console.error(e);
      sub.textContent='画面を再読込';
      opener.onclick=()=>{if(state==='intro')location.reload()};
    }).finally(()=>{opening=null;opener.disabled=false});
  };
  const api=window.AsobiNext;
  if(api?.challenge()||api?.roomInvite('clock-drive')||api?.roomInvite('clock-relay')||
    /^#clock=(?:[0-9]|1[01]|cup|duel|relay|bench-[0-5]-[0-2]-[0-2]-[01])$/.test(location.hash)) opener.click();`);

  // Keep the original static colour/depth cache when the camera is stationary.
  lens("  function frame({ yaw, elevation, focus, zoom }) {\n    const key = [yaw, elevation, focus, zoom].join(',');",
    `  function frame({ yaw, elevation, focus, zoom, follow }) {
    const key = [yaw,elevation,focus,zoom,follow?.x,follow?.y,follow?.z].join(',');`);
  lens("    const { x, y, w, h } = aperture;",`    const { x, y, w, h } = aperture;
    const followPoint=follow?p.copy(follow).project(camera):null;`);
  lens('((x0 + x1) / 2) * camera.zoom', '(followPoint?.x ?? ((x0+x1)/2)) * camera.zoom');
  lens('((y0 + y1) / 2) * camera.zoom', '(followPoint?.y ?? ((y0+y1)/2)) * camera.zoom');
  lens('      cab.draw(pose.focus, glows);','      cab.draw(pose.focus, glows, pose.trial);');
  lens('  return { draw, size, project, winning };',`  return {draw,size,project,winning,
    useArea(el){opening=el;size()},
    mount(parts){if(!scene)return false;scene.add(parts);return true},
    webgl:!!renderer};`);
  cabinet('  function draw(minimum, glows) {',`  const original=p.ball.color.clone();
  function draw(minimum, glows, trial) {
    if(trial)p.ball.color.set(trial.tint);
    else p.ball.color.copy(original);`);
  cabinet('    for (const b of game.balls) {','    for (const b of trial?.balls??game.balls) {');
  flat('pose.zoom, game.degrees].join', 'pose.zoom,game.degrees,pose.follow?.x,pose.follow?.y,pose.follow?.z].join');
  flat("    g.addColorStop(0.34, '#d9ebfd');","    g.addColorStop(0.34, b.tint||'#d9ebfd');");
  flat('      const active = game.balls.filter',`      pose.trial?.drawFlat(c,proj,i);
      const active = (pose.trial?.balls??game.balls).filter`);
  Object.assign(files,edits);
}
