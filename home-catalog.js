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
    { id: 'otoshidama-gacha', title: 'お年玉ガチャ', href: '/otoshidama-gacha/', cue: 'ポチ袋で図鑑を埋める', genre: 'シミュレーション・その他', description: '正月の和室でポチ袋を開封。100種類の図鑑を集め、10連・100連を解放。無料・回数無制限。', weight: 2, oneHand: true, minutes: 1, timeLabel: '1回から自由に', publishedAt: '2026-12-10T08:38:21.523Z' },
    { id: 'new-year-jump', title: '年越しジャンプ 2027', href: '/new-year-jump/', cue: '0時の瞬間に空中へ', genre: 'アクション・反射神経', description: '時計が消えたら体内時計でジャンプ。10会場・称号図鑑・自己ベストに挑戦。', weight: 2, oneHand: true, minutes: 0.25, timeLabel: '約10〜17秒', publishedAt: '2026-12-10T16:00:00+09:00' },
    { id: 'gravity-crash', title: 'GRAVITY CRASH', href: '/gravity-crash/', cue: '倒さずに支柱を沈める', genre: 'スポーツ・体感', description: 'クラッシュくんを支えるブロックをDOWN。全40ステージ・1人称視点・オンライン対戦。', weight: 2, oneHand: false, minutes: 5, timeLabel: '約3〜10分', publishedAt: '2026-12-08T15:50:00+09:00' },
    { id: 'shogi', title: '3D将棋', href: '/shogi/', cue: '持ち駒で王を追い詰める', genre: 'パズル・脳トレ', description: 'CPU20段階・同じ端末での2人対戦。木製3D盤で将棋を楽しもう。', weight: 2, oneHand: true, minutes: 20, timeLabel: '約10〜30分', publishedAt: '2026-12-08T01:04:00+09:00' },
    { id: 'reversi', title: '3Dリバーシ', href: '/reversi/', cue: '石を挟んで角を守る', genre: 'パズル・脳トレ', description: 'CPU20段階・2人対戦・オンラインマッチ。木製の3D盤で白黒の駆け引き。', weight: 2, oneHand: true, minutes: 8, timeLabel: '約5〜15分', publishedAt: '2026-12-08T00:00:00+09:00' },
    { id: 'hanger-toss', title: 'HANGER TOSS', href: '/hanger-toss/', cue: '投げてラックに掛ける', genre: 'スポーツ・体感', description: 'ハンガーをラックに掛ける全10レベルの3Dトリックショット。', weight: 2, oneHand: true, minutes: 2, timeLabel: '約1〜5分', publishedAt: '2026-12-07T09:29:00+09:00' },
    { id: 'choice-ten', title: '2択ラッシュ', href: '/choice-ten/play.html', cue: '120秒で10問突破', genre: 'パズル・脳トレ', description: '120秒で10問連続正解。23テーマ、難問は後回しでもOK。', weight: 0, oneHand: true, minutes: 2, timeLabel: '約120秒', publishedAt: '2026-11-29T00:00:00+09:00' },
    { id: 'kyudo', title: '弓道 — 一射の間', href: '/kyudo.html', cue: '28mと60mの的を狙う', genre: 'スポーツ・体感', description: '28mの近的と60mの遠的で、個人戦や3〜6人の団体戦をオンラインでも。遠的は五色的の得点制と霞的の的中制から選べます。', weight: 2, oneHand: true, minutes: 3, timeLabel: '2射〜100射', publishedAt: '2026-11-18T23:00:00+09:00' },
    { id: 'sector-02', title: '隔離区画 02｜呪われた屋敷', href: '/sector-02/', cue: '足音を聞き分けて脱出', genre: 'アクション・反射神経', description: '左右の足音を聞き分け、光で化け物を追い返す。針を合わせて南京錠を開けよう。', weight: 2, oneHand: true, minutes: 3, timeLabel: '約2〜5分', publishedAt: '2026-11-18T04:15:00+09:00' },
    { id: 'gunman', title: '早撃ちガンマン', href: '/gunman.html', cue: '合図が出たら早撃ち', genre: 'アクション・反射神経', description: '鐘が鳴るまで撃つな。6つの決闘モードとオンライン対戦で荒野の名手へ。', weight: 0, oneHand: true, minutes: 2, timeLabel: '約1〜3分', publishedAt: '2026-11-17T17:00:00+09:00' },
    { id: 'homerun-impact', title: 'ホームラン・インパクト', href: '/homerun-impact.html', cue: '10球で何本打てる？', genre: 'スポーツ・体感', description: '狙って、離して、かっ飛ばす。4つの球種に挑む10球のホームラン競争。', weight: 2, oneHand: true, minutes: 3, timeLabel: '約3分', publishedAt: '2026-11-17T15:40:00+09:00' },
    { id: 'zero-dive', title: '深海ゼロダイブ', href: '/zero-dive/', cue: '答えの0はいくつ？', genre: 'パズル・脳トレ', description: '0の数を見極めて潜航。10問のクイズで深海の奥へ。', weight: 1, oneHand: true, minutes: 3, timeLabel: '約3〜5分', publishedAt: null },
    { id: 'darts', title: 'FLIGHTLINE DARTS', href: '/darts/', cue: '持ち点をぴったり0に', genre: 'スポーツ・体感', description: '狙いを定めてスワイプ。多彩なルールでダーツ対戦。', weight: 1, oneHand: true, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'dobon-quiz', title: 'ドボンクイズ', href: '/dobon-quiz/', cue: '11個の中にハズレ1つ', genre: 'パズル・脳トレ', description: '制限時間は80秒。たった1つのドボンを避けよう。', weight: 0, oneHand: true, minutes: 80 / 60, timeLabel: '約80秒', publishedAt: null },
    { id: 'sector-01', title: '隔離区画 01｜石像の庭園', href: '/sector-01/', cue: '振り返って石像を止める', genre: 'アクション・反射神経', description: '振り返れば、石像は止まる。夜の庭園から脱出せよ。', weight: 2, oneHand: false, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'billiards', title: 'BILLIARDS CLUB', href: '/billiards/', cue: '8番を最後に落とせ', genre: 'スポーツ・体感', description: '3Dの台で8ボールと9ボール。CPU・2人対戦に挑戦。', weight: 2, oneHand: false, minutes: 10, timeLabel: '約10〜15分', publishedAt: null },
    { id: 'bowling', title: 'ポケット・ボウリング', href: '/bowling/', cue: '指で曲げてストライク', genre: 'スポーツ・体感', description: '重さと曲がりを操って投球。10フレームでストライクを狙おう。', weight: 2, oneHand: false, minutes: 5, timeLabel: '約5〜10分', publishedAt: null },
    { id: 'crystal-pop', title: 'クリスタル・ポップ', href: '/crystal-pop/', cue: '宝石を並べて連鎖を狙う', genre: 'パズル・脳トレ', description: '宝石を3つつなぐパズル。ボムをミックスして大連鎖！', weight: 1, oneHand: true, minutes: 2, timeLabel: '約2〜5分', publishedAt: '2026-11-17T01:39:00+09:00' }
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
    shogi:'将棋 しょうぎ ボードゲーム CPU 対局 角交換 詰み 王手',
    reversi:'リバーシ オセロ ボードゲーム オンライン 対戦',
    'hanger-toss':'ハンガー 投げ トリックショット ラック',
    'choice-ten':'2択 二択 クイズ 知識 漢字 英語 雑学', kyudo:'弓道 きゅうどう 和弓 近的 遠的 えんてき 60m 28m 射法 皆中 大会 個人戦 団体戦 リーグ 監督',
    'sector-01':'隔離区画 01 ホラー 石像 脱出 庭園',
    'sector-02':'隔離区画 02 ホラー 洋館 脱出',
    gunman:'早撃ち ガンマン 反射神経', 'homerun-impact':'ホームラン 野球 打撃 バッティング',
    'zero-dive':'深海 潜水 雑学 クイズ 数字 桁 計算', darts:'ダーツ 501 クリケット',
    'dobon-quiz':'ドボン 雑学 クイズ', billiards:'ビリヤード 8ボール 9ボール',
    bowling:'ボウリング ボーリング ストライク スペア', 'crystal-pop':'クリスタル 宝石 マッチ3 パズル'
  });
  // Only advertise modes that can be started from the corresponding catalog instructions.
  const online = new Set(['kyudo', 'gunman', 'reversi', 'darts', 'billiards', 'gravity-crash']);
  const shared = new Set(['gunman', 'reversi', 'darts', 'billiards', 'gravity-crash', 'shogi', 'bowling']);
  const casual = new Set(['new-year-jump', 'gunman', 'otoshidama-gacha', 'crystal-pop', 'reversi', 'shogi']);
  const guided = new Set(['bowling', 'reversi', 'new-year-jump', 'darts', 'crystal-pop', 'sector-02', 'zero-dive', 'kyudo']);
  // Verified score submission routes (not the shared XP board).
  const ranked = new Set(['bowling','darts','gunman','hanger-toss','homerun-impact','zero-dive']);
  const known = new Set(games.map(g => g.id));
  const readings = {
    'otoshidama-gacha':'おとしだまがちゃ', 'new-year-jump':'としこしじゃんぷ',
    'gravity-crash':'ぐらびてぃくらっしゅ', 'hanger-toss':'はんがーとす',
    'choice-ten':'にたくらっしゅ', 'sector-01':'かくりくかく せきぞうのていえん',
    'sector-02':'かくりくかく のろわれたやしき', 'gunman':'はやうちがんまん',
    'zero-dive':'しんかいぜろだいぶ', darts:'ふらいとらいんだーつ',
    billiards:'びりやーどくらぶ', bowling:'ぽけっとぼうりんぐ', kyudo:'いっしゃのま'
  };
  function modes(game) {
    const id = game.id;
    const result = [];
    if (known.has(id)) result.push('solo');
    if (online.has(id)) result.push('online');
    if (shared.has(id)) result.push('local');
    if (online.has(id) || shared.has(id)) result.push('multi');
    if (ranked.has(id)) result.push('ranked');
    if (game.weight === 2) result.push('3d');
    if (game.weight === 0) result.push('light');
    return result;
  }
  function played(g, state) {
    const id = g.id === 'sector-01' ? 'sector-09' : g.id;
    return state.recent?.[g.id] > 0 || state.plays?.[id] > 0;
  }
  function accepts(g, keys, state) {
    if (!keys.size) return true;
    const modesForGame = modes(g);
    for (const key of keys) {
      switch (key) {
        case 'favorite': if (!state.favorites.includes(g.id)) return false; break;
        case 'unplayed': if (played(g,state)) return false; break;
        case 'cleared': if (!state.clears?.includes(g.id)) return false; break;
        case '1': case '3': case '5': if (!(g.minutes > 0 && g.minutes <= Number(key))) return false; break;
        case 'long': if (!(g.minutes > 5)) return false; break;
        default: if (!modesForGame.includes(key)) return false;
      }
    }
    return true;
  }
  function playTerms(id) {
    return [
      known.has(id) && 'ひとり 一人 1人 ソロ',
      (shared.has(id) || online.has(id)) && '複数人 マルチ',
      ranked.has(id) && 'ランキング',
      online.has(id) && 'オンライン対戦 通信対戦 ネット対戦 別々の端末 離れた友達 友だち ともだち',
      shared.has(id) && '1台で2人 1台でふたり 二人対戦 2人対戦 ふたり対戦 2人プレイ 二人プレイ 同じ端末 ローカル対戦 友達 友だち ともだち',
      casual.has(id) && 'ミニゲーム',
      guided.has(id) && '練習する 攻略ガイド',
    ].filter(Boolean).join(' ');
  }
  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).trim();
  }
  function matchesSearch(game, query) {
    const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
    const haystack = normalizeSearch([game.title,game.id,game.genre,game.description,game.cue,readings[game.id],SEARCH_ALIASES[game.id],playTerms(game.id)].filter(Boolean).join(' '));
    const compact = s => s.replace(/[・ ._ー—-]/g,'');
    return words.every(word => haystack.includes(word) ||
      (compact(word).length >= 2 && compact(haystack).includes(compact(word))));
  }
  // Suggest corrections separately. Never relax genre or mode restrictions silently.
  function corrections(items, query) {
    const q = normalizeSearch(query);
    if (q.length < 3 || q.length > 35) return [];
    function distance(word) {
      if (Math.abs(word.length - q.length) > 2) return Infinity;
      let row = Array.from({length:q.length+1}, (_,i)=>i);
      for (const c of word) {
        const next = [row[0]+1];
        for (let j=0; j<q.length; j++)
          next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+Number(c!==q[j])));
        row = next;
      }
      return row[q.length];
    }
    return items.map(game => {
      const terms = [game.id,game.title,readings[game.id],SEARCH_ALIASES[game.id]].filter(Boolean);
      const d = Math.min(...normalizeSearch(terms.join(' ')).split(/[ ・—]+/).filter(Boolean).map(distance));
      return {game,d};
    }).filter(x=>x.d<=(q.length>5?2:1)).sort((a,b)=>a.d-b.d).map(x=>x.game);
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
  const api = { games, GENRES, SORTS, WEIGHTS, isNew, selectGames, matchesSearch, modes, accepts, played, corrections };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  const document = root.document, shelf = document.querySelector('#shelf');
  if (!shelf) return;
  const FAV_KEY='asobiroom.catalog.favorites.v1', REC_KEY='asobiroom.catalog.recent.v1';
  function read(key,fallback){try{return JSON.parse(root.localStorage.getItem(key))??fallback}catch{return fallback}}
  function write(key,value){try{root.localStorage.setItem(key,JSON.stringify(value))}catch{}}
  const savedFav=read(FAV_KEY,[]), savedRecent=read(REC_KEY,{});
  const state={query:'',genre:'すべて',sort:'popular',period:'week',tags:new Set(),counts:{},totalCounts:{},favorites:new Set(Array.isArray(savedFav)?savedFav:[]),recent:savedRecent&&typeof savedRecent==='object'?savedRecent:{}};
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
  let countStatus='人気データを取得中…',loadedPeriod='';
  // One response contains every period. Keep it in this tab only, and
  // invalidate on play, history restoration, or crossing midnight in Japan.
  let popularity = null, flight = null, generation = 0;
  const jstDay = time => Math.floor((time + 32400000) / 86400000);
  function invalidatePopularity() {
    generation++;
    popularity = null;
  }
  function applyPopularity() {
    const now = Date.now();
    if (!popularity || now < popularity.at || now - popularity.at >= 30000 ||
        jstDay(now) !== jstDay(popularity.at)) return false;
    const periods = popularity.periods;
    const games = periods[state.period === 'day' ? 'today' : state.period]?.games;
    if (!games || typeof games !== 'object' || Array.isArray(games)) return false;
    const all = periods.all?.games;
    if (all && typeof all === 'object') state.totalCounts = {...all,'sector-01':all['sector-01']??all['sector-09']};
    state.counts = {...games,'sector-01':games['sector-01']??games['sector-09']??0};
    loadedPeriod = state.period;
    countStatus = 'プレイ開始回数順（今日：日本時間、週間：直近7日、月間：直近30日）';
    return true;
  }
  async function refreshPopularity() {
    if (applyPopularity()) { render(); return; }
    countStatus = '人気データを取得中…'; state.counts = {}; loadedPeriod = ''; render();
    if (flight) return;
    const at = Date.now(), version = generation;
    const ctl = new AbortController(), timeout = setTimeout(() => ctl.abort(), 8000);
    flight = ctl;
    try {
      const res = await fetch(root.asobiApi('/api/popularity'), {cache:'no-store',credentials:'omit',signal:ctl.signal});
      if (!res.ok) throw Error('popularity');
      const data = await res.json();
      if (version !== generation || jstDay(at) !== jstDay(Date.now())) return;
      popularity = { at, periods: data.periods || {} };
      if (!applyPopularity()) throw Error('format');
    } catch {
      popularity = null;
      countStatus = '人気データを取得できないため、おすすめ順で表示しています。';
    } finally {
      clearTimeout(timeout);
      flight = null;
      if (version !== generation || jstDay(at) !== jstDay(Date.now())) {
        if (!document.hidden) void refreshPopularity();
      } else render();
    }
  }
  sort.addEventListener('change',()=>{state.sort=sort.value;if(state.sort==='popular')void refreshPopularity();else render()});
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
  root.asobiCatalog = { ...api, pick, getVisible: () => [...visible], snapshot:()=>({periods:popularity?.periods,at:popularity?.at,favorites:[...state.favorites],recent:{...state.recent},counts:{...state.counts},totalCounts:{...state.totalCounts},period:state.period,loaded:!!loadedPeriod,status:countStatus}),toggleFavorite:id=>cards.get(id)?.querySelector('.catalog-favorite')?.click(),setPeriod:p=>{if(!['day','week','month','all'].includes(p)||p===state.period)return;state.period=p;period.value=p;void refreshPopularity()} };
  const headingCount = document.querySelector('.asobi-games-heading small');
  if (headingCount) headingCount.textContent = cards.size + '本のゲームから、お気に入りを見つけよう。';
  render();
  void refreshPopularity();
  root.addEventListener('asobi:play-start', invalidatePopularity);
  root.addEventListener('storage', event => { if (event.key === REC_KEY) invalidatePopularity(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.sort === 'popular' &&
        (!popularity || jstDay(popularity.at) !== jstDay(Date.now()))) void refreshPopularity();
  });
  root.addEventListener('pageshow',e=>{if(!e.persisted)return;invalidatePopularity();const latest=read(REC_KEY,{});if(latest&&typeof latest==='object')Object.assign(state.recent,latest);render();if(state.sort==='popular')void refreshPopularity();});
})(typeof window === 'undefined' ? globalThis : window);




