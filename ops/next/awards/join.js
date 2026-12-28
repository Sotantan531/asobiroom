// Device books are not attributed to an account. A user must choose which
// records to claim, even when the completion is recent on this browser.
export function joinBooks(player,main,render){
  const box=main.querySelector('.journey-join');
  const open=box.querySelector('.find');
  const status=box.querySelector('[role=status]');
  const list=box.querySelector('ul');
  const take=box.querySelector('.take');
  const cancel=box.querySelector('.cancel');
  let owner=null;
  function clear(message=''){
    owner=null;
    list.replaceChildren();
    open.hidden=false;
    list.hidden=take.hidden=cancel.hidden=true;
    status.textContent=message;
  }
  const checked=()=>Array.from(list.querySelectorAll(':checked'),el=>el.value);
  const count=()=>{
    const n=checked().length;
    take.textContent=n?'選んだ'+n+'作品を取り込む':'作品を選んでください';
    take.disabled=!n;
  };
  list.onchange=count;
  open.onclick=()=>{
    clear();
    const current=player.get();
    const games=player.festival?.existing();
    if(!games||current.loggedOut||current.storageWarning)return clear('記録を安全に読み込めません。保存設定とログイン状態をご確認ください。');
    if(!games.length)return clear('新しく取り込める記録はありません。');
    owner=current.id;
    for(const game of games){
      const row=document.createElement('li');
      const name=document.createElement('label');
      const pick=document.createElement('input');
      pick.type='checkbox';pick.value=game;
      name.append(pick, document.createTextNode(' '+player.GAMES[game].name));
      row.append(name);list.append(row);
    }
    status.textContent='「'+current.name+'」の記録を選んでください。ほかの人の記録は選ばないでください。';
    open.hidden=true;
    list.hidden=cancel.hidden=take.hidden=false;
    count();list.querySelector('input').focus();
  };
  cancel.onclick=()=>{clear();open.focus();};
  take.onclick=async()=>{
    const ids=checked();
    if(!ids.length||!owner)return;
    take.disabled=true;
    const commit=()=>player.festival.existing(true,ids,owner);
    try{
      const result=navigator.locks?.request?
        await navigator.locks.request('asobiroom:dev:progress',commit):commit();
      if(!result||player.get().storageWarning)return clear('記録に変更がありました。再確認してください。');
      clear(result.length?result.length+'作品の記録を反映しました。':'すでに取り込み済みです。');
      render();
    }catch{clear('記録を確認できませんでした。再度お試しください。');}
    finally{open.focus();}
  };
  addEventListener('asobi:player-updated',()=>{
    const me=player.get();
    if(owner&&(me.id!==owner||me.loggedOut))clear('プロフィールが変更されました。');
  });
}
