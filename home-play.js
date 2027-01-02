/* The public site and the private preview use the same picker. Persistence,
 * navigation and record services are supplied by the host, never by the cards. */
(() => {
  'use strict';

  const shapes = {
    news: '<path d="M3 9v6h5l11 5V4L8 9H3zm5 0v6m-3 0 2 6h3l-2-6m14-5v4"/>',
    book: '<path d="M12 5.5C9.4 3.4 5.5 3 2 4v15c3.5-1 7.4-.6 10 1.5 2.6-2.1 6.5-2.5 10-1.5V4c-3.5-1-7.4-.6-10 1.5Zm0 0v15"/>',
    home: '<path d="m2.5 10 9.5-7.5 9.5 7.5V20a1 1 0 0 1-1 1h-6v-7h-5v7h-6a1 1 0 0 1-1-1z"/>',
    heart:
      '<path d="M12 20.6C10 18.9 2.2 13.8 2.2 8a5.35 5.35 0 0 1 9.8-3 5.35 5.35 0 0 1 9.8 3c0 5.8-7.8 10.9-9.8 12.6Z"/>',
    trophy:
      '<path d="M6.8 3h10.4v6a5.2 5.2 0 0 1-10.4 0zm0 2H2.5v1.8c0 3 2.4 5.3 5.2 5.3m9.5-7.1h4.3v1.8c0 3-2.4 5.3-5.2 5.3m-4.3 2.3v4M7 21h10m-8.3 0 .7-2.5h5.2l.7 2.5"/>',
    profile: '<circle cx="12" cy="7.4" r="4.2"/><path d="M3.5 21a8.5 7 0 1 1 17 0z"/>',
    search: '<circle cx="10.4" cy="10.4" r="7.1"/><path d="m16 16 5 5"/>',
    play: '<path fill="currentColor" stroke="none" d="M5 4a1.9 1.9 0 0 1 2.9-1.6L21 10.5a1.8 1.8 0 0 1 0 3L7.9 21.6A1.9 1.9 0 0 1 5 20z"/>',
    back: '<path d="m14.5 5-7 7 7 7"/>',
    next: '<path d="m9.5 5 7 7-7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    close: '<path d="M5 5l14 14m0-14L5 19"/>',
    info: '<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5.3M12 7.6v.1" stroke-width="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9.2"/><path d="M12 6v6l4 2"/>',
    sort: '<path d="M7 20V4M3.5 7.5 7 4l3.5 3.5m6.5-3.5v16m-3.5-3.5L17 20l3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v2.3M12 20.7V23M1 12h2.3M20.7 12H23M4.2 4.2l1.65 1.65M18.15 18.15l1.65 1.65M4.2 19.8l1.65-1.65M18.15 5.85l1.65-1.65"/>',
    moon: '<path d="M21.3 14.1A9.4 9.4 0 0 1 9.9 2.7a9.5 9.5 0 1 0 11.4 11.4Z"/>',
    dice: '<g transform="rotate(-15 12 12)"><rect x="3" y="3" width="18" height="18" rx="4.3"/><path stroke-width="3" d="M7.8 7.8h.02M16.2 7.8h.02M12 12h.02m-4.2 4.2h.02m8.4 0h.02"/></g>',
    star: '<path fill="currentColor" d="m12 2 3 6.4 7 1-5.1 5 1.2 7-6.1-3.3-6.1 3.3 1.2-7L2 9.4l7-1Z"/>',
    grid: '<g fill="currentColor" stroke="none"><rect x="2" y="2" width="8.8" height="8.8" rx="2.4"/><rect x="13.2" y="2" width="8.8" height="8.8" rx="2.4"/><rect x="2" y="13.2" width="8.8" height="8.8" rx="2.4"/><rect x="13.2" y="13.2" width="8.8" height="8.8" rx="2.4"/></g>',
    sport:
      '<circle cx="12" cy="12" r="10" fill="#ff9137" stroke="#ce570e"/><g stroke="#863912" stroke-width="1.5" transform="rotate(27 12 12)"><path d="M12 2v20M2 12h20M5 5a10.2 10.2 0 0 1 0 14M19 5a10.2 10.2 0 0 0 0 14"/></g>',
    puzzle:
      '<path d="m2.5 12.3 4-3.9a3 3 0 1 1 4.9-2l1.9 1.4 4.1-4.2 4 4-4 4.2a3 3 0 1 1 2.3 5l-2.9-.3-5.9 5.4-3.1-3.3a3.3 3.3 0 1 0-4.7-4.5Z" fill="#a383ff" stroke="#7550d4"/>',
    action: '<path d="M13.5 1.7 3.4 14h7.2l-1.1 8.3L20.6 9h-7.2l1.5-7.3Z" stroke="#ec8412" fill="#ffcf20"/>',
    quiz: '<path d="M7 3h10a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5h-4.5L7 22v-4a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z" fill="#27bba4" stroke="#149782"/><path d="M9.5 8.1c.8-3.3 6-2.4 4.8.9-.4 1.1-2.3 1.1-2.3 2.8m0 2.8v.1" stroke="#fff" stroke-width="2.2"/>',
    ghost:
      '<path d="M3.6 21V11a8.4 8.4 0 0 1 16.8 0v10l-4.2-3.2-4.2 3.4-4.2-3.4z" fill="#c7c8fd" stroke="#6963b1"/><path d="M9 9.7v2m6-2v2" stroke="#393377" stroke-width="2.5"/>',
    other:
      '<path d="M4 11h16v10H4z" fill="#ff8fa2" stroke="#d94765"/><path d="M12 8C2.3 9 5-1.7 10 4q2 2 2 4c11-1 5-9 1.5-3L12 8" stroke="#ee516d"/><rect x="2" y="8" width="20" height="5" rx="1" fill="#ff617f" stroke="#d94765"/><path d="M12 8v13" stroke="#ffe05b" stroke-width="3"/>',
  };
  function svg(name) {
    return '<svg class="ap-icon" aria-hidden="true" viewBox="0 0 24 24">' + shapes[name] + '</svg>';
  }
  function esc(value) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }
  const genres = [
    ['すべて', 'grid'],
    ['スポーツ', 'sport'],
    ['パズル', 'puzzle'],
    ['アクション', 'action'],
    ['クイズ', 'quiz'],
    ['ホラー', 'ghost'],
    ['その他', 'other'],
  ];
  const navigation = [
    ['home', 'ホーム', 'home', '#home'],
    ['favorites', 'お気に入り', 'heart', '#favorites'],
    ['ranking', 'ランキング', 'trophy', '#arcadeRankings'],
    ['profile', 'マイページ', 'profile', '#arcadeProfile'],
  ];
  // One entry per game in the release log. Keep original publication dates
  // separate so updating a game never gives it a new-game badge.
  const updates = [
    { id: 'ore-sushi', date: '2027-01-02', headline: '新作「俺は回転寿司。」で皿ごと逃げろ！', line: '片側の手は横移動で。両手が来たらジャンプ！' },
    { id: 'yacht', date: '2026-12-28', headline: '新作「ヨット」を公開。5つのサイコロで勝負！', line: '何を残す？　あと2投で役を狙おう。' },
    { id: 'sector-03', date: '2026-12-28', headline: '新作ホラー「隔離区画 03｜無音倉庫」を公開', line: '足音はしない。振り返ってマネキンを止めよう。' },
    { id: 'kyudo', date: '2026-12-27', headline: '弓道の遠的60mでオンライン対戦ができます', line: '横風を読んで、60m先の金色を狙おう。' },
    { id: 'darts', date: '2026-12-24', headline: 'ダーツの着弾音とリプレイを更新しました', line: '赤と黒のブル。音の違いを聴き比べよう。' },
    { id: 'sector-01', date: '2026-12-24', headline: '隔離区画01の庭園に時計塔と噴水が登場', line: '石像から目を離さず、夜の庭園を脱出しよう。' },
    { id: 'otoshidama-gacha', date: '2026-12-22', headline: 'お年玉図鑑の完成特典が登場', line: '図鑑を完成させて、物語の続きを見よう。' },
  ];
  const features = [
    ['bowling', '曲げて狙うストライク。残った1本は直球で。', '10番ピンは何度で倒せる？'],
    ['crystal-pop', '3つで消す。4つでボム。次の一手は？', '一手で4つ消せるかな？'],
    ['zero-dive', 'ゼロは何個？ 正解を重ねて深海へ！', 'kmをmに直すと、0は何個増える？', 'unit'],
    ['homerun-impact', '狙いは場外。ここぞの一球をフルスイング！', '球のどこを打つと飛ぶ？', 'height'],
  ];
  const order = [
    'homerun-impact',
    'crystal-pop',
    'gunman',
    'billiards',
    'zero-dive',
    'gravity-crash',
    'kyudo',
    'darts',
    'sector-01',
    'dobon-quiz',
    'hanger-toss',
    'shogi',
    'bowling',
    'sector-02',
    'sector-03',
    'reversi',
    'ore-sushi',
    'yacht',
    'otoshidama-gacha',
    'new-year-jump',
  ];
  // Give recent releases slots 1, 3 and 5. Keep the curated games in
  // between and remove repeats before applying any filters.
  function mixUpdates(items, recent, key) {
    const ids = new Set(recent.map(key));
    const mixed = items.filter((item) => !ids.has(key(item)));
    recent.forEach((item, i) => mixed.splice(i * 2, 0, item));
    return mixed;
  }

  const number = new Intl.NumberFormat('ja-JP');
  const compact = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumFractionDigits: 1 });
  const fine = matchMedia('(prefers-reduced-motion: no-preference)');

  // Both hosts provide game metadata and callbacks. Only the host reads and
  // writes favorites and play records or talks to the ranking service.
  window.createAsobiHome = function createAsobiHome(host) {
    const { header, brand, actions, root, games } = host;
    const registered = new Map(games.map((g) => [g.id, g]));
    const latest = updates
      .filter(({ id }) => registered.has(id) && !registered.get(id).dev)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    const recent = new Map(latest.map((item) => [item.id, item]));
    const entries = mixUpdates([...new Set([...order, ...registered.keys()])], [...recent.keys()], (id) => id)
      .map((k) => registered.get(k))
      .filter(Boolean);
    const released = entries.filter((g) => !g.dev);
    const dev = entries.filter((g) => g.dev);
    const picks = mixUpdates(
      features.filter(([id]) => registered.has(id) && !registered.get(id).dev),
      latest.slice(0, 2).map(({ id, line }) => [id, line]),
      ([id]) => id,
    );
    const lead = latest[0];
    const shortDate = (date) => Number(date.slice(5, 7)) + '/' + Number(date.slice(8));
    const sorts = { recommended: 'おすすめ順', ...host.sorts };
    const deck = document.createElement('section');
    deck.className = 'ap-deck';
    const dialog = document.createElement('dialog');
    dialog.id = 'libGameDialog';
    dialog.className = 'ap-detail';
    dialog.setAttribute('aria-labelledby', 'apGameTitle');
    document.body.append(dialog);
    const top = document.createElement('div');
    top.className = 'ap-top';
    top.innerHTML = `<nav class="ap-tabs" aria-label="メインメニュー">${navigation
      .map(
        ([id, label, icon, href]) =>
          `<a data-lib-tab="${id}" href="${href}">${svg(icon)}<span>${label}</span></a>`,
      )
      .join('')}</nav>
      <div class="ap-actions">
        <div class="ap-search" role="search">${svg('search')}
          <input type="search" id="libSearch" aria-label="ゲームを検索" placeholder="ゲームを検索" autocomplete="off" autocapitalize="off" enterkeyhint="search" spellcheck="false">
          <kbd aria-hidden="true">/</kbd>
          <button type="button" aria-label="検索をクリア" class="ap-clear" hidden>${svg('close')}</button>
        </div>
        <button type="button" class="ap-mobile-search" aria-label="ゲームを検索" aria-expanded="false" aria-controls="libSearch">${svg('search')}</button>
      </div>`;
    const $ = (sel) => deck.querySelector(sel);
    const search = top.querySelector('input');
    const clear = top.querySelector('.ap-clear');
    const opener = top.querySelector('.ap-mobile-search');
    const bar = top.querySelector('.ap-actions');
    const nav = top.querySelector('nav');
    if (host.catalogHref) {
      const guides = document.createElement('a');
      guides.href = host.catalogHref;
      guides.innerHTML = svg('book') + '<span>遊び方</span>';
      nav.firstElementChild.after(guides);
      nav.classList.add('has-guides');
    }
    brand.classList.add('ap-brand');
    top.prepend(brand);
    const theme = document.createElement('label');
    theme.className = 'ap-theme';
    theme.title = '外観設定';
    theme.innerHTML = svg('sun') + svg('moon');
    theme.append(host.theme);
    bar.append(theme, ...actions.filter(Boolean));
    header.replaceChildren(top);
    header.classList.add('ap-header');

    const main = document.documentElement;
    let tab = '',
      state,
      genre = 'すべて',
      sort = 'recommended',
      slide = 0,
      current = [],
      lastPick = '',
      openerEl;
    let composing = false;
    deck.innerHTML = `<h1 class="ap-reader">asobiroom（アソビルーム）ゲーム一覧</h1>
      <aside class="ap-news" aria-label="お知らせ" hidden></aside>
      <section class="ap-feature" aria-label="おすすめのゲーム" aria-roledescription="カルーセル" hidden>
        <div class="ap-banner"></div>
        <div class="ap-slider" aria-label="おすすめの切り替え">
          <div class="ap-dots">${picks.map(([id], i) => `<button type="button" data-index="${i}" aria-label="${esc(registered.get(id).title)}を表示"></button>`).join('')}</div>
          <button type="button" data-step="-1" aria-label="前のおすすめ">${svg('back')}</button>
          <button type="button" data-step="1" aria-label="次のおすすめ">${svg('next')}</button>
        </div>
      </section>
      <div class="ap-pocket-tip"></div>
      <div class="ap-heading" hidden><h1></h1><span></span></div>
      <div class="ap-tools">
        <div class="ap-filters" role="group" aria-label="ゲームの種類">
          ${genres.map(([label, icon]) => `<button type="button" data-lib-genre="${label}" aria-pressed="false">${svg(icon)}${label}</button>`).join('')}
          <button type="button" class="ap-history" data-lib-genre="最近遊んだ" aria-pressed="false" title="最近遊んだ" aria-label="最近遊んだ" hidden>${svg('clock')}<span>最近遊んだ</span></button>
        </div>
        <div class="ap-arrange">
          <strong>ゲーム一覧</strong><button type="button" class="ap-shuffle" aria-label="おまかせで選ぶ" title="おまかせで選ぶ">${svg('dice')}<span>おまかせ</span></button>
          <label class="ap-sort">${svg('sort')}<span></span>${svg('down')}
            <select id="libSort" aria-label="並び替え">${Object.entries(sorts)
              .map(([id, label]) => `<option value="${id}">${esc(label)}</option>`)
              .join('')}</select>
          </label>
        </div>
      </div>
      <div class="ap-period" hidden><span></span><select id="libPeriod" aria-label="人気の集計期間">
        <option value="day">今日</option><option value="week">週間</option><option value="month">月間</option><option value="all">全期間</option>
      </select></div>
      <div class="ap-reader ap-status" role="status" aria-atomic="true"></div>
      <div class="ap-grid" id="apGames"></div>
      <div class="ap-empty" hidden></div>
      <section class="ap-dev" hidden><h2>開発中のゲーム</h2><div class="ap-grid"></div></section>`;
    const news = $('.ap-news');
    if (lead) {
      const game = registered.get(lead.id);
      news.innerHTML = `<span>${svg('news')}お知らせ</span>
        <time datetime="${lead.date}">${shortDate(lead.date)}</time>
        <a href="${esc(game.href)}" data-play="${esc(game.id)}">${esc(lead.headline)}</a>
        <a href="/updates.html">更新履歴${svg('next')}</a>`;
    }
    const feature = $('.ap-feature'),
      banner = $('.ap-banner'),
      grid = $('#apGames');
    const chips = [...deck.querySelectorAll('[data-lib-genre]')];
    const historyChip = $('.ap-history');
    chips[0].after(historyChip);
    const cards = new Map();
    if (host.spotlight) deck.append(host.spotlight);
    if (host.quickPlay) $('.ap-tools').before(host.quickPlay);
    const gameGenre = (g) => host.genre(g);
    const isFavorite = (id) => state.favorites.includes(id);
    const labelFor = (g, on) => g.title + (on ? 'をお気に入りから外す' : 'をお気に入りに追加');

    function picture(g, kind = 'tile') {
      const wrap = document.createElement('picture');
      wrap.className = 'ap-picture';
      wrap.setAttribute('aria-hidden', 'true');
      const url = (shape) => {
        if (host.art) return host.art(g.id, shape);
        if (shape === 'feature') {
          if (g.id === 'ore-sushi' || g.id === 'yacht' || g.id === 'kyudo' || g.id === 'sector-03' || features.some(([id]) => id === g.id)) return '/assets/home/play/' + g.id + '.webp?v=scene1';
          shape = 'tile';
        }
        return '/thumbs/' + g.id + '-' + shape + (shape === 'tile' ? '.webp' : '.svg') + '?v=scene1';
      };
      const img = new Image();
      img.alt = kind === 'tile' ? g.title : '';
      img.width = kind === 'tile' ? 640 : 1280;
      img.height = kind === 'tile' ? 360 : 720;
      img.decoding = 'async';
      if (kind !== 'tile') img.fetchPriority = 'high';
      else img.loading = 'lazy';
      if (kind === 'landscape' && url('portrait')) {
        const source = document.createElement('source');
        source.media = '(max-height: 500px) and (orientation: landscape)';
        source.srcset = url('portrait');
        wrap.append(source);
      }
      const fallback = kind === 'tile' ? url('landscape') : url('tile');
      img.onerror = () => {
        wrap.querySelector('source')?.remove();
        if (fallback && fallback !== url(kind) && !img.dataset.retry && kind !== 'feature') {
          img.dataset.retry = 'true';
          img.src = fallback;
        } else {
          wrap.classList.add('ap-missing');
          wrap.replaceChildren(kind === 'tile' ? g.title : '');
        }
      };
      wrap.append(img);
      const asset = url(kind);
      if (asset) img.src = asset;
      else img.onerror();
      return wrap;
    }

    // Explicit JST instants keep the campaign independent of the viewer's zone.
    const boundaries = [
      '2026-12-31T00:00:00+09:00',
      '2027-01-01T00:00:00+09:00',
      '2027-01-04T00:00:00+09:00',
    ].map(Date.parse);
    const holiday = document.createElement('section');
    holiday.className = 'ap-holiday';
    holiday.setAttribute('aria-label', '年末年始特集');
    const pair = ['new-year-jump', 'otoshidama-gacha'].map(id => registered.get(id));
    let phase, wake, showHoliday = false;
    function syncHoliday() {
      clearTimeout(wake);
      const now = Date.now();
      const next = boundaries.findIndex(time => time > now);
      if (next >= 0) wake = setTimeout(syncHoliday, Math.min(2147483647, boundaries[next] - now));
      if (phase === next) return;
      phase = next;
      if (phase < 1) {
        holiday.remove();
        holiday.replaceChildren();
        return;
      }
      const focused = holiday.querySelector('a:focus')?.dataset.play;
      holiday.innerHTML = '<h2>' + (phase === 1 ? '大晦日特集' : '新春特集') +
        '<small>1月3日まで</small></h2>';
      for (const game of phase === 1 ? pair : [...pair].reverse()) {
        const link = document.createElement('a');
        link.href = game.href;
        link.dataset.play = game.id;
        link.setAttribute('aria-label', game.title + 'を遊ぶ');
        const caption = document.createElement('span');
        caption.textContent = game.id === 'new-year-jump'
          ? (phase === 1 ? '0時ぴったりに跳べる？' : '年越しに再挑戦')
          : (phase === 1 ? '今年最後の運試し' : '初ガチャで運試し');
        link.append(picture(game), caption);
        holiday.append(link);
      }
      holiday.hidden = !showHoliday;
      feature.before(holiday);
      if (focused) holiday.querySelector('[data-play="' + focused + '"]')?.focus({preventScroll: true});
    }
    if (pair.every(game => game?.href && !game.dev)) {
      window.addEventListener('pageshow', syncHoliday);
      document.addEventListener('visibilitychange', syncHoliday);
      syncHoliday();
    }

    function favorite(g) {
      const on = isFavorite(g.id);
      return `<button type="button" class="ap-favorite" data-lib-fav="${g.id}" aria-label="${esc(labelFor(g, on))}" aria-pressed="${on}">${svg('heart')}</button>`;
    }

    function play(g) {
      return `<a class="ap-play lib-play" href="${esc(g.href)}" data-play="${g.id}" aria-label="${esc(g.title)}を今すぐ遊ぶ">${svg('play')}今すぐ遊ぶ</a>`;
    }

    function changeSlide(n, animate = true) {
      if (!picks.length) return;
      slide = (n + picks.length) % picks.length;
      const [id, line, title, anchor] = picks[slide];
      const g = registered.get(id);
      const details = host.catalogHref && host.details(g);
      const href = title && (details?.practice || (anchor && details?.guide && details.guide + '#' + anchor));
      const tip = href
        ? `<a class="ap-topic" href="${esc(href)}">${svg('book')}<strong>${details.practice ? '練習' : '攻略'}</strong>${esc(title)}${svg('next')}</a>`
        : '';
      $('.ap-pocket-tip').innerHTML = tip;
      const split = id === 'kyudo' ? ' — ' : id === 'darts' ? ' ' : id.startsWith('sector-') ? '｜' : '・';
      const lines = g.title.split(split);
      const separator = id === 'zero-dive' ? '' : split;
      if (id === 'zero-dive') lines.splice(0, 1, '深海', 'ゼロダイブ');
      const wordmark = lines
        .map(esc)
        .join('<span class="ap-break">' + separator + '</span><wbr>');
      feature.dataset.id = id;
      const pickup = window.asobiCatalog?.isNew?.(g) ? '新作ゲーム' : recent.has(id) ? '最新アップデート' : 'PICK UP';
      banner.innerHTML = `<div class="ap-copy" aria-live="polite" aria-atomic="true">
        <div class="ap-pickup">${svg('star')}${pickup}</div>
        <h2 aria-label="${esc(g.title)}">${wordmark}</h2><p>${tip || esc(line)}</p>
        <div class="ap-cta">${play(g)}${favorite(g)}</div></div>`;
      const art = picture(g, 'feature');
      banner.prepend(art);
      // Animate the artwork, leaving the play and favorite targets stationary.
      if (animate && fine.matches)
        art.animate?.(
          [
            { opacity: 0.5, transform: 'scale(1.045)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 230, easing: 'ease-out' },
        );
      feature
        .querySelectorAll('[data-index]')
        .forEach((b, i) => b.setAttribute('aria-current', String(slide === i)));
    }

    function card(g) {
      if (cards.has(g.id)) return cards.get(g.id);
      const el = document.createElement('article');
      el.className = 'ap-card';
      el.dataset.gameId = g.id;
      const update = recent.get(g.id);
      const badge = window.asobiCatalog?.isNew?.(g) ? 'NEW' : '更新';
      el.innerHTML = `<div class="ap-image">
        <a class="ap-cover" href="${esc(g.href)}" data-play="${g.id}" aria-label="${esc(g.title)}を遊ぶ">
          ${update ? `<time class="ap-updated" datetime="${update.date}">${shortDate(update.date)} ${badge}</time>` : ''}
          <span class="ap-hover" aria-hidden="true">${svg('play')}</span>
        </a>${favorite(g)}
      </div>
      <button type="button" class="ap-caption" data-lib-open="${g.id}" aria-label="${esc(g.title)}の詳細と遊び方${g.cue ? '。' + esc(g.cue) : ''}">
        ${g.cue ? `<span class="ap-cue">${esc(g.cue)}</span>` : ''}
        <span class="ap-card-meta"><span>${esc(g.dev ? '開発中' : gameGenre(g))}</span><span class="ap-count"></span></span>
        <span class="ap-about">${svg('info')}<span>遊び方</span></span>
      </button>`;
      el.querySelector('a').prepend(picture(g));
      if (!host.art) window.asobiPreview?.(el.querySelector('.ap-image'), g);
      cards.set(g.id, el);
      return el;
    }
    function countText(g, counts = state.totalCounts) {
      const value = counts?.[g.id];
      if (!g.dev && Number.isSafeInteger(value) && value >= 0) return number.format(value) + ' 回';
      return '';
    }

    function syncHearts(container) {
      for (const b of container.querySelectorAll('[data-lib-fav]')) {
        const id = b.dataset.libFav,
          on = isFavorite(id);
        if (b.getAttribute('aria-pressed') === String(on)) continue;
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', labelFor(registered.get(id), on));
        if (on && fine.matches)
          b.querySelector('svg')?.animate?.(
            [{ transform: 'scale(0.7)' }, { transform: 'scale(1.32)' }, { transform: 'scale(1)' }],
            { duration: 290, easing: 'ease-out' },
          );
      }
    }

    // Keep the same controls and decoded images when a count, a favorite or the
    // IME composition changes. Replacing the search field breaks mobile keyboards.
    function reconcile(container, list, popular = false) {
      const counts = popular ? (state.loaded ? state.counts : null) : state.totalCounts;
      const period = popular ? $('#libPeriod').selectedOptions[0].textContent : '累計';
      const wanted = new Set(list.map((g) => g.id));
      for (const el of [...container.children]) if (!wanted.has(el.dataset.gameId)) el.remove();
      list.forEach((g, i) => {
        const el = card(g),
          ref = container.children[i];
        if (ref !== el) container.insertBefore(el, ref || null);
        const count = el.querySelector('.ap-count');
        const text = countText(g, counts);
        const note = text ? period + 'のプレイ回数 ' + text : '';
        if (count.title !== note) {
          count.title = note;
          const label = text && counts[g.id] >= 100000 ? compact.format(counts[g.id]) + ' 回' : text;
          count.innerHTML = label ? svg('play') + label : '';
          if (text) count.setAttribute('aria-label', note);
          else count.removeAttribute('aria-label');
        }
      });
    }

    function refresh() {
      const q = search.value.trim();
      const favsOnly = tab === 'favorites';
      const inLibrary = tab === 'library';
      const hasRecent = games.some((g) => state.recent[g.id]);
      const home = tab === 'home' && !q;
      historyChip.hidden = !hasRecent;
      $('.ap-tools').classList.toggle('has-history', hasRecent);
      if (!hasRecent && genre === '最近遊んだ') genre = 'すべて';
      clear.hidden = !search.value;
      if (!banner.firstElementChild && home) changeSlide(slide, false);
      news.hidden = !home || !lead || genre !== 'すべて';
      showHoliday = home && genre === 'すべて';
      holiday.hidden = !showHoliday;
      feature.hidden = !home || !picks.length;
      if (host.spotlight) host.spotlight.hidden = !home || genre !== 'すべて';
      if (host.quickPlay) host.quickPlay.hidden = !home;
      const list = entries.filter((g) => {
        if (favsOnly && !isFavorite(g.id)) return false;
        if (g.dev && !(inLibrary || favsOnly || q || genre !== 'すべて')) return false;
        if (genre === '最近遊んだ' && !state.recent[g.id]) return false;
        if (genre !== 'すべて' && genre !== '最近遊んだ' && gameGenre(g) !== genre) return false;
        return !q || host.matches(g, q);
      });
      const mode = genre === '最近遊んだ' ? 'recent' : sort;
      current =
        mode === 'recommended' || (mode === 'popular' && !state.loaded) ? list : host.sorted(list, mode, state);
      if (favsOnly && mode === 'recommended')
        current.sort((a, b) => state.favorites.indexOf(a.id) - state.favorites.indexOf(b.id));
      const showHeading = !home;
      $('.ap-reader').hidden = showHeading;
      $('.ap-heading').hidden = !showHeading;
      $('.ap-heading h1').textContent = q
        ? favsOnly
          ? 'お気に入りの検索結果'
          : '検索結果'
        : favsOnly
          ? 'お気に入り'
          : 'ゲーム一覧';
      $('.ap-heading span').textContent = current.length + '作品';
      const status = $('.ap-status');
      if (status.textContent !== current.length + '作品') status.textContent = current.length + '作品';
      $('.ap-shuffle').disabled = !current.length;
      $('.ap-arrange .ap-sort').hidden = genre === '最近遊んだ';
      $('.ap-tools').classList.toggle('is-catalog', home);
      $('#libSort').value = sort;
      $('.ap-sort span').textContent = sorts[sort];
      $('.ap-period').hidden = mode !== 'popular';
      $('#libPeriod').value = state.period;
      $('.ap-period span').textContent = state.loaded ? 'プレイ回数が多い順' : state.status;
      for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.libGenre === genre));
      const noFavs = favsOnly && !state.favorites.some((id) => registered.has(id));
      $('.ap-tools').hidden = noFavs;
      if (noFavs) $('.ap-period').hidden = true;
      $('.ap-empty').hidden = !!current.length;
      if (!current.length) {
        $('.ap-empty').innerHTML = noFavs
          ? `${svg('heart')}<h2>お気に入りはまだありません</h2><p>ゲームのハートを押すと、ここに追加できます。</p><button type="button" data-browse>ゲームを探す</button>`
          : `${svg('search')}<h2>ゲームが見つかりません</h2><p>別のキーワードやジャンルでお試しください。</p><button type="button" data-reset>絞り込みを解除</button>${host.catalogHref ? '<div class="ap-other-modes"><a href="/games.html#local">1台で2人</a><a href="/games.html#online">オンライン</a><a href="/games.html#practice">練習する</a></div>' : ''}`;
      }
      reconcile(grid, current, mode === 'popular');
      const showDev = dev.length && home && genre === 'すべて';
      $('.ap-dev').hidden = !showDev;
      if (showDev) reconcile($('.ap-dev .ap-grid'), dev);
      syncHearts(deck);
      host.onFilter?.(!!q || genre !== 'すべて');
    }

    const choices = () => (deck.isConnected && current.length ? current : released);
    function show(id, shuffle = false) {
      const g = registered.get(id);
      if (!g) return;
      if (!dialog.open) openerEl = document.activeElement;
      const extra = host.details(g);
      const total = countText(g);
      const meta = [g.dev ? '開発中' : gameGenre(g), g.timeLabel, total && '累計 ' + total].filter(Boolean);
      dialog.innerHTML = `
        <div class="ap-detail-art"></div>
        <button type="button" class="ap-dismiss" aria-label="閉じる" data-lib-close>${svg('close')}</button>
        <div class="ap-detail-body">
          <h2 id="apGameTitle">${esc(g.title)}</h2>
          <p class="ap-meta">${meta.map(esc).join('　·　')}</p>
          <p>${esc(g.description)}</p>
          ${extra.help ? `<div class="ap-rules"><h3>遊び方</h3><p>${esc(extra.help)}</p>${extra.tip ? `<h3>攻略のコツ</h3><p>${esc(extra.tip)}</p>` : ''}</div>` : ''}
          <div class="ap-links">
            ${extra.guide ? `<a href="${esc(extra.guide)}">${extra.help ? '詳しい遊び方' : '遊び方'}${svg('next')}</a>` : ''}
            ${extra.practice ? `<a class="ap-practice" href="${esc(extra.practice)}">${svg('play')}練習する</a>` : ''}
            ${extra.board ? `<button type="button" data-board="${extra.board}">ランキング${svg('next')}</button>` : ''}
            ${extra.achievement ? `<button type="button" data-achievement="${id}">${esc(extra.achievement)}${svg('next')}</button>` : ''}
          </div>
          ${host.quickPlay ? '<p class="ap-privacy">プレイ速報・総合ランキングは初期設定でオンです。ゲームごとに成績の公開条件が異なります。<a href="/privacy-policy.html#rankings">記録の公開範囲</a></p>' : ''}
        </div>
        <div class="ap-detail-actions">
          <div class="ap-cta">${play(g)}${favorite(g)}</div>
          ${shuffle && choices().length > 1 ? `<button class="ap-again" type="button" data-pick>${svg('dice')}もう一度選ぶ</button>` : ''}
        </div>`;
      dialog.querySelector('.ap-detail-art').append(picture(g, 'landscape'));
      if (!host.art) window.asobiPreview?.(dialog.querySelector('.ap-detail-art'), g);
      if (!dialog.open) dialog.showModal();
      dialog.querySelector('.ap-detail-body').scrollTop = 0;
      dialog
        .querySelector(shuffle && choices().length > 1 ? '[data-pick]' : '[data-lib-close]')
        .focus({ preventScroll: true });
    }

    function pick() {
      const eligible = choices();
      if (!eligible.length) return null;
      const pool = eligible.length > 1 ? eligible.filter((g) => g.id !== lastPick) : eligible;
      const choice = pool[Math.floor(Math.random() * pool.length)];
      lastPick = choice.id;
      show(lastPick, true);
      return choice;
    }

    function clearSearch() {
      search.value = '';
      clear.hidden = true;
    }
    function reset() {
      genre = 'すべて';
      clearSearch();
      $('.ap-filters').scrollLeft = 0;
    }
    function searchMode(open) {
      top.classList.toggle('is-searching', open);
      opener.setAttribute('aria-expanded', String(open));
    }
    function go(k) {
      if (k === tab) window.scrollTo({ top: 0, behavior: 'instant' });
      reset();
      searchMode(false);
      host.navigate(k);
    }
    function filterSearch() {
      if (!deck.isConnected) {
        genre = 'すべて';
        host.navigate('library');
        return;
      }
      refresh();
      if (scrollY > header.offsetHeight) window.scrollTo({ top: 0, behavior: 'instant' });
    }

    function click(e) {
      const t = e.target.closest('button, a');
      if (!t) return;
      const d = t.dataset;
      if (d.libTab && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        go(d.libTab);
        return;
      }
      if (d.play) host.played?.(d.play);
      if (d.libFav) {
        const index = current.findIndex((g) => g.id === d.libFav);
        host.toggle(d.libFav);
        if (!t.isConnected && !dialog.open) {
          (
            grid.children[Math.min(index, grid.children.length - 1)]?.querySelector('.ap-favorite') ||
            $('[data-browse]')
          )?.focus({ preventScroll: true });
        } else if (t.isConnected && t !== document.activeElement && e.detail === 0)
          t.focus({ preventScroll: true });
      }
      if (d.libOpen) show(d.libOpen);
      if (d.libGenre) {
        genre = d.libGenre;
        refresh();
        const strip = t.parentElement,
          x = t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2;
        strip.scrollTo({ left: x, behavior: fine.matches ? 'smooth' : 'instant' });
      }
      if (d.step) changeSlide(slide + Number(d.step));
      if (d.index !== undefined && slide !== Number(d.index)) changeSlide(Number(d.index));
      if (t.matches('.ap-shuffle,[data-pick]')) pick();
      if (t.hasAttribute('data-browse')) go('home');
      if (t.hasAttribute('data-reset')) {
        reset();
        refresh();
        chips[0].focus({ preventScroll: true });
      }
      if (t.hasAttribute('data-lib-close')) dialog.close();
      if (d.board || d.achievement) {
        dialog.close();
        host.link(d.board, d.achievement);
      }
    }

    nav.addEventListener('click', click);
    deck.addEventListener('click', click);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        const { left, top, right, bottom } = dialog.getBoundingClientRect();
        if (e.clientX < left || e.clientY < top || e.clientX > right || e.clientY > bottom) dialog.close();
      } else click(e);
    });
    dialog.addEventListener('close', () => {
      if (openerEl?.isConnected) openerEl.focus({ preventScroll: true });
      else if (deck.isConnected)
        (grid.querySelector('button') || $('[data-browse]'))?.focus({ preventScroll: true });
      else {
        const id = openerEl?.dataset.libOpen || openerEl?.dataset.open;
        if (registered.has(id))
          root
            .querySelector('[data-lib-open="' + id + '"],[data-open="' + id + '"]')
            ?.focus({ preventScroll: true });
      }
    });
    $('#libSort').addEventListener('change', (e) => {
      sort = e.target.value;
      refresh();
    });
    $('#libPeriod').addEventListener('change', (e) => host.period(e.target.value));
    search.addEventListener('compositionstart', () => {
      composing = true;
    });
    search.addEventListener('compositionend', () => {
      composing = false;
      filterSearch();
    });
    search.addEventListener('input', (e) => {
      if (!e.isComposing && !composing) filterSearch();
    });
    search.addEventListener('keydown', (e) => {
      if (composing || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (search.value) {
          clearSearch();
          filterSearch();
        } else {
          searchMode(false);
          search.blur();
          opener.focus();
        }
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        search.blur();
      }
    });
    clear.addEventListener('click', () => {
      clearSearch();
      filterSearch();
      search.focus();
    });
    opener.addEventListener('click', () => {
      const open = !top.classList.contains('is-searching');
      searchMode(open);
      if (open) search.focus();
      else if (search.value) {
        clearSearch();
        filterSearch();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (
        e.key !== '/' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        e.target.closest('input,textarea,select,[contenteditable]') ||
        document.querySelector('dialog[open]')
      )
        return;
      e.preventDefault();
      searchMode(true);
      search.focus();
      search.select();
    });
    // Keep the slide controls stationary. A swipe can cancel the synthetic
    // click for the next touch on mobile, so recognize a short dot tap here too.
    let touch = null;
    feature.addEventListener(
      'touchstart',
      (e) => {
        const finger = e.touches[0];
        touch =
          e.touches.length === 1
            ? { x: finger.clientX, y: finger.clientY, index: e.target.closest('[data-index]')?.dataset.index }
            : null;
      },
      { passive: true },
    );
    feature.addEventListener(
      'touchcancel',
      () => {
        touch = null;
      },
      { passive: true },
    );
    feature.addEventListener('touchend', (e) => {
      if (!touch || !e.changedTouches.length) return;
      const { x, y, index } = touch;
      touch = null;
      const dx = e.changedTouches[0].clientX - x,
        dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (e.cancelable) e.preventDefault();
        changeSlide(slide - Math.sign(dx));
      } else if (index !== undefined && Math.hypot(dx, dy) < 12 && slide !== Number(index)) {
        changeSlide(Number(index));
      }
    });
    feature.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        changeSlide(slide + (e.key === 'ArrowLeft' ? -1 : 1));
        if (!feature.contains(document.activeElement))
          feature.querySelector('[aria-current=true]').focus({ preventScroll: true });
      }
    });

    main.setAttribute('data-play-home', '');
    return {
      pick,
      show,
      clearFilters() {
        reset();
        searchMode(false);
      },
      update(next, snapshot) {
        if (tab !== next && dialog.open) dialog.close();
        if (tab !== next && (next === 'profile' || next === 'ranking')) {
          reset();
          searchMode(false);
        }
        tab = next;
        state = snapshot;
        if (dialog.open) syncHearts(dialog);
        for (const a of nav.children) {
          if (a.dataset.libTab === (tab === 'library' ? 'home' : tab)) a.setAttribute('aria-current', 'page');
          else a.removeAttribute('aria-current');
        }
        if (!['home', 'favorites', 'library'].includes(tab)) return false;
        if (deck.parentNode !== root) root.replaceChildren(deck);
        refresh();
        return true;
      },
    };
  };
})();
