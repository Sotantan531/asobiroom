// One pointer controls a virtual stick. Releasing capture, switching apps
// and opening any modal clear every movement key.
export function controls(park,stick,go,invalidate,allowed){
  const keys=new Set();
  let pointer=null,x=0,y=0,dx=0,dz=0;
  function stop(){
    keys.clear();
    pointer=null;dx=dz=0;
    stick.hidden=true;
    invalidate();
  }
  const match=k=>['arrowdown','arrowleft','arrowup','arrowright','w','a','s','d'].includes(k);
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return;
    if(e.target instanceof HTMLElement&&e.target.closest('select,textarea,input,[contenteditable="true"]'))return;
    const key=e.key.toLowerCase();
    if(!e.repeat&&/^[0-8]$/.test(key)){stop();go(key==='0'?8:Number(key)-1);return;}
    if(!allowed()||!match(key))return;
    e.preventDefault();
    keys.add(key);invalidate();
  });
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  park.addEventListener('pointerdown',e=>{
    if(!allowed()||pointer!==null||e.button!==0||e.target.closest('button'))return;
    pointer=e.pointerId;
    x=e.clientX;y=e.clientY;
    park.setPointerCapture(pointer);
    const r=park.getBoundingClientRect();
    stick.hidden=false;
    stick.style.left=Math.min(r.width-40,Math.max(40,x-r.left))+'px';
    stick.style.top=Math.min(r.height-40,Math.max(40,y-r.top))+'px';
    stick.firstElementChild.style.transform='';
    invalidate();
  });
  park.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    const a=e.clientX-x,b=e.clientY-y;
    const len=Math.max(32,Math.hypot(a,b));
    dx=a/len;dz=b/len;
    stick.firstElementChild.style.transform='translate('+dx*28+'px,'+dz*28+'px)';
    invalidate();
  });
  for(const name of ['lostpointercapture','pointerup','pointercancel'])
    park.addEventListener(name,e=>{if(e.pointerId===pointer)stop();});
  const one=(k,l)=>keys.has(k)||keys.has(l)?1:0;
  return {stop,axis:()=>[dx+one('arrowright','d')-one('arrowleft','a'),dz+one('arrowdown','s')-one('arrowup','w')]};
}
