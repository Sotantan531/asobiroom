/* Shared by the authenticated DEV library and the public catalog. */
(() => {
  const groups = [
    ['遊び方', {solo:'ひとりで遊ぶ',local:'1台で対戦',online:'オンライン対戦',multi:'複数人',coop:'協力プレイ'}],
    ['プレイ時間の目安', {1:'1分以内',3:'3分以内',5:'5分以内',long:'じっくり（5分超）'}],
    ['特徴', {'3d':'本格3D',light:'軽量ゲーム',ranked:'ランキング対応'}],
    ['マイ記録', {unplayed:'未プレイ',cleared:'クリア済み',favorite:'お気に入り'}],
  ];
  function button(title, handler) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = title;
    el.addEventListener('click', handler);
    return el;
  }
  window.createAsobiDiscovery = ({host,deck,search,refresh,filterSearch,reset}) => {
    const c = host.catalog;
    const keys = new Set();
    const panel = document.createElement('section');
    panel.id = 'apConditions';
    panel.hidden = true;
    panel.setAttribute('aria-label','遊び方・時間・記録の絞り込み');
    const trigger = button('絞り込み', () => toggle(panel.hidden));
    trigger.className = 'ap-refine';
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded','false');
    const tools = deck.querySelector('.ap-tools');
    tools.after(panel);
    tools.querySelector('.ap-sort').before(trigger);
    function toggle(open) {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
    }
    for (const [heading, options] of groups) {
      const field = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = heading;
      field.append(legend);
      for (const [key, label] of Object.entries(options)) {
        const chip = button(label, () => {
          if (keys.has(key)) keys.delete(key);
          else {
            if (options.long) Object.keys(options).forEach(k=>keys.delete(k));
            if (key === 'unplayed') keys.delete('cleared');
            if (key === 'cleared') keys.delete('unplayed');
            keys.add(key);
          }
          refresh();
        });
        chip.dataset.condition = key;
        if (key === 'coop' && !host.games.some(g=>c.modes(g).includes(key))) {
          chip.disabled = true;
          chip.textContent += '（該当なし）';
        }
        field.append(chip);
      }
      panel.append(field);
    }
    const footer = document.createElement('div');
    const apply = button('', () => { toggle(false); trigger.focus({preventScroll:true}); });
    footer.append(button('すべて解除', () => {reset();refresh();trigger.focus({preventScroll:true});}),apply);
    panel.append(footer);
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle(false);trigger.focus();}});
    const box = document.createElement('div');
    box.className = 'ap-suggestions';
    box.hidden = true;
    box.id = 'apSuggestions';
    search.setAttribute('aria-controls', box.id);
    search.maxLength = 64;
    search.parentNode.append(box);
    const historyKey = 'asobiroom.search.v1';
    function history() {
      try {
        const a=JSON.parse(localStorage.getItem(historyKey));
        return Array.isArray(a) ? a.filter(q=>typeof q==='string' && q.length<=64).slice(0,6) : [];
      } catch { return []; }
    }
    function remember() {
      const q = search.value.trim();
      if (!q || !host.games.some(g=>host.matches(g,q))) return;
      try { localStorage.setItem(historyKey,JSON.stringify([q,...history().filter(v=>v!==q)].slice(0,6))); } catch {}
    }
    function choose(q,clear=false) {
      if(clear) reset();
      search.value=q;
      filterSearch();
      remember();
      box.hidden=true;
      search.blur();
    }
    function suggest() {
      box.replaceChildren();
      const q=search.value.trim();
      const matches=q ? host.games.filter(g=>host.matches(g,q)) : [];
      const options=q ? (matches.length ? matches : c.corrections(host.games,q)).slice(0,4).map(g=>g.title) : history();
      box.hidden=!options.length;
      if(box.hidden)return;
      const text=document.createElement('strong');
      text.textContent=q ? (matches.length?'検索候補':'もしかして') : '検索履歴';
      box.append(text);
      for (const option of options) box.append(button(option,()=>choose(option)));
      if(!q) box.append(button('履歴を削除',()=>{
        try {localStorage.removeItem(historyKey);}catch{}
        box.hidden=true;
        search.focus();
      }));
    }
    search.addEventListener('focus',suggest);
    search.addEventListener('input',e=>{if(!e.isComposing)suggest();});
    search.addEventListener('compositionend',suggest);
    search.parentNode.addEventListener('focusout', e=>{
      if(!search.parentNode.contains(e.relatedTarget))box.hidden=true;
    });
    box.addEventListener('mousedown',e=>e.preventDefault());
    search.parentNode.addEventListener('keydown',e=>{
      if (e.isComposing) return;
      if (e.key==='Enter' && e.target===search) remember();
      if (box.hidden) return;
      if (e.key==='Escape') {
        e.preventDefault();
        e.stopPropagation();
        search.focus();
        box.hidden=true;
      } else if (['ArrowDown','ArrowUp'].includes(e.key)) {
        e.preventDefault();
        const options=[search,...box.querySelectorAll('button')];
        options[(options.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
      }
    },true);
    return {
      keys, remember,
      clear(){keys.clear();toggle(false);box.hidden=true;},
      update(list,state) {
        for (const b of panel.querySelectorAll('[data-condition]'))
          b.setAttribute('aria-pressed',String(keys.has(b.dataset.condition)));
        trigger.textContent='絞り込み'+(keys.size?' '+keys.size:'');
        trigger.classList.toggle('active',!!keys.size);
        apply.textContent=list.length+'作品を表示';
        if (list.length || !search.value.trim()) return;
        const empty=deck.querySelector('.ap-empty');
        const related=c.corrections(host.games,search.value);
        const games=related.length ? related : host.games.filter(g=>host.matches(g,search.value));
        const recs=games.length ? games : host.games.filter(g=>!g.dev && !c.played(g,state));
        if(!recs.length)return;
        const group=document.createElement('div');
        group.className='ap-related';
        group.textContent=related.length?'もしかして':games.length?'他の条件を解除して表示':'未プレイのおすすめ';
        for(const g of recs.slice(0,3)) group.append(button(g.title,()=>choose(g.title,true)));
        empty.append(group);
      },
    };
  };
})();
