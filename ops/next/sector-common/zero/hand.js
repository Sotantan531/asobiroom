import {wrap} from './art.js';

// Keep page gestures outside the viewing glass. A wheel drag follows the
// projected spindle, so its input remains circular at any aspect ratio.
export function steering(root,api,signal) {
  const finder=root.querySelector('.finder');
  let gesture=null;
  finder.addEventListener('pointerdown',event=>{
    if(gesture||event.button!==0||event.target.closest('button')||api.locked())return;
    const wheel=api.wheel();
    const box=finder.getBoundingClientRect();
    const cx=box.left+(wheel?.x??.5)*box.width,cy=box.top+(wheel?.y??.72)*box.height;
    const dx=event.clientX-cx,dy=event.clientY-cy,d=Math.hypot(dx,dy);
    const radius=Math.max(23,Math.min(140,box.width*(wheel?.r||.14)));
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,cx,cy,angle:Math.atan2(dy,dx),turn:0,
      rotor:api.canTurn()&&d<radius*1.27,moved:false,near:d<8};
    finder.setPointerCapture(gesture.id);
  },{signal});
  finder.addEventListener('pointermove',event=>{
    const g=gesture;
    if(!g||event.pointerId!==g.id||api.locked())return;
    g.moved||=Math.hypot(event.clientX-g.x,event.clientY-g.y)>6;
    if(!g.rotor)return;
    const dx=event.clientX-g.cx,dy=event.clientY-g.cy;
    const a=Math.atan2(dy,dx);
    if(Math.hypot(dx,dy)<8){g.near=true;return;}
    if(!g.near)g.turn+=wrap(a-g.angle);
    g.near=false;g.angle=a;
    const tick=Math.PI/3;
    if(Math.abs(g.turn)>=tick*.81){
      const dir=Math.sign(g.turn);
      if(api.canTurn())api.turn(dir);
      g.turn-=tick*dir;
    }
  },{signal});
  finder.addEventListener('pointerup',event=>{
    const g=gesture;
    if(!g||event.pointerId!==g.id)return;
    gesture=null;
    if(api.locked())return;
    const x=event.clientX-g.x,y=event.clientY-g.y;
    if(g.rotor&&!g.moved&&api.canTurn())api.turn(1);
    if(!g.rotor&&Math.abs(x)>37&&Math.abs(x)>Math.abs(y)*1.1)api.select(x>0?-1:1);
  },{signal});
  for(const event of ['pointercancel','lostpointercapture'])finder.addEventListener(event,e=>{
    if(gesture?.id===e.pointerId)gesture=null;
  },{signal});

  root.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
    if(api.locked())return;
    switch(event.key){
      case 'ArrowLeft':event.preventDefault();api.select(-1);break;
      case 'ArrowRight':event.preventDefault();api.select(1);break;
      case 'ArrowUp':event.preventDefault();if(api.canTurn())api.turn(1);break;
      case 'ArrowDown':event.preventDefault();if(api.canTurn())api.turn(-1);break;
      case 'z':case 'Z':event.preventDefault();if(!event.repeat)api.undo();break;
      case 'l':case 'L':event.preventDefault();if(!event.repeat)api.listen();break;
    }
  },{signal});
  for(const name of ['keyup','click','pointerdown','pointerup'])root.addEventListener(name,e=>e.stopPropagation(),{signal});
}
export function reference(root,api) {
  const panel=root.querySelector('.handbook');
  const close=panel.querySelector('button');
  let returnTo=null;
  function hide(){
    if(panel.hidden)return;
    panel.hidden=true;
    root.querySelector('.frame').inert=false;root.querySelector('.deck').inert=false;
    api.hold(false);returnTo?.focus({preventScroll:true});
  }
  function show(title,text) {
    returnTo=root.getRootNode().activeElement;
    panel.querySelector('h3').textContent=title;
    panel.querySelector('p').textContent=text;
    panel.hidden=false;
    root.querySelector('.frame').inert=true;root.querySelector('.deck').inert=true;
    panel.scrollTop=0;
    api.hold(true);close.focus({preventScroll:true});
  }
  close.onclick=hide;
  panel.addEventListener('click',e=>{if(e.target===panel)hide();});
  return {show,hide,get open(){return !panel.hidden;}};
}
