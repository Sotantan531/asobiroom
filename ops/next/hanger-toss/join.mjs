// Apply the workshop to the selected game bundle only. The upstream panel
// hierarchy and controls remain in place for the original ten levels.
export function join(edit,files){
  const html=(a,b)=>edit('index.html',a,b);
  for(const [pkg,local] of [
    ['three@0.170.0/build/three.module.js','billiards/vendor/three.module.min.js'],
    ['cannon-es@0.20.0/dist/cannon-es.js','bowling/cannon-es.js'],
  ]){
    if(!files[local])throw Error('Required vendor '+local);
    const before="import('https://cdn.jsdelivr.net/npm/"+pkg+"').catch(\n            () => import('../"+local+"'),\n          )";
    html(before,"import('../"+local+"')");
  }
  html('</head>','<link rel="stylesheet" href="/dev/refresh/next/hanger-toss/travel.css"></head>');
  html('<div id="heroPort"></div>',`<div id="heroPort"><button id="washSkip">演出をスキップ</button></div>`);
  html('<div id="hangerProgress"></div>',`<div id="hangerProgress"></div>
            <button id="washOpen" aria-haspopup="dialog">
              <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M14 9a6 6 0 1 1 7 6v3L3 29q-2 3 1 3h31q3 0 1-3L21 18M10 32v5h19v-5M5 8v8m-4-4h8M33 17v8m-4-4h8"/></svg>
              <span>洗濯ツアー<small id="washMark"></small></span>
            </button>`);
  html('<div class="timebox">',`<div class="washScore">
            <button id="washInfo" title="コースと操作説明">
              <small id="washStage"></small><b id="washPlace"></b><small>操作・ヒント ›</small>
            </button>
          </div>
          <div class="timebox">`);
  html('<div class="attemptbox">',`<div class="washScore washShots">
            <b id="washLeft"></b><small id="washWind"></small>
            <button id="washMoving"></button>
          </div><div class="attemptbox">`);
  html('<section id="end" class="layer" hidden>\n        <div class="panel">',`<section id="end" class="layer" hidden>
        <div id="washResult" class="panel" hidden></div>
        <div class="panel" id="washClassic">`);
  html('<button id="replay">リプレイ</button>',`<button id="replay">リプレイ</button><button id="washLegacy">追尾カメラ</button>`);
  html('<button id="skip">結果へ ›</button>',`<button id="skip">結果へ ›</button>
        <div id="washCuts" hidden>
          <div class="washRow">
            <button id="washPause">停止</button>
            <select id="washLens" aria-label="カメラ"><option value="follow">追尾</option><option value="lead">背後</option><option value="bar">フック</option><option value="room">全景</option></select>
            <select id="washSpeed" aria-label="再生速度"><option value="1">1倍</option><option value="0.75">¾倍</option><option value="0.5">½倍</option><option value="0.25">¼倍</option></select>
            <button id="washFilm">縦動画</button>
          </div>
          <div class="washRow"><input type="range" aria-label="再生位置" id="washSeek" min="0" max="1000" step="1"><small id="washStamp"></small></div>
        </div>`);
  html('<button id="restart">',`<button id="washQuit" hidden>旅へ戻る</button><button id="restart">`);
  html('<span id="fallbackNote"',`<dialog id="washDesk" aria-labelledby="washHead">
        <article>
          <div class="washRow washHeader"><div><small>LAUNDRY TOUR</small><h2 id="washHead"></h2></div>
            <button id="washExit" aria-label="閉じる">閉じる</button></div>
          <div id="washTabs" class="washRow"></div>
          <div id="washBody"></div>
        </article>
      </dialog>
      <div id="washBeacon"></div>
      <span id="fallbackNote"`);

  const game=(a,b)=>edit('game.js',a,b);
  game('const pages =',`import {Travel} from '../next/hanger-toss/travel.js';
import {weather} from '../next/hanger-toss/weather.js';

const pages =`);
  game('  const desk = training?.({',`  let trip;
  const desk = training?.({`);
  game("    return page === 'play' && !options.open", "    return page === 'play' && !options.open && !$('washDesk').open");
  game('    const timerBox = timer.getBoundingClientRect();',`    const timerBox = trip?.active ? $('washInfo').getBoundingClientRect() : timer.getBoundingClientRect();`);
  game('    const top = Math.max(challenge.bottom + 21, narrow ? timerBox.top + 15 : timerBox.bottom + 6);',`    const top = trip?.active
      ? Math.max(challenge.bottom + 21, narrow ? timerBox.top + 31 :
          Math.max(timerBox.bottom, $('washWind').parentNode.getBoundingClientRect().bottom) + ($('washBeacon').childElementCount ? 57 : 15))
      : Math.max(challenge.bottom + 21, narrow ? timerBox.top + 15 : timerBox.bottom + 6);`);
  game('    page = next;',`    page = next;
    trip?.screen(next);`);
  game('    load(1);',`    if (trip?.active) return trip.leave();
    load(1);`);
  game('    if (!practice) board.start();','    if (!practice && !trip?.active) board.start();');
  game('    desk?.event(type, b);',`    desk?.event(type, b);
    trip?.event(type,b);
    const hitPosition = b.body.position;
    sound.pan(ui.focus.project([hitPosition.x,hitPosition.y,hitPosition.z])[0]/Math.max(1,ui.focus.width)*2-1);`);
  game("    const p = b.body.position;",`    sound.pan(0);
    const p = b.body.position;`);
  game('    const ms = Math.round(now - startAt);',`    if(trip?.active){trip.complete();return}
    const ms = Math.round(now - startAt);`);
  game('    const { clip, offset, began } = highlight;',`    if (trip.director.running) return trip.director.tick(now);
    const { clip, offset, began } = highlight;`);
  game('    if (!sim.active.length && level !== 8) {\n      acc = 0;',`    if (!trip.live) {
      acc = 0;`);
  game('      desk?.sample();',`      desk?.sample();
      trip.sample();`);
  game('      if (!sim.active.length && level !== 8) {','      if (!sim.active.length && (!trip.live || trip.active && trip.spent)) {');
  game('    if (sim.winner) complete(now - acc * 1000);','    if (sim.winner || trip.active && trip.spent && !sim.active.length) complete(now - acc * 1000);');
  game('    if (!enabled()) return false;', '    if (!enabled() || !trip.ready) return false;');
  game('    controls.hint(now);',`    if (!trip.active || !trip.hud(now)) controls.hint(now);`);
  game('    const moving = enabled() && (level === 8 || sim.active.length > 0);',`    const intro = page === 'menu' && introStart !== null && !reduce.matches && !$('washDesk').open;
    if(intro){
      const t = Math.min(1,(performance.now()-introStart)/1420);
      ui.intro((1-t)**3);
      changed = true;
      if(t===1)skipIntro();
    }
    const moving = enabled() && trip.live;`);
  game('    if (replayPose?.hit && !highlight.hit) {',`    if($('fallbackNote').hidden !== ui.gpu)$('fallbackNote').hidden=ui.gpu;
    trip.director.draw(replayPose);
    if (replayPose?.hit && highlight && !highlight.hit) {`);
  game('    changed = false;\n    wasMoving = moving;',`    if (trip.active && (redraw || fx.active) && (enabled() || replayPose))
      weather(surface,ui.focus,sim,replayPose?.time??sim.motionTime,reduce.matches,enabled()?trip.prediction:null);
    changed = false;
    wasMoving = moving;`);
  game("    if (enabled() || page === 'cinema' || fx.active) later();","    if (intro || enabled() || page === 'cinema' && (!trip.director.running || !trip.director.paused || trip.director.exporting) || fx.active) later();");
  game("    const pane = $(current).querySelector('.panel, .paper');","    const pane = $(current).querySelector('.panel:not([hidden]), .paper');");
  game('    if (options.open || event.repeat) return;',`    if (options.open || event.repeat || $('washDesk').open || document.querySelector('dialog[open]')) return;
    if(trip.director.exporting)return;`);
  game("    if (event.key === 'Escape') {","    if (event.key === 'Escape') {\n      event.preventDefault();");
  game("      else if (page === 'records') show('detail');",`      else if (page === 'records') show('detail');
      else if (trip.active && page==='end') return trip.leave();`);
  game("      else if (page === 'end') start(true);",`      else if (page === 'end' && !trip.active) start(true);`);
  game('  mixer();\n  resize();',`  trip = new Travel({
    ui,sim,sound,controls,reduce,show,menu,paint,highlight:()=>highlight,
    play(n,room){
      loaded=-1;
      level=n;
      sim.load(n,room.boxes,room.tour);
      sim.budget=3-trip.offset;
      ui.load(room);
      start(false,false);
    },
    interrupt(){
      if(enabled())advance(playClock.performance.now());
      controls.cancel(false);
      sound.running(false);
    },
    resume(){
      clock=playClock.performance.now();
      sound.running(enabled());paint(true);
    },
  });
  let introStart = null;
  function skipIntro(){
    introStart=null;ui.intro(0);$('washSkip').hidden=true;paint();
  }
  $('washSkip').onclick=skipIntro;
  document.addEventListener('pointerdown',()=>{if(introStart!==null) skipIntro()}, {capture:true});
  document.addEventListener('keydown',()=>{if(introStart!==null) skipIntro()}, {capture:true});
  mixer();
  resize();`);
  game('  if (Number.isInteger(n) && n >= 1 && n <= 10) select(n);\n  else menu();',`  if (Number.isInteger(n) && n >= 1 && n <= 10) {skipIntro();select(n);}
  else {
    menu();
    trip.init();
    if(!reduce.matches && !$('washDesk').open)introStart=performance.now();
    else skipIntro();
  }`);
}

export function media(edit){
  const studio=(a,b)=>edit('studio.js',a,b);
  studio('export function studio(',`import {dressStage,drape} from '../next/hanger-toss/fittings.js';
import {breeze} from '../next/hanger-toss/wire.js';
import {direct} from '../next/hanger-toss/director.js';
export function studio(`);
  studio('  const ready = hangers.at(-1);',`  let introPhase=0;
  const holders=[new T.Group(),new T.Group()];
  holders.forEach((h,i)=>hangers[i+3].add(h));
  const ready = hangers.at(-1);`);
  studio('    cutaway = furnish(T, Batch, stage, data, tex, touch);',`    cutaway = furnish(T, Batch, stage, data, tex, touch);
    dressStage(T,Batch,stage,scene,sim,data,tex,sun,fill,holders,keep);`);
  studio('    ready.rotateY(0.38);',`    ready.rotateY(0.38+introPhase*Math.PI*2);`);
  studio('      focus.highlight(frame, replay.point, replay.phase);',`      if(replay.cut) direct(focus,replay);
      else focus.highlight(frame, replay.point, replay.phase);`);
  studio('      obj.visible = !!b && (!frame || b === sim.winner);',`      if(sim.tour){
        const physical=i<3?sim.active.find(b=>b.shot===i+1):sim.clothes[i-3];
        const pose=frame?replay.all[i]:physical?.body;
        obj.visible=!!pose;
        if(pose){
          if(frame){
            obj.position.copy(pose.position);
            obj.quaternion.copy(pose.quaternion);
          }else{
            obj.position.copy(pose.previousPosition).lerp(pose.position,alpha);
            obj.quaternion.copy(pose.previousQuaternion).slerp(q.copy(pose.quaternion),alpha);
          }
          if(i>=3){
            const seconds=replay?.time??sim.motionTime;
            const {x,y,z,w}=obj.quaternion;
            drape(holders[i-3],seconds,breeze(sim.tour,seconds),2*(x*w+y*z));
          }
        }
        continue;
      }
      obj.visible = !!b && (!frame || b === sim.winner);`);
  studio('      menu || (!frame && !sim.winner', '      menu || (!frame && (!sim.tour || sim.throws < sim.budget) && !sim.winner');
  studio('  function draw(alpha = 1, replay = null) {',`  // Auto quality only. Reuse the existing software renderer and all its
  // meshes when WebGL repeatedly stalls. Do not skip any physics ticks.
  let switched=false, bad=0, lastMotion=0, slowUntil=0;
  function motionQuality(moving){
    if(!gl || gl.getContext().isContextLost())return;
    const at=performance.now();
    if(!moving || window.AsobiDisplay?.custom){
      bad=lastMotion=0;
      if(switched){
        activate(true);
        switched=false;
        gl.setPixelRatio(dpr);
        gl.setSize(focus.width,focus.height,false);
      }
      return;
    }
    if(!gpu)return;
    if(lastMotion){
      const dt=at-lastMotion;
      bad=dt>120 && dt<2400 ? bad+1 : 0;
      if(bad>=3)slowUntil=at+30000;
    }
    lastMotion=at;
    if(slowUntil>at){
      activate(false);
      switched=true;
    }
  }
  function draw(alpha = 1, replay = null) {
    motionQuality(!!replay || (!!sim.active.length && !sim.winner));`);
  studio('  function lost(e) {',`  function lost(e) {
    switched=false; bad=lastMotion=slowUntil=0;`);
  studio('    setHeading(h) {',`    intro(t){introPhase=t;},
    setHeading(h) {`);

  const audio=(a,b)=>edit('audio.js',a,b);
  audio('  function hit(sample,',`  let panValue=0;
  function hit(sample,`);
  audio('    source.connect(amp).connect(bus);',`    const stereo = bus===notes && panValue && ctx.createStereoPanner?.();
    if(stereo){
      stereo.pan.value=panValue;
      source.connect(amp).connect(stereo).connect(bus);
    } else source.connect(amp).connect(bus);`);
  audio('      amp.disconnect();\n      voices.delete(source);',`      amp.disconnect();
      if(stereo)stereo.disconnect();
      voices.delete(source);`);
  audio("      case 'metal':",`      case 'cloth':
        hit(whoosh,t,.27*strength,1.53*speed,.14);
        hit(wood,t+.01,.096*strength,.61*speed,.083);
        break;
      case 'metal':`);
  audio('    get enabled() {',`    pan(v){panValue=Number.isFinite(v)?Math.max(-.86,Math.min(.86,v)):0},
    get enabled() {`);
}
