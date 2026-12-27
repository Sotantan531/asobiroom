// Applied only to the authenticated /dev/refresh/ bundle. This function is
// serialized as its own synchronous script so CSP never needs unsafe-eval.
function client() {
  'use strict';
  const game = document.currentScript?.dataset.displayGame;
  if (!game || !location.pathname.startsWith('/dev/refresh/') || window.AsobiDisplay) return;
  const presets = {
    auto:['自動',0,0,0],
    eco:['省電力',30,1,960000],
    standard:['標準',60,1.5,2000000],
    high:['高画質',60,2,3200000],
    ultra:['最高画質',120,2.5,4600000]
  };
  const key = 'asobiroom.dev.display.v1.'+game;
  const valid = v => Object.prototype.hasOwnProperty.call(presets,v);
  let choice='auto', deadline=0, available=false;
  try {
    const pref = localStorage.getItem(key);
    if (valid(pref)) choice=pref;
  } catch {}
  function reset() { deadline=0; }
  // Only the renderer consults this deadline. Never throttle a game's
  // scheduler, input timestamps, integrator or network updates.
  function draw(now=performance.now()) {
    if (choice==='auto' || !available) return true;
    const interval=1000/presets[choice][1];
    if (deadline && now+.65 < deadline && now>deadline-interval-1) return false;
    deadline = !deadline || now>=deadline+interval || now<deadline-interval-1
      ? now+interval : deadline+interval;
    return true;
  }
  function ratio(native,width,height,supported=true,adaptive=1) {
    available=!!supported;
    reset();
    if (!available || choice==='auto' || !(width>0 && height>0)) return native;
    const [, ,limit,pixels]=presets[choice];
    const scale=Math.min(window.devicePixelRatio||1,limit,Math.sqrt(pixels/(width*height)));
    return Math.max(1/Math.min(width,height),scale*Math.min(1,adaptive));
  }
  function panel(container,id) {
    if (!available || game!==id) return;
    const box=document.createElement('div');
    box.className='display-choice';
    box.innerHTML='<label>画質・FPS<select aria-label="画質・FPS"></select></label><small role="status"></small>';
    const select=box.querySelector('select'), note=box.querySelector('small');
    for (const [id,[label,fps]] of Object.entries(presets))
      select.add(new Option(label+(fps?' ・ '+fps+' FPS':''),id));
    select.value=choice;
    const explain = () => choice==='auto'
      ? 'このゲーム本来の解像度と描画設定を使います。'
      : 'この作品の3D描画の上限目標です。端末の性能や画面の更新頻度により下がります。';
    note.textContent=explain();
    select.onchange=()=>{
      if (!valid(select.value)) return;
      choice=select.value;
      reset();
      note.textContent=explain();
      try { localStorage.setItem(key,choice); }
      catch { note.textContent='この画面にのみ適用しました。端末には保存できません。'; }
      window.dispatchEvent(new Event('asobi:display'));
    };
    container.prepend(box);
  }
  document.addEventListener('visibilitychange',reset);
  window.AsobiDisplay=Object.freeze({ratio,draw,panel,get custom(){ return available && choice!=='auto'; }});
}

export function patchDisplay(input) {
  const files={...input};
  const clientFile='dev-display-client.js';
  if (Object.hasOwn(files,clientFile)) throw Error('DEV display already installed');
  function edit(path,anchor,change) {
    const text=files[path];
    if (!text || text.split(anchor).length!==2) throw Error('Review DEV display anchor in '+path+': '+anchor);
    files[path]=text.replace(anchor,() => change);
  }
  const after=(path,anchor,code)=>edit(path,anchor,anchor+code);
  const before=(path,anchor,code)=>edit(path,anchor,code+anchor);
  // Capture the complete original expression at build time. Preserve its
  // software renderer, canvas budget and adaptive policy on the default.
  function scale(path,start,name,extra='') {
    const text=files[path], i=text.indexOf(start);
    if (i===-1 || text.split(start).length!==2) throw Error('Review DPR in '+path);
    const expr=text.slice(i,text.indexOf(';',i)+1);
    if (!expr.endsWith(';') || expr.length>230) throw Error('Review DPR expression in '+path);
    const old='asobiNativeDPR';
    const prefix=expr.startsWith('const ') ? 'const ' : '';
    const raw=expr.slice(expr.indexOf('=')+1).trim();
    edit(path,expr,'const '+old+' = '+raw+'\n    '+prefix+name+
      ' = window.AsobiDisplay?.ratio('+old+',w,h'+extra+') ?? '+old+';');
  }
  const games=['billiards','bowling','gravity-crash','hanger-toss','homerun-impact','kyudo','new-year-jump'];
  files[clientFile]='('+client.toString()+')();';
  for (const game of games) {
    const path=['kyudo','homerun-impact'].includes(game) ? game+'.html' : game+'/index.html';
    if (!files[path]?.includes('data-game="'+game+'"')) throw Error('Unexpected game '+game);
    after(path,'<script src="/dev/refresh/_isolate.js"></script>',
      '<script src="/dev/refresh/'+clientFile+'" data-display-game="'+game+'"></script>');
  }
  after('asobi-controls.js','content.innerHTML = html;', "\n    if(kind==='more') window.AsobiDisplay?.panel(content,room.game);");
  if (!files['asobi-controls.css']) throw Error('Review controls stylesheet');
  files['asobi-controls.css']+=`
.display-choice{border:1px solid var(--edge);background:var(--soft);padding:12px;border-radius:13px}
.display-choice label{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:6px}
.display-choice select{font:inherit;font-size:16px;border:1px solid var(--edge);border-radius:8px;min-height:44px;max-width:100%;padding:5px 8px;background:var(--surface);color:var(--ink)}
.display-choice small{display:block;margin-top:6px;line-height:1.5;color:var(--sub);font-size:12px}
`;
  const watch=(path,anchor,resize='resize') =>
    before(path,anchor,"window.addEventListener('asobi:display',"+resize+");\n");
  // Only ongoing motion may skip a draw. Final poses, idle changes, camera
  // snapping and framebuffer resizes are always presented.
  const billiards='billiards/view.js';
  scale(billiards,'const dpr = Math.min(2,','dpr');
  watch('billiards/game.js','new ResizeObserver(resize)');
  before(billiards,'this.ctx.clearRect(', 'if (snap || !data.physics.inShot || window.AsobiDisplay?.draw()!==false) {\n    ');
  before(billiards,'const fading =', '}\n    ');

  scale('bowling/game.js','dpr = Math.min(devicePixelRatio','dpr');
  watch('bowling/game.js','new ResizeObserver(queueResize)','queueResize');
  after('bowling/view.js','const neighborWait = this.ambient.update(data, dt);',
    "\n    if (state==='rolling' && window.AsobiDisplay?.draw()===false) return neighborWait;");

  const gravity='gravity-crash/game.js';
  scale(gravity,'const ratio = Math.min(','ratio');
  watch(gravity,'const observer = new ResizeObserver(resize)');
  after(gravity,'const animate = moving;', '\n    if (moving && window.AsobiDisplay?.custom) viewDirty=true;');
  edit(gravity,'(viewDirty || (animate && t - lastDraw >= 1000 / (moving ? 65 : 30)))',
    '(moving && window.AsobiDisplay?.custom ? window.AsobiDisplay.draw(t) : (viewDirty || (animate && t - lastDraw >= 1000 / (moving ? 65 : 30))))');

  scale('hanger-toss/studio.js','dpr = Math.min(','dpr');
  const hang='hanger-toss/game.js';
  watch(hang,'const observer = new ResizeObserver(resize)');
  edit(hang,'if (redraw) ui.draw(', 'if (redraw && (changed || !moving || window.AsobiDisplay?.draw(now)!==false)) ui.draw(');

  // Batting has its own adaptive downscale. Retain its reduction factor
  // and count displayed frames separately from the simulation rate.
  const home='homerun/game.js';
  scale('homerun/display.js','ratio = dpr;', 'ratio',',true,dpr/Math.min(1.5,window.devicePixelRatio||1)');
  edit('homerun/display.js','software.resize(w, h, dpr);','software.resize(w,h,ratio);');
  watch(home,'new ResizeObserver(() => {');
  before(home,'\n  renderer.render(park, club, fx.layers);',
    '\n  displayDrawn = !live() || paused || window.AsobiDisplay?.draw()!==false;\n  if (displayDrawn)');
  before(home,'let fpsTime =','var displayDrawn;\n');
  before(home,'frameCount++;','if (displayDrawn) ');

  const bow='kyudo-range/game.js';
  watch(bow,'const sizing = new ResizeObserver(resize)', '()=>{ viewport.resize=true; viewport.dpr=pixelRatio(); redraw(); }');
  edit(bow,'dpr || renderer.getPixelRatio()', 'window.AsobiDisplay?.ratio(dpr || renderer.getPixelRatio(),w,h) ?? (dpr || renderer.getPixelRatio())');
  before(bow,'  sizeBuffers();','  const redrawDisplay = forcePaint || still || viewport.resize || viewport.dpr || window.AsobiDisplay?.draw(now)!==false;\n');
  after(bow,'const painted = ','redrawDisplay && ');
  edit(bow,"cfg.quality === 'auto' && representative","cfg.quality === 'auto' && !window.AsobiDisplay?.custom && representative");

  const jump='new-year-jump/jump.js';
  scale(jump,'const scale = Math.min(devicePixelRatio,','scale',',!!renderer.isWebGLRenderer');
  watch(jump,"addEventListener('resize', resize)");
  edit(jump,'if (paint) {',`if (paint && (dirty || !['airborne','celebrate','failed'].includes(state) ||
      progress>=1.45 || window.AsobiDisplay?.draw(now)!==false)) {`);
  return files;
}
