import {readFileSync} from 'node:fs';
import {sha} from '../assets.mjs';
import {optimize} from './sea.mjs';
import {localHistory} from './classic.js';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const pinned={
  'index.html':['500a8d78fb454d66f42a2e056af80c78f61e4d15e6baac557d079cc84eb90c28','5f0d7ce3f93d420d281d7e3e0897c4c19eae744f45cfdccbce017da462895af2'],
  'trivia-expansion.js':['c96501eb372df6b3f42349866006e5f6cf20a0dcb29d8596be51456a8d2b32f7','6e467dbe81638705afb762394703aeec122102c3cbf9ea077bc56c641cbbb79b'],
  'cockpit.css':['c3ab2db795b345909127a6e63c4884b47b6f3288f8c4d7990fbcd29f996cc3b6','b356627a82dd528fa917bcf502b34e8cf89cd1430161eda53dcab6bed7ea7ae8']
};
function slice(source,start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<a||a!==source.lastIndexOf(start))throw Error('Check Zero Dive '+start);
  return source.slice(a,b);
}
export function classic(files){
  const next={};
  for(const [name,[original,updated]] of Object.entries(pinned)){
    const key='zero-dive/'+name;
    const source=read('../../../'+key);
    if(sha(files[key])!==original||sha(source)!==updated)throw Error('Reconcile '+key);
    next[key]=source;
  }
  next['zero-dive/sea.js']=optimize(files['zero-dive/sea.js']);
  const key='zero-dive/index.html';
  let h=files[key];
  const src=next[key];
  function one(before,after){
    if(!before||h.split(before).length!==2)throw Error('Review zero-dive '+before.slice(0,48));
    h=h.replace(before,()=>after);
  }
  // The branded 240 px favicon is also present as the shell's shared 192 px icon.
  // Keep a single same-origin request and avoid embedding 55 kB in the document.
  const icon=h.match(/<link rel="icon" type="image\/png" href="data:image\/png;base64,[A-Za-z0-9+/=]+">/);
  if(!icon)throw Error('Favicon anchor');
  one(icon[0],'<link rel="icon" type="image/png" href="/dev/refresh/icon-192.png">');
  // Keep the isolated shell, BGM and player module. Editorial content and
  // question IDs come from the same revision as ops/test-dive-content.mjs.
  const copy=(a,b)=>one(slice(h,a,b),slice(src,a,b));
  one('</head>',slice(src,'<style>\n  #digitHint','</head>')+'</head>');
  copy('<dialog id="answerCard"','</dialog>');
  one(slice(h,'<p class="hint">','</p>'),'<p class="hint">全10問。間違えても次へ進めます。通常版の成績はこの端末に保存します。');
  copy('// A single IndexedDB transaction','</script>');
  copy('<script src="trivia-expansion.js','</script>\n<script defer');
  one('sea.js?v=sonar-room','sea.js?v='+sha(next['zero-dive/sea.js']).slice(0,12));
  one('cockpit.css?v=sonar1','cockpit.css?v='+sha(next['zero-dive/cockpit.css']).slice(0,12));
  one('trivia-expansion.js?v=review20261222','trivia-expansion.js?v='+sha(next['zero-dive/trivia-expansion.js']).slice(0,12));
  const board=slice(h,'    <section id="diveLeaderboard"','</section>')+'</section>';
  one(board,'');
  one('href="/dev/refresh/guides/zero-dive/"','href="/dev/platform/features/guides/zero-dive/"');
  one(slice(h,'  let currentResultId=crypto.randomUUID();','  function saveStats(){'),'');
  one(slice(h,'    rankingRequest++;','    rankList.replaceChildren();')+'    rankList.replaceChildren();','');
  one("currentResultId=crypto.randomUUID();$('#diveRankSubmit').disabled=false;",'');
  one("if(e.target.closest('#diveLeaderboard')) return; ","");
  one('    void submitDiveRecord();','    // Ordinary ranking is intentionally disconnected on DEV.');
  one('const RECORDS_API = window.ASOBIROOM_RECORDS_API;', 'const RECORDS_API = undefined;');
  one(slice(h,'  function loadStats(){','  let displayStats='),`  let protectedMessage='';
  const keeper=(${localHistory.toString()})(STATS_KEY,STORAGE_KEY,msg=>{
    protectedMessage=msg;
    $('#statsSource').textContent=msg;
  });
  let stats=keeper.read();
`);
  one("$('#statsSource').textContent=label;", "$('#statsSource').textContent=protectedMessage||label;");
  one('function saveStats(){try{localStorage.setItem(STATS_KEY,JSON.stringify(stats));}catch{}}','function saveStats(){keeper.write(stats);}');
  one(slice(h,'  function getUsedIds(){','  const motion=matchMedia'),"  const getUsedIds=keeper.used,setUsedIds=keeper.store;\n");
  for(const tag of ['id="digitHint"','_isolate.js','/dev/platform/features/dev-player.js','window.asobiShare?.mount','../asobi-bgm.js','const activeBank','function sharedRecords'])if(!h.includes(tag))throw Error('Missing '+tag);
  next[key]=h;
  return next;
}
export function apply(files){
  const next=classic(files);
  const key='zero-dive/index.html';
  let h=next[key];
  const insert=(before,after)=>{
    if(!before||h.split(before).length!==2)throw Error('Review '+before);
    h=h.replace(before,()=>after);
  };
  const base='/dev/refresh/next/zero-dive/';
  const entry='<button type="button" data-survey class="survey-entry">調査艇に乗る <small>探査・撮影・弱点復習</small></button>';
  insert('<button class="modalBtn" id="startBtn">潜水開始！</button>','<button class="modalBtn" id="startBtn">潜水開始！</button>'+entry);
  insert('<button class="modalBtn" id="scenicBtn">',entry+'<button class="modalBtn" id="scenicBtn">');
  insert('  function sound(kind){','  function sound(kind,zeros=zeroCount){');
  insert('][zeroCount-1]/12','][zeros-1]/12');
  insert('if (log.open || e.isComposing', 'if (survey?.visible() || log.open || e.isComposing');
  insert('      recordAnswer(current,ok);',`      recordAnswer(current,ok);
      const currentId=current.id;
      import('${base}records.js').then(store=>store.answer(currentId,ok)).catch(()=>{});`);
  insert("  globalThis.AsobiRoom?.connect({active: () => playing || !$('#launchCurtain').hidden});",`  let survey,loadingSurvey;
  async function openSurvey(route){
    if(playing||loadingSurvey)return;
    const triggers=document.querySelectorAll('[data-survey]');
    loadingSurvey=true;
    for(const b of triggers)b.disabled=true;
    try{
      const {create}=await import('${base}survey.js');
      if(playing)return;
      survey??=await create({questions:questionPool.filter(q=>!q.archived),scenes:sceneData,topics,
        muted:()=>!audioOn,sound,toggleAudio,digitHint,answerLabel,stats:()=>stats});
      if(!playing)survey.open(route);
    }catch{
      for(const b of triggers)b.querySelector('small').textContent='接続を確認してもう一度';
    }finally{
      loadingSurvey=false;
      for(const b of triggers)b.disabled=false;
    }
  }
  for(const b of document.querySelectorAll('[data-survey]'))b.onclick=()=>openSurvey('');
  if(/^#(?:survey|study-(?:units|revisit)|ch=.+)$/.test(location.hash))void openSurvey(location.hash);
  globalThis.AsobiRoom?.connect({active:()=>!!survey?.active()||playing||!$('#launchCurtain').hidden});`);
  next['zero-dive/cockpit.css']=next['zero-dive/cockpit.css'].replace(/^@import url\('https:\/\/fonts\.googleapis\.com\/[^']+'\);/m,'')+'\n'+read('entry.css');
  next[key]=h.replace(/cockpit\.css\?v=[a-f0-9]+/,'cockpit.css?v='+sha(next['zero-dive/cockpit.css']).slice(0,12));
  for(const file of ['survey.js','survey.css','records.js','explore.js','habitat.js','sub.js','wildlife.js','creatures.js','water.js','field.js','voyage.js','flat.js','mesh.js','reef.js']){
    const path='next/zero-dive/'+file;
    if(Object.hasOwn(files,path))throw Error('Review '+path);
    next[path]=file==='survey.js'?read(file).replace("'__SURVEY__'",()=>JSON.stringify(read('survey.html'))):read(file);
  }
  Object.assign(files,next);
}
