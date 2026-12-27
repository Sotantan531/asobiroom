import {editChapter} from '../sector-common/build.mjs';

export function apply(files){
  const kit=editChapter(files,'sector-04',import.meta.url);
  const prefix='/dev/refresh/next/sector-04/';
  const patch=name=>(from,to)=>kit.replace('labs/sector-04/'+name,from,to);
  const route=patch('route.js'),game=patch('blackout.js'),html=patch('index.html');
  const draw=patch('render.js'),room=patch('ward.js'),shadow=patch('shadows.js');
  kit.common('spatial.js');
  kit.asset('circuits.js','pursuit.js','trial.js','logbook.js','operations.js','panels.js','timeline.js','switches.css');
  kit.asset('equipment.js','surveillance.js','projection.js','quality.js','detail.js');
  html('  </head>','    <link rel="stylesheet" href="'+prefix+'switches.css" />\n  </head>');
  html("            ['settings', '視点・揺れ・点滅の設定'],",`            ['reverse', '逆送試験の任務説明'],
            ['incidents', 'シリーズの事件簿'],
            ['settings', '視点・揺れ・点滅の設定'],`);
  html("            '次の部屋は",`            '逆送試験は03・06・09室で盤を点検して出口を開く。ボタンかEで調査。消灯中の廊下ではEで誘導音、Cで忍び足。',
            '次の部屋は`);
  html('          <button id="start" class="primary" disabled>',`          <div class="tr-runs">
          <button id="start" class="primary" disabled>`);
  html('          <div class="endline">',`          <button id="reverse" disabled>逆送試験</button>
          </div>
          <div class="endline">
            <button id="incidents">事件簿</button>`);
  html('            <div id="checkpoints"',`            <div id="station"></div>
            <div id="checkpoints"`);
  html('        <div class="keys">',`        <div id="operations" hidden>
          <button id="quiet" hidden aria-pressed="false"><kbd>C</kbd><span id="stealth">忍び足</span></button>
          <button id="interact"><kbd>E</kbd><span id="action-label"></span></button>
        </div>
        <div class="keys">`);
  html('          <div class="choices">',`          <div class="tr-review">
            <button id="movement" hidden>行動を再生</button>
            <button id="continue-shift" hidden>復旧地点から再開</button>
          </div>
          <div class="choices">`);
  html('    <dialog id="options"',`    <dialog id="shift-console" aria-labelledby="operation-title"><section></section></dialog>
    <dialog id="options"`);
  html('        <label class="slide"',`        <label id="video-setting">画質と上限
          <select name="quality">
            <option value="0">自動</option>
            <option value="1">省電力　30 FPS</option>
            <option value="2">標準　60 FPS</option>
            <option value="3">高画質　60 FPS</option>
            <option value="4">最高　120 FPS</option>
          </select>
        </label>
        <label class="slide"`);

  route("  const end = { x: 7.5, z: 110.5, name: '出口', room: 11 };",
    "  const missed = g.operator?.backtrack();\n  if (missed) return door(missed, p.z);\n  const end = { x: 7.5, z: 110.5, name: '出口', room: 11 };");
  route('export function mission(level, emit = () => {}, random = Math.random) {\n  const cfg = configs[level];',
    'export function mission(level, emit = () => {}, random = Math.random, order = null) {\n  const cfg = order ? order.override(configs[level]) : configs[level];');
  route('  function spawn() {',`  if (order) g.operator = order.attach(g, order, emit, { rooms, createCycle, energy });
  function spawn() {
    if (g.operator) return g.operator.disperse();`);
  route('  g.cycle = createCycle(0, cfg, random);\n  g.power = energy(g.cycle, 0);',
    `  if (g.operator) g.operator.charged();
  else {
    g.cycle = createCycle(0, cfg, random);
    g.power = energy(g.cycle, 0);
  }`);
  route('    const v = (dt * (1.65 + 0.65 * Math.min(1, energy * 1.25))) /',
    '    const v = (dt * (g.operator ? g.operator.pace() : (1.65 + 0.65 * Math.min(1, energy * 1.25)))) /');
  route('    chase(dt);', '    if (g.operator) g.operator.afterMove(dt); else chase(dt);');
  route("    if (exit(p.x, p.z)) g.end = 'clear';",
    "    if (g.operator) { if (!g.end) g.operator.gate(exit(p.x, p.z)); }\n    else if (exit(p.x, p.z)) g.end = 'clear';");

  game('const ward =',`import {preserve} from '${prefix}logbook.js';
import {ticket} from '${prefix}trial.js';
import {operations} from '${prefix}operations.js';
import {preset} from '${prefix}quality.js';
const ward =`);
  game("const settings = memory('sector04-blackout');","const settings = preserve(memory,'sector04-blackout');");
  game("const records = memory('asobiroom.sector04.escapes.v1');","const records = preserve(memory,'asobiroom.sector04.escapes.v1');");
  game("  settings.save({ ...old, ...prefs });","  settings.save(prefs);");
  game('const old = settings.load();','const old = settings.load();\nprefs.quality = preset(old?.quality);');
  game('  options.showModal();',"  reveal('video-setting', !!stage?.gl);\n  options.showModal();");
  game("  room?.resume();","  stage?.quality(prefs.quality);\n  room?.resume();");
  game("  observer.observe(ward);","  stage.quality(prefs.quality);\n  observer.observe(ward);");
  game('const controls = controller(',`const duty = operations({
  state:()=>game,mode:()=>mode,difficulty:()=>level,ledger,start:begin,stop,clock,prefs,audio,text,names,
  continueAt(){last=renderTime=now();acc=0;schedule();},
});
const controls = controller(`);
  game("  () => (mode === 'play' ? game : null),","  () => (mode === 'play' && !duty.paused() ? game : null),");
  game("function record(kind) {","function record(kind) {\n  if (game?.shift) return;");
  game("function title() {","function title() {\n  duty.reset();");
  game("function begin() {","function begin(order=null) {");
  game("  game = mission(level, event);","  game = mission(level, event, order?.random, order);\n  duty.begin(game);");
  game("$('start').onclick = $('retry').onclick = begin;",`$('start').onclick = () => begin();
$('retry').onclick = () => begin(game?.shift ? ticket(level, game.shift.seed) : null);`);
  game("function event(name, g) {","function event(name, g, detail) {\n  duty.event(name,g,detail);");
  game('  if (!stored) {','  if (!stored && !game.shift) {');
  game('    stored = records.save(ledger);','    stored = records.finish(ledger,level,win);');
  game("  set('end');","  duty.finish(game);\n  set('end');");
  game("if (mode !== 'play' || clock.paused || stamp <= last)", "if (mode !== 'play' || clock.paused || duty.paused() || stamp <= last)");
  game('  const hint = p.fake', '  const baseHint = p.fake');
  game('  if (lastText !== hint) {', '  const hint = duty.caption(g,baseHint);\n  if (lastText !== hint) {');
  game('  if (disposed || document.hidden) return;','  if (disposed || document.hidden || duty.paused()) return;');
  game('  audio.dispose();','  duty.dispose();\n  audio.dispose();');
  game("  $('start').disabled = false;","  $('start').disabled = $('reverse').disabled = false;");
  shadow("import { meshTools }", "import {distanceDetail} from '"+prefix+"detail.js';\nimport {optic,rig} from '"+prefix+"surveillance.js';\nimport { meshTools }");
  shadow("  const Batch = meshTools(T);","  const {Batch,actor}=distanceDetail(T,meshTools(T),scene);");
  shadow('  function arch(a, side) {', '  const beacon=optic(T,eyeModel);\n  function arch(a, side) {');
  shadow('    function pose(t, active, danger, still) {',
    '    const level=actor(figure);\n    const lens=rig(T,skull,eyes,i,beacon);\n    function pose(t, active, danger, still, state, pixels=Infinity) {\n      level(pixels);');
  shadow('      const phase = (still ? 0.46 : t * (active ? 11 : 1.82)) + i * 1.67;',
    '      const phase = (still ? 0.46 : state && active ? state.stride*3.92 : t * (active ? 11 : 1.82)) + i * 1.67;');
  shadow('    }\n    return { figure, pose };', '      lens(t,state,still,danger<14);\n    }\n    return { figure, pose };');

  room('export function buildWard(T, scene, rooms) {',
    `import {floorSignals,wet,weather} from '${prefix}projection.js';
export function buildWard(T, scene, rooms) {
  const signals=floorSignals(T,scene);`);
  room('    uniforms: { power, glow, darkness, grit: { value: grit } },',
    '    uniforms: { power, glow, darkness, grit: { value: grit }, ...signals.uniforms },');
  room('  uniform sampler2D grit;', '  uniform sampler2D grit;\n  uniform vec4 scanner;\n  uniform vec3 beacon;\n  uniform float warning;');
  room('      ao=1.-.54*cove*(1.-spill);', '      ao=1.-.54*cove*(1.-spill);\n      ${wet}');
  room('      ao=.41+.59*trim;', '      ao=.41+.59*trim;\n      ${weather}');
  room('    set(value, echo = 0) {','    set(value, echo = 0, game, mode, high) {\n      signals.frame(game,mode,high);');
  room('for (const r of rooms) plate(r.left ? 3 : 12, 1.543, r.z + 3.93, 2.65, 0.445, r.index - 1);',
    'for (const r of rooms) plate(r.left ? 3.48 : 11.52, 2.411, r.z + 3.919, 1.702, 0.292, r.index - 1);');
  draw('import { shadows }', "import {cap,limiter,preset} from '"+prefix+"quality.js';\nimport {serviceWall} from '"+prefix+"equipment.js';\nimport { shadows }");
  draw('  let scale = 1,',`  const limit=limiter();
  let quality=0;
  limit.set(quality);
  let scale = 1,`);
  draw('    previous = \'\';\n    camera.aspect = w / h;',`    previous='';
    limit.reset();
    camera.aspect = w / h;`);
  draw(`      const ratio =
        Math.min(devicePixelRatio || 1, coarse ? 1.65 : 1.7, Math.sqrt((coarse ? 830000 : 1770000) / w / h)) *
        scale;`,'      const ratio = cap(quality,w,h,devicePixelRatio,coarse)*scale;');
  draw(' : 0), 0.68, 1);', ' : 0), limit.profile.low, 1);');
  draw("    if (mode === 'play') adapt(dt, g.time);",`    if (mode === 'play') {
      adapt(dt,g.time);
      if (previous && !limit.draw(g.time*1000)) return false;
    }`);
  draw('    invalidate() {',`    quality(index) {
      const next=preset(index);
      if(next===quality)return;
      quality=next;
      scale=1;
      elapsed=frames=resizeAt=0;
      limit.set(quality);
      size(true);
      repaint();
    },
    invalidate() {
      limit.reset();`);
  draw('  const figures = shadows(T, scene);','  const figures = shadows(T, scene);\n  const equipment=serviceWall(T,scene,rooms);');
  draw('    ward.set(power, echo);','    ward.set(power, echo, g, mode, !!gpu && !lost);');
  draw('    camera.updateProjectionMatrix();','    camera.updateProjectionMatrix();\n    equipment(g,camera,mode,!!gpu&&!lost,reduce);');
  draw('        figure.rotation.y = Math.atan2(e.x - g.player.x, e.z - g.player.z);\n        pose(g.time, !g.room, dist(e, g.player), reduce);',
    `        figure.rotation.y = g.shift ? e.heading+Math.PI : Math.atan2(e.x - g.player.x, e.z - g.player.z);
        const metres=dist(e,g.player);
        const px=(gpu&&!lost?surface.height:flat.height)*.5/Math.tan(camera.fov*Math.PI/360)/Math.max(.02,metres);
        pose(g.time, g.shift ? e.pace>.1 : !g.room,metres,reduce,g.shift ? e : null,px);`);
  draw('      echo,\n    ].join', '      echo,\n      g?.shift?.done,\n    ].join');
  kit.finish();
}
