import {invitation,inviteKey,matchup,saveMatch} from './history.js';
// Executed only on the authenticated GP page. No traffic for rooms that
// were not opened with an invitation and explicit two-sided consent.
if(/^\/dev\/platform\/grand-prix\/(?:index\.html)?$/.test(location.pathname)){
  let active,loading,queue=Promise.resolve(),known,stamp;
  // A long match can outlive its 10-minute invitation. The accepted
  // association is tab-scoped and expires with the server seat. It is
  // not a credential and cannot join or rejoin a room.
  const resume=invitation+'.seat';
  function seat(room){
    try{
      const value=JSON.parse(sessionStorage.getItem(resume)||'null');
      if(value?.v===1&&value.party===room.party&&value.slot===room.self&&
         Number.isSafeInteger(value.until)&&value.until>Date.now()&&value.until<=Date.now()+10800000)
        return value;
    }catch{}
  }
  function remember(value){
    try{
      if(value)sessionStorage.setItem(resume,JSON.stringify(value));
      else sessionStorage.removeItem(resume);
    }catch{}
  }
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
  async function sync(room,results){
    if(!room||active?.party!==room.party||!room.self||room.slots?.find(s=>s.slot===room.self)?.watch)return;
    const invite=marker(),prior=seat(room);
    if(!invite&&!prior&&known?.party!==room.party)return;
    const player=await profile();
    if(!player?.festival||player.get().loggedOut)return;
    const owner=player.get().id;
    if(known?.party!==room.party||known.owner!==owner){
      if(prior?.owner===owner)known=prior;
      else{
        if(!invite||invite!==await inviteKey(owner,room.code))return;
        known={v:1,owner,party:room.party,slot:room.self,until:Date.now()+10800000};
      }
    }
    if(active?.party!==room.party||known.until<=Date.now()||active.self!==room.self||known.slot!==room.self)return;
    const id=player.credentials();
    if(!id.playerId||id.playerId!==owner||!id.sessionToken)return;
    if(!results.length&&stamp===room.party)return;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
    try{
      const r=await fetch('/dev/platform/social/friends',{
        method:'POST',mode:'same-origin',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},signal:controller.signal,redirect:'error',
        body:JSON.stringify({...id,action:'seats',code:room.code,party:room.party,slot:room.self})
      });
      if(!r.ok){
        if(r.status>=500)throw Error('Seat unavailable');
        if([401,403,409].includes(r.status)&&active?.party===room.party){
          remember(null);
          known=stamp=null;
        }
        return;
      }
      const data=await r.json();
      if(!Array.isArray(data.people)||data.version!==1||player.get().loggedOut||player.get().id!==owner)return;
      if(active?.party!==room.party||known?.owner!==owner||known.slot!==room.self)return;
      stamp=room.party;
      remember(known);
      for(const result of results)for(const p of data.people){
        const item=matchup(result,p.slot);
        if(item)await saveMatch(owner,p.ref,item);
      }
    }finally{clearTimeout(timer);}
  }
  // Restoration sends the seat and several recent results synchronously.
  // Check consent once for that group and never poll an idle game.
  let pending;
  function check(result){
    const room=active;
    if(!room||result&&(result.complete!==true||result.self!==room.self||result.party!==room.party))return;
    if(pending?.room!==room){
      const job=pending={room,results:[]};
      queue=queue.then(async()=>{
        if(job===pending)pending=null;
        try{await sync(room,job.results);}
        catch{
          if(active?.party!==room.party)return;
          await new Promise(done=>setTimeout(done,1250));
          await sync(room,job.results);
        }
      }).catch(()=>{});
    }
    if(result&&!pending.results.some(r=>r.id===result.id)&&pending.results.length<30)
      pending.results.push(result);
  }
  // GP tears down the transport on pagehide as well as on "退出".
  // Preserve the short-lived seat on navigation and bfcache suspension.
  let suspending=false;
  window.addEventListener('pagehide',()=>{suspending=true;},{capture:true});
  window.addEventListener('pageshow',()=>{suspending=false;},{capture:true});
  document.addEventListener('asobi-lobby-members',e=>{
    active=e.detail;
    if(!active){known=stamp=null;if(!suspending)remember(null);return;}
    check();
  });
  document.addEventListener('asobi-lobby-result',e=>check(e.detail));
  window.addEventListener('storage',e=>{if(e.key===invitation){stamp=null;check();}});
}
