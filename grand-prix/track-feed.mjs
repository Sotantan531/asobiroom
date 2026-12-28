import { randomSequence } from './room-protocol.mjs';

// Observe the original timing game's own public phase transitions. Never
// alter its clock or its score, and never capture arbitrary input events.
export function cues(win,id,seed,cast,signal){
  let jumpSide=0,started=null,go=false;
  const doc=win.document;
  const anchor=id==='gunman'?doc.getElementById('arena'):
    id==='new-year-jump'?doc.getElementById('app'):null;
  if(!anchor)return ()=>({});
  const target=7700+Math.floor(randomSequence(seed)()*4001);
  const observer=new win.MutationObserver(()=>{
    const phase=anchor.dataset.phase;
    if(id==='gunman'&&phase==='go'&&!go){
      go=true;cast('go');
    }
    if(id==='new-year-jump'&&phase==='running'&&started===null){
      started=win.performance.now();
    }
  });
  observer.observe(anchor,{attributes:true,attributeFilter:['data-phase']});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  function jump(e){
    if(started===null||jumpSide||anchor.dataset.phase!=='running')return;
    if(e.type==='keydown'){
      if(e.code!=='Space'||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    }else if(e.button!==0||!e.target.closest?.('#jump'))return;
    const ts=e.timeStamp>started&&e.timeStamp<=win.performance.now()?e.timeStamp:win.performance.now();
    jumpSide=ts-started<target?-1:1;
    cast('jump');
  }
  if(id==='new-year-jump')
    for(const type of ['pointerdown','click','keydown'])win.addEventListener(type,jump,{capture:true,signal});
  return ()=>({side:jumpSide});
}
