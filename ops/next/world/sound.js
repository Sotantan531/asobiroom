// No automatic playback, no network access before the local opt-in. Keep
// music separate from volume preferences in the embedded games.
export function music(box,output,settings){
  let track=null,enabled=false;
  const setStatus=msg=>{output.textContent=msg;};
  const fault=()=>{
    enabled=false;box.checked=false;
    setStatus('音楽を読み込めませんでした。通信が戻ったらもう一度お試しください。');
  };
  function toggle(){
    if(!box.checked){
      enabled=false;
      track?.pause();
      setStatus('');
      return;
    }
    if(!track){
      track=new Audio();
      if(!track.canPlayType('audio/mpeg')){fault();box.disabled=true;return;}
      track.preload='none';
      track.loop=true;
      track.src=new URL('sunroom.mp3',import.meta.url).href;
      track.addEventListener('error',fault);
    }
    enabled=true;
    if(track.error)track.load();
    track.volume=settings.volume/100;
    track.play().then(()=>{if(enabled)setStatus('再生中　ひだまりの散歩道');}).catch(()=>{if(enabled&&!document.hidden)fault();});
  }
  box.addEventListener('change',toggle);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)track?.pause();
    else if(enabled)toggle();
  });
  addEventListener('pagehide',e=>{
    track?.pause();
    if(!e.persisted&&track){
      track.removeEventListener('error',fault);
      track.removeAttribute('src');track.load();track=null;
    }
  });
  return ()=>{if(track)track.volume=settings.volume/100;};
}
