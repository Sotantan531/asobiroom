// The public picker only loads a clip after a deliberate tap or sustained hover.
// A single active decoder is released on navigation, filtering or scroll.
(() => {
  'use strict';
  const manifest = {
    'yacht': ['18d044bde8f7','fa8b303916be'],
    'otoshidama-gacha': ['ffe1208e1acc','95a811bfa891'],
    'new-year-jump': ['d3e60a72b2e7','abdde553cccc'],
    'gravity-crash': ['d6ba2a1226df','e618a32398dd'],
    'shogi': ['3e0cc269a8c4','748b74b73532'],
    'reversi': ['e1e99ee0b1fa','7fe6b488d87f'],
    'hanger-toss': ['06fabe5d2b5a','22089bc9c685'],
    'choice-ten': ['52c27e7ab290','567c34de724c'],
    'kyudo': ['b298ca8c45b5','9e71105ec1df'],
    'sector-03': ['21e57cd9463e','ebb564ec5b82'],
    'sector-02': ['b2267daa50e4','ce862c35d7e4'],
    'gunman': ['58174ade3def','0b098e3378cc'],
    'homerun-impact': ['207ffd7ab6e2','9fbf2e169586'],
    'zero-dive': ['eab521bc8a61','57ea47f72fc0'],
    'darts': ['f3974652c9f2','c791dd652e70'],
    'dobon-quiz': ['a9a790b5b07a','d78628b94b50'],
    'sector-01': ['545237e64364','1eb2e91fa57f'],
    'billiards': ['b5e3fcde8645','7d5ac9014670'],
    'bowling': ['28d3fff551c4','83989d317bd3'],
    'crystal-pop': ['5e229adbf095','0024b39c0c8e'],
  };
  const hasClip=id=>Object.prototype.hasOwnProperty.call(manifest,id);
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
  const prefix='/assets/home/previews/';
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
    item.button.title='無音のプレイ動画';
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
    const video=item.video=document.createElement('video');
    video.className='ap-clip';
    video.setAttribute('aria-hidden','true');
    video.muted=video.defaultMuted=video.playsInline=true;
    video.disablePictureInPicture=video.disableRemotePlayback=true;
    video.loop=!quiet.matches&&!economize();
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
    button.title='動画を停止';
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
    if(!image||game.dev||!hasClip(game.id)||image.querySelector('.ap-preview'))return;
    const button=document.createElement('button');
    button.type='button';
    button.className='ap-preview';
    button.title='無音のプレイ動画';
    button.setAttribute('aria-label',game.title+'の動画プレビュー');
    button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4a2 2 0 0 1 3-1.7l13 8a2 2 0 0 1 0 3.4l-13 8A2 2 0 0 1 5 20Z"/><path d="M5 5h14v14H5z"/></svg>';
    const hint=document.createElement('span');
    hint.textContent=image.classList.contains('ap-detail-art')?'プレイ動画':'動画';
    button.append(hint);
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
      if(e.pointerType==='mouse'&&auto()&&!active?.button.matches(':focus-visible')&&
        (!document.querySelector('dialog[open]')||image.closest('dialog[open]')))start(true);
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

  // Enhance the static cover links only when the browser can play a clip.
  // Never put a button inside a link or remove a no-script navigation path.
  for (const entry of document.querySelectorAll('.game-entry[id]')) {
    const link=entry.querySelector('a.game-cover');
    if (!link || !hasClip(entry.id)) continue;
    const title=entry.querySelector('h3')?.textContent.trim();
    const box=document.createElement('div');
    box.className='game-cover ap-image';
    entry.classList.add('ap-card');
    entry.dataset.gameId=entry.id;
    link.before(box);
    box.append(link);
    window.asobiPreview(box,{id:entry.id,title});
  }
})();
