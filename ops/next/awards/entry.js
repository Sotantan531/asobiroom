// Keep the normal startup path free of additional requests. Adapters hand
// over only confirmed completions. Revisit a missed result from the lounge.
export function listen(document,win,game){
  const {location}=win;
  if(!location?.pathname?.startsWith('/dev/')||game==='sector-11')return;
  let ready;
  function player(){
    if(win.asobiPlayer?.festival)return Promise.resolve(win.asobiPlayer.festival);
    if(!ready){
      ready=new Promise((resolve,reject)=>{
        if(win.asobiPlayer)return reject(Error('Player version changed'));
        const el=document.createElement('script');
        el.onload=()=>resolve(win.asobiPlayer?.festival);
        el.onerror=()=>{el.remove();reject(Error('Profile offline'));};
        el.src='/dev/platform/features/dev-player.js';
        document.head.append(el);
      }).catch(()=>{ready=null;return null});
    }
    return ready;
  }
  function send(commit){
    const fn=async()=>{
      const p=await player();
      if(!p)return;
      const outcome=commit(p);
      if(outcome)document.dispatchEvent(new CustomEvent('asobi:ledger',{detail:outcome}));
    };
    const tasks=win.navigator?.locks;
    (tasks?.request?tasks.request('asobiroom:dev:progress',fn):fn()).catch(()=>{});
  }
  if(game==='grand-prix'){
    document.addEventListener('asobi-grand-prix',e=>{
      if(!e.detail?.id||e.detail.spectator)return;
      send(p=>p.tournament(e.detail));
    });
    return;
  }
  if(game==='asobi-island'){
    document.addEventListener('asobi:airmail',e=>{
      if(!e.detail?.id)return;
      send(p=>p.post(e.detail));
    });
    return;
  }
  document.addEventListener('asobi-next-result',e=>{
    if(game!==e.detail?.game||!e.detail.item)return;
    const live=win.AsobiNext?.roomActive?.()===true;
    const item={...e.detail.item};
    send(p=>p.accept(game,item,live));
  });
}
