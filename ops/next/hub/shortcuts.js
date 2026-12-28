// Part of the existing library. The quick choices and the full filter
// panel deliberately use the very same Set and catalog predicates.
export function shortcuts(deck,dialog,discovery,refresh,catalog,links){
  const bar=deck.querySelector('.ap-quick');
  const keys=discovery.keys;
  const group=['local','online','coop'];
  const controls=[...bar.querySelectorAll('[data-quick]')];
  const tools=deck.querySelector('.ap-tools');
  const panel=deck.querySelector('#apConditions');
  const sort=deck.querySelector('.ap-sort');
  const condensed=matchMedia('(max-width:730px), (max-height:500px) and (orientation:landscape)');
  const seats=document.createElement('select');
  seats.setAttribute('aria-label','一緒に遊ぶ人数');
  seats.className='ap-capacity';
  seats.add(new Option('人数を選ぶ',''));
  for(let n=2;n<=8;n++)seats.add(new Option(n+'人で遊ぶ','seats:'+n));
  const seatKey=()=>[...keys].find(k=>k.startsWith('seats:'))||'';
  seats.addEventListener('change',()=>{
    keys.delete(seatKey());
    if(seats.value)keys.add(seats.value);
    refresh();
  });
  const refine=document.createElement('section');
  refine.className='ap-options';
  panel.prepend(refine);
  // Move, don't clone, the same select. Keep it available via 絞り込み
  // on phones, including after a rotation or a readability zoom.
  const place=()=>{
    if(condensed.matches)refine.append(seats,sort);
    else {
      tools.querySelector('.ap-arrange').append(sort);
      bar.append(seats);
    }
  };
  place();
  condensed.addEventListener?.('change',place);
  bar.addEventListener('click',event=>{
    const key=event.target.closest('[data-quick]')?.dataset.quick;
    if(!key)return;
    // A shortcut switches play styles. In the full panel users can
    // explicitly combine modes. Time and genre are independent.
    if(group.includes(key)&&!keys.has(key))group.forEach(k=>keys.delete(k));
    panel.querySelector('[data-condition="'+key+'"]')?.click();
  });
  const partySize='asobiroom.library.dev.seats.v1';
  const preference='asobiroom.library.dev.group.v1';
  function remember(){
    const key=group.find(k=>keys.has(k));
    try {
      if(seatKey())sessionStorage.setItem(partySize,seatKey().slice(6));
      else sessionStorage.removeItem(partySize);
      if(key)sessionStorage.setItem(preference,key);
      else sessionStorage.removeItem(preference);
    }catch {}
  }
  function update(hidden,current,genre){
    bar.hidden=hidden;
    seats.value=seatKey();
    const total=tools.querySelector('.ap-total');
    if(total&&genre==='すべて')total.textContent=current.length;
    if(total)total.hidden=genre!=='すべて';
    for(const button of controls)button.setAttribute('aria-pressed',String(keys.has(button.dataset.quick)));
  }
  function annotate(el,g){
    const target=el.querySelector('.ap-seats');
    const n=catalog.capacity(g,keys);
    const onlyGroup=group.some(k=>keys.has(k))||keys.has('multi')||seatKey();
    const text=n<=1?'1人':!onlyGroup?'1〜'+n+'人':n===2?'2人':'2〜'+n+'人';
    if(target&&target.textContent!==text)target.textContent=text;
  }
  function share(id){
    if(!Object.hasOwn(links,id))return;
    const url='https://asobiroom.net'+links[id];
    const b=document.createElement('button');
    b.type='button';b.className='ap-copy-url';b.textContent='公開版のリンクをコピー';
    const message=document.createElement('span');
    message.setAttribute('role','status');
    message.className='ap-copy-notice';
    const block=document.createElement('div');
    block.className='ap-links ap-share';
    block.append(b,message);
    dialog.querySelector('.ap-meta').after(block);
    b.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(url);
        message.textContent='コピーしました';
      }catch{
        if(!b.isConnected)return;
        message.textContent='長押しや選択でコピーできます';
        const input=document.createElement('input');
        input.type='url';input.readOnly=true;input.value=url;
        input.setAttribute('aria-label','公開版のゲームURL');
        message.append(input);input.focus();input.select();
      }
    });
  }
  function goToGames(){
    if(location.hash!=='#games'||!bar.isConnected)return;
    requestAnimationFrame(()=>{
      if(!bar.isConnected||bar.hidden)return;
      window.scrollTo({top:0,behavior:'instant'});
      bar.focus({preventScroll:true});
    });
  }
  return {remember,update,annotate,share,goToGames};
}

// Only use the original keys. Preserve unknown titles, and never replace a
// damaged value with an empty collection after JSON parsing failed.
export function records(fk,rk){
  function load(key,empty,valid){
    try{
      const raw=localStorage.getItem(key);
      if(raw===null)return empty;
      const value=JSON.parse(raw);
      return valid(value)?value:null;
    }catch{return null;}
  }
  const favorites=()=>load(fk,[],Array.isArray);
  const recent=()=>load(rk,{},v=>v&&typeof v==='object'&&!Array.isArray(v));
  return {favorites,recent};
}
