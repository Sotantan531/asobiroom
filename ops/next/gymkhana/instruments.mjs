// Isolated pointer sequence checks. Real taps and browser-generated clicks
// are checked separately in browser.py input and browser.py basic.
import assert from 'node:assert/strict';
import {instrument} from './input.js';
const create=()=>{
  const listeners=new Map();
  return {
    addEventListener(type,fn){assert(!listeners.has(type));listeners.set(type,fn);},
    emit(type,props={}) {
      let stopped=false;
      listeners.get(type)?.({button:0,pointerId:3,pointerType:'touch',clientX:40,clientY:60,
        stopImmediatePropagation(){stopped=true;},preventDefault(){},...props});
      if(type==='click'&&!stopped)this.onclick();
    }
  };
};
const el=create(),doc=create(),win=create();
let inside=true,ready=true,hits=0,idx=0;
const timers=new Map();
const flush=()=>{for(const [id,fn] of timers){timers.delete(id);fn();}};
const original=Object.fromEntries(['document','addEventListener','setTimeout','clearTimeout'].map(k=>[k,globalThis[k]]));
try {
  globalThis.document=doc;globalThis.addEventListener=win.addEventListener.bind(win);
  globalThis.clearTimeout=id=>timers.delete(id);
  globalThis.setTimeout=fn=>{timers.set(++idx,fn);return idx;};
  doc.elementFromPoint=()=>inside?el:null;
  el.getClientRects=()=>[{}];
  el.click=()=>el.emit('click',{isTrusted:false});
  el.onclick=()=>hits++;
  instrument(el,()=>ready);
  const begin=()=>el.emit('pointerdown'),end=()=>el.emit('pointerup');
  const click=()=>el.emit('click',{isTrusted:true,detail:1});
  begin();end();click();flush();assert.equal(hits,1);
  begin();end();flush();assert.equal(hits,2);click();assert.equal(hits,2);
  el.emit('click',{isTrusted:true,detail:0});assert.equal(hits,3);
  begin();el.emit('pointercancel');end();flush();
  begin();el.emit('pointermove',{clientX:54});end();flush();
  begin();el.emit('pointerup',{pointerId:5});flush();
  begin();el.emit('contextmenu');end();flush();
  begin();end();doc.emit('visibilitychange');flush();
  begin();end();doc.emit('asobi:pause');flush();
  begin();end();win.emit('blur');flush();
  begin();inside=false;end();flush();inside=true;
  begin();end();ready=false;flush();ready=true;
  begin();end();el.onclick=()=>hits++;flush();
  begin();end();el.disabled=true;flush();el.disabled=false;
  begin();end();el.hidden=true;flush();el.hidden=false;
  assert.equal(hits,3);
  begin();end();flush();assert.equal(hits,4);assert.equal(timers.size,0);
  console.log('Harbour dash: missing, native, late, keyboard, cancelled, blocked and stale taps PASS');
} finally {
  Object.assign(globalThis,original);
}
