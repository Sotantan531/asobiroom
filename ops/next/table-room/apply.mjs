// Apply after reversi, shogi and table-labs. The client has no role in
// service deployment or binding configuration.
import {patch} from '../table-core/patch.mjs';
import {roomQR} from '../core/qr.mjs';
import {names,entry} from './common.js';
import {duel} from './duel.mjs';

export const titles=Object.keys(names);
const assets=['mount.js','wire.js','session.js','keys.js','common.js','icons.js',
  'ui.js','room.css','game.css','labs.js'];
function tables({edit}){
  const js=(a,b)=>edit('labs/table/studio.js',a,b);
  const book=(a,b)=>edit('next/table-labs/notebook.js',a,b);
  const tower=(a,b)=>edit('labs/balance-tower/rules.js',a,b);
  for(const id of titles.slice(2)){
    edit('labs/'+id+'/index.html','<div id="clubLinks">',
      '<div id="clubLinks"><button id="clubRoom" disabled>対局室</button>');
  }
  js("import { createJournal } from '../../next/table-labs/notebook.js';",
    "import { createJournal } from '../../next/table-labs/notebook.js';\nimport { install } from '../../next/table-room/labs.js';");
  js("  await reset(false);\n}",`  await reset(false);
  if(journal)state.table=install({spec,state,journal,reset,hud,update,status,end,audio});
}`);
  js("    (!journal||journal.canMove()) &&",
    "    (!journal||journal.canMove()) &&\n    (state.mode!=='online'||state.table?.canAct()) &&");
  js("  room?.connect({ active: () => state.started && !state.over });","  room?.connect({active:()=>state.started&&!state.over,online:()=>state.mode==='online'&&!state.over});");
  js("  const player = (p) => (state.mode === 'cpu' ?",
    "  const player = (p) => state.mode==='online'?state.table.name(p):(state.mode === 'cpu' ?");
  js("  function end(message, options = {}) {",
    "  function end(message, options = {}) {\n    if(state.mode==='online'&&!options.table){state.table.observed(message,options);return;}");
  js("    journal?.render();","    journal?.render();\n    state.table?.labels();");
  js("  function settings() {","  function settings() {\n    if(state.mode==='online')return state.table.open();");
  js("  $('#again').onclick = start;","  $('#again').onclick = ()=>state.mode==='online'?state.table.open():start();");
  js("  $('#backTitle').onclick = settings;","  $('#backTitle').onclick = ()=>state.mode==='online'?state.table.leave():settings();");
  js("  $('#resign').onclick = () => {","  $('#resign').onclick = () => {\n    if(state.mode==='online')return state.table.resign();");
  book("    $('clubCoach').onclick=coach;","    $('clubCoach').onclick=()=>state.mode==='online'?state.table.open():coach();");
  book("    if(!canMove()||p.turn!==state.turn||!challenge(q))return null;",`
    if(state.mode==='online'&&!state.table?.remote){
      if(game.play(p,q))state.table.submit(q);
      else{status(game.rejected?.(p,q)||'その手は選べません。');sound('deny');}
      return null;
    }
    if(!canMove()||p.turn!==state.turn||!challenge(q))return null;`);
  book("  function finish(message,{winner}={}) {",`  function finish(message,{winner,archive=true}={}) {
    if(state.mode==='online'&&!archive){
      set('clubSaved','観戦・再表示から勝敗や棋譜を重複登録しません。');
      return false;
    }`);
  edit('labs/backgammon/rules.js','      const accepted=journal.move(force||[0,die(),die()]);',
    "      if(state.mode==='online'&&!force){state.table.submit('roll');return;}\n      const accepted=journal.move(force||[0,die(),die()]);");
  tower('      highlight(null);\n      hitCount = 0;',`      if(state.mode==='online'&&!state.table.remote){state.table.submit(i);return;}
      highlight(null);
      hitCount = 0;`);
  tower('      const {action,frame}=simulation.final;',`      const reply=state.mode==='online'?state.table.remote:null;
      const {action,frame}=reply?{action:reply.q,frame:reply.frame}:simulation.final;
      if(reply)state.table.settled();`);
  tower('      if(next.frame!==frame)restore(next);','      if(next.frame!==simulation.final.frame)restore(next);');
}
export function apply(files){
  const job=patch(files,import.meta.url);
  for(const asset of assets)job.add('next/table-room/'+asset,asset);
  for(const name of ['sheet.css','sheet.js'])if(!files['next/core/'+name])job.add('next/core/'+name,'../core/'+name);
  for(const id of titles){
    const path=entry(id).slice('/dev/refresh/'.length)+'index.html';
    job.edit(path,'</head>',`<link rel="stylesheet" href="/dev/refresh/next/table-room/game.css">\n  </head>`);
  }
  tables(job);
  duel(job,files);
  const qr=files['next/core/qr.js']||roomQR();
  job.commit();
  files['next/core/qr.js']=qr;
}
