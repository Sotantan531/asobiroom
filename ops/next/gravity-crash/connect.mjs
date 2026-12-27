// Keep the original campaign, planner, CPU, clock, result hooks and local
// physics intact. The Lab owns a separate world and runs on this same clock.
export function connect(js){
  js('export function game(T, C) {',`import {Station} from '../next/gravity-crash/station.js';
import {Ledger} from '../next/gravity-crash/ledger.js';
export function game(T, C) {
  let lab;
  const labPrefs=new Ledger();`);
  js("    gl = surface.getContext('webgl2', options);", "    if (!labPrefs.v.light) gl = surface.getContext('webgl2', options);");
  js('if (!gl && Number(T.REVISION) < 163)', 'if (!gl && !labPrefs.v.light && Number(T.REVISION) < 163)');
  js("    show('result');\n    $('#retry').focus",`    show('result');
    lab.legacyEnd();
    $('#retry').focus`);
  js("const key = [status, mode, selected, lo, hi]",'const key = [status, mode, selected, lo, hi, lab.active&&lab.analysis]');
  js("      c.fillText(p.num, x + 17.5, y + 24);",`      c.fillText(p.num, x + 17.5, y + 24);
      if (lab.active && !p.gone && p.charge) {
        c.fillStyle = '#fff5a0';
        c.fillRect(x+2,y+1,31,5);
      }`);
  js("canSelect() && mode !== 'lab' ? '#375f88'", "canSelect() && (lab.active || mode !== 'lab') ? '#375f88'");
  js("c.fillText('CHANGE', 412, 231);","c.fillText(lab.active ? (lab.analysis ? '重心 ON' : '重心 OFF') : 'CHANGE', 412, 231);");
  js("    $('#gcCpuField').hidden =",`    if ($('#mode').value === 'online') $('#rule').textContent = '耐久ラボ ・ 2〜4人 ・ 交代制';
    $('#gcCpuField').hidden =`);
  js('    venue.install(stage);',`    stage.paint = lab.card.v.style;
    venue.install(stage);
    lab.load(stage);`);
  js('    fx.resize(w, h, ratio);',`    fx.resize(w, h, ratio);
    lab.scan.resize(w,h,ratio);
    lab.director.dirty = true;`);
  js('    if (delivery > 0 && torso) {', '    if (delivery > 0 && torso && !lab.viewing) {');
  js('  function cameraPos() {',`  function cameraPos(fromReplay = false) {
    if (lab?.viewing && !fromReplay) lab.director.dirty = true;`);
  js('  function drawFootprints() {',`  function drawFootprints() {
    if (lab.active) { footprintKey = 'lab'; return; }`);
  js('  function canSelect() {',`  function canSelect() {
    if (lab?.active && !lab.can) return false;`);
  js('  function clock() {',`  function clock() {
    if (lab.active) return;`);
  js("    fpRefreshScreen();\n  }\n  $('#blocks').addEventListener",`    if (lab.active) lab.decorate(selected);
    fpRefreshScreen();
  }
  $('#blocks').addEventListener`);
  js('  function startSink(i, automatic = false) {',`  function startSink(i, automatic = false) {
    if (lab.active) { lab.select(i); return; }`);
  js('    const p = posts[i];\n    gcResetDanger();',`    const p = posts[i];
    lab.legacy(p);
    gcResetDanger();`);
  js("    fallenAt = side;\n    crashTime = 0;",`    fallenAt = side;
    lab.legacyEvent('crash');
    crashTime = 0;`);
  js("          const at = contact.bi.position.vadd(contact.ri);",`          const at = contact.bi.position.vadd(contact.ri);
          lab.legacyEvent('impact',at);`);
  js('  function sim(dt) {',`  function sim(dt) {
    if (lab.active) { lab.step(); return; }`);
  js('    playClock.clearTimeout(watchdog);\n    if (closed ||', '    playClock.clearTimeout(watchdog);\n    if (lab?.active && !lab.rig.active) return;\n    if (closed ||');
  js('(!document.hidden || gcNet?.seat === 0) && now - last', '(!document.hidden || gcNet?.seat === 0 || lab?.online) && now - last');
  js('    const rate = guest ? 1 : gcCinematicScale(dt);',`    const rate = lab.active ? lab.rate : guest ? 1 : gcCinematicScale(dt);
    if (lab.active) $('#gcSlowCue').hidden = rate >= 1;`);
  js('        sim(1 / 120);',`        sim(1 / 120);
        if (!lab.active && lab.capturing) lab.legacyFrame(tilt(),phase);`);
  js('    if (phase === \'setup\' || phase === \'ended\') warmStandard(t);',`    if (lab.viewing) {
      if (!installed || contextLost || gl?.isContextLost()) return;
      const snap = lab.director.frame(camera,dt);
      if (snap) {
        venue.update(camera,false,posts,-1,snap.crash?'crash':'sink',lab.director.time*1000,reduced.matches,true);
        lab.draw(camera,false,t,snap.angle,reduced.matches,snap);
        if (gl) renderer.render(scene,camera);
        else renderer.render(scene,camera,robot);
        lab.director.paint(renderer.domElement,$('#gcAir'));
      }
      return;
    }
    if (!lab.active && (phase === 'setup' || phase === 'ended')) warmStandard(t);`);
  js('      venue.update(camera, fpMode, posts, selected, phase, t, reduced.matches, moving);',`      venue.update(camera, fpMode, posts, selected, phase, t, reduced.matches, moving || lab.finished);
      if (lab.active || lab.chips?.bits.length || lab.scan.active) lab.draw(camera,fpMode,t,tilt(),reduced.matches,null);`);
  js('      else renderer.render(scene, camera, robot);','      else renderer.render(scene, camera, robot);\n      if (lab.captureAt != null) lab.capture(renderer.domElement);');
  js("  $('#change').onclick = () => {",`  $('#change').onclick = () => {
    if (lab.active) { lab.toggle(); return; }`);
  js('  function back() {',`  function back() {
    lab.reset();`);
  js('online: () => (!!gcNet', 'online: () => lab?.online || (!!gcNet');
  js('if (gcNet?.started || pauseAt !== null) return;', 'if (lab.online || gcNet?.started || pauseAt !== null) return;');
  js("    $('#quit').hidden = !active;",`    $('#quit').hidden = !active || lab.online;
    $('#quit').textContent = lab.active ? '試験をやめる' : '対戦をやめる';
    $('#gcHelpLab').hidden = !lab.active;
    $('#settings ol').hidden = lab.active;`);
  js("      if (!gcNet && !playClock.paused &&", "      if (!gcNet && !lab.online && !playClock.paused &&");
  js("    if (gcNet) gcLeave();\n    if ($('#mode').value === 'online') {",`    if (lab.joined) { lab.room(lab.joined); return; }
    if (gcNet) gcLeave();
    lab.reset();
    if ($('#mode').value === 'online' && GC_NET === '/dev/refresh/_offline') {
      if (phase === 'ended') back();
      lab.work.open(3);
      return;
    }
    if ($('#mode').value === 'online') {`);
  js("  gcInitUpgrade();\n  show('setup');",settings);
  js("  $('#start').disabled = false;\n  observer.observe",`  $('#start').disabled = false;
  lab.ready();
  observer.observe`);
}
const settings=`  lab = new Station(T,C,{
    back,refresh,tilt,card:labPrefs,gpu:!!gl,
    get gentle(){return reduced.matches},
    redress:gcSetupPreview,
    cameraReset:()=>cameraPos(true),
    clearRoom(){
      globalThis.AsobiRoom?.close?.();
      if (settings.open) closeSettings();
    },
    load(n,variant,prepared){
      audio();
      fpClose();
      if (fpMode) setFP(false);
      warm = null;
      cancelDeckGeneration();
      stageVariant = variant;
      mode = 'lab';
      side = used = 0;
      time = 60;
      show('play');
      rebuild(n,prepared);
      $('#clock').classList.remove('urgent');
      $('#gcHalt').hidden = !!lab.relay;
    },
    phase(key,still){
      phase = key;
      physicsRest = still;
      scheduleWatchdog();
      if (still) selected = -1;
      setMeter();
      refresh();
    },
    action(p,quick){
      selected = -1;
      lastPost = p;
      hits++;used++;
      if (quick) return;
      audio();
      if (!p.charge) startDownSound();
      if (!reduced.matches) fx.burst({x:p.x,y:TOP,z:p.z},'down');
    },
    stop(){stopDownSound(.05)},
    noise(kind,pan,spec){sound.lab(kind,pan,spec)},
    impact(kind,p){
      if (kind === 'crash') banner('CRASH',1.42);
      else if (kind === 'safe') banner('SAFE',.62);
      else {
        sound.lab(kind,p.x/3,lab.rig.spec);
        if (!reduced.matches) {
          impactT = kind === 'blast' ? .9 : .74;
          fx.burst(kind==='blast'?{x:p.x,y:TOP,z:p.z}:p,'break');
        }
      }
    },
    showResult(){
      fpClose();
      if (fpMode) setFP(false);
      phase = 'ended';
      physicsRest = true;
      impactT = 0;
      $('#banner').hidden = $('#gcSlowCue').hidden = $('#gcHalt').hidden = true;
      show('result');
      $('#result').hidden = true;
      cameraPos();
    },
    review(active){
      $('#result').hidden = active || lab.active;
      $('#gcGradeSheet').hidden = active || !lab.active;
      $('#poseLabel').hidden = $('#gcLabState').hidden = active;
      if (!lab.active) $('#gcLabState').hidden = true;
      if (active) fx.clear();
      if (!active) {
        cameraPos();
        renderer.shadowMap.needsUpdate = true;
        $('aside').scrollTop=0;
      }
    }
  });
  $('#gcHalt').onclick = openSettings;
  gcInitUpgrade();
  show('setup');`;
