// Fit a temporary reward between the brand and action buttons when there is
// space. On narrow screens prefer a strip away from the active controls.
// Runs while a notification is visible, never within a game's frame loop.
export function placeNotice(toast){
  toast.dataset.loungeNotice='';
  const base=toast.style.cssText;
  let old;
  function restore(){
    if(old){
      if(old.node.style.visibility==='hidden')old.node.style.visibility=old.visibility;
      old=null;
    }
    toast.style.cssText=base;
  }
  function place(){
    restore();
    if(!toast.isConnected||toast.parentNode!==document.body)return;
    const root=document.querySelector('asobi-controls')?.shadowRoot;
    const nav=root?.querySelector('nav'),dock=root?.querySelector('.dock');
    if(!nav||!dock)return;
    const style=toast.style;
    style.transition='none';
    style.top='calc(var(--asobi-bar, 50px) + 5px + env(safe-area-inset-top))';
    const box=nav.getBoundingClientRect(),top=dock.getBoundingClientRect().bottom;
    if(!box.width||!box.height||top<1)return;
    const name=nav.querySelector('.title');
    const first=nav.querySelector('.brand')?.getBoundingClientRect();
    const next=Array.from(nav.children).find(v=>v!==name&&!v.matches('.brand')&&v.offsetWidth);
    const x0=first?.right+6,x1=next?.getBoundingClientRect().left-6;
    const compact=toast.textContent.replace(/[\n\r]+/g,'　');
    style.boxSizing='border-box';
    style.padding='5px 9px';
    style.font='700 12px/1.45 system-ui';
    style.borderRadius='9px';
    if(name?.offsetWidth&&x1-x0>=165&&box.height>=30&&compact.length*12+24<=x1-x0){
      old={visibility:name.style.visibility,node:name};
      name.style.visibility='hidden';
      Object.assign(style,{top:box.top+box.height/2+'px',left:(x0+x1)/2+'px',
        transform:'translate(-50%,-50%)',whiteSpace:'nowrap',maxWidth:(x1-x0)+'px',
        overflow:'hidden',textOverflow:'ellipsis',background:'#102739'});
      return;
    }
    const height=Math.ceil(top)+5;
    style.maxWidth='min(92vw,410px)';
    if(compact.length*12+26<innerWidth*.92)style.whiteSpace='nowrap';
    style.top=height+'px';
    const rect=toast.getBoundingClientRect();
    const score=y=>{
      let risk=0;
      for(const ratio of [.12,.5,.88]){
        const p=document.elementFromPoint(rect.left+rect.width*ratio,y);
        if(p?.closest('a,input,button,textarea,select,[role=button],[contenteditable=true]'))risk+=5;
        if(p?.closest('[aria-live],label,h1,h2,h3,progress,[role=timer]'))risk+=2;
        if(p?.childElementCount===0&&p?.textContent?.trim())risk++;
      }
      return risk;
    };
    const bottom=innerHeight-10-rect.height/2;
    if(bottom>height+rect.height&&score(bottom)<score(height+rect.height/2)){
      style.top='auto';
      style.bottom='calc(10px + env(safe-area-inset-bottom))';
    }
  }
  const nav=document.querySelector('asobi-controls')?.shadowRoot?.querySelector('nav');
  const observer=nav&&typeof ResizeObserver!=='undefined'?new ResizeObserver(place):null;
  observer?.observe(nav);
  place();
  window.addEventListener('resize',place);
  return ()=>{
    window.removeEventListener('resize',place);
    observer?.disconnect();
    restore();
  };
}
