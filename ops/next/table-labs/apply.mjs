import {dice} from './dice.mjs';
import {duels} from './duels.mjs';
import {towerBoard} from './tower.mjs';
import {woodwork,optics} from './woodwork.mjs';
import {patch} from '../table-core/patch.mjs';
import {core} from '../table-core/assets.mjs';
import {alignments,go,chess} from './adapters.mjs';

const active=['backgammon','chess','go','gomoku','connect-four','cube-four',
  'checkers','diamond-game','marble-push','kingdom-wars','labyrinth-duel','gravity-balance','balance-tower'];
const assets=['finish.js','backgammon.js','dice.js','dice-paths.js','odds.js','chance-worker.js','position.js','library.js','notebook.js','record.js','thinker.js','desk.css',
  'race.js','hex-grid.js','duel-art.js','tactic-book.js','tactics.js','checkers.js','diamond.js','marble.js','kingdom.js','labyrinth.js','gravity.js',
  'tower.js','tower-book.js','tower-state.js','tower-stream.js','tower-kernel.js','tower-solver.js','tower-worker.js',
  'lines.js','line-book.js','chess.js','chess-v1.js','chess-book.js','go.js','go-book.js'];

function stage({edit,read}) {
  const js=(a,b)=>edit('labs/table/studio.js',a,b);
  js("import { tableView } from './view.js';",`import { tableView } from './view.js';
import { createJournal } from '../../next/table-labs/notebook.js';`);
  js("import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js')",
    "import('/dev/refresh/billiards/vendor/three.module.min.js')");
  edit('labs/balance-tower/rules.js',"import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js')",
    "import('/dev/refresh/bowling/cannon-es.js')");
  for(const slug of active){
    const html=(a,b)=>edit('labs/'+slug+'/index.html',a,b);
    html('</head>',`<link rel="stylesheet" href="/dev/refresh/next/table-core/chart.css">
    <link rel="stylesheet" href="/dev/refresh/next/table-labs/desk.css">
  </head>`);
    html('<p id="cpuInfo">CPUの強さ　標準</p>',read('links.html'));
    html('<div class="links">',`<div id="clubLinks">
            <button id="clubDrill" disabled>練習</button>
            <button id="clubLibrary" disabled>棋譜・研究</button>
          </div>
          <p id="clubMessage" hidden role="status"></p>
          <div class="links">`);
    html('    </main>',read('desk.html')+'    </main>');
  }
  js("  buildUI(spec);",`  buildUI(spec);
  let journal=null;
  if($('#desk')){
    $('#resign').insertAdjacentHTML('beforebegin','<button id="clubCoach">棋譜</button>');
    $('#again').insertAdjacentHTML('afterend','<button id="clubReview">棋譜・対局分析</button><p id="clubSaved" role="status"></p>');
  }`);
  js("  const dynamic = () => state.started && $('#menu').hidden && !$('#confirm').open;",
    "  const dynamic = () => state.started && $('#menu').hidden && !$('#confirm').open && !$('#coachSheet')?.open;");
  js('    now() >= blockedUntil &&','    now() >= blockedUntil &&\n    (!journal||journal.canMove()) &&');
  js('    state.over = true;','    state.over = true;\n    if(journal?.finish(message,options))return;');
  js("    else if (state.over) text($('#detail'), '');","    else if (state.over) text($('#detail'), '');\n    journal?.render();");
  js('  function choose(q, where) {',`  function choose(q, where) {
    if(dynamic()&&journal?.inspect(q))return;`);
  js('        state.game.ai();\n        update();',`        if(journal)journal.cpu();
        else {state.game.ai();update();}`);
  js('  async function reset(start) {',`  function restore(p){
    clearTimers();tweens=[];blockedUntil=0;
    state.epoch++;state.busy=false;
    state.selection=state.latest=null;
    state.over=p.win!==null;state.turn=p.turn;state.moves=p.ply;
    view.erase();status();
    state.game.restore(p);update();
  }
  async function reset(start,plan=null) {`);
  js('    hud();\n    try {\n      const game = await rules.default(kit);',`    journal?.configure(plan);
    hud();
    try {
      const game = await rules.default(kit);`);
  js('      state.game = game;',`      state.game = game;
      journal?.attach(plan);`);
  js("      $('#start').textContent = '対局を始める';",`      $('#start').textContent = '対局を始める';
      if(journal){
        $('#clubLibrary').disabled=$('#clubDrill').disabled=false;
      }`);
  js("        sound('start');\n        audio.start();",`        if(!journal?.studying()&&!state.over){
          sound('start');
          audio.start();
        }else audio.stop();`);
  js('  function settings() {\n    if (state.busy || state.initializing) return;',`  function settings() {
    if (state.busy || state.initializing || journal?.studying()) return;`);
  js('    if (!dynamic() || state.over || state.busy) return;',
    '    if (!dynamic() || state.over || state.busy || journal?.studying()) return;');
  js('  refreshMode();\n  await reset(false);',`  refreshMode();
  if($('#desk'))kit.journal=journal=await createJournal({spec,state,reset,restore,update,status,sound,cancelCpu,scheduleCpu,canAct});
  await reset(false);`);
  edit('labs/table/view.js','    fit,\n    reset,',`    fit,
    erase(){marked=cursor=line=null;flare=[];cancel();},
    reset,`);
}
export function apply(files) {
  const edits=patch(files,import.meta.url);
  core(edits);
  for(const path of assets)edits.add('next/table-labs/'+path,path);
  stage(edits);
  woodwork(files,edits.edit);
  optics(edits.edit);
  alignments(edits.edit);
  chess(edits.edit);
  go(edits.edit);
  dice(files,edits.edit);
  duels(edits.edit);
  towerBoard(files,edits.edit);
  edits.commit();
}
