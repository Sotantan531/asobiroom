export const get=id=>document.getElementById(id);
// Mobile browsers can suppress a click while another finger is steering
// or just after a two-finger look. Keep keyboard activation independent.
export function touchGuard(signal) {
  let released;
  document.addEventListener('pointerdown',()=>{released=null;},{capture:true,signal});
  document.addEventListener('click',event=>{
    // Compatibility clicks may be retargeted at the modal's return
    // control, so check the touch at document capture, not at the button.
    if(!released||!event.detail||event.timeStamp-released.timeStamp>650||
       Math.hypot(event.clientX-released.clientX,event.clientY-released.clientY)>4)return;
    released=null;
    event.preventDefault();event.stopImmediatePropagation();
  },{capture:true,signal});
  return event=>{released=event;};
}
export function fastTouch(button,signal,protect) {
  const held=new Set();
  button.addEventListener('pointerdown',event=>{
    if(button.disabled||event.pointerType!=='touch'||event.button!==0)return;
    event.preventDefault();
    held.add(event.pointerId);
    button.setPointerCapture(event.pointerId);
  },{signal});
  // Wait for release, otherwise the same finger can tap the return
  // button in an inspector opened exactly under the previous action.
  button.addEventListener('pointerup',event=>{
    if(!held.delete(event.pointerId)||button.disabled)return;
    event.preventDefault();
    protect(event);
    button.click();
  },{signal});
  for(const type of ['pointercancel','lostpointercapture'])
    button.addEventListener(type,event=>held.delete(event.pointerId),{signal});
}
export function text(node,value) {
  if(node.textContent!==value)node.textContent=value;
  return node;
}
export function element(root,tag,value='',className=''){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(value)node.textContent=value;
  root.append(node);return node;
}
export function action(root,label,doit,className=''){
  const b=element(root,'button',label,className);
  b.type='button';b.onclick=doit;return b;
}
export function canvas(root,w,h,alt,className){
  const view=element(root,'canvas','',className);
  view.width=w;view.height=h;view.setAttribute('role','img');
  view.setAttribute('aria-label',alt);
  return view;
}
export function choose(group,value) {
  for(const b of group.children)b.setAttribute('aria-pressed',String(Number(b.dataset.choice)===value));
}
export function choices(root,options,initial,apply,label,className='',base=0){
  const group=element(root,'div','','xi-row '+className);
  group.setAttribute('role','group');group.setAttribute('aria-label',label);
  options.forEach((label,i)=>{
    const n=i+base;
    const b=action(group,label,()=>{choose(group,n);apply(n);});
    b.dataset.choice=String(n);
  });
  choose(group,initial);
  return group;
}
export function heading(root,tag,title) {
  const box=element(root,'header','','xi-head');
  element(box,'small',tag);
  element(box,'h2',title).id='xi-heading';
}
export function ui() {
  const panel=get('xi-desk'),view=panel.firstElementChild;
  let cleanup=null,back=null;
  function hide(){
    if(panel.open)panel.close();
    cleanup?.();cleanup=back=null;
    view.replaceChildren();
  }
  function show(type,cancel) {
    cleanup?.();cleanup=null;
    back=cancel;
    view.replaceChildren();
    panel.dataset.screen=type;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
    return view;
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();back?.();});
  return {show,hide,get current(){return panel.open?panel.dataset.screen:null;},
    dispose(fn){cleanup=fn;},panel,view};
}
