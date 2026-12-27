export function connect(edit) {
  const g=(a,b)=>edit('game.js',a,b);
  const f=(a,b)=>edit('flight.js',a,b);
  const h=(a,b)=>edit('index.html',a,b);
  h('</head>','<link rel="stylesheet" href="/dev/refresh/next/darts/club.css"></head>');
  h('<button id="onlineButton">','<button id="clubButton" title="ダーツクラブの競技と記録">3Dクラブ</button><button id="onlineButton">');
  h('<div id="partyBackdrop"', '<canvas id="dartVenue" hidden aria-hidden="true"></canvas><div id="partyBackdrop"');
  h('<script src="game.js?v=orbit1">','<script src="/dev/refresh/next/darts/club.js"></script>\n  <script src="game.js?v=orbit1">');
  // Touch the rule-selection and launch seams; leave the old board
  // coordinates, server referee and scoring of the original modes intact.
  edit('modes.js',"  rules.opponent === 'online'", "  rules.club === 'club-double' ? 'チーム'+(p?'B':'A') : rules.opponent === 'online'");
  edit('modes.js','    level = draft.level;', '    delete rules.club;\n    level = draft.level;');
  edit('board.js','is01() && !over ? checkoutRoute(scores[player], 3 - darts.length) : []',
    "is01() && !over ? (DartClub.active()?DartClub.route:checkoutRoute)(scores[player], 3 - darts.length) : []");
  edit('sound.js','function stopAudio() {','function stopAudio() {\n  DartClub.quietCaller();');
  f('return { vertices, surfaces, neck: 53 + offset };',
    'return {vertices,surfaces,neck:53+offset,shaftDelta,body:profile,fins:outlines[spec.flight]};');
  f('function swipeFlight(start, vx, vy) {','function swipeFlight(start, vx, vy, preview=false) {');
  f('  launch(start, velocity, duration, false);','  if (preview) return DartClub.aerodynamic(start,velocity,false);\n  launch(start, velocity, duration, false);');
  f('  const { start, velocity: v } = shot;',`  if (shot.path) return shot.path.sample(t);
  const { start, velocity: v } = shot;`);
  f('  flight.last = atTime(flight, seconds);\n  flight.pose = landingPose(flight.last.direction, stuck.length);',`  flight.path=DartClub.aerodynamic(start,velocity,cpuDart);
  if (flight.path) {
    flight.seconds=flight.path.seconds;
    flight.last=flight.path.last;
    flight.pose={dir:flight.last.direction,roll:.43+flight.seconds*13.2};
    if (!cpuDart) flight.mesh=DartClub.mesh();
  } else {
    flight.last = atTime(flight, seconds);
    flight.pose = landingPose(flight.last.direction, stuck.length);
  }`);
  f('    flight = null;',`    DartClub.keepFlight(shot,stuck);
    if (shot.path?.contacts.length) for (const {j} of shot.path.contacts) {
      Object.assign(stuck[j],{moving:true,began:now});
    }
    flight = null;`);
  f('  const { pos, direction } = atTime(shot, u * seconds);',`  const { pos, direction } = atTime(shot, u * seconds);
  DartClub.followThrough(a,shot,u);`);
  f('    return release + (shot.pose.dir[i] - release) * settle;',`    return shot.path ? release : release + (shot.pose.dir[i] - release) * settle;`);
  f('Math.sqrt(20 / kit.weight);','Math.sqrt(20 / DartClub.weight());');
  f("speed === 0 ? kit.weight + ' g'", "speed === 0 ? DartClub.weight() + ' g'");
  f('    drawMesh(a, playerMesh, hold(p), gripAxis);',`    DartClub.presentGrip(a,p);
    DartClub.coach(a,p,speed);`);
  edit('arena.js', '  impactSound(h, bust, win);',`  DartClub.locate(x);
  impactSound(h,bust,win);
  DartClub.locate(0);`);
  edit('sound.js','  gain.connect(effectsBus);',
    '  const stereo=DartClub.pan(audioContext,gain,effectsBus);');
  edit('sound.js','    gain.disconnect();\n  };\n  src.start(audioContext.currentTime + delay,',
    '    gain.disconnect();\n    stereo?.disconnect();\n  };\n  src.start(audioContext.currentTime + delay,');
  g('  cap = () =>\n    online?.active && is01()', '  cap = () =>\n    DartClub.limit() || (online?.active && is01()');
  g('              : 15\n            : 8;', '              : 15\n            : 8);');

  g('  partyBegin();', '  DartClub.beginLegData();\n  partyBegin();');
  g('  hint();\n}\nfunction logLine', '  hint();\n  DartClub.refresh();\n}\nfunction logLine');
  g('  impacts.push({ x, y, p, r, h, award });',`  impacts.push({ x, y, p, r, h, award });
  DartClub.observe(impacts.at(-1));`);
  g("  window.asobiPlayer?.record('darts', 'clear');", "  if (!DartClub.active()) window.asobiPlayer?.record('darts', 'clear');");
  g('  recordResults(w);','  if (DartClub.active()) DartClub.conclude(w);\n  else recordResults(w);');
  g('  const title = partyMode()', '  const title = DartClub.outcome()?.title ?? (partyMode()');
  g("      : labelFor(w) + (more ? ' がレッグ獲得' : 'の勝利！');","      : labelFor(w) + (more ? ' がレッグ獲得' : 'の勝利！'));");
  g('  const result = partyMode()', '  const result = DartClub.outcome()?.result ?? (partyMode()');
  g("labelFor(1) + ' ' + scores[1];", "labelFor(1) + ' ' + scores[1]);");
  g("      '<div class=\"finalHead\"><small>' +\n        names[mode] +", "      '<div class=\"finalHead\"><small>' +\n        (DartClub.outcome()?.payload.label || names[mode]) +");
  g("    reviewPlot(0);","    reviewPlot(0);\n    DartClub.actions();");
  g("  const host = $('grouping');", "  DartClub.redrawStats(shooter);\n  const host = $('grouping');");
  g("    $('nextGame').onclick = () => {", `    if(DartClub.linked()) $('nextGame').textContent='対戦室へ';
    $('nextGame').onclick = () => {
      if(DartClub.linked()) return DartClub.openSeat();
      if(rules.club==='club-team') return DartClub.menu();`);
  g("  if (online?.started) {", "  if (DartClub.linked()) return DartClub.openSeat();\n  if (online?.started) {");
  g("  online: () => !!online?.active && online.started && !over,", "  online: () => (DartClub.linked() || (!!online?.active && online.started)) && !over,");
  g("      : [title, names[mode],", "      : [title, DartClub.outcome()?.payload.label || names[mode],");
  g("  if (complete) round++;","  if (complete) round++;\n  DartClub.takeTurn();");
  g("  rankedThrows[player]++;","  DartClub.before();\n  rankedThrows[player]++;");
  g("  darts.push(h);\n  if (partyMode()) {","  darts.push(h);\n  if(rules.club==='club-clock') return DartClub.shootClock(h,x,y);\n  if (partyMode()) {");
  g('  if (turnDone && player === 0 && !bust', '  if (!DartClub.active() && turnDone && player === 0 && !bust');
  g('    closeTurn(win ? () => end(player) : advance,', "    closeTurn(win && rules.club!=='club-out' ? () => end(player) : advance,");
  g('  modal.dataset.kind = kind;','  DartClub.releaseScene();\n  modal.dataset.kind = kind;');
  g('function closeModal() {','function closeModal() {\n  DartClub.releaseScene();');
  g("$('modal').onclose = resumeGame;", "$('modal').onclose = () => {if(!$('modal').open) DartClub.releaseScene();resumeGame();};");
  g("    '<h2>投球記録</h2>' +", "    '<h2>投球記録</h2>' + DartClub.logPanel() +");
  g("  pauseGame();\n  stopAudio();", "  pauseGame();\n  stopAudio();\n  DartClub.releaseScene();");
  g("installThrow();\nreset();","installThrow();\nreset();\nDartClub.initialize();");
}
