// Build a DEV-only training entry. Never patch the hero game's runtime or
// simulation in place. Missing/duplicate anchors abort before apply commits.
const local='/dev/refresh/hanger-toss/';
export function separate(source,stem,count){
  if(typeof source!=='string'||source.split("from './").length!==count+1)throw Error('Check training import paths: '+stem);
  return source.replaceAll("from './","from '"+local)
    .replaceAll("from '../asobi-","from '/dev/refresh/asobi-")
    .replaceAll("from '../next/hanger-toss/","from '/dev/refresh/next/hanger-toss/");
}
export function engine(edit,adaptive=false){
  const main=(a,b)=>edit('engine.js',a,b);
  main("from '"+local+"records.js?v=20261220'","from './records.js'");
  main("from '"+local+"panels.js?v=20261220'","from './panels.js'");
  edit("panels.js","from '"+local+"records.js?v=20261220'","from './records.js'");
  edit("records.js","location.hostname === 'asobiroom.net' || location.hostname === 'www.asobiroom.net'","false");
  edit("records.js","  const persisted = store(key(level), JSON.stringify(record));",`  const raw = readValue(key(level)), old = parsed(key(level));
  // Unrecognised or damaged saves must remain available for recovery.
  const compatible = raw == null || (old && typeof old === 'object' && !Array.isArray(old) &&
    (old.v == null || old.v === 1) && (old.version == null || old.version === 1) &&
    (old.history == null || (Array.isArray(old.history) && old.history.every(r=>Number.isFinite(r?.time)))));
  const persisted = !!compatible && store(key(level), JSON.stringify(record));`);
  edit("records.js","window.asobiPlayer?.result?.('hanger-toss', { stage: level, single: +(throws === 1) });",
                    "// This DEV title uses its own local training and time records.");
  main("from '"+local+"studio.js?v=20261222quick'","from './stage.js'");
  main("from '"+local+"gestures.js?v=20261220b'","from './grip.js'");
  main("  const reduce = matchMedia('(prefers-reduced-motion: reduce)');",
    "  const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');\n  const reduce={get matches(){return systemMotion.matches||app.classList.contains('tsReduce');}};");
  main("training ? [...pages, 'study']", "training ? [...pages, 'study', 'tsDesk', 'tsLens']");
  main("  const desk = training?.({",`  const desk = training?.({
    ui, T, C, paint, select, pause, enabled,
    time: playClock,
    prepare(n) {
      level=n;load(n);
      ui.focus.restart(false);ui.setHeading(null);
    },
    get page(){ return page; },
    get started(){ return startAt; },`);
  main("active: () => page === 'play' || page === 'cinema' || page === 'study'",
    "active: () => page === 'play' || page === 'cinema' || page === 'study' || page === 'tsLens' || !!desk?.locked");
  main("    return page === 'play' && !options.open && !document.hidden;",
    "    return page === 'play' && !options.open && !document.hidden && !playClock.paused;");
  main("    if (page === 'study') desk.open();",`    if (page === 'study') desk.open();
    desk?.screen(page);`);
  main("    const pane = $(current).querySelector('.panel, .paper');","    const pane = $(current).querySelector('.panel:not([hidden]), .paper');");
  main("    if (!practice) board.start();","    if (!practice) board.start();\n    desk?.launchPage();");
  main("    desk?.event(type, b);",`    desk?.event(type, b);
    const where = b.body.position;
    sound.pan?.(ui.focus.project([where.x,where.y,where.z])[0]/Math.max(1,ui.focus.width)*2-1);`);
  main("    const p = b.body.position;", "    sound.pan?.(0);\n    const p = b.body.position;");
  main("      board.finish(level, ms, sim.throws);",`      board.finish(level, ms, sim.throws);
      desk?.classic(level, ms, sim.throws);`);
  main("      window.asobiShare?.mount($('rankStatus'), 'hanger-toss',","      window.asobiShare?.mount($('rankStatus'), 'trick-shot',");
  // Fixed rack phase at release only in the lens courses. The original
  // moving-target routine and 480 Hz solver run unchanged during flight.
  main("    if (!sim.active.length && level !== 8) {\n      acc = 0;",
    "    if (!sim.active.length && (level !== 8 || desk?.locked)) {\n      acc = 0;");
  main("      desk?.sample();\n      acc -= STEP;",`      desk?.sample();
      acc -= STEP;
      if (desk?.afterStep()) { acc=0; return; }`);
  main("  function fire({ power, heading }) {","  function fire({ power, heading }) {\n    if (desk?.busy) return false;");
  main("    if (!enabled()) return false;","    if (!enabled() || desk?.busy) return false;");
  main("    controls.hint(now);",`    if (!desk?.hud(now)) controls.hint(now);`);
  main("    const moving = enabled() && (level === 8 || sim.active.length > 0);",
    "    const moving = enabled() && (level === 8 && !desk?.locked || sim.active.length > 0);");
  main("    if (disposed || document.hidden || options.open || page === 'study') return;",
    "    if (disposed || document.hidden || options.open || page === 'study') return;\n    if(page==='tsLens'){desk?.redraw();return;}");
  main("    if (redraw || fx.active) fx.paint(now, controls.aim, enabled());",`    if (redraw || fx.active) {
      fx.paint(now, controls.aim, enabled());
      if(enabled()) desk?.overlay();
    }`);
  main("narrow ? timerBox.top + 15 : timerBox.bottom + 6","narrow ? timerBox.top + (desk?.locked ? 24 : 15) : timerBox.bottom + 6");
  main("    const timerBox = timer.getBoundingClientRect();",
       "    const timerBox = (desk?.locked ? $('tsShot') : timer).getBoundingClientRect();");
  main("    $('optionActions').hidden = $('pauseNote').hidden = !playing;",`    $('optionActions').hidden = !playing;
    $('pauseNote').hidden = !playing || practice;
    $('restart').hidden = !!desk?.locked;
    text('quit',desk?.locked?'投球を中断':'レベル選択');`);
  main("  $('quit').onclick = () => {\n    options.close();\n    menu();",
       "  $('quit').onclick = () => {\n    options.close();\n    if(!desk?.stopRound())menu();");
  main("    if (options.open || event.repeat) return;",`    if (options.open || event.repeat || event.isComposing || document.querySelector('dialog[open]')) return;
    if (desk?.key(event))return;`);
  main("    if (event.key === 'Escape') {","    if (event.key === 'Escape') {\n      event.preventDefault();");
  main("    desk?.close();\n    ui.dispose();", "    desk?.close();desk?.dispose();\n    ui.dispose();");
  const stage=(a,b)=>edit('stage.js',a,b);
  stage("    const menu = mode === 'menu';", `    const menu = mode === 'menu';
    const note=document.getElementById('fallbackNote');
    if(note.hidden !== gpu)note.hidden=gpu;`);
  stage("from '"+local+"lens.js?v=20261220b'","from './lens.js'");
  edit('lens.js','  const orbit = {','  let rings=null;\n  const orbit = {');
  edit('lens.js','    const points = [];',`    const points = [];
    if(rings)for(const [x,y,z] of rings.gates){
      const r=rings.size*1.25;
      for(const u of [-r,r])for(const v of [-r,r])points.push([x+u,y+v,z]);
    }`);
  edit('lens.js','    play,\n    menu,',`    play,
    markers(value){rings=value;},
    // Temporarily frame the entire corridor for replay without changing
    // the first-person or hand-orbited view of the ongoing practice run.
    review(margins) {
      const old={...orbit},wasFirst=firstPerson,wasAuto=automatic;
      try{ restart(false);play(margins); }
      finally{ Object.assign(orbit,old);firstPerson=wasFirst;automatic=wasAuto; }
    },
    menu,`);
  stage('  const focus = lens(T, sim),','  let tools=null,previewing=false;\n  const focus = lens(T, sim),');
  if(adaptive)stage('motionQuality(!!replay || (!!sim.active.length && !sim.winner));',
    'motionQuality(previewing || !!replay || (!!sim.active.length && !sim.winner));');
  stage("    const first = focus.firstPerson && !frame;",`    const filming = tools?.({scene,camera,hangers,racks,ready,menu,frame,gpu});
    const first = focus.firstPerson && !frame && !filming;`);
  stage("    setHeading(h) {",`    observe(fn){tools=fn;},
    previewing(v){previewing=v;},
    still(scale,draw) {
      // A user-requested still may use a slightly denser frame buffer.
      // Bound the extra work to one frame and leave the display preset intact.
      const {width,height}=focus;
      const target=Math.max(dpr,Math.min(scale,3,Math.sqrt(1600000/(width*height))));
      if(target<dpr+.05||window.AsobiDisplay?.custom)return draw();
      const set=ratio=>{
        if(gpu)gl.setPixelRatio(ratio);
        else flat?.resize(width,height,ratio);
      };
      try{set(target);return draw();}
      finally{set(dpr);}
    },
    setHeading(h) {`);
}
export function grip(edit){
  const tweak=(a,b)=>edit('grip.js',a,b);
  tweak("from '"+local+"panels.js?v=20261220'","from './panels.js'");
  tweak("    const scale = 390 / Math.min(lens.width, 520);","    const scale = 390 / Math.min(lens.width, 520) * (tune.sensitivity??1);");
  tweak("  const canvas = $('surface'),",`  const tune = { angle:.5, power:.1 };
  const canvas = $('surface'),`);
  tweak("  $('left').onclick = () => adjust(-0.5, 0);",`  $('left').onclick = () => adjust(-tune.angle, 0);`);
  tweak("  $('right').onclick = () => adjust(0.5, 0);",`  $('right').onclick = () => adjust(tune.angle, 0);`);
  tweak("  $('softer').onclick = () => adjust(0, -0.1);",`  $('softer').onclick = () => adjust(0, -tune.power);`);
  tweak("  $('harder').onclick = () => adjust(0, 0.1);",`  $('harder').onclick = () => adjust(0, tune.power);`);
  tweak("    const step = e.shiftKey ? 10 : 1;",`    if(e.code==='Space' && e.target.closest('[id^="ts"]'))return;
    const step = e.shiftKey ? 10 : 1;`);
  tweak("    const controls = { ArrowUp: [0, 0.1], ArrowDown: [0, -0.1], ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0] };",
    "    const controls = { ArrowUp: [0, tune.power], ArrowDown: [0, -tune.power], ArrowLeft: [-tune.angle, 0], ArrowRight: [tune.angle, 0] };");
  tweak("    recall({ power, heading }) {",`    tune,
    recall({ power, heading }) {`);
}
