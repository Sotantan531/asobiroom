export const get=id=>document.getElementById(id);
export {touchGuard,fastTouch} from '../sector-common/gesture.js';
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
