import { editChapter } from '../sector-common/build.mjs';

export function apply(files) {
  const kit = editChapter(files,'sector-02',import.meta.url);
  const patch = (name,from,to) => kit.replace('sector-02/'+name,from,to);
  const link = '/dev/refresh/next/sector-02/';
  kit.common('spatial.js');
  kit.asset('roster.js','guest.js','observatory.js','headphones.js','desk.css');
  patch('index.html','</head>',`<link rel="stylesheet" href="${link}desk.css">
</head>`);
  patch('index.html','        <div class="tools">\n          <button type="button" id="guide"',`        <div id="duty-links">
          <button type="button" id="duty-select" class="secondary" disabled>
            <svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M2 4h16v13H2zM18 9l5-3v10l-5-3M5 21h10M10 17v4" /></svg>連夜観測
          </button>
          <button type="button" id="duty-archive" class="secondary">事件簿</button>
        </div>
        <div class="tools">
          <button type="button" id="guide"`);
  patch('index.html','      <div id="status">',`      <section id="duty-rack" hidden aria-label="監視盤">
        <div id="duty-grid"><small></small><b></b></div>
        <button type="button" id="duty-camera" aria-pressed="false" aria-label="廊下を監視">
          <kbd>C</kbd><span>監視</span>
        </button>
        <button type="button" id="duty-backup" aria-label="非常電源を投入"><kbd>B</kbd><span>非常</span></button>
      </section>
      <div id="duty-screen" hidden aria-hidden="true"><b></b></div>
      <div id="duty-waves" hidden aria-label="音の方向" aria-live="polite">
        <span></span><span></span><span></span>
      </div>
      <div id="status">`);

  const rules = (from,to) => patch('rules.js',from,to);
  rules('export function createGame(emit',`import { roster,validNight } from '${link}roster.js';
export function createGame(emit`);
  rules("  function start(level = 'normal') {",`  let extra;
  function start(level = 'normal', night = 0) {`);
  rules("    emit('start');",`    s.duty = null;
    extra = validNight(night) ? roster(s, night, {
      random, emit, caught, levels:LEVELS, scale:getApproachScale, distances:STAGE_DISTANCES,
      retreatLength:RETREAT.duration, flashTime:FLASH_TIME
    }) : null;
    emit('start');`);
  rules('[-1, 0, 1].includes(side)) s.look = side;',`[-1, 0, 1].includes(side)) {
      if (side !== s.look) extra?.dropMonitor();
      s.look = side;
    }`);
  rules('s.enemies[0].remaining *= nextScale / oldScale;',
    'for (const e of s.enemies) e.remaining *= nextScale / oldScale;');
  rules('        s.misses++;',`        s.misses++;
        if (extra) {
          extra.miss();
          return true;
        }`);
  rules('    s.flashSide = s.look;',`    s.flashSide = s.look;
    if (extra) return extra.flash();`);
  rules('      if (s.energy >= l.capacity) s.charging = false;',
    '      if (s.energy >= l.capacity && (!extra || s.duty.power >= 100)) s.charging = false;');
  rules('    const e = s.enemies[0];\n    if (e.retreat) {',`    if (extra) {
      extra.step(dt);
      return;
    }
    const e = s.enemies[0];
    if (e.retreat) {`);
  rules(' && s.energy < LEVELS[s.level].capacity;',` &&
      (s.energy < LEVELS[s.level].capacity || !!extra && s.duty.power < 100);
    if (s.charging) extra?.dropMonitor();`);
  rules('    home() {',`    camera: () => extra?.camera(),
    backup: () => extra?.backup(),
    home() {
      extra = s.duty = null;`);

  // One shared camera transform and pose for WebGL and the software renderer.
  const stage=(from,to)=>patch('stage.js',from,to);
  stage('export function snapshot(s,',`import { makeGuest,markGuest } from '${link}guest.js';

export function snapshot(s,`);
  stage('distance: zoom + rush * 0.94, attack: f.attack','distance: zoom + rush * 0.94, attack: f.attack, visitor:s.duty?.visitor');
  stage('  const e = s.enemies[0],\n    back = e?.retreat;',`  const e = s.duty ? s.enemies.find(v => v.side === s.look && v.delay <= 0) : s.enemies[0],
    back = e?.retreat;
  if (s.duty?.monitor === s.look) {
    f.monitor = true;
    // Three infrared cameras under the 2.55 m ceiling of each corridor.
    // Switch to the next bay as the visitor leaves the previous one.
    const bay = !back && e ? e.stage : 1;
    const rail = [12.19,6.19,1.98,.08][bay-1];
    f.eye = [s.look*rail,2.31,2.205];
    f.yaw = s.look * (Math.PI / 2 + (bay === 4 ? .18 : .08));
    f.pitch = bay === 4 ? -.371 : -.246;
    f.fov = bay === 4 ? 63 : 52;
    f.flash = .79;
    f.pulse = Math.floor(s.time*7)/7;
    if (e && !back) {
      f.model = {distance:e.distance, side:e.side, visitor:e.visitor, reach:e.visitor ? .36 : .14,
        shake:0, watch:motion ? f.pulse : 0};
    }
    return f;
  }`);
  stage('      distance: back ? back.from : e.reveal,',`      visitor:e.visitor,
      distance: back ? back.from : e.reveal,`);
  stage('    const rig = actor(objects, set.body, base, { ...f.model, direction: attack ? 1 : -side }, poster || !!attack);',`    const form = f.model.visitor ? (set.guest ??= makeGuest(set.body)) : set.body;
    const rig = actor(objects, form, base, { ...f.model, direction: attack ? 1 : -side }, poster || !!attack);
    if (f.model.visitor) markGuest(objects,form,base,rig);`);
  patch('motion.js','  reach = 0,','  reach = 0,\n  watch = 0,');
  patch('motion.js',' + attack * 0.17;', ' + attack * 0.17 + .031 * Math.sin(watch * 4.3);');
  patch('motion.js',' + 0.067 * attack,',' + 0.067 * attack + .28 * Math.sin(watch * 1.6),');
  patch('scene.js','      view.model?.age,',`      view.monitor,
      view.pulse,
      view.model?.visitor,
      view.model?.distance,
      view.model?.age,`);
  patch('scene.js','    const group = view.portrait',`    const group = view.monitor ? 'camera' + s.look : view.portrait`);
  patch('scene.js','if (previous !== group && view.flash && !view.attack)',
    'if (previous !== group && view.flash && !view.attack && !view.monitor && !view.model?.visitor)');
  patch('hud.js','!!(s.look === s.enemies[0]?.side && s.enemies[0]?.retreat)',
    's.duty?.monitor || s.enemies.some(e=>s.look===e.side && e.retreat)');
  patch('hud.js',`put($('chargeText'), s.charging ? '充電中 '`,`put($('chargeText'), s.duty && s.energy >= cap ? (s.charging ? '発電中' : '長押し発電') : s.charging ? '充電中 '`);
  patch('settings.js','localStorage.setItem(SETTINGS, JSON.stringify(prefs));',
    'localStorage.setItem(SETTINGS, JSON.stringify({...read(SETTINGS),...prefs}));');
  patch('index.html','          <label>物音の字幕',`          <label>通常プレイの立体音響 <small>ヘッドホン用</small><input type="checkbox" name="headphones" /></label>
          <label>物音の字幕`);
  patch('settings.js','  captions: false,','  headphones: false,\n  captions: false,');
  patch('settings.js',"'music', 'reduce'","'music', 'reduce', 'headphones'");
  patch('audio.js','export function createAudio(',`import { face,position } from '${link}headphones.js';
export function createAudio(`);
  patch('audio.js','    const stereo = pan ? ac.createStereoPanner?.() : null;',`    const point = pan?.stage ? position(ac,pan) : null;
    const stereo = point ?? (pan ? ac.createStereoPanner?.() : null);`);
  patch('audio.js','      stereo.pan.value = pan;','      if (!point) stereo.pan.value = pan.scalar ?? pan;');
  patch('audio.js','        pan = data.side * 0.85;',`        scalar = data.side * 0.85,
        pan = prefs.headphones ? { ...data,scalar } : scalar;
      if (prefs.headphones) face(ac,s.look);`);
  patch('audio.js','    score(s.progress);','    if (prefs.headphones && !s.duty) face(ac,s.look);\n    score(s.progress);');

  const game=(from,to)=>patch('game.js',from,to);
  game('const playClock =',`import { installDuty } from '${link}observatory.js';
import { clearCase } from '${link}../sector-common/records.js';
const playClock =`);
  game('let renderer,',`const duty = installDuty({ s, game, start, prefs, active, settle, meter, dialog, line, copy, signal });
let renderer,`);
  game('  audio.play(type, data, s);','  audio.play(type, data, s);\n  duty.event(type, data);');
  game("      window.asobiActivity?.play('sector-02');","      if (!s.duty) window.asobiActivity?.play('sector-02');");
  game('      const result = record(s);',`      if (s.success) clearCase('02');
      if (s.duty) {
        phase();
        duty.result();
        break;
      }
      const result = record(s);`);
  game('function start() {','function start(night = 0) {');
  game('  game.start(prefs.level);','  game.start(prefs.level, night);');
  game('    const yaw = focus.at(s.time);','    const yaw = focus.at(s.time);\n    duty.draw(yaw);');
  game("  $('start').disabled = false;",`  $('start').disabled = false;
  $('duty-select').disabled = false;`);
  game("  $('start').disabled = true;",`  $('start').disabled = true;
  $('duty-select').disabled = true;`);
  kit.finish();
}
