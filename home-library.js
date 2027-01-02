/* Production library UI. Existing catalog, profile, ranking and records remain authoritative. */
(() => {
  'use strict';
  const c = window.asobiCatalog,
    p = window.asobiPlayer,
    main = document.querySelector('body>main'),
    hub = document.querySelector('#asobiCommunity'),
    shelf = document.querySelector('#shelf');
  if (
    !c?.snapshot ||
    !window.createAsobiHome ||
    !document.querySelector('body > header .asobi-brand') ||
    !document.querySelector('.asobi-theme-select') ||
    !getComputedStyle(document.documentElement).getPropertyValue('--ap-installed') ||
    !p ||
    !main ||
    !hub ||
    !shelf ||
    !document.querySelector('#arcadeProfile') ||
    typeof HTMLDialogElement === 'undefined' ||
    typeof HTMLDialogElement.prototype.showModal !== 'function'
  )
    return;
  const $ = (s) => document.querySelector(s),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
      );
  const actual = new Map([...shelf.querySelectorAll('[data-game]')].map((x) => [x.dataset.game, x]));
  const profileLink = document.querySelector('.catalog-privacy-note a[href="/privacy-policy.html#profile"]');
  if (profileLink) profileLink.href = '/#arcadeCommunityPublish';
  const games = c.games.filter((g) => actual.has(g.id));
  const spotlight = document.getElementById('guidePicks');
  const exercises = new Set(
    [...(spotlight?.querySelectorAll('.picks-grid a[href]') || [])].map((link) => link.getAttribute('href')),
  );
  const quickPlay = document.getElementById('quickPlay');
  const allOriginal = [...main.children].filter((x) => x !== hub && x !== spotlight && x !== quickPlay);
  const view = document.createElement('section');
  view.id = 'libView';
  main.prepend(view);
  const tabs = {
      home: 'ホーム',
      library: 'ライブラリ',
      favorites: 'お気に入り',
      ranking: 'ランキング',
      profile: 'マイページ',
    },
    hash = {
      home: '#home',
      library: '#library',
      favorites: '#favorites',
      ranking: '#arcadeRankings',
      profile: '#arcadeProfile',
    };
  const rankCard = $('#arcadeRankings'),
    profileCard = $('#arcadeProfile'),
    feedCard = $('#arcadeFeed')?.closest('.arcade-card'),
    missionCard = $('#arcadeMissions')?.closest('.arcade-card'),
    achCard = $('#arcadeAchievementCount')?.closest('.arcade-card'),
    pwaCard = $('#arcadeInstall')?.closest('.arcade-card');
  const communityCards = [...hub.querySelectorAll('.arcade-grid>.arcade-card')];
  const profileEdit = document.createElement('details');
  profileEdit.className = 'lib-profile-edit';
  profileEdit.innerHTML =
    '<summary>プロフィール編集</summary><div class="lib-edit-preview"><span class="arcade-avatar" id="libPreviewAvatar"></span><div><strong id="libPreviewName"></strong><div class="lib-note">アイコンとフレームを選択すると即時反映</div></div></div>';
  const form = $('#arcadeProfileForm'),
    privacy = profileCard.querySelector('.arcade-auto-note');
  if (form && privacy) {
    form.before(profileEdit);
    let next = form;
    while (next && next !== privacy) {
      const n = next.nextElementSibling;
      profileEdit.append(next);
      next = n;
    }
  }
  function preview() {
    const me = p.get();
    $('#libPreviewAvatar').textContent = me.avatar;
    $('#libPreviewAvatar').dataset.frame = me.frame;
    $('#libPreviewName').textContent = me.name;
  }
  preview();
  addEventListener('asobi:player-updated', preview);
  const title = (a, b) => '<div class="lib-intro"><h1>' + a + '</h1><p>' + b + '</p></div>';
  let tab = 'home',
    rankMode = 'xp',
    rankBoard = 'bowling',
    rankData = null,
    rankStatus = '',
    rankSeq = 0;
  const scrollPositions = new Map();
  const genreLabel = (g) =>
    g.id.startsWith('sector-')
      ? 'ホラー'
      : ['crystal-pop', 'shogi', 'reversi', 'yacht'].includes(g.id)
        ? 'パズル'
        : g.genre === 'パズル・脳トレ'
          ? 'クイズ'
          : g.genre === 'スポーツ・体感'
            ? 'スポーツ'
            : g.genre === 'シミュレーション・その他'
              ? 'その他'
              : 'アクション';
  function periodSelect(s) {
    return (
      '<select id="rankPeriod" aria-label="人気の集計期間">' +
      [
        ['day', '今日'],
        ['week', '週間'],
        ['month', '月間'],
        ['all', '全期間'],
      ]
        .map(
          ([v, n]) => '<option value="' + v + '" ' + (s.period === v ? 'selected' : '') + '>' + n + '</option>',
        )
        .join('') +
      '</select>'
    );
  }
  function ranked(s) {
    return c.selectGames(games, { sort: 'popular', counts: s.counts });
  }
  const scoreBoards = {
    'ore-sushi': ['俺は回転寿司。 · 全ネタ', '/api/ore-sushi?period=all&fish=-1'],
    bowling: ['ボウリング · 本番', '/api/sports-ranks?board=bowling-standard-v1'],
    impact: ['ホームラン · 通常', '/api/sports-ranks?board=impact-normal-v1'],
    impactHard: ['ホームラン · ハード', '/api/sports-ranks?board=impact-hard-v1'],
    zero: ['深海ゼロダイブ', '/api/zero-ranking'],
    yacht: ['ヨット · ひとりで遊ぶ', '/api/sports-ranks?board=yacht-solo-v1'],
  };
  // A tie shares the same position as on the game's own national board.
  function scorePosition(row, index) {
    if (rankBoard !== 'ore-sushi') return index + 1;
    return rankData.findIndex((r) => r.score === row.score) + 1;
  }
  function rankHtml(s) {
    const buttons =
      '<div class="lib-chips">' +
      [
        ['xp', '総合XP'],
        ['popular', 'ゲーム人気'],
        ['score', 'ゲーム別スコア'],
      ]
        .map(
          ([k, n]) =>
            '<button data-lib-rank="' + k + '" aria-pressed="' + (rankMode === k) + '">' + n + '</button>',
        )
        .join('') +
      '</div>';
    if (rankMode === 'xp') return title('ランキング', 'みんなのプレイ記録') + buttons;
    if (rankMode === 'popular')
      return (
        title('ランキング', 'ゲームのプレイ開始回数') +
        buttons +
        '<div class="lib-head"><h2>人気順</h2>' +
        periodSelect(s) +
        '</div><p class="lib-note">' +
        esc(s.status) +
        '</p>' +
        (s.loaded
          ? '<div class="lib-panel">' +
            ranked(s)
              .map(
                (g, i) =>
                  '<button type="button" class="lib-rank-row" data-lib-open="' +
                  esc(g.id) +
                  '"><b>' +
                  (i + 1) +
                  '</b><span>' +
                  esc(g.title) +
                  '</span><small>' +
                  Number(s.counts[g.id] || 0).toLocaleString('ja-JP') +
                  ' 回</small></button>',
              )
              .join('') +
            '</div>'
          : '<div class="lib-empty">集計データが取得できるまで順位は表示しません。</div>')
      );
    return (
      title('ランキング', '本番スコアランキング') +
      buttons +
      '<div class="lib-tools"><select id="libBoard" aria-label="ゲームを選択">' +
      Object.entries(scoreBoards)
        .map(
          ([k, v]) =>
            '<option value="' + k + '" ' + (k === rankBoard ? 'selected' : '') + '>' + v[0] + '</option>',
        )
        .join('') +
      '</select></div><p class="lib-note">' +
      esc(rankStatus) +
      '</p>' +
      (rankData
        ? '<div class="lib-panel">' +
          (rankData.length
            ? rankData
                .map(
                  (r, i) =>
                    '<div class="lib-rank-row"><b>' +
                    scorePosition(r, i) +
                    '</b><span>' +
                    esc(p.publicName(r.name)) +
                    '</span><small>' +
                    Number(r.score).toLocaleString('ja-JP') +
                    ' 点</small></div>',
                )
                .join('')
            : 'まだ記録がありません。') +
          '</div>'
        : '') +
      '<p class="lib-note">ほかのゲームのランキングは各ゲーム画面で確認できます。</p>'
    );
  }
  async function scoreRows(board) {
    const r = await fetch(window.asobiApi(scoreBoards[board][1]), {
      cache: 'no-store',
      credentials: 'omit',
    });
    if (!r.ok) throw Error();
    const data = await r.json();
    const rows = board === 'ore-sushi' ? data?.rows : data;
    if (!Array.isArray(rows)) throw Error();
    return rows.filter((x) => x && typeof x.name === 'string' && Number.isFinite(x.score)).slice(0, 20);
  }
  // Match the game's short memory cache. Switching tabs while a request
  // is in flight reuses it. Never cache errors or write names to storage.
  let sushiBoard;
  function scores(board) {
    if (board !== 'ore-sushi') return scoreRows(board);
    const now = Date.now();
    if (sushiBoard && now < sushiBoard.until) return sushiBoard.rows;
    const rows = scoreRows(board).catch((error) => {
      if (sushiBoard?.rows === rows) sushiBoard = null;
      throw error;
    });
    sushiBoard = { rows, until: now + 15000 };
    return rows;
  }
  async function loadRank() {
    const n = ++rankSeq;
    rankData = null;
    rankStatus = '取得中…';
    render();
    try {
      const rows = await scores(rankBoard);
      if (n !== rankSeq) return;
      rankData = rows;
      rankStatus = '上位20件';
    } catch {
      if (n !== rankSeq) return;
      rankStatus = 'ランキングを取得できませんでした。';
    }
    if (tab === 'ranking') render();
  }

  const ui = window.createAsobiHome({
    header: $('body > header'),
    brand: $('.asobi-brand'),
    theme: $('.asobi-theme-select'),
    actions: [$('.theater-profile'), $('#asobiMenuTrigger')],
    root: view,
    spotlight,
    quickPlay,
    catalogHref: '/games.html',
    games,
    genre: genreLabel,
    sorts: { ...c.SORTS, name: '名前順' },
    matches: (g, q) => c.matchesSearch({ ...g, genre: g.genre + ' ' + genreLabel(g) }, q),
    sorted: (list, mode, s) =>
      mode === 'name'
        ? list.sort((a, b) => a.title.localeCompare(b.title, 'ja'))
        : c.selectGames(list, { ...s, sort: mode, favorites: new Set(s.favorites) }),
    period: c.setPeriod,
    toggle: c.toggleFavorite,
    navigate: setTab,
    details(g) {
      const guide = actual.get(g.id)?.querySelector('.card-guide')?.getAttribute('href');
      const steps = window.AsobiGuides?.[g.id]?.[1];
      return {
        help: steps?.slice(0, 2).join(''),
        tip: steps?.[2],
        guide,
        practice: exercises.has(guide + '#practice') ? guide + '#practice' : null,
        board: { 'ore-sushi': 'ore-sushi', yacht: 'yacht', bowling: 'bowling', 'homerun-impact': 'impact', 'zero-dive': 'zero' }[g.id],
      };
    },
    link(board) {
      rankBoard = board;
      rankMode = 'score';
      setTab('ranking');
      loadRank();
    },
    onFilter: (active) => {
      if (tab === 'home') hub.hidden = active;
    },
  });
  c.pick = ui.pick;
  function render() {
    const s = c.snapshot();
    hub.hidden = !['home', 'ranking', 'profile'].includes(tab);
    for (const x of communityCards)
      x.hidden =
        tab === 'home'
          ? x !== feedCard
          : tab === 'ranking'
            ? !(rankMode === 'xp' && x === rankCard)
            : tab === 'profile'
              ? ![profileCard, missionCard, achCard, pwaCard].includes(x)
              : true;
    if (tab === 'ranking' && rankMode !== 'xp') hub.hidden = true;
    for (const e of p.get().recent || [])
      if (e.action === 'start') {
        const id = e.game === 'sector-09' ? 'sector-01' : e.game;
        s.recent[id] = Math.max(s.recent[id] || 0, e.time || 0);
      }

    if (ui.update(tab, s)) return;
    view.innerHTML = tab === 'ranking' ? rankHtml(s) : title('マイページ', 'プレイ記録とプロフィール');
  }
  function toTab(k, anchor = '') {
    if (!tabs[k]) return;
    scrollPositions.set(tab, window.scrollY);
    tab = k;
    render();
    window.scrollTo({ top: scrollPositions.get(k) || 0, behavior: 'instant' });
    if (anchor === 'dailyPlay' && quickPlay) $('#dailyPlay').open = true;
    if (anchor && anchor !== 'arcadeProfile' && anchor !== 'arcadeRankings')
      requestAnimationFrame(() => {
        const target = anchor === 'arcadeAchievements' ? achCard : $('#' + anchor);
        if (tab !== k) return;
        if (anchor === 'arcadeCommunityPublish') {
          target?.closest('.arcade-auto-note')?.scrollIntoView({ block: 'center', behavior: 'instant' });
          target?.focus({ preventScroll: true });
        } else target?.scrollIntoView({ block: 'start' });
      });
  }
  function fromHash() {
    const h = location.hash.slice(1);
    if (['homeGames', 'shelf', 'asobiCommunity', 'arcadeFeed', 'guidePicks', 'dailyPlay'].includes(h)) ui.clearFilters();
    if (h === 'library' || h === 'homeGames' || h === 'shelf') return toTab('library');
    if (h === 'favorites') return toTab('favorites');
    if (h === 'arcadeRankings') return toTab('ranking');
    if (h === 'arcadeProfile' || h === 'arcadeMissions' || h === 'arcadeAchievements' || h === 'arcadeCommunityPublish') return toTab('profile', h);
    if (h === 'asobiCommunity' || h === 'arcadeFeed' || h === 'guidePicks' || h === 'dailyPlay') return toTab('home', h);
    return toTab('home');
  }
  function setTab(k) {
    if (location.hash === hash[k]) toTab(k);
    else location.hash = hash[k];
  }

  view.addEventListener('click', (e) => {
    const entry = e.target.closest('.lib-rank-row[data-lib-open]');
    if (entry) return ui.show(entry.dataset.libOpen);
    const button = e.target.closest('[data-lib-rank]');
    if (!button) return;
    rankMode = button.dataset.libRank;
    rankSeq++;
    if (rankMode === 'score') loadRank();
    else render();
  });
  view.addEventListener('change', (e) => {
    if (e.target.id === 'rankPeriod') c.setPeriod(e.target.value);
    if (e.target.id === 'libBoard') {
      rankBoard = e.target.value;
      loadRank();
    }
  });
  // A second visit to the same anchor won't fire hashchange, e.g. after closing the quiz.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    const link = event.target.closest('a[href="/#dailyPlay"], a[href="/#arcadeCommunityPublish"]');
    if (!link || link.hash !== location.hash) return;
    event.preventDefault();
    fromHash();
  });
  addEventListener('hashchange', fromHash);
  addEventListener('asobi:catalog-updated', render);
  addEventListener('asobi:player-updated', () => {
    if (tab === 'home' || tab === 'library') render();
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) {
      sushiBoard = null;
      if (tab === 'ranking' && rankMode === 'score' && rankBoard === 'ore-sushi') loadRank();
      else render();
    }
  });
  for (const x of allOriginal) x.hidden = true;
  document.documentElement.setAttribute('data-library-ready', '');
  fromHash();
})();
