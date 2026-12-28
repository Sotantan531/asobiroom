// The existing genre controls keep their listeners and tab order. Native
// panning stays available on touch and trackpads, as well as Tab on keys.
export function genreViewport(belt,icon){
  const view=document.createElement('div');
  view.className='ap-genre-view';
  belt.before(view);
  view.append(belt);
  function step(dir){
    const el=document.createElement('button');
    el.type='button';
    el.tabIndex=-1;
    el.setAttribute('aria-label',dir<0?'前のジャンルを表示':'次のジャンルを表示');
    el.className=dir<0?'ap-gen-back':'ap-gen-next';
    el.innerHTML=icon(dir<0?'back':'next');
    el.hidden=true;
    el.addEventListener('click',()=>{
      const width=Math.max(80,belt.clientWidth*.76);
      belt.scrollBy({left:dir*width,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    });
    view.append(el);
    return el;
  }
  const left=step(-1),right=step(1);
  const update=()=>{
    const extra=belt.scrollWidth-belt.clientWidth;
    left.hidden=belt.scrollLeft<2;
    right.hidden=extra-belt.scrollLeft<2;
    view.classList.toggle('ap-gen-tail',!right.hidden);
  };
  belt.addEventListener('scroll',update,{passive:true});
  if('ResizeObserver' in window){
    const watch=new ResizeObserver(update);
    watch.observe(belt);
    for(const child of belt.children)watch.observe(child);
  } else addEventListener('resize',update,{passive:true});
  belt.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    const chips=[...belt.querySelectorAll('[data-lib-genre]:not([hidden])')];
    const i=chips.indexOf(e.target);
    if(i===-1)return;
    e.preventDefault();
    const next=chips[(i+(e.key==='ArrowRight'?1:-1)+chips.length)%chips.length];
    next.focus({preventScroll:true});
    next.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
  });
  update();
}
