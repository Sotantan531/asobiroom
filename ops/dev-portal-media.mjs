// Authenticated game management. Reuse the library videos and release the
// decoder when the row disappears, the page is hidden or a clip is closed.
function portalVideos(sources) {
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>portalVideos(sources),{once:true});
    return;
  }
  const root=document.querySelector('#builds');
  if(!root||!document.createElement('video').canPlayType('video/webm; codecs="vp9"'))return;
  let active;
  const stop=()=>{
    if(!active)return;
    const {player,button}=active;
    active=null;
    offscreen?.disconnect();
    player.onerror=null;
    player.pause();
    player.removeAttribute('src');
    player.load();
    player.remove();
    button.setAttribute('aria-expanded','false');
    button.textContent='プレイ動画';
  };
  const offscreen='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    if(entries.some(e=>e.target===active?.player&&!e.isIntersecting))stop();
  }):null;
  addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  for(const tile of root.querySelectorAll('.qa a[data-id]')){
    const id=tile.dataset.id;
    if(!Object.hasOwn(sources,id))continue;
    const details=tile.parentNode.querySelector('details');
    const button=document.createElement('button');
    button.type='button';
    button.textContent='プレイ動画';
    button.style.cssText='margin:6px 0;min-height:44px';
    const title=tile.querySelector('b')?.textContent||id;
    button.setAttribute('aria-label',title+'のプレイ動画');
    button.setAttribute('aria-expanded','false');
    button.onclick=()=>{
      const close=active?.button===button;
      stop();
      if(close)return;
      const player=document.createElement('video');
      active={player,button};
      button.textContent='動画を閉じる';
      button.setAttribute('aria-expanded','true');
      player.style.cssText='display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#101828;border-radius:8px';
      player.controls=true;player.muted=true;player.playsInline=true;
      player.loop=!matchMedia('(prefers-reduced-motion: reduce)').matches;
      player.setAttribute('aria-label',title+'のプレイ動画（無音）');
      player.onerror=()=>{
        if(active?.player!==player)return;
        stop();
        button.textContent='読込失敗 · 再試行';
      };
      button.after(player);
      player.src=sources[id];
      player.play().catch(()=>{}); // Leave native controls available.
      player.scrollIntoView({block:'nearest'});
      offscreen?.observe(player);
    };
    details.addEventListener('toggle',()=>{if(!details.open&&active?.button===button)stop();});
    details.querySelector('summary').after(button);
  }
}

export function portalMedia(paths){
  if(Object.entries(paths).some(([id,url])=>!/^[a-z0-9-]+$/.test(id)
    ||!/^\/dev\/platform\/(dev-clips|assets\/home\/previews)\/[a-z0-9-]+\.webm\?v=[0-9a-f]{10}$/.test(url)
    ||!url.includes('/'+id+'.webm?')))throw Error('Review clip paths');
  return '<script>('+portalVideos.toString()+')('+JSON.stringify(paths)+');</script>';
}

// Keep the inline QA code, game registry and login guard intact. The input
// consists exclusively of reviewed build outputs, never user-provided HTML.
export function upgradePortal(worker,cost,media,previous,revision) {
  if(![previous,revision].every(x=>/^[0-9a-f]{40}$/.test(x)))throw Error('Review build');
  if(!cost.startsWith('<details class="dev-cost">')||!media.startsWith('<script>'))throw Error('Review portal inserts');
  const replace=(a,b)=>{
    if(worker.split(a).length!==2)throw Error('Review portal '+a.slice(0,25));
    worker=worker.replace(a,()=>b);
  };
  const start="</p>'+sections.join('')+'<script>('";
  replace(start,"</p>'+"+JSON.stringify(cost+media)+"+sections.join('')+'<script>('");
  const rev=key=>"res.headers.get('X-Preview-Build')!=='"+key+"'";
  replace(rev(previous),rev(revision));
  if(!worker.includes('if(!ok)return page')||worker.indexOf('env.DEV_CLIPS.fetch')<worker.indexOf('if(!ok)return page'))
    throw Error('Review DEV guard');
  return worker;
}
