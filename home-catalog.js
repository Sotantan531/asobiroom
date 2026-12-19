/* asobiroom game catalog. Dates are confirmed publication dates, never import dates.
 * Weight and play time are editorial guides, not device benchmark results.
 * Add future games here; their existing .card thumbnail is retained by href.
 */
(function (root) {
  'use strict';
  const GENRES = ['すべて', 'パズル・脳トレ', 'アクション・反射神経', 'スポーツ・体感', 'シミュレーション・その他'];
  const WEIGHTS = ['⚡ 超軽量', '⚙️ 標準', '🔥 3D・リッチ'];
  const SORTS = { popular: '人気順', favorites: 'お気に入り優先', recent: '最近遊んだ順', recommended: 'おすすめ順', newest: '新着順', light: '動作が軽い順', rich: 'リッチ・3D順', quick: 'サクッと遊べる順' };
  const games = [
    { id: 'otoshidama-gacha', title: 'お年玉ガチャ', href: '/otoshidama-gacha/', genre: 'シミュレーション・その他', description: 'ポチ袋を開けるたびに、何が出るかドキドキ！100種類のお年玉を集めて図鑑を完成させよう。', weight: 2, oneHand: true, minutes: 1, timeLabel: '1回から自由に', publishedAt: '2026-12-10T08:38:21.523Z' },
    { id: 'new-year-jump', title: '年越しジャンプ 2027', href: '/new-year-jump/', genre: 'アクション・反射神経', description: '時計が消えたら、自分の感覚が頼り。年が変わる瞬間にジャンプして称号を集めよう！', weight: 2, oneHand: true, minutes: 0.25, timeLabel: '約10〜17秒', publishedAt: '2026-12-10T16:00:00+09:00' },
    { id: 'gravity-crash', title: 'GRAVITY CRASH', href: '/gravity-crash/', genre: 'スポーツ・体感', description: 'どの支柱を沈める？クラッシュくんを倒さないよう、重心を読みながらギリギリの勝負に挑戦！', weight: 2, oneHand: false, minutes: 5, timeLabel: '約3〜10分', publishedAt: '2026-12-08T15:50:00+09:00' },
    { id: 'shogi', title: '3D将棋', href: '/shogi/', genre: 'パズル・脳トレ', description: '木目の3D将棋盤でじっくり一局。駒の動く先が表示されるから、初めてでもCPUに挑戦できる！', weight: 2, oneHand: true, minutes: 20, timeLabel: '約10〜30分', publishedAt: '2026-12-08T01:04:00+09:00' },
    { id: 'reversi', title: '3Dリバーシ', href: '/reversi/', genre: 'パズル・脳トレ', description: '白黒の石をひっくり返す3Dリバーシ。CPU20段階やオンラインで、最後の一手まで駆け引きを楽しもう。', weight: 2, oneHand: true, minutes: 8, timeLabel: '約5〜15分', publishedAt: '2026-12-08T00:00:00+09:00' },
    { id: 'hanger-toss', title: 'HANGER TOSS', href: '/hanger-toss/', genre: 'スポーツ・体感', description: 'ハンガーを投げて、離れたラックに引っ掛けろ！距離や高さの違う全10レベルを攻略しよう。', weight: 2, oneHand: true, minutes: 2, timeLabel: '約1〜5分', publishedAt: '2026-12-07T09:29:00+09:00' },
    { id: 'choice-ten', title: '2択ラッシュ', href: '/choice-ten/play.html', genre: 'パズル・脳トレ', description: '120秒で10問すべて正解できる？23テーマの二択クイズ。迷った問題は後回しにして全問突破！', weight: 0, oneHand: true, minutes: 2, timeLabel: '約120秒', publishedAt: '2026-11-29T00:00:00+09:00' },
    { id: 'kyudo', title: '弓道 — 一射の間', href: '/kyudo.html', genre: 'スポーツ・体感', description: '静かに弓を引き、的の中心へ一射。3つの会場で狙いと離れの感覚を磨く3D弓道。', weight: 2, oneHand: true, minutes: 3, timeLabel: '2射〜100射', publishedAt: '2026-11-18T23:00:00+09:00' },
    { id: 'sector-02', title: '隔離区画 02｜呪われた屋敷', href: '/sector-02/', genre: 'アクション・反射神経', description: '左右の通路から迫る化け物。近づく気配と解錠のタイミングを見極め、呪われた屋敷を脱出せよ。', weight: 2, oneHand: true, minutes: 3, timeLabel: '約2〜5分', publishedAt: '2026-11-18T04:15:00+09:00' },
    { id: 'gunman', title: '早撃ちガンマン', href: '/gunman.html', genre: 'アクション・反射神経', description: '本物の合図まで我慢して、FIRE!の瞬間に早撃ち。フェイントを見破って荒野の名手を目指そう。', weight: 0, oneHand: true, minutes: 2, timeLabel: '約1〜3分', publishedAt: '2026-11-17T17:00:00+09:00' },
    { id: 'homerun-impact', title: 'ホームラン・インパクト', href: '/homerun-impact.html', genre: 'スポーツ・体感', description: '球種とタイミングを見切って、スタンドへかっ飛ばせ！10球のホームラン競争で飛距離を伸ばそう。', weight: 2, oneHand: true, minutes: 3, timeLabel: '約3分', publishedAt: '2026-11-17T15:40:00+09:00' },
    { id: 'zero-dive', title: '深海ゼロダイブ', href: '/zero-dive/', genre: 'パズル・脳トレ', description: '数字につくゼロを見極め、潜水艇で深海へ。大きな数の感覚を試す10問の数字クイズ！', weight: 1, oneHand: true, minutes: 3, timeLabel: '約3〜5分', publishedAt: null },
    { id: 'darts', title: 'FLIGHTLINE DARTS', href: '/darts/', genre: 'スポーツ・体感', description: 'スワイプで狙った得点ゾーンへダーツを投げよう。01・クリケットなど、ルールごとに戦略が変わる！', weight: 1, oneHand: true, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'dobon-quiz', title: 'ドボンクイズ', href: '/dobon-quiz/', genre: 'パズル・脳トレ', description: '11個の選択肢に紛れたハズレはたった1つ。80秒で正解10個を選び、ドボンを回避しよう！', weight: 0, oneHand: true, minutes: 80 / 60, timeLabel: '約80秒', publishedAt: null },
    { id: 'sector-01', title: '隔離区画 01｜石像の庭園', href: '/sector-01/', genre: 'アクション・反射神経', description: '見ている間は動かない石像。振り返る恐怖に耐え、夜の庭園を探索して脱出できるか？', weight: 2, oneHand: false, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'billiards', title: 'BILLIARDS CLUB', href: '/billiards/', genre: 'スポーツ・体感', description: 'キューの狙いと力を決め、球をポケットへ。リアルな3D台で8ボール・9ボールの勝負を楽しもう。', weight: 2, oneHand: false, minutes: 10, timeLabel: '約10〜15分', publishedAt: null },
    { id: 'bowling', title: 'ポケット・ボウリング', href: '/bowling/', genre: 'スポーツ・体感', description: '真っすぐ？それともフック？スワイプでボールを曲げ、10フレームでストライクを連発しよう。', weight: 2, oneHand: false, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'crystal-pop', title: 'クリスタル・ポップ', href: '/crystal-pop/', genre: 'パズル・脳トレ', description: 'カラフルな宝石を3つそろえて消そう。特殊ボムを組み合わせれば、一気に大連鎖！', weight: 1, oneHand: true, minutes: 2, timeLabel: '約2〜5分', publishedAt: '2026-11-17T01:39:00+09:00' }
  ].map((game, recommended) => Object.freeze({ ...game, recommended }));
  function publishedTime(game) {
    const time = Date.parse(game.publishedAt);
    return Number.isFinite(time) ? time : -Infinity;
  }
  function isNew(game, now = Date.now()) {
    const age = now - publishedTime(game);
    return age >= 0 && age < 14 * 86400000;
  }
  const SEARCH_ALIASES = Object.freeze({
    'otoshidama-gacha':'正月 お正月 お年玉 ガチャ ポチ袋 図鑑 コレクション',
    'new-year-jump':'年越し 大晦日 正月 カウントダウン ジャンプ 体内時計 2027',
    'gravity-crash':'グラビティ クラッシュ クラッシュくん バランス 物理 支柱 ブロック 対戦',
    shogi:'将棋 しょうぎ ボードゲーム CPU 対局',
    reversi:'リバーシ オセロ ボードゲーム オンライン 対戦',
    'hanger-toss':'ハンガー 投げ トリックショット ラック',
    'choice-ten':'2択 二択 クイズ 知識', kyudo:'弓道 和弓 的 射法',
    'sector-01':'隔離区画 01 ホラー 石像 脱出 庭園',
    'sector-02':'隔離区画 02 ホラー 洋館 脱出',
    gunman:'早撃ち ガンマン 反射神経', 'homerun-impact':'ホームラン 野球 打撃 バッティング',
    'zero-dive':'深海 潜水 雑学 クイズ', darts:'ダーツ 501 クリケット',
    'dobon-quiz':'ドボン 雑学 クイズ', billiards:'ビリヤード 8ボール 9ボール',
    bowling:'ボウリング ストライク スペア', 'crystal-pop':'クリスタル 宝石 マッチ3 パズル'
  });
  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).trim();
  }
  function matchesSearch(game, query) {
    const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
    const haystack = normalizeSearch([game.title,game.id,game.genre,game.description,SEARCH_ALIASES[game.id]].filter(Boolean).join(' '));
    return words.every(word=>haystack.includes(word));
  }
  function selectGames(items, state) {
    const tags = state.tags instanceof Set ? state.tags : new Set(state.tags || []);
    const filtered = items.filter(game =>
      matchesSearch(game, state.query) &&
      (!state.genre || state.genre === 'すべて' || state.genre === game.genre) &&
      (!tags.has('light') || game.weight === 0) &&
      (!tags.has('oneHand') || game.oneHand) &&
      (!tags.has('rich') || game.weight === 2)
    );
    return filtered.sort((a, b) => {
      let order = 0;
      switch (state.sort) {
        case 'popular': order = (state.counts?.[b.id] ?? 0) - (state.counts?.[a.id] ?? 0); break;
        case 'favorites': order = Number(state.favorites?.has(b.id)) - Number(state.favorites?.has(a.id)); break;
        case 'recent': order = (state.recent?.[b.id] ?? 0) - (state.recent?.[a.id] ?? 0); break;
        case 'newest': order = publishedTime(b) - publishedTime(a); break;
        case 'light': order = a.weight - b.weight; break;
        case 'rich': order = b.weight - a.weight; break;
        case 'quick': order = a.minutes - b.minutes; break;
      }
      return (Number.isNaN(order) ? 0 : order) || a.recommended - b.recommended;
    });
  }
  const api = { games, GENRES, SORTS, WEIGHTS, isNew, selectGames, matchesSearch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  const document = root.document, shelf = document.querySelector('#shelf');
  if (!shelf) return;
  const FAV_KEY='asobiroom.catalog.favorites.v1', REC_KEY='asobiroom.catalog.recent.v1';
  function read(key,fallback){try{return JSON.parse(root.localStorage.getItem(key))??fallback}catch{return fallback}}
  function write(key,value){try{root.localStorage.setItem(key,JSON.stringify(value))}catch{}}
  const savedFav=read(FAV_KEY,[]), savedRecent=read(REC_KEY,{});
  const state={query:'',genre:'すべて',sort:'popular',period:'week',tags:new Set(),counts:{},favorites:new Set(Array.isArray(savedFav)?savedFav:[]),recent:savedRecent&&typeof savedRecent==='object'?savedRecent:{}};
  for(const e of root.asobiPlayer?.get?.().recent||[]){const id=e.game==='sector-09'?'sector-01':e.game;if(e.action==='start')state.recent[id]=Math.max(state.recent[id]||0,e.time||0)}
  write(REC_KEY,state.recent);
  const cards = new Map();
  for (const card of shelf.querySelectorAll(':scope > .card')) {
    const link = card.querySelector('.play');
    if (!link) continue;
    let path;
    try { path = new URL(link.getAttribute('href'), root.location.href).pathname.replace(/\/?$/, '/'); } catch { continue; }
    const game = games.find(game => game.href.replace(/\/$/, '') === path.replace(/\/$/, ''));
    if (!game) continue;
    cards.set(game.id, card);
    card.dataset.game = game.id;
    card.dataset.genre = game.genre;
    card.classList.add('catalog-card');
    const details = card.querySelector('.details');
    if (!details) continue;
    details.querySelector('h3').textContent = game.title;
    details.querySelector('p').textContent = game.description;
    const tags = details.querySelector('.tags');
    tags.replaceChildren();
    const genre = document.createElement('small');
    genre.textContent = game.genre;
    tags.append(genre);
    const meta = document.createElement('div');
    meta.className = 'catalog-card-meta';
    const weight = document.createElement('span'), time = document.createElement('span');
    weight.className = 'catalog-weight';
    weight.dataset.weight = game.weight;
    weight.textContent = WEIGHTS[game.weight];
    time.textContent = '◷ ' + game.timeLabel;
    meta.append(weight, time);
    link.before(meta);
    const fav=document.createElement('button');fav.type='button';fav.className='catalog-favorite';
    function label(){const on=state.favorites.has(game.id);fav.textContent=on?'♥':'♡';fav.setAttribute('aria-pressed',String(on));fav.setAttribute('aria-label',game.title+(on?'をお気に入りから外す':'をお気に入りに追加'))}
    label();fav.onclick=()=>{state.favorites.has(game.id)?state.favorites.delete(game.id):state.favorites.add(game.id);write(FAV_KEY,[...state.favorites]);label();render()};card.append(fav);
    const metric=document.createElement('span');metric.className='catalog-popularity';metric.hidden=true;meta.append(metric);
    const badge = document.createElement('span');
    badge.className = 'catalog-new';
    badge.textContent = 'NEW!';
    badge.hidden = !isNew(game);
    card.append(badge);
  }
  // Unknown or local legacy entries are kept, separately from the managed catalog.
  const legacy = [...shelf.children].filter(card => !card.dataset.game);
  const oldFilters = document.querySelector('.filters');
  const controls = document.createElement('section');
  controls.className = 'catalog-controls';
  controls.setAttribute('aria-label', 'ゲームの絞り込みと並び替え');
  controls.innerHTML = `
    <div class="catalog-search" role="search">
      <label for="catalogSearch">ゲーム検索</label>
      <div class="catalog-search-field"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4" stroke-linecap="round"/></svg><input type="search" id="catalogSearch" placeholder="ゲーム名・ジャンルで検索" autocomplete="off" spellcheck="false" aria-controls="shelf"><button type="button" id="catalogSearchClear" aria-label="検索をクリア" hidden>×</button></div>
    </div>
    <div class="filters catalog-genres" role="group" aria-label="ジャンル"></div>
    <div class="catalog-toolbar">
      <div class="catalog-quick" role="group" aria-label="クイックタグ">
        <button type="button" data-quick="light" aria-pressed="false">⚡ サクサク超軽量のみ</button>
        <button type="button" data-quick="oneHand" aria-pressed="false">📱 スマホ片手OK</button>
        <button type="button" data-quick="rich" aria-pressed="false">🔥 3D・リッチ</button>
      </div>
      <label class="catalog-sort-label">並び替え <select id="catalogSort" aria-label="ゲームの並び替え"></select></label>
      <label class="catalog-sort-label" id="catalogPeriodLabel">集計期間 <select id="catalogPeriod"><option value="day">今日</option><option value="week" selected>週間（7日）</option><option value="month">月間（30日）</option><option value="all">全期間</option></select></label>
    </div><div id="catalogPersonal" class="catalog-personal" aria-label="お気に入り・最近遊んだゲーム"></div>
    <div class="catalog-bottom">
      <p class="catalog-count" id="catalogCount" role="status" aria-live="polite" aria-atomic="true"></p>
      <button type="button" id="catalogReset" disabled>条件をリセット</button>
      <button type="button" id="catalogRandom">🎲 この中からおまかせ</button>
    </div>
    <p class="catalog-note" id="catalogPopularityStatus" role="status"></p><p class="catalog-note">重さ・プレイ時間は目安です。お気に入りは端末に保存します。</p>`;
  if (oldFilters) oldFilters.replaceWith(controls); else shelf.before(controls);
  for (const name of GENRES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', String(name === state.genre));
    button.setAttribute('aria-controls', 'shelf');
    button.addEventListener('click', () => { state.genre = name; render(); });
    controls.querySelector('.catalog-genres').append(button);
  }
  const search = controls.querySelector('#catalogSearch');
  const searchClear = controls.querySelector('#catalogSearchClear');
  const syncSearch = () => { state.query = search.value; render(); };
  search.addEventListener('input', syncSearch);
  // WebKit can emit a separate search event when its native clear action runs.
  search.addEventListener('search', syncSearch);
  searchClear.addEventListener('click', () => { search.value = ''; syncSearch(); search.focus(); });
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape' && search.value) { event.preventDefault(); search.value = ''; syncSearch(); }
  });
  const sort = controls.querySelector('#catalogSort');
  for (const [value, label] of Object.entries(SORTS)) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    sort.append(option);
  }
  sort.value=state.sort;
  const period=controls.querySelector('#catalogPeriod');
  let totalCounts=null,requestId=0,countStatus='人気データを取得中…',loadedPeriod='';
  async function refreshPopularity(){
    const id=++requestId,requested=state.period;countStatus='人気データを取得中…';state.counts={};loadedPeriod='';render();
    const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),8000);
    try{const res=await fetch(root.asobiApi('/api/popularity'),{cache:'no-store',credentials:'omit',signal:ctl.signal});if(!res.ok)throw Error('popularity');const data=await res.json();if(id!==requestId)return;
      const normalize=raw=>{if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const counts=Object.fromEntries(Object.entries(raw).filter(([_,n])=>Number.isSafeInteger(n)&&n>=0));if(!Object.hasOwn(counts,'sector-01')&&Object.hasOwn(counts,'sector-09'))counts['sector-01']=counts['sector-09'];return counts};
      totalCounts=normalize(data.periods?.all?.games);
      const games=normalize(data.periods?.[requested==='day'?'today':requested]?.games);if(!games||typeof games!=='object')throw Error('format');
      state.counts={...games,'sector-01':games['sector-09']??games['sector-01']??0};loadedPeriod=requested;countStatus='プレイ開始回数順（今日：日本時間、週間：直近7日、月間：直近30日）';
    }catch{if(id!==requestId)return;countStatus='人気データを取得できないため、おすすめ順で表示しています。'}finally{clearTimeout(timeout)}render();
  }
  sort.addEventListener('change',()=>{state.sort=sort.value;render();if(state.sort==='popular'&&loadedPeriod!==state.period)void refreshPopularity()});
  period.addEventListener('change',()=>{state.period=period.value;void refreshPopularity()});
  function personalLinks(){const target=controls.querySelector('#catalogPersonal');target.replaceChildren();
    for(const [label,items] of [['お気に入り',games.filter(g=>state.favorites.has(g.id))],['最近遊んだゲーム',games.filter(g=>state.recent[g.id]).sort((a,b)=>state.recent[b.id]-state.recent[a.id]).slice(0,5)]]){if(!items.length)continue;const row=document.createElement('div'),title=document.createElement('strong');title.textContent=label;row.append(title);for(const game of items){const a=document.createElement('a');a.href=game.href;a.textContent=game.title;row.append(a)}target.append(row)}
  }
  for (const button of controls.querySelectorAll('[data-quick]')) {
    button.setAttribute('aria-controls', 'shelf');
    button.addEventListener('click', () => {
      const tag = button.dataset.quick;
      state.tags.has(tag) ? state.tags.delete(tag) : state.tags.add(tag);
      render();
    });
  }
  const empty = document.querySelector('#empty') || document.createElement('p');
  empty.id = 'empty';
  empty.textContent = '条件に合うゲームがありません。検索語やジャンルを変更するか、条件をリセットしてください。';
  if (!empty.isConnected) shelf.after(empty);
  let visible = [];
  function render() {
    visible = selectGames(games.filter(game => cards.has(game.id)), state);
    const ids = new Set(visible.map(game => game.id));
    controls.querySelector('#catalogPeriodLabel').hidden=state.sort!=='popular';controls.querySelector('#catalogPopularityStatus').textContent=state.sort==='popular'?countStatus:'';personalLinks();
    for (const [id, card] of cards) {
      card.hidden = !ids.has(id);
      card.classList.remove('catalog-picked');
      const metric=card.querySelector('.catalog-popularity');if(metric){metric.hidden=state.sort!=='popular'||!loadedPeriod;metric.textContent=(state.counts[id]||0).toLocaleString('ja-JP')+' 回';}
      card.querySelector('.catalog-new').hidden = !isNew(games.find(game => game.id === id));
    }
    for (const game of visible) shelf.append(cards.get(game.id));
    for (const card of legacy) {
      card.hidden = state.genre !== 'すべて' || state.tags.size > 0 || !!state.query.trim();
      shelf.append(card);
    }
    for (const button of controls.querySelectorAll('.catalog-genres button')) button.setAttribute('aria-pressed', String(button.textContent === state.genre));
    for (const button of controls.querySelectorAll('[data-quick]')) button.setAttribute('aria-pressed', String(state.tags.has(button.dataset.quick)));
    controls.querySelector('#catalogCount').textContent = visible.length + ' / ' + cards.size + '作品を表示';
    searchClear.hidden = !state.query;
    controls.querySelector('#catalogReset').disabled = !state.query && state.genre === 'すべて' && !state.tags.size && state.sort === 'popular' && state.period === 'week';
    controls.querySelector('#catalogRandom').disabled = !visible.length;
    empty.hidden = !!visible.length;
    root.dispatchEvent(new CustomEvent('asobi:catalog-updated'));
  }
  const reset = controls.querySelector('#catalogReset');
  reset.addEventListener('click', () => {
    // Commit any ongoing search edit before resetting the DOM and model together.
    search.blur();
    state.query = ''; search.value = '';
    state.genre = 'すべて'; state.sort = 'popular'; state.period = 'week';
    period.value = state.period; state.tags.clear(); sort.value = state.sort;
    render();
    // Refresh only after the reset is visible, not as a prerequisite to clearing.
    void refreshPopularity();
  });
  function pick() {
    if (!visible.length) {
      controls.querySelector('#catalogCount').textContent = '条件に合うゲームがありません。条件をリセットしてね。';
      controls.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return null;
    }
    for (const card of cards.values()) card.classList.remove('catalog-picked');
    const game = visible[Math.floor(Math.random() * visible.length)], card = cards.get(game.id);
    card.classList.add('catalog-picked');
    // Complete the navigation immediately so a subsequent edit/tap cannot
    // race a scrolling animation (particularly when the mobile keyboard opens).
    card.scrollIntoView({ behavior: 'instant', block: 'center' });
    card.querySelector('.play').focus({ preventScroll: true });
    controls.querySelector('#catalogCount').textContent = '🎲 ' + game.title + ' を選びました！';
    return game;
  }
  controls.querySelector('#catalogRandom').addEventListener('click', pick);
  root.asobiCatalog = { ...api, pick, getVisible: () => [...visible], snapshot:()=>({favorites:[...state.favorites],recent:{...state.recent},counts:{...state.counts},totalCounts:totalCounts?{...totalCounts}:null,period:state.period,loaded:!!loadedPeriod,status:countStatus}),toggleFavorite:id=>cards.get(id)?.querySelector('.catalog-favorite')?.click(),setPeriod:p=>{if(!['day','week','month','all'].includes(p)||p===state.period)return;state.period=p;period.value=p;void refreshPopularity()} };
  const headingCount = document.querySelector('.asobi-games-heading small');
  if (headingCount) headingCount.textContent = cards.size + '本のゲームから、お気に入りを見つけよう。';
  render();
  void refreshPopularity();
  root.addEventListener('pageshow',e=>{if(!e.persisted)return;const latest=read(REC_KEY,{});if(latest&&typeof latest==='object')Object.assign(state.recent,latest);render();if(state.sort==='popular')void refreshPopularity();});
})(typeof window === 'undefined' ? globalThis : window);





