import {clamp} from './port.js';
import {command} from './physics.js';

// Pointer distance measured in CSS pixels. Do not change the steer from
// the DPR, frame rate, tilt of the phone or the camera's field of view.
export function steering(zone,clock,active,reverse,shortcut){
  let finger=null,axis=0,hold=0,last=0;
  const keys=new Set();
  function clear(){
    keys.clear();axis=0;hold=0;last=0;finger=null;
  }
  const allowed=['ArrowLeft','ArrowRight','KeyA','KeyD','ShiftLeft','ShiftRight','Space'];
  addEventListener('keydown',e=>{
    if(!active()||clock.paused||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
    if(e.code==='KeyC'||e.code==='KeyR'||e.code==='Escape'){
      if(!e.repeat)shortcut(e.code);
      return;
    }
    if(!allowed.includes(e.code)||e.code==='Space'&&e.target.closest?.('button'))return;
    e.preventDefault();keys.add(e.code);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',clear);
  document.addEventListener('asobi:pause',clear);
  document.addEventListener('visibilitychange',clear);
  zone.addEventListener('pointerdown',e=>{
    if(!active()||clock.paused||finger||e.button!==0)return;
    e.preventDefault();finger={id:e.pointerId,x:e.clientX};
    zone.setPointerCapture(e.pointerId);axis=0;
  });
  zone.addEventListener('pointermove',e=>{
    if(!finger||e.pointerId!==finger.id)return;
    const dist=e.clientX-finger.x;
    const size=clamp(zone.clientWidth*.26,78,132);
    axis=Math.abs(dist)<4?0:clamp(dist/size,-1,1);
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(name,e=>{
    if(finger?.id===e.pointerId){axis=0;finger=null;}
  });
  function read(){
    const side=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    hold=side&&last===side?hold+1:0;last=side;
    const force=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('Space');
    const key=side*Math.min(1,.28+Math.max(0,hold-10)/17);
    return command((reverse()?1:-1)*(finger?axis:key),force);
  }
  return {read,clear};
}
