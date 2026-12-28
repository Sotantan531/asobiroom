import {invitation,inviteKey,matchup,saveMatch} from './history.js';
// Executed only on the authenticated GP page. No traffic for rooms that
// were not opened with an invitation and explicit two-sided consent.
if(/^\/dev\/platform\/grand-prix\/(?:index\.html)?$/.test(location.pathname)){
  let active,loading,queue=Promise.resolve(),known,stamp;
  function marker(){
    try{
      const data=JSON.parse(localStorage.getItem(invitation)||'null');
      if(data?.v===1&&data.until>Date.now()&&data.until<=Date.now()+600000)return data.key;
    }catch{}
  }
  function profile(){
    if(window.asobiPlayer?.festival)return Promise.resolve(window.asobiPlayer);
    if(!loading){
      loading=new Promise((yes,no)=>{
        if(window.asobiPlayer)return no();
        const el=document.createElement('script');
        el.onload=()=>yes(window.asobiPlayer);
        el.onerror=()=>{el.remove();no();};
        el.src='/dev/platform/features/dev-player.js';
        document.head.append(el);
      }).catch(()=>{loading=null;return null;});
    }
    return loading;
  }
  async function sync(room,result){
    if(!room||active?.party!==room.party||!room.self||room.slots?.find(s=>s.slot===room.self)?.watch)return;
    if(result&&(!result.complete||result.self!==room.self||result.party!==room.party))return;
    const invite=marker();
    if(!invite&&known?.party!==room.party)return;
    const player=await profile();
    if(!player?.festival||player.get().loggedOut)return;
    const owner=player.get().id;
    if(known?.party!==room.party||known.owner!==owner){
      if(!invite||invite!==await inviteKey(owner,room.code))return;
      known={owner,party:room.party,until:Date.now()+10800000};
    }
    if(active?.party!==room.party||known.until<=Date.now())return;
    const id=player.credentials();
    if(!id.playerId||id.playerId!==owner||!id.sessionToken)return;
    if(!result&&stamp===room.party)return;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
    try{
      const r=await fetch('/dev/platform/social/friends',{
        method:'POST',mode:'same-origin',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},signal:controller.signal,redirect:'error',
        body:JSON.stringify({...id,action:'seats',code:room.code,party:room.party,slot:room.self})
      });
      if(!r.ok)return;
      const data=await r.json();
      if(!Array.isArray(data.people)||data.version!==1||player.get().loggedOut||player.get().id!==owner)return;
      stamp=room.party;
      if(!result)return;
      for(const p of data.people){
        const item=matchup(result,p.slot);
        if(item)await saveMatch(owner,p.ref,item);
      }
    }finally{clearTimeout(timer);}
  }
  function check(result){
    const room=active;
    queue=queue.then(()=>sync(room,result)).catch(()=>{});
  }
  document.addEventListener('asobi-lobby-members',e=>{
    active=e.detail;
    if(!active){known=stamp=null;return;}
    check();
  });
  document.addEventListener('asobi-lobby-result',e=>check(e.detail));
  window.addEventListener('storage',e=>{if(e.key===invitation){stamp=null;check();}});
}
