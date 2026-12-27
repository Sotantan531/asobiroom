export function connect(edit,read){
  const html=(a,b)=>edit('index.html',a,b);
  const game=(a,b)=>edit('game.js',a,b);
  html('</head>','<link rel="stylesheet" href="/dev/refresh/next/billiards/studio.css"></head>');
  html('<div id="playBar" hidden>',read('entry.html')+'<div id="playBar" hidden>');
  html('<button id="view" aria-label=', '<div id="studioRoom"></div><button id="view" aria-label=');
  html('<div id="score">',read('panel.html')+'<div id="score">');
  html('<dialog id="coinOverlay"', '<dialog id="studioDialog" aria-labelledby="studioHeading"></dialog>\n  <dialog id="coinOverlay"');
  html('<b>REPLAY</b>　×0.4<i>', '<b>REPLAY</b>　<span id="filmFactor">×0.4</span><i>');
  html('<div class="rule-columns">','<article class="studioQuick"><h3>トリックショット100</h3><p>ゲーム設定の台にある金のプレートから挑戦。精密調整で左右の狙い・強さ・打点・傾きを決めます。赤道より下で引き球、上で押し球。横の打点と傾きでカーブ、立てたキューの強打でジャンプ。通常の8・9ボールと物理や判定が異なる独立種目です。</p></article><div class="rule-columns">');
  game('const audio = new PoolAudio(),', "import {Theater,openPlaque,textureSound} from '/dev/refresh/next/billiards/theater.js';\nconst audio = new PoolAudio(),");
  game('const player = (i) =>',read('bridge.js')+'\nconst player = (i) =>');
  game("const paused = () => $('pauseOverlay').open", "const paused = () => $('studioDialog').open || $('pauseOverlay').open");
  game("  const active = online?.active && online.seat === rules.turn", "  if(studio?.active)return studio.status(replay);\n  const active = online?.active && online.seat === rules.turn");
  game('  score(physics, rules, selection, online, call);',
    "  theater.sync(replay,phase);\n  if(studio?.active)studio.controls(human(),replay);\n  else score(physics, rules, selection, online, call);");
  game('  if (computer()) cpu =', '  if(studio?.active) studio.setup();\n  if (computer()) cpu =');
  game('  replay = cpu = stroke = coin = call = null;', "  replay = cpu = stroke = coin = call = null;\n  theater.sync(null);");
  game("  phase = next;","  phase = next;\n  if(next !== 'title')theater.skip();\n  $('studioOpen').hidden=next!=='title';");
  game("function title() {\n  reset();","function title() {\n  studio?.deactivate();\n  reset();");
  game("  physics = new BilliardsPhysics(mode, {\n    onStrike: ({ speed }) => audio.cue(speed),",
    "  const events = {\n    onStrike: ({ speed }) => {audio.cue(speed);textureSound(audio,physics.cue.x,speed,'tip');},");
  game('      audio.collide(speed);',"      audio.collide(speed);\n      textureSound(audio,physics.find(a)?.x,speed,'resin');");
  game('    onRail: ({ speed }) => audio.rail(speed),', "    onRail: ({ speed, id }) => { audio.rail(speed);textureSound(audio,physics.find(id)?.x,speed,'rail'); },\n    onLand: ({x,speed})=>textureSound(audio,x,speed,'cloth'),");
  game('  });\n  rules = new MatchRules(mode, breaker);',
    '  };\n  physics=studio?.active?studio.world(events):new BilliardsPhysics(mode,events);\n  rules = new MatchRules(mode, breaker);\n  if(studio?.active){rules.ballInHand=null;rules.breaking=false;}');
  game('  if (window.asobiActivity?.play)', '  if(studio?.active)return;\n  if (window.asobiActivity?.play)');
  game("function toss() {", "function toss() {\n  if(studio?.active)return studio.restart();");
  game('  if (physics.shoot(aim, power, spin.x, spin.y)) {',
    "  if(studio?.active)studio.onStroke(aim,power,spin);\n  if (physics.shoot(aim, power, spin.x, spin.y)) {\n    theater.chalk(physics.cue,aim,spin,power,studio?.active ? studio.lift : 0);");
  game('function settled() {', "function settled() {\n  if(studio?.active){\n    film.align(physics.balls);\n    stage('end');\n    refresh();\n    studio.results();\n    return;\n  }");
  game("  const clip = film.highlight();","  const clip = theater.clip(!!studio?.active);");
  game("  replay = { ...clip, time: clip.from, played: false };","  $('studioDialog').close();\n  replay = theater.begin(clip,!!studio?.active);");
  game("  if (phase === 'end') $('endOverlay').showModal();",
    "  if(phase==='end'){ if(studio?.active)studio.report();else $('endOverlay').showModal(); }");
  game("  replay.time += dt * 0.4;", "  theater.watch(replay,dt);");
  game("  if (!replay.played && time >= hit.time)", "  if (!replay.paused && !hit.silent && !replay.played && time >= hit.time)");
  game("  if (time > to + 0.06) stopHighlight();","  if (!theater.recording && time > to + 0.06) stopHighlight();");
  game("    phase,\n    mode:", "    phase,\n    studio:studio?.active?studio:null,\n    opening:theater.opening(dt,reduced),\n    chalk:theater.dust,\n    filmTime:film.time,\n    mode:");
  game("    call,\n    target,", "    call:studio?.active?{ball:1,pocket:studio.layout.pocket}:call,\n    target,");
  game("  snap = false;\n  frame = 0;", "  theater.draw(data,view);\n  snap = false;\n  frame = 0;");
  game("  if (coin || moving || replay || cpu || stroke || flash > 0 || physics.inShot) wake();",
       "  if (coin || moving || (replay && !replay.paused) || cpu || stroke || flash > 0 || physics.inShot || data.opening) wake();");
  // Consume the same Escape which opens the panel; otherwise native
  // dialog dismissal can immediately close it in Chromium.
  edit('controls.js','else game.escape();','else game.escape(e);');
  game('function escape() {', 'function escape(event) {');
  game("  if (document.querySelector('dialog[open]')) return;",
       "  if (document.querySelector('dialog[open]')) return;\n  event?.preventDefault();");
  game("  if (replay) stopHighlight();","  if (replay && !theater.recording) stopHighlight();\n  else if (replay) return;");
  game("  $('shotCameraSetting').value = selection.camera;", "  if(!studio?.active)$('shotCameraSetting').value = selection.camera;");
  game("() => (online?.active ? online.leave() : title());","() => (studio?.active ? studio.exit() : online?.active ? online.leave() : title());");
  game("catalog();\ntitle();","catalog();\ntitle();\nopenPlaque(port,()=>studio,s=>{studio=s});");
  game("online: () => !!online?.active && online.started && phase !== 'end',","online: () => window.AsobiNext?.roomActive() || (!!online?.active && online.started && phase !== 'end'),");
}
