// Serialized only into authenticated DEV library / game introductions.
// A single decoder for the whole page. Reaching a card never fetches media.
export function previews(manifest,beforePlay){
  const probe=document.createElement('video');
  if(!window.IntersectionObserver||!probe.canPlayType)return;
  const available=['webm','mp4'].filter(type=>probe.canPlayType(type==='webm'?
    'video/webm; codecs="vp9"':'video/mp4; codecs="avc1.64001F"'));
  if(!available.length)return;
  const mouse=matchMedia('(any-pointer: fine) and (any-hover: hover)');
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const net=navigator.connection;
  const economize=()=>net?.saveData||/2g|3g/.test(net?.effectiveType||'');
  const auto=()=>mouse.matches&&!quiet.matches&&!economize();
  const prefix='/dev/refresh/next/reels/';
  let active;
  const visible=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.target===active?.image&&!entry.isIntersecting)stop();
  });
  const removed=new MutationObserver(()=>{
    if(active&&!active.button.isConnected)stop();
  });
  function discard(item){
    clearTimeout(item.timer);
    const video=item.video;
    if(!video)return;
    item.video=null;
    video.onplaying=video.onended=video.onerror=null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  }
  function stop(){
    const item=active;
    if(!item)return;
    active=null;
    visible.disconnect();
    removed.disconnect();
    item.image.classList.remove('ap-previewing');
    item.button.setAttribute('aria-pressed','false');
    discard(item);
  }
  function play(item){
    if(active!==item)return;
    const {image,button,hover}=item;
    const box=image.getBoundingClientRect();
    if(document.hidden||!button.isConnected||!box.width||box.bottom<=0||box.top>=innerHeight||hover&&!auto()){
      stop();
      return;
    }
    // A guide can lend the single decoder to its frame-by-frame lesson.
    // Merely passing over a card must not interrupt that lesson.
    beforePlay?.();
    const video=item.video=document.createElement('video');
    video.className='ap-clip';
    video.setAttribute('aria-hidden','true');
    video.muted=video.defaultMuted=video.playsInline=true;
    video.disablePictureInPicture=video.disableRemotePlayback=true;
    video.loop=!quiet.matches;
    function fail(event){
      if(item!==active||video!==item.video)return;
      image.classList.remove('ap-previewing');
      // A browser can report VP9 support yet lack a working decoder on
      // a particular device. Try the other advertised codec just once.
      if(!item.played&&item.urls.length&&navigator.onLine!==false&&
        event?.name!=='NotAllowedError'&&!economize()){
        discard(item);
        play(item);
        return;
      }
      stop();
      if(hover)return;
      const message=document.createElement('span');
      message.className='ap-preview-error';
      message.setAttribute('role','status');
      message.textContent=navigator.onLine===false?'オフラインです':'動画を再生できません';
      image.append(message);
      setTimeout(()=>message.remove(),2400);
    }
    image.querySelector('.ap-preview-error')?.remove();
    button.setAttribute('aria-pressed','true');
    item.timer=setTimeout(fail,10000);
    video.onplaying=()=>{
      if(item!==active||video!==item.video)return;
      clearTimeout(item.timer);
      item.played=true;
      image.classList.add('ap-previewing');
    };
    video.onended=()=>{if(active===item&&item.video===video)stop();};
    video.onerror=fail;
    image.append(video);
    video.src=item.urls.shift();
    try{video.play()?.catch(fail);}catch(error){fail(error);}
  }
  document.addEventListener('close',e=>{if(active&&e.target.contains?.(active.image))stop();},true);
  const leave=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',leave);
  window.addEventListener('pagehide',stop);
  window.addEventListener('blur',stop);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
  document.addEventListener('pointerdown',e=>{if(active&&!active.button.contains(e.target))stop();},true);
  quiet.addEventListener?.('change',stop);
  net?.addEventListener?.('change',()=>{if(active?.hover&&!auto())stop();});
  window.asobiPreview=(image,game)=>{
    if(!image||!Object.hasOwn(manifest,game.id)||image.querySelector('.ap-preview'))return;
    const button=document.createElement('button');
    button.type='button';
    button.className='ap-preview';
    button.title='無音のプレイ動画（DEV版）';
    button.setAttribute('aria-label',game.title+'の動画プレビュー');
    button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4a2 2 0 0 1 3-1.7l13 8a2 2 0 0 1 0 3.4l-13 8A2 2 0 0 1 5 20Z"/><path d="M5 5h14v14H5z"/></svg>';
    if(image.classList.contains('ap-detail-art')){
      const hint=document.createElement('span');
      hint.textContent='プレイ動画';
      button.append(hint);
    }
    image.append(button);
    function start(hover){
      stop();
      const urls=available.map(type=>prefix+game.id+'.'+manifest[game.id][type==='webm'?0:1]+'.'+type);
      const item=active={image,button,hover,urls};
      visible.observe(image);
      removed.observe(document.body,{childList:true,subtree:true});
      if(hover)item.timer=setTimeout(()=>play(item),600);
      else play(item);
    }
    image.addEventListener('pointerenter',e=>{
      if(e.pointerType==='mouse'&&auto()&&!active?.button.matches(':focus-visible'))start(true);
    });
    image.addEventListener('pointerleave',e=>{
      if(e.pointerType==='mouse'&&active?.image===image&&(active.hover||!button.matches(':focus-visible')))stop();
    });
    button.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      if(active?.image===image&&active.video)stop();
      else start(false);
    });
  };
  return stop;
}
