// Used by the existing library, including its shuffle button and its
// empty-state suggestions. No extra storage writes, feeds or list of links.
export function extend(base,items,info,linked,screens,get) {
  const ids=new Set(items.map(g=>g.id));
  for (const g of linked) {
    if(ids.has(g.id))continue;
    items.push({...g,dev:true,tracked:false,recommended:items.length+1});
    if(!screens[g.id])throw Error('Missing cover '+g.id);
  }
  const norm=s=>String(s??'').normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
    .replace(/[\s・･._—ー｜|〜-]+/g,'');
  const words=s=>String(s??'').normalize('NFKC').toLowerCase()
    .split(/[\s,、×/]+/u).map(norm).filter(Boolean);
  const names='一二三四五六七八九';
  const reading=['ひとり','ふたり','さんにん','よにん','ごにん','ろくにん','ななにん','はちにん','きゅうにん'];
  const text=new Map(),modesByID=new Map(),seats=new Map();
  const range=n=>'2'+(n>2?'〜'+n:'')+'人';
  for (const g of items) {
    const x=info[g.id];
    if (!x)continue;
    if(x.time) {
      g.minutes=x.time;
      g.timeLabel=x.mode+' 約'+x.time+'分';
    }
    if (x.rich || x.board) g.weight=2;
    else if(x.light)g.weight=0;
    else g.weight??=1;
    g.alias=[g.alias,x.alias].filter(Boolean).join(' ');
    const local=x.board?2:x.local||0,online=x.board?6:x.online||0;
    const shared=Math.max(local,x.shared||0),network=Math.max(online,x.network||0);
    const count=Math.max(shared,network,1),together=x.shared||0,relay=x.network||x.relay||0;
    const terms=['solo'];
    if (local) terms.push('local');
    if (online) terms.push('online');
    if (x.coop) terms.push('coop');
    if (count>1) terms.push('multi');
    if (x.ranked||x.board) terms.push('ranked');
    if (g.weight===2) terms.push('3d');
    if (g.weight===0) terms.push('light');
    modesByID.set(g.id,terms);
    seats.set(g.id,{local,online,shared,network,count,board:x.board,together,relay});
    g.party=[
      x.solo?'1人は'+x.solo:'1人',
      local && '1台で対戦 '+range(local), together && '1台で協力 '+range(together),
      online && '通信対戦 '+range(online)+(x.board?'（対局2人・交代制）':''),
      relay && '通信協力 '+range(relay)
    ].filter(Boolean).join('　·　');
    const tags=[
      g.title,g.id,g.genre,x.mode,x.alias,g.party,'ソロ ひとり 一人',
      count>1 && '複数人 みんな 友だち 友達 マルチ',
      count>=5 && '大人数 多人数 グループ',
      shared && '同じ端末 1台 一台 ローカル',
      network && '通信 オンライン ネット 別の端末',
      local && '1台で対戦 ローカル対戦',
      online && '通信対戦 オンライン対戦 ネット対戦',
      x.coop && '協力プレイ 協力プレー 協力ぷれい',
      terms.includes('ranked') && 'ランキング 順位',
      g.weight===0 && '軽量', g.weight===2 && '3D 立体',
      g.dev?'開発中 dev':'修正中 公開中'
    ].filter(Boolean);
    text.set(g.id,tags.map(norm));
  }
  // Recognise the number of players even in compound phrases, without
  // matching the 4 in 四目 or one step in the tutorial.
  function matchesSearch(g,q) {
    if(!seats.has(g.id))return base.matchesSearch(g,q);
    const seat=seats.get(g.id),t=norm(q);
    const local=/(?:[1一]台|同じ端末|ろかる)/.test(t);
    const online=/(?:通信|おんらいん|ねっと)/.test(t);
    const versus=/(?:対戦|たいせん)/.test(t);
    if(local&&online)return false;
    const competition=seat.board&&!/(?:交代|入れ替|部屋)/.test(t)?2:seat.online;
    const cooperative=/(?:協力|きょうりょく)/.test(t);
    const cap=cooperative?(local?seat.together:online?seat.relay:Math.max(seat.together,seat.relay)):local?(versus?seat.local:seat.shared):online?(versus?competition:seat.network):
      versus?Math.max(seat.local,competition):seat.count;
    if(!cap)return false;
    return words(q).every(w=>{
      let number=false,ok=true;
      const term=w.replace(/(\d+|[一二三四五六七八九])(?:人|名)(?:用|で|以上)?|ひとり|ふたり|さんにん|よにん|ごにん|ろくにん|ななにん|はちにん|きゅうにん/g,(found,digit)=>{
        const n=digit?(/^\d+$/.test(digit)?Number(digit):names.indexOf(digit)+1):reading.indexOf(found)+1;
        if((n===1&&(versus||cooperative))||n<1||n>cap)ok=false;
        number=true;
        return '';
      });
      if(!ok)return false;
      if(number){
        const rest=term.replace(/^(?:で|用)?(?:ぷれい|ぷれ|げむ|で遊ぶ|遊ぶ|用|で)?$/,'').replace(/^で|で$/g,'');
        if(!rest||rest==='対戦'||rest==='たいせん')return true;
        w=rest;
      }
      w=w.replace(/(?:[1一]台|同じ端末|ろかる|おんらいん|通信|ねっと)で?/g,m=>m.replace(/で$/,''));
      if (/^(?:通信|おんらいん|ねっと)(?:(?:対戦|たいせん)|協力)?$/.test(w)&&online)return true;
      if (/^(?:[1一]台|同じ端末|ろかる)(?:(?:対戦|たいせん)|協力)?$/.test(w)&&local)return true;
      return text.get(g.id).some(t=>t.includes(w))||base.matchesSearch(g,w);
    });
  }
  const modes=g=>modesByID.get(g.id)||base.modes(g);
  const played=(g,s)=>base.played(g,s)||Boolean(s.recent?.[g.id])||get(g.id).played;
  // Only seats that participate in a round count. A six-person board
  // room still has two competitors. The search term 交代 remains available.
  function capacity(g,keys){
    const seat=seats.get(g.id);
    if(!seat)return 1;
    const caps=[];
    if(keys.has('local'))caps.push(seat.local);
    if(keys.has('online'))caps.push(seat.board?2:seat.online);
    if(keys.has('coop'))caps.push(Math.max(seat.relay,seat.together));
    return caps.length?Math.min(...caps):seat.board?2:seat.count;
  }
  function accepts(g,keys,s){
    for(const key of keys) {
      if(/^seats:[2-8]$/.test(key)){ if(capacity(g,keys)<Number(key.slice(6)))return false; }
      else if(key==='unplayed'){ if(played(g,s))return false; }
      else if(key==='cleared'){ if(!s.clears?.includes(g.id)&&!get(g.id).cleared)return false; }
      else if(['favorite','1','3','5','long'].includes(key)){
        if(!base.accepts(g,new Set([key]),s))return false;
      } else if(!modes(g).includes(key))return false;
    }
    return true;
  }
  return {...base,games:items,modes,played,matchesSearch,accepts,capacity,
    selectGames(list,state) {
      const filtered=state.query?list.filter(g=>matchesSearch(g,state.query)):list;
      return base.selectGames(filtered,{...state,query:''});
    },
    corrections(list,q) {
      const related=base.corrections(list,q);
      const extra=base.corrections(list.map(g=>({...g,title:g.title+' '+(g.alias||'')})),q)
        .map(g=>list.find(r=>r.id===g.id));
      return [...new Set([...related,...extra])];
    }
  };
}
