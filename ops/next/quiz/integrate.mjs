import {sha} from '../assets.mjs';
import {readFileSync} from 'node:fs';
import {banks,compact} from './indexer.mjs';
import {choice,trap} from './answers.js';
const local=k=>readFileSync(new URL(k,import.meta.url),'utf8');
const root='/dev/refresh/next/quiz/';
const pins=JSON.parse(local('./sources.json'));
function one(s,from,to){
  if(!from||s.split(from).length!==2)throw Error('Review quiz '+from.slice(0,60));
  return s.replace(from,()=>to);
}
export function applyQuiz(files,game){
  const rush=game==='choice-ten';
  if(!rush&&game!=='dobon-quiz')throw Error('Unknown show');
  const changes={};
  const k=game+'/game.js';
  const html=game+'/'+(rush?'play':'index')+'.html';
  const classic=files[html];
  if(!classic.includes('_isolate.js')||classic.includes('id="studioDoor"'))throw Error('Use isolated DEV client');
  // Only the reviewed preimages can receive the GitHub editorial fixes.
  // DEV-specific BGM, room, optional profile and tracker scripts are retained.
  for(const [key,[previous,next]] of Object.entries(pins)){
    if(!key.startsWith(game+'/'))continue;
    const text=local('../../../'+key);
    if(sha(files[key])!==previous||sha(text)!==next)throw Error('Reconcile '+key);
    changes[key]=text;
  }
  const door='<button type="button" id="studioDoor" class="studio-entry">'+
    (rush?'<strong>ハイパードライブ</strong><small>連勝・60秒・最大8人</small>':
      '<strong>落とし穴スタジオ</strong><small>三番勝負・最大8人</small>')+'</button>';
  const spot=rush?'<a class="publication-link"':'<p class="basis">';
  let markup=one(classic,spot,door+'\n          '+spot);
  const style=rush?'style.css':'board.css';
  markup=markup.replace(/((?:game|questions|extra|bonus-questions|collection|trivia-expansion|finale)\.js|board\.css|style\.css)\?v=[\w-]+/g,
    (_,file)=>file+'?v='+sha(changes[game+'/'+file]||files[game+'/'+file]).slice(0,12));
  let code=changes[k];
  if(rush){
    // The published statistics origin is deliberately unreachable on DEV.
    code=code.replace(/async function refreshStats\(\)[\s\S]*?\nfunction showRate\(/,'async function refreshStats(){return null}\nfunction showRate(');
    code=code.replace(/\/\/ The stats service[\s\S]*?\nconst feedback =/,'const feedback =');
    code=one(code,'  recordAnswer(q,value,roundId);','  noteQuiz(q.uid,ok);');
  }else{
    code=one(code,'src="/icon-192.png"','src="/dev/refresh/icon-192.png"');
    code=one(code,"  window.asobiPlayer?.result?.('dobon-quiz'", "  noteQuiz(String(index),won);\n  window.asobiPlayer?.result?.('dobon-quiz'");
    // DEV never queues result writes for eventual production replay.
    code=one(code,'function sync(){inFlight=inFlight.then(refresh);return inFlight}',
      "function sync(){el('status').textContent='DEV　公開版の集計には送信しません。';return inFlight}");
    code=one(code,'    localStorage.setItem(prefix+round,JSON.stringify({id:round,question:index,cleared:Number(won)}));','    // Private preview only.');
  }
  const input=rush?`window.choiceTenSets.flatMap(s=>s.qs.map(q=>({...q,theme:s.theme})))`:
    `bank.map(([theme,q,words,bad,why],i)=>({uid:String(i),theme,q,words:words.split(' '),bad,why,notes:notes[i],difficulty:Math.max(1,Math.min(10,Math.ceil((1-priors[i])*10)))}))`;
  const hooks=`let studio;
const studioGame='${game}';
function noteQuiz(uid,ok){
  import('${root}memory.js').then(m=>m.remember(studioGame,uid,ok)).catch(()=>{});
}
function launchStudio(route=false){
  if(!['menu','end'].includes(phase))return;
  const door=document.getElementById('studioDoor');
  if(door)door.disabled=true;
  import('${root}studio.js').then(async({create})=>{
    if(!['menu','end'].includes(phase))return;
    if(!studio)studio=await create(studioGame,${input},()=>${rush?'muted':'sfxMuted'});
    studio.open(route);
  }).catch(()=>{
    if(door)door.querySelector('small').textContent='接続を確認して再試行';
  }).finally(()=>{if(door)door.disabled=false;});
}
document.addEventListener('click',e=>{if(e.target.closest?.('#studioDoor'))launchStudio();});
if(/^#(?:nr=|ch=|studio$|review$|study-quiz$|study-last-(mammals|primes|songs)$)/.test(location.hash))launchStudio(true);
globalThis.AsobiRoom?.connect({active:()=>!!studio?.active()||!['menu','end'].includes(phase),online:()=>!!studio?.online()});
`;
  code=one(code,"globalThis.AsobiRoom?.connect({active: () => !['menu','end'].includes(phase)});",hooks);
  if(code.includes('workers.dev/api/')||!code.includes('window.asobiShare?.mount')||!code.includes('window.asobiPlayer?.result'))throw Error('Quiz isolation');
  changes[k]=code;
  changes[game+'/'+style]+='\n'+local('./entry.css');
  changes[html]=markup.replace(/(game\.js|board\.css|style\.css)\?v=[\w-]+/g,
    (_,file)=>file+'?v='+sha(changes[game+'/'+file]).slice(0,12));
  for(const file of ['answers.js','match.js','studio.js','studio.css','runner.js','menu.js','memory.js','stage.js','stage-flat.js','stage-mesh.js','score.js','buzzer.js']){
    const key='next/quiz/'+file,src=file==='studio.js'?local(file).replace("'__STUDIO__'",()=>JSON.stringify(local('studio.html'))):local(file);
    if(Object.hasOwn(files,key)&&files[key]!==src)throw Error('Existing '+key);
    changes[key]=src;
  }
  if(rush?files['dobon-quiz/game.js'].includes('launchStudio('):files['choice-ten/game.js'].includes('launchStudio(')){
    const [a,b]=compact(banks({...files,...changes}));
    if(!Buffer.from(a).equals(Buffer.from(choice))||!Buffer.from(b).equals(Buffer.from(trap)))throw Error('Quiz answer mapping differs');
  }
  Object.assign(files,changes);
}
