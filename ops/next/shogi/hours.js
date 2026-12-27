import { $, clock } from '../table-core/records.js';
import { matchClock, format } from './clock.js';

const key='asobiroom.dev.shogi.time.v1';
export function clocks({side, near, playing, finish}) {
  const select=$('timeControl');
  try{
    const raw=localStorage.getItem(key);
    if(Array.from(select.options).some(o=>o.value===raw))select.value=raw;
  }catch{}
  select.onchange=()=>{try{localStorage.setItem(key,select.value);}catch{}};
  let chosen=null;
  const timer=matchClock(clock(),(reserve,extra,turn)=>{
    for(const s of [1,-1]){
      const rack=$(s===near()?'near':'far');
      const node=rack.querySelector('time');
      const i=s===1?0:1;
      node.hidden=!chosen || chosen==='0/0';
      const reading=!reserve[i]&&extra[i]>0;
      const main=reserve[i]||extra[i];
      node.textContent=(reading?'秒読 ':'')+format(main);
      node.dataset.urgent=String(!!turn&&s===turn&&main<=10000&&(!reserve[i]||!extra[i]));
      node.title=reading?'一手ごとの秒読み':extra[i]?'持ち時間のあと一手'+format(extra[i]):'切れ負け';
      node.setAttribute('aria-label',(reading?'秒読み ':'持ち時間 ')+format(main));
    }
  },winner=>{
    if(playing())finish(winner);
  });
  function start(retry){
    if(!retry||!chosen)chosen=select.value;
    const [main,extra]=chosen.split('/').map(Number);
    return timer.start(main,extra);
  }
  function resume(){
    if(playing()&&!document.hidden&&!$('log').open&&!$('giveUp').open)timer.resume(side());
  }
  addEventListener('pagehide',timer.pause);
  addEventListener('pageshow',e=>{if(e.persisted)resume();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)timer.pause();else resume();});
  return {...timer,start,resume};
}
