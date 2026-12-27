/* asobiroom 共通プロフィール。進行状況・固有の名前・自動記録の公開コミュニティ。 */
(() => {
  'use strict';
  const KEY = 'asobiroom-player-v1';
  const QUEUE = 'asobiroom-community-pending-v1';
  const API = window.asobiApi ? window.asobiApi('/api/community') : '/api/community';
  // A stalled connection must not permanently lock identity or community delivery.
  async function boundedFetch(url,options={},ms=8000){const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),ms);try{return await fetch(url,{...options,signal:ctl.signal});}finally{clearTimeout(timer);}}
  const GAMES = Object.freeze({
    'otoshidama-gacha': { name: 'お年玉ガチャ', icon: '🧧', href: '/otoshidama-gacha/' },
    'new-year-jump': { name: '年越しジャンプ 2027', icon: '🎉', href: '/new-year-jump/' },
    'gravity-crash': { name: 'GRAVITY CRASH', icon: '🧱', href: '/gravity-crash/' },
    shogi: { name: '3D将棋', icon: '♟️', href: '/shogi/' },
    reversi: { name: '3Dリバーシ', icon: '⚫', href: '/reversi/' },
    'hanger-toss': { name: 'HANGER TOSS', icon: '👕', href: '/hanger-toss/' },
    'choice-ten': { name: '2択ラッシュ', icon: '🔤', href: '/choice-ten/play.html' },
    kyudo: { name: '弓道 — 一射の間', icon: '🏹', href: '/kyudo.html' },
    'sector-02': { name: '隔離区画02｜呪われた屋敷', icon: '🕯️', href: '/sector-02/' },
    gunman: { name: '早撃ちガンマン', icon: '🤠', href: '/gunman.html' },
    'homerun-impact': { name: 'ホームラン・インパクト', icon: '⚾', href: '/homerun-impact.html' },
    'zero-dive': { name: '深海ゼロダイブ', icon: '🌊', href: '/zero-dive/' },
    darts: { name: 'FLIGHTLINE DARTS', icon: '🎯', href: '/darts/' },
    'dobon-quiz': { name: 'ドボンクイズ', icon: '💣', href: '/dobon-quiz/' },
    'sector-09': { name: '隔離区画01', icon: '👁️', href: '/sector-01/' },
    billiards: { name: 'BILLIARDS CLUB', icon: '🎱', href: '/billiards/' },
    bowling: { name: 'ポケット・ボウリング', icon: '🎳', href: '/bowling/' },
    'crystal-pop': { name: 'クリスタル・ポップ', icon: '💎', href: '/crystal-pop/' }
  });
  const AVATARS = ['🐣', '🐈', '🐳', '🎯', '💣', '🦊', '🤖', '👑', '🐶', '🐰', '🐼', '🐸', '🦋', '🦄', '🐙', '🦈', '🐧', '🦖', '🚀', '🌙', '⭐', '🎮', '👾', '🐲', '🦅', '🦁', '🪐', '🦚', '🔮', '🌌', '🛡️', '🗝️'];
  const LEVELS = [1, 1, 1, 2, 3, 4, 6, 10, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 5, 5, 6, 8, 12, 15, 20, 25, 30, 40, 0, 0];
  const FRAMES = Object.freeze([
    { id: 'classic', name: 'ベーシック' }, { id: 'sunshine', name: 'サンシャイン' },
    { id: 'ocean', name: 'オーシャン' }, { id: 'cherry', name: 'チェリー' },
    { id: 'mint', name: 'ミント' }, { id: 'cosmic', name: 'コスモ' },
    { id: 'neon', name: 'ネオン' }, { id: 'royal', name: 'ロイヤル' },
    { id: 'rainbow', name: 'レインボー' }, { id: 'pixel', name: 'ピクセル' },
    {id:'aurora',name:'オーロラ',level:12,secret:true},{id:'obsidian',name:'黒曜',level:15,secret:true},
    {id:'starlight',name:'星冠',level:20,secret:true},{id:'phoenix',name:'不死鳥',level:25,secret:true},
    {id:'diamond',name:'ダイヤ',level:30,secret:true},{id:'infinity',name:'無限星',level:40,secret:true},
    {id:'admin-gold',name:'運営者・金章',admin:true},{id:'admin-eclipse',name:'運営者・月章',admin:true}
  ]);
  const ADMIN_AVATARS=new Set(['🛡️','🗝️']);
  const guestName=()=>{const chars='abcdefghijklmnopqrstuvwxyz0123456789',b=crypto.getRandomValues(new Uint8Array(4));let t=Array.from(b,x=>chars[x%36]).join('');if(!/[a-z]/.test(t))t='a'+t.slice(1);if(!/\d/.test(t))t=t.slice(0,3)+(b[3]%10);return 'ゲスト'+t;};
  const blank = () => ({ id: crypto.randomUUID(), name: guestName(), avatar: '🐣', frame: 'classic', public: true, role:'player', xp: 0, starts: 0, clears: 0, games: {}, recent: [], claimed: {} });
  const ledger = window.asobiProgress;
  let state, rawSave, writable = true, lostSave = false;
  function normalizeProgress(data) {
    // Records without a player ID cannot be attributed to the current user.
    for(const field of ['xp','starts','clears']) {
      if (!Number.isSafeInteger(data[field]) || data[field]<0) data[field]=0;
    }
    data.games=Object.fromEntries(Object.entries(data.games||{}).filter(([g,n])=>/^[a-z0-9-]{1,32}$/.test(g) && Number.isSafeInteger(n) && n>=0));
    data.claimed=Object.fromEntries(Object.entries(data.claimed||{}).filter(([k,v])=>/^\d{4}-\d\d-\d\d:[a-z]+$/.test(k)&&v===true));
    data.recent=(Array.isArray(data.recent)?data.recent:[]).filter(e=>e&&Object.hasOwn(GAMES,e.game)&&Number.isSafeInteger(e.time)&&e.time>0&&e.time<=8640000000000000-32400000&&['start','clear'].includes(e.action)).slice(-800);
    if (!ledger) return;
    const journey=data.journey=ledger.clean(data.journey);
    // Preserve historical clears, but do not infer which game a total belongs to.
    for (const e of data.recent) if (e.action==='clear') journey.best[e.game+'.clear']=1;
  }
  function recoverableCopy() {
    lostSave=true;
    try {
      if(rawSave && localStorage.getItem(KEY+'-recovery')!==rawSave) {
        if(localStorage.getItem(KEY+'-recovery')) { writable=false; return; }
        localStorage.setItem(KEY+'-recovery',rawSave);
      }
    } catch { writable=false; }
  }
  try {
    rawSave=localStorage.getItem(KEY);
    const saved = JSON.parse(rawSave || 'null');
    if(rawSave && (
      !saved || typeof saved.id!=='string' || !/^[a-f\d-]{36}$/i.test(saved.id) ||
      ['xp','starts','clears'].some(k=>k in saved && (!Number.isSafeInteger(saved[k]) || saved[k]<0)) ||
      ['games','claimed'].some(k=>k in saved && (!saved[k] || typeof saved[k]!=='object' || Array.isArray(saved[k]))) ||
      (saved.recent && !Array.isArray(saved.recent)) || (saved.journey && saved.journey.v!==1)
    )) recoverableCopy();
    state = saved && typeof saved.id === 'string' && /^[a-f\d-]{36}$/i.test(saved.id) ? { ...blank(), ...saved } : blank();
    if (!Array.isArray(state.recent)) state.recent = [];
    if (!state.games || typeof state.games !== 'object') state.games = {};
    if (!state.claimed || typeof state.claimed !== 'object') state.claimed = {};
    if (!AVATARS.includes(state.avatar)) state.avatar = '🐣';
    if (!FRAMES.some(frame => frame.id === state.frame)) state.frame = 'classic';
  } catch { recoverableCopy(); state = blank(); }
  normalizeProgress(state);
  rawSave=null;
  state.public=state.public!==false;state.role='player';if(state.name==='ゲスト')state.name=guestName();
  const SESSION=KEY+'-session';const freshToken=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');let sessionToken;try{sessionToken=localStorage.getItem(SESSION);}catch{}if(!/^[a-f0-9]{64}$/.test(sessionToken||'')){sessionToken=freshToken();try{localStorage.setItem(SESSION,sessionToken);}catch{}}let identityVersion=0;
  let pending = [];
  try {
    const saved = JSON.parse(localStorage.getItem(QUEUE) || '[]');
    if (Array.isArray(saved)) pending = saved.filter(x => x && typeof x.id === 'string').slice(-120);
  } catch { /* storage unavailable */ }
  let flushing = false;
  // Refresh the persisted queue before every mutation; a stale tab must not overwrite another tab’s pending events.
  function readPending(){try{const q=JSON.parse(localStorage.getItem(QUEUE)||'[]');if(Array.isArray(q))return q.filter(e=>e&&typeof e.id==='string'&&e.playerId===state.id).slice(-120);}catch{}return pending.filter(e=>e.playerId===state.id);}
  function changePending(fn){pending=fn(readPending()).slice(-120);try{localStorage.setItem(QUEUE,JSON.stringify(pending));}catch{}return pending;}
  function clearPending(){pending=[];try{localStorage.setItem(QUEUE,'[]');}catch{}}
  function removePending(id){changePending(q=>q.filter(e=>e.id!==id));}
  const PUBLICATION_KEY='asobiroom-community-publish-v1';
  function communityPublishEnabled(){
    try {
      const flag=localStorage.getItem(PUBLICATION_KEY);
      return flag===null ? state.public!==false : flag==='on';
    }catch{return state.public!==false;}
  }
  let publicationOverride=null;
  function publishCommunity(){return publicationOverride??communityPublishEnabled()}
  function setCommunityPublish(enabled){publicationOverride=!!enabled;try{localStorage.setItem(PUBLICATION_KEY,enabled?'on':'off')}catch{}if(!enabled){clearPending();save()}else{save();void flush()}return publishCommunity()}
  addEventListener('storage',event=>{if(event.key===PUBLICATION_KEY){publicationOverride=null;if(!publishCommunity()){clearPending();save()}else{dispatchEvent(new CustomEvent('asobi:player-updated'));void flush()}}});
  if(!publishCommunity())clearPending();

  const day = (timestamp = Date.now()) => new Date(timestamp + 9 * 3600000).toISOString().slice(0, 10);
  const level = () => Math.floor(Math.sqrt(Math.max(0, Number(state.xp) || 0) / 50)) + 1;
  const threshold = n => 50 * (n - 1) ** 2;
  const normalizeName = value => typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  // 公開される表示名には、連絡先・URL・脅迫表現などを登録させない。
  // フロント側だけでなく Worker も同じ条件で検査する。
  const prohibitedName = /(?:https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s()-]?){9,}|死\s*ね|し\s*ね|シ\s*ネ|殺\s*す|こ\s*ろ\s*す|コ\s*ロ\s*ス|自殺\s*しろ|kill\s*yourself|\bkys\b|fuck|nigg)/iu;
  const isPublicNameAllowed = value => {
    const name = normalizeName(value);
    return name.length > 0 && name.length <= 16 && !/[\p{Cc}\p{Cf}<>]/u.test(name) && !prohibitedName.test(name);
  };
  const publicName = value => isPublicNameAllowed(value) ? normalizeName(value) : '非公開ユーザー';
  state.name = publicName(state.name);
  // The first observation of legacy progress has no known unlock time.
  function settle(notify=false, priorLevel=level(), before=[]) {
    if (!ledger || state.loggedOut) return;
    const unlocks=[];
    for (const badge of achievements()) {
      if (!badge.earned || Object.hasOwn(state.journey.earned,badge.id)) continue;
      state.journey.earned[badge.id]=notify?Date.now():0;
      unlocks.push(badge.title);
    }
    if (!notify) return;
    const complete=missions().filter(m=>m.current>=m.target && !m.claimed && !before.includes(m.id));
    const messages=[];
    if (level()>priorLevel) messages.push('LEVEL ' + level() + ' にアップ');
    if (unlocks.length) messages.push('実績解除　'+unlocks[0]+(unlocks.length>1?' ほか'+(unlocks.length-1)+'件':''));
    if (complete.length) messages.push('ミッション達成　'+complete[0].title);
    if(messages.length) ledger.notify?.(messages);
  }
  const completed = () => missions().filter(m=>m.current>=m.target).map(m=>m.id);
  function save() {
    try { if(writable) localStorage.setItem(KEY, JSON.stringify(state)); } catch { lostSave=true; }
    dispatchEvent(new CustomEvent('asobi:player-updated'));
  }
  const snapshot = () => ({ ...state, storageWarning:lostSave, ...(ledger ? {journey:ledger.clean(state.journey)} : {}), games: { ...state.games }, recent: [...state.recent], claimed: { ...state.claimed }, level: level(), nextLevelXp: threshold(level() + 1), currentLevelXp: threshold(level()) });

  function missions(today = day()) {
    const dailyGame = Object.keys(GAMES)[Number(today.replaceAll('-', '')) % Object.keys(GAMES).length];
    const events = state.recent.filter(event => day(event.time) === today && event.action === 'start');
    const defs = [
      { id: 'first', icon: '✨', title: '今日の初プレイ', description: 'ゲームを1回遊ぶ', target: 1, current: events.length, bonus: 15 },
      { id: 'three', icon: '⚡', title: '3回チャレンジ', description: 'どれかのゲームを合計3回遊ぶ', target: 3, current: events.length, bonus: 30 },
      { id: 'pick', game:dailyGame, icon: GAMES[dailyGame].icon, title: '今日のおすすめ', description: GAMES[dailyGame].name + 'を遊ぶ', target: 1, current: events.filter(x => x.game === dailyGame).length, bonus: 25 }
    ];
    if (ledger) defs.push(...ledger.extraMissions(state,today,GAMES));
    return defs.map(x => ({ ...x, current: Math.min(x.current, x.target), claimed: !!state.claimed[(x.period || today) + ':' + x.id] }));
  }
  function claimAll(id) {
    if(state.loggedOut) return 0;
    const today=day(), priorLevel=level(), before=completed();
    let xp=0;
    for(const task of missions(today)) {
      if((id!==undefined && task.id!==id) || task.claimed || task.current<task.target) continue;
      state.claimed[(task.period || today)+':'+task.id]=true;
      xp+=task.bonus;
    }
    if (xp) {
      state.xp+=xp;
      settle(true,priorLevel,before);
      save(); void syncIdentity().catch(()=>{});
    }
    return xp;
  }
  function claim(id) { return typeof id==='string' && claimAll(id)>0; }
  function achievements() {
    const original=legacyAwards();
    return ledger ? ledger.awards({...state,level:level()},original) : original;
  }
  function legacyAwards() {
    const distinct = Object.values(state.games).filter(n => n > 0).length;
    const count = Object.values(state.claimed).filter(Boolean).length;
    return [
      { icon: '🌱', title: 'はじめの一歩', hint: '初めて遊ぶ', earned: state.starts >= 1 },
      { icon: '🎮', title: 'ゲーム探検家', hint: '異なる4作品を遊ぶ', earned: distinct >= 4 },
      { icon: '🔥', title: '常連さん', hint: '合計10回遊ぶ', earned: state.starts >= 10 },
      { icon: '🏆', title: 'クリア名人', hint: '5回クリアする', earned: state.clears >= 5 },
      { icon: '🌟', title: '100回の挑戦', hint: '合計100回遊ぶ', earned: state.starts >= 100 },
      { icon: '📅', title: 'ミッション上手', hint: 'ミッションを10個達成', earned: count >= 10 },
      { icon: '💎', title: 'レベル10', hint: 'レベル10に到達', earned: level() >= 10 }
    ];
  }
  let identityFlight=null, confirmed=null, journeyAccepted=false;
  function confirmedName() {
    return !state.loggedOut && confirmed?.id===state.id && confirmed.name===state.name ? state.name : null;
  }
  function confirm(row) {
    confirmed=isPublicNameAllowed(row.name) ? {id:state.id,name:normalizeName(row.name)} : null;
  }
  const identityAPI=window.asobiApi?window.asobiApi('/api/player'):'/api/player';
  const credentials=()=>({playerId:state.id,sessionToken});
  const progress=()=>({xp:state.xp,starts:state.starts,clears:state.clears,games:state.games,claimed:state.claimed,recent:state.recent,journey:state.journey});
  function revokeSession(){identityVersion++;state.loggedOut=true;state.public=false;state.role='player';clearPending();save();dispatchEvent(new CustomEvent('asobi:session-revoked'));}
  async function syncIdentity(){
    if(state.loggedOut)throw Error('ほかの端末へ引き継がれたためログアウトしました。キーで復元するか、ゲストで始めてください。');
    if(identityFlight)return identityFlight;
    const version=identityVersion;identityFlight=(async()=>{
      const response=await boundedFetch(identityAPI,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials(),action:'sync',name:state.name,avatar:state.avatar,frame:state.frame,progress:progress()}),credentials:'omit',cache:'no-store'});
      if(version!==identityVersion)return snapshot();if(response.status===401){revokeSession();throw Error('ほかの端末へ引き継がれたためログアウトしました。');}if(!response.ok)throw Error('プロフィールに接続できません。接続後に再試行します。');
      const row=await response.json();
      if(version!==identityVersion)return snapshot();
      journeyAccepted=row.progress?.journey?.v===1;
      if(row.progress){
        for(const k of ['xp','starts','clears'])state[k]=Math.max(state[k]||0,row.progress[k]||0);
        for(const [k,v]of Object.entries(row.progress.games||{}))state.games[k]=Math.max(state.games[k]||0,v);
        state.claimed={...row.progress.claimed,...state.claimed};
        if(ledger && journeyAccepted) {
          const remote=ledger.clean(row.progress.journey), local=state.journey;
          for(const [k,n] of Object.entries(remote.best))local.best[k]=Math.max(local.best[k]||0,n);
          local.earned={...remote.earned,...local.earned};
          local.seconds=Math.max(remote.seconds,local.seconds);
          // Equipment and favorites can change during a request. Their
          // authoritative replacement happens on explicit recovery only.
        }
      }
      state.name=publicName(row.name);confirm(row);
      state.role=row.role==='admin'?'admin':'player';
      state.avatar=AVATARS.includes(row.avatar)?row.avatar:'🐣';
      state.frame=FRAMES.some(f=>f.id===row.frame)?row.frame:'classic';
      state.loggedOut=false;settle();save();return snapshot();
    })().finally(()=>identityFlight=null);return identityFlight;
  }
  async function updateName(name){
    if(!isPublicNameAllowed(name))throw Error('16文字以内で、URL・連絡先・不適切な言葉を含まない名前にしてね。');
    await syncIdentity();
    const response=await boundedFetch(identityAPI,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials(),action:'rename',name:normalizeName(name)}),credentials:'omit',cache:'no-store'});
    if(response.status===401){revokeSession();throw Error('ほかの端末へ引き継がれたためログアウトしました。');}if(response.status===409)throw Error('その名前は使われています。別の名前にしてね。');if(!response.ok)throw Error('名前を保存できませんでした。接続を確認してね。');
    const row=await response.json();state.name=publicName(row.name);confirm(row);state.role=row.role==='admin'?'admin':'player';save();return true;
  }
  const canAvatar=emoji=>AVATARS.includes(emoji)&&(ADMIN_AVATARS.has(emoji)?state.role==='admin':level()>=LEVELS[AVATARS.indexOf(emoji)]);
  const canFrame=id=>{const f=FRAMES.find(f=>f.id===id);return !!f&&(f.admin?state.role==='admin':level()>=(f.level||1));};
  async function flush(){
    if(flushing||navigator.onLine===false||state.loggedOut||!publishCommunity())return;pending=readPending();if(!pending.length)return;flushing=true;const version=identityVersion;
    try{
      await syncIdentity();
      while(version===identityVersion&&publishCommunity()&&(pending=readPending()).length){
        const event={...pending[0],...credentials(),name:state.name,avatar:state.avatar+'|'+state.frame};
        const response=await boundedFetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),credentials:'omit',cache:'no-store',keepalive:true});
        if(version!==identityVersion)break;if(response.status===401){revokeSession();break;}if(!response.ok){if([400,409,422].includes(response.status)){removePending(event.id);continue;}break;}
        removePending(event.id);dispatchEvent(new CustomEvent('asobi:community-sent'));
      }
    }catch{/* Retry on the next connection or play. */}finally{flushing=false;}
  }

  // First-party anonymous analytics, independent from public profile / ranking.
  // Only production; no names, account identifiers, tokens, or IP collection.
  const analytics = (() => {
    const B='asobiroom-analytics-browser',Q='asobiroom-analytics-queue',O='asobiroom-analytics-optout';
    const production=['asobiroom.net','www.asobiroom.net'].includes(location.hostname);
    const endpoint=window.asobiApi?window.asobiApi('/api/analytics-event'):'';
    let busy=false;
    const enabled=()=>{try{return production&&!!endpoint&&navigator.doNotTrack!=='1'&&navigator.globalPrivacyControl!==true&&localStorage.getItem(O)!=='1';}catch{return false;}};
    const read=()=>{try{const a=JSON.parse(localStorage.getItem(Q)||'[]');return Array.isArray(a)?a.filter(x=>x&&Number.isSafeInteger(x.created)&&x.created>Date.now()-7*86400000).slice(-150):[];}catch{return [];}};
    const write=a=>localStorage.setItem(Q,JSON.stringify(a.slice(-150)));
    async function send(){if(busy||!enabled()||!navigator.onLine)return;busy=true;try{for(let i=0;i<150&&enabled();i++){const e=read()[0];if(!e)break;const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(e),keepalive:true,credentials:'omit',cache:'no-store'});if(!r.ok&&r.status!==400)break;write(read().filter(x=>x.id!==e.id));}}catch{}finally{busy=false;}}
    function event(kind,game=''){if(!enabled())return false;try{let browserId=localStorage.getItem(B);if(!/^[0-9a-f-]{36}$/i.test(browserId||'')){browserId=crypto.randomUUID();localStorage.setItem(B,browserId);}write([...read(),{id:crypto.randomUUID(),browserId,kind,game,created:Date.now()}]);void send();return true;}catch{return false;}}
    function visit(){if(!enabled())return;try{const date=new Date(Date.now()+32400000).toISOString().slice(0,10);if(sessionStorage.getItem('asobiroom-analytics-visit')===date)return;if(event('visit'))sessionStorage.setItem('asobiroom-analytics-visit',date);}catch{}}
    addEventListener('online',send);addEventListener('focus',()=>{visit();void send();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){visit();void send();}});
    setInterval(()=>{if(!document.hidden){visit();void send();}},30000);
    return {visit,play:g=>{visit();event('play',g);}};
  })();


  // Live presence is transient, anonymous, and never queued or replayed.
  const presence = (() => {
    const production=['asobiroom.net','www.asobiroom.net'].includes(location.hostname);
    const endpoint=window.asobiApi?window.asobiApi('/api/presence'):'';
    const B='asobiroom-analytics-browser',O='asobiroom-analytics-optout';
    const path=location.pathname;
    const game=Object.keys(GAMES).find(g=>{const h=GAMES[g].href;return h&&(h.endsWith('/')?(path===h.slice(0,-1)||path.startsWith(h)):path===h);})||'';
    const enabled=()=>{try{return production&&!!endpoint&&navigator.doNotTrack!=='1'&&navigator.globalPrivacyControl!==true&&localStorage.getItem(O)!=='1';}catch{return false;}};
    let started=false,lastInput=0,busy=false,again=false;
    const activity=()=>{if(started)lastInput=Date.now();};
    addEventListener('pointerdown',activity,{passive:true});addEventListener('pointermove',activity,{passive:true});addEventListener('keydown',activity,{passive:true});addEventListener('touchmove',activity,{passive:true});
    async function beat(){
      if(!enabled()||document.hidden||!navigator.onLine)return;
      if(busy){again=true;return;}busy=true;
      try{
        let browserId=localStorage.getItem(B);
        if(!/^[0-9a-f-]{36}$/i.test(browserId||'')){browserId=crypto.randomUUID();localStorage.setItem(B,browserId);}
        await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({browserId,game,playing:!!game&&started&&Date.now()-lastInput<120000}),credentials:'omit',cache:'no-store',keepalive:true});
      }catch{}finally{busy=false;if(again){again=false;void beat();}}
    }
    function mark(g,action){if(!game||g!==game)return;if(action==='start'){started=true;lastInput=Date.now();}else if(action==='clear')started=false;void beat();}
    addEventListener('online',beat);addEventListener('focus',beat);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void beat();});
    setInterval(()=>{if(!document.hidden)void beat();},30000);
    void beat();
    return {mark};
  })();

  // Anonymous operational measurements. No raw URLs, error messages, or user inputs.
  const devTelemetry = (() => {
    const prod=['asobiroom.net','www.asobiroom.net'].includes(location.hostname),endpoint=window.asobiApi?.('/api/dev-telemetry');
    const enabled=()=>{try{return prod&&!!endpoint&&navigator.doNotTrack!=='1'&&navigator.globalPrivacyControl!==true&&localStorage.getItem('asobiroom-analytics-optout')!=='1';}catch{return false;}};
    const game=Object.keys(GAMES).find(g=>{const h=GAMES[g].href,p=location.pathname;return h&&(h.endsWith('/')?(p===h.slice(0,-1)||p.startsWith(h)):p===h);})||'';
    const device=/iPad|Tablet/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'tablet':/Mobi|Android/i.test(navigator.userAgent)?'mobile':'desktop';
    let source='direct';try{if(document.referrer){const host=new URL(document.referrer).hostname;source=['asobiroom.net','www.asobiroom.net'].includes(host)?'internal':/(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.[a-z.]+|duckduckgo\.com)$/.test(host)?'search':/(^|\.)(instagram\.com|facebook\.com|x\.com|twitter\.com|t\.co|youtube\.com|tiktok\.com|line\.me)$/.test(host)?'social':'other';}}catch{source='other';}
    const originalFetch=window.fetch.bind(window);
    function emit(kind,g=game,value=0,detail=''){
      if(!enabled())return;try{let browserId=localStorage.getItem('asobiroom-analytics-browser');if(!/^[0-9a-f-]{36}$/i.test(browserId||'')){browserId=crypto.randomUUID();localStorage.setItem('asobiroom-analytics-browser',browserId);}
      let sessionId=sessionStorage.getItem('asobiroom-dev-session');const seen=Number(sessionStorage.getItem('asobiroom-dev-session-seen')||0);if(!/^[0-9a-f-]{36}$/i.test(sessionId||'')||Date.now()-seen>1800000){sessionId=crypto.randomUUID();sessionStorage.setItem('asobiroom-dev-session',sessionId);}sessionStorage.setItem('asobiroom-dev-session-seen',String(Date.now()));
      void originalFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),browserId,sessionId,kind,game:g,device,source,value,detail}),credentials:'omit',keepalive:true,cache:'no-store'}).catch(()=>{});}catch{}
    }
    let visible=0,visibleStart=document.hidden?0:performance.now(),play=null,errors=0;
    function elapsed(){return visible+(visibleStart?performance.now()-visibleStart:0);}
    function endPlay(){if(play){const value=Math.round((elapsed()-play.at)/1000);if(value>0)emit('play_duration',play.game,value);play=null;}}
    function mark(g,a){if(a==='start'){endPlay();play={game:g,at:elapsed()};emit('start',g);}else if(a==='clear'){emit('clear',g);if(play?.game===g)endPlay();}}
    function error(type){if(errors>=8||!enabled())return;errors++;emit('error',game,0,type);}
    if(prod){
      emit('page');
      addEventListener('error',ev=>error(ev.target===window?'script':'resource'),true);
      addEventListener('unhandledrejection',()=>error('promise'));
      document.addEventListener('visibilitychange',()=>{if(document.hidden){if(visibleStart){visible+=performance.now()-visibleStart;visibleStart=0;}}else if(!visibleStart)visibleStart=performance.now();});
      addEventListener('pagehide',()=>{endPlay();const s=Math.round(elapsed()/1000);if(s>0)emit('duration',game,s);visible=0;visibleStart=0;});
      addEventListener('pageshow',e=>{if(e.persisted){visible=0;visibleStart=document.hidden?0:performance.now();emit('page');}});
    }
    return {mark};
  })();
  // Count visible time only between a real game start and its outcome, navigation
  // or next round. No interval or separate request is needed for the timer.
  let active=null, held=false;
  function checkpoint(stop=false) {
    if (!active) return;
    if (active.id!==state.id || state.loggedOut) { active=null; return; }
    const now=performance.now();
    if (active.since!==null) {
      active.ms+=Math.max(0,now-active.since);
      const seconds=Math.floor(active.ms/1000);
      if (seconds) {
        state.journey.seconds+=seconds;
        active.ms-=seconds*1000;
      }
    }
    if (stop) active=null;
    else active.since=(held || document.hidden)?null:now;
  }
  document.addEventListener('visibilitychange',()=>{if(active){checkpoint();if(document.hidden)save();}});
  document.addEventListener('asobi:pause',()=>{held=true;checkpoint();});
  document.addEventListener('asobi:resume',()=>{held=false;checkpoint();});
  addEventListener('pagehide',()=>{if(active){checkpoint(true);save();}});
  function result(game, facts) {
    if (!ledger || state.loggedOut || !Object.hasOwn(GAMES,game) || !facts || typeof facts!=='object') return;
    const before=completed();
    ledger.note(state.journey,game,facts,day());
    if(active?.game===game && !['darts','otoshidama-gacha'].includes(game)) checkpoint(true);
    settle(true,level(),before); save();
  }
  function chooseReward(id, favorite=false) {
    if(!ledger || state.loggedOut) return false;
    const reward=ledger.items.find(x=>x.id===id);
    if(!reward || (!favorite && !Object.hasOwn(state.journey.earned,reward.award))) return false;
    const map=favorite?state.journey.favorites:state.journey.outfit;
    const key=favorite?id:reward.slot;
    if(map[key]) {
      if(favorite || map[key]===id) delete map[key];
      else map[key]=id;
    } else map[key]=favorite?true:id;
    save(); return true;
  }
  function record(game, action = 'start', localOnly = false) {
    if (!Object.hasOwn(GAMES,game) || !['start','clear'].includes(action)) return;
    const before=completed(),priorLevel=level();
    if (!localOnly && GAMES[game]) devTelemetry.mark(game,action);
    if (!localOnly && GAMES[game]) presence.mark(game,action);
    if (!localOnly && action==='start' && GAMES[game]) {
      analytics.play(game);
      dispatchEvent(new CustomEvent('asobi:play-start'));
    }
    if(state.loggedOut)return;
    if (!GAMES[game] || !['start', 'clear'].includes(action)) return;
    const time = Date.now();
    // Rapid retries remain visible in play history but cannot farm level XP.
    const rapid=state.recent.some(e=>e.game===game && e.action===action && time>=e.time && time-e.time<3000);
    if(ledger) {
      checkpoint(true);
      if(action==='start') active={game,id:state.id,ms:0,since:(document.hidden||held)?null:performance.now()};
      else ledger.note(state.journey,game,{clear:1},day(time));
    }
    state.recent.push({ game, action, time });
    // Older events are needed only for daily missions; permanent totals are separate.
    state.recent = state.recent.filter(x => time - x.time < 8 * 86400000).slice(-800);
    if (action === 'start') {
      state.starts++;
      try { const key='asobiroom.catalog.recent.v1', rec=JSON.parse(localStorage.getItem(key)||'{}')||{};rec[game==='sector-09'?'sector-01':game]=time;localStorage.setItem(key,JSON.stringify(rec)); } catch {}
      state.games[game] = (state.games[game] || 0) + 1;
      if(!rapid) state.xp += 10;
    } else { state.clears++; if(!rapid) state.xp += 25; }
    settle(true,priorLevel,before);
    if (!localOnly && publishCommunity()) {
      // Store avatar and frame in one validated string for the existing D1 schema.
      changePending(q=>[...q,{ id: crypto.randomUUID(), playerId: state.id, name: publicName(state.name), avatar: state.avatar + '|' + state.frame, game, action }]);
    }
    save();
    void flush();
  }
  function update(values){if(state.loggedOut)return false;
    if('name'in values){void updateName(values.name).catch(()=>{});return false;}
    const apply=()=>{if('avatar'in values&&canAvatar(values.avatar))state.avatar=values.avatar;if('frame'in values&&canFrame(values.frame))state.frame=values.frame;save();};
    apply();void(async()=>{try{if(identityFlight)await identityFlight;apply();await syncIdentity();dispatchEvent(new CustomEvent('asobi:appearance-saved'));}catch{}})();return true;
  }
  async function createBackup(){await syncIdentity();const response=await boundedFetch(identityAPI,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials(),action:'backup',progress:progress()})});if(response.status===401){revokeSession();throw Error('ログアウトしています。');}if(!response.ok)throw Error('キーを発行できませんでした。');return {...await response.json(),journeyAccepted};}
  async function restoreBackup(key){const token=freshToken(),response=await boundedFetch(identityAPI,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'restore',key:String(key).trim().toUpperCase(),sessionToken:token})});if(!response.ok)throw Error('キーが正しくないか、使用済みです。');const row=await response.json();identityVersion++;identityFlight=null;state={...blank(),...row.progress,id:row.id,name:row.name,avatar:row.avatar,frame:row.frame,role:row.role,public:true,loggedOut:false};normalizeProgress(state);confirm(row);settle();sessionToken=token;clearPending();try{localStorage.setItem(SESSION,token);}catch{}save();dispatchEvent(new CustomEvent('asobi:session-restored'));return snapshot();}
  function startGuest(){identityVersion++;identityFlight=null;state=blank();normalizeProgress(state);sessionToken=freshToken();clearPending();try{localStorage.setItem(SESSION,sessionToken);}catch{}save();dispatchEvent(new CustomEvent('asobi:session-restored'));void syncIdentity().catch(()=>{});return snapshot();}
  async function community(period = 'week', options = {}) {
    const url = API + '?period=' + encodeURIComponent(period) + (options?.feedOnly ? '&view=feed' : '');
    const response = await boundedFetch(url, { credentials: 'omit', cache: 'no-store' });
    if (!response.ok) throw Error('community API failed');
    return response.json();
  }
  window.asobiPlayer = { GAMES, AVATARS, LEVELS, FRAMES, get: snapshot, level, missions, claim, claimAll, achievements, result, chooseReward, record, update, community, flush, day, isPublicNameAllowed, publicName, updateName, ready:syncIdentity, confirmedName, canAvatar, canFrame, ADMIN_AVATARS, credentials, createBackup, restoreBackup, startGuest, publishCommunity, setCommunityPublish };
  addEventListener('online',flush);addEventListener('focus',()=>{if(!state.loggedOut)void syncIdentity().then(flush).catch(()=>{});});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!state.loggedOut)void syncIdentity().then(flush).catch(()=>{});});addEventListener('pageshow',()=>{void flush();});addEventListener('storage',e=>{if(e.key===QUEUE&&publishCommunity())void flush();});addEventListener('storage',event=>{if(![KEY,SESSION].includes(event.key))return;try{const saved=JSON.parse(localStorage.getItem(KEY)||'null'),token=localStorage.getItem(SESSION);if(saved?.id!==state.id||token!==sessionToken){location.reload();return;}if(saved){state={...saved,role:state.role};normalizeProgress(state);settle();dispatchEvent(new CustomEvent('asobi:player-updated'));}}catch{}});
  setInterval(()=>{if(!document.hidden&&!state.loggedOut)void syncIdentity().then(flush).catch(()=>{});},30000);
  analytics.visit();
  settle();save();void syncIdentity().then(()=>flush()).catch(()=>{});
  if(pending.length)void flush();
})();




