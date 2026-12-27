// Two post-auth responses of the separate 7294acf preview. Apply after
// kyudoOverlay; the remote game remains an independent, updatable service.
// This function is also serialized into the DEV gateway. No closure state.
export function seasonOverlay(path,source) {
  const original=source;
  function change(a,b) {
    if(source.split(a).length!==2) throw Error('KYUDO revision: '+a.slice(0,60));
    source=source.replace(a,()=>b);
  }
  if(path==='/kyudo.html') {
    change('</head>',`<link rel="stylesheet" href="/dev/refresh/next/kyudo/book.css">
<script src="/dev/refresh/next/core/start.js" data-game="kyudo"></script></head>`);
    change('<button id="firstFourOpen"',`<button id="seasonOpen" type="button" disabled>四季の射会</button>
            <button id="firstFourOpen"`);
    change('<div id="reviewTools"></div>',`<div id="seasonResult" hidden></div><div id="reviewTools"></div>`);
    change('<script id="game-code"',`<dialog id="seasonBook" aria-labelledby="seasonTitle">
      <div class="ss-head">
        <button id="seasonClose" type="button">閉じる</button>
        <small>弓道　／　矢所手帳</small><h2 id="seasonTitle">四季の射会</h2>
        <nav class="ss-switch" aria-label="手帳"><button data-page="tour">十二戦</button><button data-page="practice">風の稽古</button><button data-page="book">射の記録</button></nav>
      </div>
      <div id="seasonBody"></div>
    </dialog>
    <script id="game-code"`);
    return source;
  }
  if(path!=='/kyudo-range/game.js') return original;
  change('const playClock =',`import {seasons as seasonLights} from '/dev/refresh/next/kyudo/seasons.js';
import {notebook as seasonNotebook} from '/dev/refresh/next/kyudo/notebook.js';
import {snapshot as seasonSnapshot} from '/dev/refresh/next/kyudo/tour.js';
const seasonShots = new WeakMap();
let excursion=null, restoreAfter, seasonView, seasonBook, seasonRng, seasonDraw;
function enterSeason(stop) {
  if(!stop || local || !['menu','result'].includes(state)) return;
  if(session) home();
  restoreAfter={config:{...cfg},near:nearSettings};
  excursion=stop;
  nearSettings=null;
  const setup={...DEFAULTS,quality:cfg.quality,sightEnabled:cfg.sightEnabled,autoNext:cfg.autoNext,
    mode:stop.venue,prepareFrom:'hiki',field:'front',target:stop.venue==='enteki'?'standard':stop.target,
    arrows:4,farTarget:'enteki',farArrows:4,cpuTempo:2};
  restoreRoster(setup,{});
  Object.assign(cfg,setup);
  switchStage();applyEquipment();refreshRulesUI();
  refreshTargets();
  newRound();
}
function exitSeason() {
  if(!excursion) return;
  Object.assign(cfg,restoreAfter.config);
  nearSettings=restoreAfter.near;
  excursion=seasonRng=seasonDraw=restoreAfter=null;
}
const playClock =`);
  change('const persist = () => {','const persist = () => {\n  if(excursion)return;');
  change('scene.add(sky, key, rim);',`scene.add(sky, key, rim);
  seasonView=seasonLights(T,scene,[sky,key,rim],randomStream('four-seasons'));`);
  change('range.switchTo(cfg.mode);',`range.switchTo(cfg.mode);
  seasonView?.change(excursion,reduced||software);`);
  change("scene.userData.rangeLayout+':'+roof,reuse","scene.userData.rangeLayout+':'+roof+':'+(excursion?.weather||''),reuse");
  change('range.air(clock, wind, software || reduced', 'range.air(clock, wind, !!(excursion?.id && !outdoors()) || software || reduced');
  change('  actors.sync(camera);\n  gear.sync();\n}',`  if(excursion)seasonView?.step(clock,wind,constrained||cfg.quality==='low',reduced||software||firstBlend>.82);
  actors.sync(camera);
  gear.sync();
}`);
  change('function newRound() {',`function newRound() {
  if(excursion){
    clock=0;
    seasonRng=randomStream('tour/shot/'+excursion.seed);
    seasonDraw=randomStream('tour/draw/'+excursion.seed);
    wind=excursion.winds[0];
    $('stageName').textContent=excursion.name+'　'+rangeLength()+'m';
  }`);
  change('function resetRange() {',`function resetRange() {
  const leavingTour=!!excursion;
  exitSeason();`);
  change("  custom = false;\n  updateBest();\n}",`  custom = false;
  if(leavingTour){refreshRulesUI();applyEquipment();}
  updateBest();
}`);
  change('Math.floor(Math.random() * (i + 1))','Math.floor((seasonDraw??Math.random)() * (i + 1))');
  change('0.35 + Math.random() * 1.2','0.35 + (seasonDraw??Math.random)() * 1.2');
  change('let r = Math.random() * sum,','let r = (seasonDraw??Math.random)() * sum,');
  change('model:meetModel(local?.id??Math.floor','model:meetModel(local?.id??excursion?.seed??Math.floor');
  for (const [a,b,count] of [['local?.rng??Math.random','local?.rng??seasonRng??Math.random',3],
    ['manual?.rng??Math.random','manual?.rng??seasonRng??Math.random',2]]) {
    if(source.split(a).length!==count+1) throw Error('KYUDO random source changed');
    source=source.replaceAll(a,b);
  }
  change('wind = local?.rules.wind===false?0:STAGES[cfg.mode].wind * breeze;',`wind = excursion?excursion.winds[Math.min(3,records.length)]:local?.rules.wind===false?0:STAGES[cfg.mode].wind * breeze;`);
  change('    records.push(e);\n    if (cfg.battle',`    if(flight?.shot && !e.fault && !e.timeout)seasonShots.set(e,flight);
    records.push(e);
    if (cfg.battle`);
  change("if(window.asobiActivity?.play)window.asobiActivity.play('kyudo');else window.asobiPlayer?.record?.('kyudo','start');",
    "if(!excursion){if(window.asobiActivity?.play)window.asobiActivity.play('kyudo');else window.asobiPlayer?.record?.('kyudo','start');}");
  change("window.asobiShare?.mount($('resultStage'), 'kyudo', local",
    "if(!excursion)window.asobiShare?.mount($('resultStage'), 'kyudo', local");
  change('  archiveMeet(session);','  if(!excursion)archiveMeet(session);');
  change('if (!local && shots > 0 && improved)','if (!excursion && !local && shots > 0 && improved)');
  change('if (!local && !cfg.coach && shots > 0) {','if (!excursion && !local && !cfg.coach && shots > 0) {');
  change("  window.asobiPlayer?.record?.('kyudo', 'clear');",`  if(!excursion)window.asobiPlayer?.record?.('kyudo', 'clear');
  seasonBook?.record(seasonSnapshot(records,seasonShots,TARGETS,excursion),excursion,
    !local && !cfg.coach && cfg.control!=='all');`);
  change("  $('start').disabled = false;\n  $('start').textContent = '行射を始める　↗';",`  $('start').disabled = false;
  $('start').textContent = '行射を始める　↗';
  seasonBook=seasonNotebook({start:enterSeason,flightAt,targets:TARGETS});`);
  return source;
}
