function reversi({edit,read},files){
  const js=(a,b)=>edit('reversi/game.js',a,b);
  const html=(a,b)=>edit('reversi/index.html',a,b);
  const offline=files['reversi/online.js']?.includes("const NET = '/dev/refresh/_offline';");
  // Preserve the older eight-character/random-match protocol where it is
  // enabled. On a DEV map with its backend detached, offer the real room.
  if(offline){
    js("  if (m === 'online') {","  if (m === 'online') {\n    if(table)return table.open();");
    js("m === 'online' ? '対戦相手を探す'", "m === 'online' ? '対局室を開く'");
    html('ランダムに相手を探すか、部屋コードで友達と対戦できます。','部屋番号で対戦・観戦。匿名レートは希望する人だけ参加できます。');
  }else{
    html('<div id="find">','<button id="clubRoom">6桁の対局室・観戦</button><div id="find">');
    js("$('netCancel').onclick = backFromNet;","$('netCancel').onclick = backFromNet;\n$('clubRoom').onclick=()=>table.open();");
  }
  js("preferences();\nrefreshMode();\n$('start').disabled = false;",
    read('reversi-bridge.js')+"\npreferences();\nrefreshMode();\n$('start').disabled = false;");
  js("&& !network.pending;", "&& !network.pending && (!table?.attached()||table.canAct());");
  js("  $('undo').hidden = mode === 'online';",`  $('undo').hidden = mode === 'online'&&!table.attached();
  $('undo').textContent=table.attached()?'対局室':'待った';
  if(table.attached())$('undo').disabled=false;`);
  js("$('undo').onclick = undo;","$('undo').onclick = ()=>table.attached()?table.open():undo();");
  js('function playerText(side) {',"function playerText(side) {\n  if(mode==='online'&&table.attached())return table.name(side===1?1:2);");
  js("function start(modeChoice, side, cpuLevel = Number($('difficulty').value)) {",
    "function start(modeChoice, side, cpuLevel = Number($('difficulty').value), report = true) {");
  js("    window.asobiActivity?.play('reversi');","    if(report)window.asobiActivity?.play('reversi');");
  js("function finish(winner, reason = '') {","function finish(winner, reason = '', archive = true) {");
  js("  study.record({",`  study.record({
    persist:archive,publish:archive&&(!table.attached()||table.context()?.match?.reason==='finish'),`);
  js("  window.asobiShare?.mount($('resultScore'), 'reversi', [","  if(archive)window.asobiShare?.mount($('resultScore'), 'reversi', [");
  js('    network.move(i);',`    if(table.attached()){table.submit(i);return;}
    network.move(i);`);
  js('function openSettings() {',"function openSettings() {\n  if(table.attached())return table.open();");
  js("$('retry').onclick = () => {\n  stopReplay();","$('retry').onclick = () => {\n  stopReplay();\n  if(table.attached())return table.open();");
  js("$('back').onclick = () => {\n  stopReplay();","$('back').onclick = () => {\n  stopReplay();\n  if(table.attached())return table.leave();");
  edit('next/reversi/study.js','function record({ kind, player, level, moves, final, complete })',
    'function record({ kind, player, level, moves, final, complete, publish=true, persist=true })');
  edit('next/reversi/study.js','const stored = games.save({ kind, player, level, moves });',
    `const stored=persist?games.save({kind,player,level,moves}):{
      item:{kind,player,level,moves,id:'observed',at:Date.now()},saved:false,
      reason:'観戦・再表示の棋譜です。この画面で検討できます。'
    };`);
  edit('next/reversi/study.js',"if ((kind==='cpu'||kind==='online') && [1,-1].includes(player))",
    "if (publish && (kind==='cpu'||kind==='online') && [1,-1].includes(player))");
}

function shogi({edit,read}){
  const js=(a,b)=>edit('shogi/game.js',a,b);
  const html=(a,b)=>edit('shogi/index.html',a,b);
  const local='<label><input type="radio" name="mode" value="local" />2人対戦</label>';
  html(local,local+'\n          <label><input type="radio" name="mode" value="online" />対局室</label>');
  html('<p id="localInfo" hidden>',`<p id="tableInfo" hidden>6桁の番号でオンライン対戦。観戦、秒読み、任意の段級位にも対応。</p>
        <p id="localInfo" hidden>`);
  js("preferences();\nrefreshMode();\n$('start').disabled = false;",
    read('shogi-bridge.js')+"\npreferences();\nrefreshMode();\n$('start').disabled = false;");
  js("playing:()=>playing&&!paused&&!busy,", "playing:()=>mode!=='online'&&playing&&!paused&&!busy,");
  js("const canAct = () => active() && !opponent();",
    "const canAct = () => active() && !opponent() && (mode!=='online'||table.canAct());");
  for(const name of ['human','seatName']){
    js('const '+name+' = (s) => (mode ===', 'const '+name+" = (s) => mode==='online'?table.name(s===1?1:2):(mode ===");
  }
  js("  $('cpuField').hidden = $('sideField').hidden = local;",`  const isOnline=document.querySelector('[name=mode]:checked').value==='online';
  $('start').textContent=isOnline?'対局室を開く':playing?'新しく対局':'対局開始';
  $('tableInfo').hidden=!isOnline;
  $('clockChoice').hidden=isOnline;
  $('cpuField').hidden = $('sideField').hidden = local||isOnline;`);
  js("    button.disabled = !current || opponent() || busy;",
    "    button.disabled = !current || opponent() || busy || (mode==='online'&&!table.canAct());");
  js("  $('undo').disabled = busy || !ply();",`  $('undo').textContent=mode==='online'?'対局室':'待った';
  $('resign').hidden=mode==='online'&&!table.context()?.seat;
  $('undo').disabled = mode==='online'?false:busy||!ply();`);
  js('function undo() {',"function undo() {\n  if(mode==='online')return table.open();");
  js("function play(m) {\n  if (!active()) return;\n  const time=gameClock.commit();",`function play(m,remote=null) {
  if(mode==='online'&&!remote){table.submit(usi(m));return;}
  if (!remote&&!active()) return;
  const time=remote?{}:gameClock.commit();`);
  js("      busy = false;\n      advance();",`      busy = false;
      if(remote){
        options=legal(st);
        state();viewer.update({last:current().m,check:king(current())});selection();
        remote();
      }else advance();`);
  js("function finish(winner, reason) {", "function finish(winner, reason, archive=true) {");
  js("  study.saveMatch(positions,mode,near,level,winner,reason);",`  study.saveMatch(positions,mode,near,level,winner,reason,
    archive&&(!table.attached()||table.context()?.match?.reason==='finish'),archive);`);
  js("  window.asobiShare?.mount($('review'), 'shogi', [","  if(archive)window.asobiShare?.mount($('review'), 'shogi', [");
  js("mode === 'cpu' ? 'CPU Lv.' + level : '2人対戦',",
    "mode==='online'?'対局室':mode === 'cpu' ? 'CPU Lv.' + level : '2人対戦',");
  js("winner !== near && mode === 'cpu' ? 'loss' : 'win'",
    "winner !== near && (mode === 'cpu'||mode==='online'&&table.context()?.seat) ? 'loss' : 'win'");
  js("$('start').onclick = () => start();",`$('start').onclick = () => document.querySelector('[name=mode]:checked').value==='online'?table.open():start();`);
  js("$('retry').onclick = () => start(true);","$('retry').onclick = () => table.attached()?table.open():start(true);");
  js("$('back').onclick = $('menu').onclick = settings;",`$('menu').onclick = ()=>table.attached()?table.open():settings();
$('back').onclick = ()=>table.attached()?table.leave():settings();`);
  js("$('resign').onclick = () => {","$('resign').onclick = () => {\n  if(table.attached())return table.resign();");
  js("globalThis.AsobiRoom?.connect({ active: () => playing || study.visible() });",
     "globalThis.AsobiRoom?.connect({active:()=>playing||study.visible(),online:()=>mode==='online'&&playing});");
  edit('next/shogi/study.js','function saveMatch(positions,kind,near,level,winner,reason) {',
    'function saveMatch(positions,kind,near,level,winner,reason,publish=true,persist=true) {');
  edit('next/shogi/study.js','const result=games.save(serialize(positions,kind,near,level));',
    `const payload=serialize(positions,kind,near,level);
    const result=persist?games.save(payload):{
      item:{...payload,id:'observed',at:Date.now()},saved:false,
      reason:'観戦・再表示の棋譜です。この画面で検討できます。'
    };`);
  edit('next/shogi/study.js',"if((kind==='cpu'||kind==='online') && reason!=='時間切れ')",
    "if(publish && (kind==='cpu'||kind==='online') && reason!=='時間切れ')");
}

export function duel(job,files){reversi(job,files);shogi(job);}
