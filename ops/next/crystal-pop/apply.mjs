import {edit} from '../edit.mjs';

export function apply(files){
  const {root,change,asset,add,read,commit}=edit(files,'crystal-pop',import.meta.url);
  asset('expedition.js','orbit.js','guardian.js','map.js','records.js','orbit.css');
  const boards=JSON.parse(read('atlas.json'));
  if(boards.length!==300)throw Error('Run the solver before building');
  add('atlas.js','export default '+JSON.stringify(boards.map(([seed,path])=>[seed,path]))+';\n');
  change('index.html',
    ['</head>','<link rel="stylesheet" href="'+root+'orbit.css"></head>'],
    ['<div class="difficulties">','<div class="difficulties"><button id="orbitOpen"><span><b>星の航路</b><small>全300面 · 守護獣12体</small></span><em>冒険・対戦・協力</em></button>'],
    ['<div class="progress">','<div id="orbitBoss" hidden></div><div class="progress">'],
    ['<button id="help">','<button id="orbitHint" hidden>道しるべ</button><button id="help">'],
    ['<button class="primary" id="retry">','<div id="orbitChoices" hidden></div><button class="primary" id="retry">'],
    ['<dialog id="guide">',read('chart.html')+'<dialog id="guide">']);
  change('game.js',
    ['const playClock =',`let orbit;
const orbitOpen=document.querySelector('#orbitOpen');
let orbitLoad;
function loadOrbit(auto=false){
  orbitOpen.disabled=true;
  orbitLoad??=import('${root}orbit.js').then(({attach})=>
    orbit=attach({
      Base:CrystalGame, start, toMenu, exchange, toast, requestDraw,
      hint(positions){hint=positions;lastAction=time()-5200;requestDraw();},
      get game(){return game;}, get playing(){return playing;},get paused(){return paused;},
      get combo(){return maxCombo;},set combo(n){maxCombo=n;}
    }));
  orbitLoad.then(o=>auto?o.route():o.open()).catch(()=>{
    orbitLoad=null;toast('星図を読み込めません。通信を確認してもう一度。');
  }).finally(()=>{orbitOpen.disabled=false;});
}
const playClock =`],
    ['function hud() {','function hud() {\n  if(game.config)return orbit.hud(game);'],
    ['async function exchange(a,b) {','async function exchange(a,b,echo=false) {'],
    ['  const types = [game.board','  if(game.config&&!echo&&!orbit.allow(game,a,b))return;\n  const types = [game.board'],
    ["  if (game.dead) finish();","  if(game.config)orbit.step(game);\n  if (game.dead) finish();"],
    ["function start(mode) {","function start(mode,prepared) {"],
    ["game = new CrystalGame(mode);", "game = prepared || new CrystalGame(mode);\n  orbit?.prepare(game);"],
    ["  window.asobiActivity?.play('crystal-pop');","  if(!prepared)window.asobiActivity?.play('crystal-pop');"],
    ["  window.asobiPlayer?.result?.('crystal-pop'",`  if(game.config){
    showPanel('result');
    orbit.finished(game);
    crystalAudio.fanfare(game.won);
    return;
  }
  window.asobiPlayer?.result?.('crystal-pop'`],
    ["function toMenu() {","function toMenu() {\n  orbit?.menu();"],
    ["$('#retry').onclick=()=>start(game.mode);","$('#retry').onclick=()=>game.config?orbit.retry():start(game.mode);"],
    ["$('#choose').onclick=toMenu;",`$('#choose').onclick=()=>{const next=!!game.config;toMenu();if(next)orbit.open();};
orbitOpen.onclick=()=>loadOrbit();
if(/^(?:#ch=|#nr=|#study-chain$|#orbit$)/.test(location.hash))loadOrbit(true);`]);
  commit();
}
