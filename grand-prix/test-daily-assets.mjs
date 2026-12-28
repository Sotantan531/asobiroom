// Apply once to the reviewed DEV-only quiz script. No changes are made
// to home-daily.js, its order, lesson mappings, guides or original 18 cases.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const fingerprint='9252208e71f5de67c686f7bcdbf7a584ab205622977dbc50fbbdc9075b413f36';
const anchor="    modal.querySelector('button').onclick=()=>modal.close();";
function tournament(modal){
  const original=modal.querySelector('#quickPlay'),header=modal.querySelector('.quiz-header');
  const toggle=document.createElement('button');
  toggle.id='gpQuizToggle';
  toggle.type='button';
  toggle.setAttribute('aria-controls','gpQuizPanel');
  const panel=document.createElement('section');
  panel.id='gpQuizPanel';
  const style=document.createElement('style');
  style.textContent=
    '#devQuiz .quiz-header{gap:6px;flex-wrap:wrap}'+
    '#devQuiz .quiz-header>*{padding:8px;font-size:clamp(12px,3vw,14px)}'+
    '#devQuiz #quickPlay[hidden],#devQuiz #gpQuizPanel[hidden]{display:none!important}'+
    '#devQuiz #gpQuizToggle[aria-expanded="true"]{background:#145eae;color:white}';
  modal.prepend(style);
  header.insertBefore(toggle,header.querySelector('button'));
  original.before(panel);
  let version=0;
  function switchPage(open){
    original.hidden=open;
    panel.hidden=!open;
    toggle.textContent=open?'今日の一問へ':'大会の一問';
    toggle.setAttribute('aria-expanded',String(open));
    modal.scrollTop=0;
    return ++version;
  }
  switchPage(false);
  modal.addEventListener('close',()=>switchPage(false));
  toggle.onclick=async()=>{
    if(!panel.hidden)return switchPage(false);
    const current=switchPage(true);
    panel.textContent='大会の一問を準備しています…';
    try{
      const {render}=await import('/dev/platform/grand-prix/daily-puzzle.mjs');
      if(version!==current)return;
      const wrapper=document.createElement('div');
      await render(wrapper);
      if(version===current)panel.replaceChildren(wrapper);
    }catch{
      if(version===current)panel.textContent='問題を取得できませんでした。通信を確認してからもう一度開いてください。';
    }
  };
}
export function patchQuiz(source){
  if(typeof source!=='string'||source.split(anchor).length!==2||
     createHash('sha256').update(source).digest('hex')!==fingerprint)
    throw Error('Review the active authenticated dev-quiz.js before applying the tournament extension');
  return source.replace(anchor,()=>anchor+'\n    ('+tournament.toString()+')(modal);');
}
if(import.meta.main)process.stdout.write(patchQuiz(readFileSync(process.argv[2],'utf8')));
