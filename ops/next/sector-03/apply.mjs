import {editChapter} from '../sector-common/build.mjs';

export function apply(files) {
  const kit=editChapter(files,'sector-03',import.meta.url);
  const prefix='/dev/refresh/next/sector-03/';
  const change=name=>(before,after)=>kit.replace('sector-03/'+name,before,after);
  const rules=change('rules.js'),scene=change('scene.js'),game=change('game.js'),html=change('index.html');
  const hud=change('hud.js'),model=change('mannequin.js'),journal=change('journal.js');
  kit.common('spatial.js');
  kit.reuse('sector-01','foundry.js');
  kit.asset('patrol.js','studio-floor.js','booth.js','cassette.js','service.js','arrival.js','shift-view.js','shift-desk.js','duty.css');
  html('</head>',`  <link rel="stylesheet" href="${prefix}duty.css">
</head>`);
  html('      <div class="pair">\n        <button id="guide"',`      <div id="late-shift">
        <button id="play-late" disabled><svg><use href="#i-switch"/></svg>最後の放送</button>
        <button id="read-case">事件簿</button>
      </div>
      <div class="pair">
        <button id="guide"`);
  html('  <div id="cinema"',`  <div id="transfer" aria-hidden="true"><div>中 3 階　／　放送室</div></div>
  <div id="cinema"`);
  html('  <p class="legend">',`  <p id="late-ledger" hidden></p>
  <p class="legend">`);

  rules('export const LEVELS',`import {closing} from '${prefix}patrol.js';
export const LEVELS`);
  rules("  function start(level='normal') {",`  let shift;
  function start(level='normal',late=false) {`);
  rules(`    emit('start');return s;`,`    s.shift=null;
    shift=late===true?closing(s,lvl,emit,random,caught):null;
    emit('start');return s;`);
  rules(`    s.phase='menu';s.off=0;`,`    shift=s.shift=null;
    s.phase='menu';s.off=0;`);
  rules("    if(s.phase!=='play')return -1;",`    if(s.phase!=='play')return -1;
    if(shift) {
      const id=shift.target();
      if(id>=0||s.shift.upper)return id;
    }`);
  rules('    const i=target();',`    const i=target();
    if(shift&&i>=9)return shift.use(i);
    if(i<0&&s.shift?.upper){emit('aisle');return false;}`);
  rules('    slide(p,(sin*z+cos*x)*v,(sin*x-cos*z)*v);',`    const walk=s.shift?.upper?shift.slide:slide;
    walk(p,(sin*z+cos*x)*v,(sin*x-cos*z)*v);`);
  rules('    s.lit=isSafe(p,s.off);','    s.lit=!s.shift?.upper&&isSafe(p,s.off);');
  rules('        if(d>1.1 || !visible) {',`        if(shift)goal=shift.steer(e,nav,visible,d);
        else if(d>1.1 || !visible) {`);
  rules('dt*lvl.speed*e.rate*(s.count===8?1.55:', 'dt*lvl.speed*e.rate*(shift?shift.speed(e):1)*(s.count===8?1.55:');
  rules('      move(dt,input);chase(dt);',`      move(dt,input);
      if(s.shift?.upper)shift.track(dt);
      else {shift?.sense(dt);chase(dt);}`);

  model('function update(time=0,distance=0,attack=0,motion=0,gaze=0) {',
    'function update(time=0,distance=0,attack=0,motion=0,gaze=0,signal=0) {');
  model('    for (const leg of limbs) moveLimb(leg,phase,walking,lunge,variant,height,shift,time,tilt);',
    `    if(signal>0) {
      const orient=signal*(1-lunge);
      head.rot.z+=.32*orient;
      head.rot.x+=.18*orient;
      jaw.rot.x+=orient*(.31+.051*cos(time*6));
    }
    for (const leg of limbs) moveLimb(leg,phase,walking,lunge,variant,height,shift,time,tilt);`);
  scene('export function createScene(canvas',`import {shiftView} from '${prefix}shift-view.js';
export function createScene(canvas`);
  scene('  const mirror=camera.clone();',`  const mirror=camera.clone();
  const late=shiftView(scene,renderer,camera,createMannequin);`);
  scene('  let smooth=0,count=0,adaptive=true;',
    '  let smooth=0,count=0,adaptive=true,scaleAuto=1,frameScale=1;');
  scene("    if(w===oldW&&h===oldH&&quality===oldQuality)return;",`    const dynamic=quality==='auto'?frameScale:1;
    if(w===oldW&&h===oldH&&quality===oldQuality&&dynamic===scaleAuto)return;
    scaleAuto=dynamic;`);
  scene('    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);',
    '    renderer.setSize(Math.round(w*scale*scaleAuto),Math.round(h*scale*scaleAuto),false);');
  scene('    adaptive=true;count=smooth=0;',`    if(dynamic===1)adaptive=true;
    count=smooth=0;`);
  scene('      if(smooth/count>1/28)adaptive=false;\n      else if(smooth/count<1/54)adaptive=true;',`      if(smooth/count>1/28) {
        adaptive=false;
        frameScale=Math.max(.69,frameScale-.16);
      } else if(smooth/count<1/54) {
        frameScale=Math.min(1,frameScale+.08);
        adaptive=frameScale===1;
      }`);
  scene('  function draw(s,t,prefs) {','  function draw(s,t,prefs) {\n    if(s.phase==="menu"||prefs.quality!=="auto")frameScale=1;');
  scene('    const menu=s.phase===\'menu\',escape=',`    if(s.shift?.upper) {
      late.upstairs(s,t,prefs,aspect);
      return;
    }
    late.downstairs(s,t,prefs);
    const menu=s.phase==='menu',escape=`);
  scene('if(!e.lit&&!e.stun||!e.step)m.update(t+e.drift,e.step,0,clamp(e.pace/1.5),e.gaze);',
    `if(!e.lit&&!e.stun||!e.step)m.update(t+e.drift,e.step,0,clamp(e.pace/1.5),e.gaze,
          s.shift&&!prefs.reduce&&e.wake?(e.glass ? .96 : e.delay ? .46 : .15):0);`);
  scene('      floor.visible=false;dust.visible=false;',`      late.underGlass(s,t,prefs);
      floor.visible=false;dust.visible=false;`);
  scene('      renderer.setRenderTarget(null);floor.visible=true;dust.visible=true;',
    '      renderer.setRenderTarget(null);floor.visible=true;dust.visible=true;late.hide();');
  scene('    for(const m of dolls){scene.remove(m.root);m.dispose();}',`    late.dispose();
    for(const m of dolls){scene.remove(m.root);m.dispose();}`);

  // Keep the existing HUD controls, camera-relative trail and floor-plan key.
  hud('export function directory(s,large=false) {',`import {floorMarks,lateHud,detour} from '${prefix}shift-desk.js';
export function directory(s,large=false) {`);
  hud('  ctx.translate(w/2,w/2);ctx.scale(k,k);',`  if(s.shift?.upper){floorMarks(ctx,s,large,w);return;}
  ctx.translate(w/2,w/2);ctx.scale(k,k);`);
  hud("  ctx.fillStyle='#5dfbcb';ctx.fillRect",`  if(s.shift)floorMarks(ctx,s,large,w);
  ctx.fillStyle='#5dfbcb';ctx.fillRect`);
  hud('    if(d===Infinity)d=distance(point,p);',`    if(s.shift) {
      const next=detour(s);
      if(!next){trail.hidden=true;return;}
      point=next;name=next.label;d=distance(point,p);
    }
    if(d===Infinity)d=distance(point,p);`);
  hud('    guide(camera,prefs,target);',`    if(s.shift)lateHud(s,target,s.time<until?sentence:'',cue);
    guide(camera,prefs,target);`);
  hud("    set($('note'),text);","    if(!s.shift)set($('note'),text);");
  hud("    set($('objective'),s.count<8?", "    if(!s.shift)set($('objective'),s.count<8?");
  hud("    set($('count'),s.count<8?", "    if(!s.shift)set($('count'),s.count<8?");
  hud("    set($('area'),s.area<0?", "    if(!s.shift?.upper)set($('area'),s.area<0?");
  hud("    set(use.querySelector('span'),target<0?", "    if(target<9)set(use.querySelector('span'),target<0?");

  game('const room=globalThis.AsobiRoom;',`import {staff} from '${prefix}shift-desk.js';
const room=globalThis.AsobiRoom;`);
  game('function save(){try{localStorage.setItem(key,JSON.stringify({...prefs,best}));}catch{}}',`function save(){
  try{
    const previous=JSON.parse(localStorage.getItem(key)??'{}');
    if(!previous||typeof previous!=='object'||Array.isArray(previous))return;
    if(previous.best!=null&&(typeof previous.best!=='object'||Array.isArray(previous.best)))return;
    const times={...previous.best};
    for(const [level,t] of Object.entries(best)){
      const old=times[level];
      if(old==null||Number.isFinite(old)&&old>t)times[level]=t;
    }
    localStorage.setItem(key,JSON.stringify({...previous,...prefs,best:times}));
  }catch{}
}`);
  journal('  try{found=Number(localStorage.getItem(key))&255;}catch{}',`  const stored=()=>{
    const raw=localStorage.getItem(key);
    if(raw===null)return 0;
    if(!/^\\d{1,3}$/.test(raw)||Number(raw)>255)throw TypeError('Unrecognised log');
    return Number(raw);
  };
  try{found=stored();}catch{}`);
  journal('    try{localStorage.setItem(key,String(found));}catch{}',
    '    try{found|=stored();localStorage.setItem(key,String(found));}catch{}');
  game('function bindSettings() {',`const late=staff({s,prefs,signal,start,journal,best,panel,meter,plan,audio});
function bindSettings() {`);
  game('function record(action){','function record(action){\n  if(s.shift)return;');
  game('  meter.event(type,data);','  meter.event(type,data);\n  late.event(type,data);');
  game('function start(){',"function start(extra=false){");
  game('  game.start(prefs.level);','  game.start(prefs.level,extra===true);');
  game("  $('pauseSettings').hidden=false;", "  late.paused();$('pauseSettings').hidden=false;");
  game("  record(s.success?'clear':'end');",`  if(s.shift){late.result();return;}
  record(s.success?'clear':'end');`);
  game(`  interrupt();directory(s,true);plan.showModal();`,`  interrupt();late.sheet();directory(s,true);plan.showModal();`);
  game('  panel.close();audio.active(false);input.reset();game.home();sync();unhold();',
    '  panel.close();audio.active(false);late.reset();input.reset();game.home();sync();unhold();');
  game("if(s.phase==='end'){panel.close();start();}else resume();","if(s.phase==='end'){panel.close();start(!!s.shift);}else resume();");
  game('  meter.draw(renderer.camera,prefs);','  meter.draw(renderer.camera,prefs);\n  late.draw();');
  game('  renderer.track(dt);renderer.draw(s,t,prefs);','  if(!menu)renderer.track(dt);renderer.draw(s,t,prefs);');
  game("s.age>2.95?(journal.full?'「おかえり」'", "s.age>2.95&&s.shift?.upper?late.lastLine():s.age>2.95?(journal.full?'「おかえり」'");
  game("  $('start').disabled=true;audio.active(false);","  $('start').disabled=true;$('play-late').disabled=true;audio.active(false);");
  game("$('start').disabled=false;$('loading').hidden=true;","$('start').disabled=false;$('play-late').disabled=false;$('loading').hidden=true;");
  kit.finish();
}
