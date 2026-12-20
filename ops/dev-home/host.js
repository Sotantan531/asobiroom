function startLibrary(sharedCatalog, games, screens) {
  const read = (k, d) => {
      try {
        return JSON.parse(localStorage.getItem(k)) ?? d;
      } catch {
        return d;
      }
    },
    write = (k, v) => {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    };
  const fk = 'asobiroom.library.dev.favorites.v1',
    rk = 'asobiroom.library.dev.recent.v1',
    tk = 'asobiroom.library.dev.theme.v1';
  const fv = read(fk, []),
    rc = read(rk, {});
  let fav = new Set(Array.isArray(fv) ? fv : []),
    recent = rc && typeof rc === 'object' ? rc : {},
    tab = 'home',
    period = 'week',
    counts = null,
    totalCounts = null,
    status = '人気データを取得中…',
    seq = 0;
  const $ = (s) => document.querySelector(s);
  const labels = {
    home: 'ホーム',
    library: 'ライブラリ',
    favorites: 'お気に入り',
    ranking: 'ランキング',
    profile: 'マイページ',
  };

  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const game = (id) => games.find((g) => g.id === id);

  const guideIds = { 'zero-dive': 'shinkai', 'dobon-quiz': 'dobon', 'sector-01': 'sector09' };

  function periods() {
    return (
      '<select class="select" id="period" aria-label="人気の集計期間">' +
      [
        ['day', '今日'],
        ['week', '今週'],
        ['month', '月間'],
        ['all', '全期間'],
      ]
        .map(
          ([v, n]) => '<option value="' + v + '" ' + (period === v ? 'selected' : '') + '>' + n + '</option>',
        )
        .join('') +
      '</select>'
    );
  }
  function popular() {
    return games
      .filter((g) => !g.dev)
      .sort((a, b) => (Number(counts?.[b.id]) || 0) - (Number(counts?.[a.id]) || 0));
  }

  function intro(k, sub) {
    return '<div class="intro"><h1>' + k + '</h1><p>' + sub + '</p></div>';
  }

  function setTab(k) {
    if (!Object.hasOwn(labels, k)) return;
    $('#profileMenu').open = false;
    if (k !== 'profile') pv = 'overview';
    tab = k;
    render();
    window.scrollTo(0, 0);
    try {
      sessionStorage.setItem('library-dev-tab', k);
    } catch {}
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#profileMenu')) $('#profileMenu').open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('#profileMenu').open = false;
  });

  async function load() {
    const n = ++seq;
    counts = null;
    status = '人気データを取得中…';
    render();
    try {
      const res = await fetch('/dev/home-library/popularity?period=' + period, { cache: 'no-store' });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (n !== seq) return;
      const raw = data.periods?.[period === 'day' ? 'today' : period]?.games;
      const all = data.periods?.all?.games;
      if (all && typeof all === 'object')
        totalCounts = { ...all, 'sector-01': all['sector-01'] ?? all['sector-09'] };
      if (!raw || typeof raw !== 'object') throw Error();
      counts = { ...raw, 'sector-01': raw['sector-01'] ?? raw['sector-09'] ?? 0 };
      status = '本番の公開集計データ（閲覧のみ） · プレイ開始回数順';
    } catch {
      if (n !== seq) return;
      status = '人気データ未取得 · おすすめ順で表示しています。';
    }
    render();
  }

  const arc = window.devArcade;
  // Only existing DEV tracker participants can earn XP. Opening a preview
  // still updates the library's recent list, without recording a fake start.
  const tracked = games.filter((g) => g.tracked);
  let pv = 'overview',
    ag = '',
    rm = 'popular',
    rb = 'bowling',
    rp = 'week',
    rd = null,
    rs = '',
    rq = 0;
  const bar = (n, m) =>
    '<div class="bar"><i style="width:' + Math.min(100, Math.max(0, m ? (100 * n) / m : 0)) + '%"></i></div>';
  const rows = (a) =>
    '<div class="alist">' +
    a
      .map(
        (x) =>
          '<div class="arow ' +
          (x.earned ? '' : x.available ? 'locked' : 'pending') +
          '"><span>' +
          (x.earned ? '🏆' : x.available ? '🔒' : '◷') +
          '</span><span><b>' +
          esc(x.title) +
          '</b><small>' +
          esc(x.desc) +
          (x.available ? '' : ' · 判定連携待ち') +
          '</small></span><small>' +
          x.xp +
          ' XP</small></div>',
      )
      .join('') +
    '</div>';
  const back = '<div class="tools"><button class="action" data-pv="overview">‹ プロフィール</button></div>';
  function profileHtml() {
    const s = arc.summary(),
      p = s.profile,
      head = intro('マイページ', 'この端末のDEV記録 · 実績連携 ' + tracked.length + '作品');
    if (pv === 'ach')
      return (
        head +
        back +
        '<div class="tools"><select class="select" id="ag"><option value="">連携ゲームすべて</option>' +
        tracked
          .map(
            (g) =>
              '<option value="' +
              g.id +
              '" ' +
              (ag === g.id ? 'selected' : '') +
              '>' +
              esc(g.title) +
              '</option>',
          )
          .join('') +
        '</select></div><div class="pbox"><b>実績コレクション ' +
        s.earned +
        ' / ' +
        s.total +
        '</b>' +
        bar(s.earned, s.total) +
        '<small class="muted">判定連携待ち ' +
        s.pending +
        ' 件は分母に含めません。</small></div>' +
        tracked
          .filter((g) => !ag || g.id === ag)
          .map((g) => {
            const a = arc.list(g.id),
              n = a.filter((x) => x.earned).length,
              m = a.filter((x) => x.available).length;
            return (
              '<div class="pbox"><h3>' +
              esc(g.title) +
              ' · ' +
              n +
              ' / ' +
              m +
              '</h3>' +
              bar(n, m) +
              rows(a) +
              '</div>'
            );
          })
          .join('')
      );
    if (pv === 'history')
      return (
        head +
        back +
        '<div class="ranklist">' +
        (s.history.length
          ? s.history
              .slice(0, 100)
              .map(
                (e) =>
                  '<div class="rankrow"><span>' +
                  esc(game(e.game)?.title || e.game) +
                  '<br><small>' +
                  new Date(e.time).toLocaleString('ja-JP') +
                  '</small></span><small>' +
                  (e.action === 'clear' ? '完了・クリア' : '開始') +
                  '</small></div>',
              )
              .join('')
          : '<p class="muted">まだ記録がありません。</p>') +
        '</div>'
      );
    if (pv === 'stats') {
      const b = arc.best();
      return (
        head +
        back +
        '<div class="pbox"><h3>自己ベスト</h3><p>ボウリング：' +
        (b.bowling === null ? '未記録' : b.bowling + '点') +
        '</p><p>ホームラン：' +
        (b.impact === null ? '未記録' : b.impact + 'pt') +
        '</p><p>隔離区画02：' +
        (b.sector02.length ? Math.min(...b.sector02).toFixed(1) + '秒' : '未記録') +
        '</p></div><div class="ranklist">' +
        tracked
          .map(
            (g) =>
              '<button class="rankrow" data-ag="' +
              g.id +
              '"><span>' +
              esc(g.title) +
              '</span><small>' +
              (s.games[g.id]?.start || 0) +
              '開始 / ' +
              (s.games[g.id]?.clear || 0) +
              '完了</small></button>',
          )
          .join('') +
        '</div>'
      );
    }
    return (
      head +
      '<div class="pbox"><div class="phead"><div class="avatar" data-frame="' +
      esc(p.frame) +
      '">' +
      esc(p.avatar) +
      '</div><div style="flex:1;min-width:0"><h2>' +
      esc(p.name) +
      '</h2><small class="muted">Lv. ' +
      s.level +
      ' · プレイヤー</small>' +
      bar(s.xp - s.min, s.max - s.min) +
      '<small class="muted">' +
      s.xp +
      ' / ' +
      s.max +
      ' XP</small></div><button class="action" data-edit>編集</button></div>' +
      (p.bio ? '<p class="muted" style="overflow-wrap:anywhere">' + esc(p.bio) + '</p>' : '') +
      '<div class="pmetrics">' +
      [
        ['総プレイ開始', s.starts],
        ['獲得実績', s.earned + '/' + s.total],
        ['プレイ作品', s.played + '/' + tracked.length],
      ]
        .map(([k, v]) => '<div><b>' + v + '</b><small>' + k + '</small></div>')
        .join('') +
      '</div><div class="alist"><button class="rankrow" data-pv="ach">🏆 実績コレクション <span></span>›</button><button class="rankrow" data-pv="stats">▥ プレイ統計・自己ベスト <span></span>›</button><button class="rankrow" data-pv="history">◷ プレイ履歴 <span></span>›</button><button class="rankrow" data-rm="xp">♜ 公開XPランキング <span></span>›</button></div></div><div class="pbox"><h3>最近解除した実績</h3>' +
      rows(
        tracked
          .flatMap((g) => arc.list(g.id))
          .filter((a) => a.earned)
          .sort((a, b) => s.unlocked[b.key] - s.unlocked[a.key])
          .slice(0, 5),
      ) +
      (s.earned ? '' : '<p class="muted">ゲームを実際に遊ぶと解除されます。</p>') +
      '</div>'
    );
  }
  function editProfile() {
    $('#profileMenu').open = false;
    window.openProfileStudio({ arc, dialog: $('#detail'), render });
  }
  const boards = {
    bowling: 'ボウリング · 本番',
    impact: 'ホームラン · 通常',
    impactHard: 'ホームラン · ハード',
    zero: '深海ゼロダイブ',
  };
  function rankingHtml() {
    const tabs =
      '<div class="ranktabs">' +
      [
        ['popular', 'ゲーム人気'],
        ['xp', '総合XP'],
        ['score', 'ゲーム別スコア'],
      ]
        .map(
          ([k, t]) =>
            '<button class="chip" data-rm="' + k + '" aria-pressed="' + (rm === k) + '">' + t + '</button>',
        )
        .join('') +
      '</div>';
    if (rm === 'popular')
      return (
        intro('ランキング', 'プレイ開始回数による人気ランキング') +
        tabs +
        '<div class="tools">' +
        periods() +
        '</div><p class="status">' +
        esc(status) +
        '</p>' +
        (counts
          ? '<div class="ranklist">' +
            popular()
              .map(
                (g, i) =>
                  '<button class="rankrow" data-open="' +
                  g.id +
                  '"><strong>' +
                  (i + 1) +
                  '</strong><span>' +
                  esc(g.title) +
                  '</span><small>' +
                  Number(counts[g.id] || 0).toLocaleString() +
                  ' 回</small></button>',
              )
              .join('') +
            '</div>'
          : '<div class="empty">データ取得待ち</div>')
      );
    return (
      intro('ランキング', '本番公開データの閲覧のみ') +
      tabs +
      '<div class="tools">' +
      (rm === 'xp'
        ? '<select id="rp" class="select">' +
          [
            ['day', '今日'],
            ['week', '週間'],
            ['month', '月間'],
            ['all', '全期間'],
          ]
            .map(
              ([k, t]) => '<option value="' + k + '" ' + (rp === k ? 'selected' : '') + '>' + t + '</option>',
            )
            .join('') +
          '</select>'
        : '<select id="rb" class="select">' +
          Object.entries(boards)
            .map(
              ([k, t]) => '<option value="' + k + '" ' + (rb === k ? 'selected' : '') + '>' + t + '</option>',
            )
            .join('') +
          '</select>') +
      '</div><p class="status">' +
      esc(rs) +
      '</p>' +
      (rd
        ? '<div class="ranklist">' +
          (rd.length
            ? rd
                .map(
                  (r, i) =>
                    '<div class="rankrow"><strong>' +
                    (i + 1) +
                    '</strong><span>' +
                    esc(r.name) +
                    '</span><small>' +
                    Number(r[rm === 'xp' ? 'xp' : 'score']).toLocaleString() +
                    (rm === 'xp' ? ' XP' : ' 点') +
                    '</small></div>',
                )
                .join('')
            : '<p class="muted">公開記録なし</p>') +
          '</div>'
        : '') +
      '<p class="note">DEV実績数のランキングはサーバー検証基盤との連携待ちです。</p>'
    );
  }
  async function loadRank() {
    if (rm === 'popular') return;
    const n = ++rq;
    rd = null;
    rs = '取得中…';
    render();
    try {
      const r = await fetch(
        '/dev/home-library/ranks?' + (rm === 'xp' ? 'kind=xp&period=' + rp : 'kind=score&board=' + rb),
        { cache: 'no-store' },
      );
      if (!r.ok) throw Error();
      const a = await r.json();
      if (n !== rq) return;
      if (!Array.isArray(a.rows)) throw Error();
      rd = a.rows;
      rs = '本番公開データ · 上位20件';
    } catch {
      if (n !== rq) return;
      rs = 'ランキング取得に失敗しました。';
    }
    render();
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pv],[data-ag],[data-edit],[data-rm],[data-rb]');
    if (!t) return;
    if (t.hasAttribute('data-edit')) editProfile();
    if (t.dataset.pv) {
      pv = t.dataset.pv;
      ag = '';
      setTab('profile');
    }
    if (t.dataset.ag) {
      if ($('#detail').open) $('#detail').close();
      pv = 'ach';
      ag = t.dataset.ag;
      setTab('profile');
    }
    if (t.dataset.rm) {
      rm = t.dataset.rm;
      rq++;
      setTab('ranking');
      if (rm !== 'popular') loadRank();
    }
    if (t.dataset.rb) {
      if ($('#detail').open) $('#detail').close();
      rm = 'score';
      rb = t.dataset.rb;
      setTab('ranking');
      loadRank();
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'ag') {
      ag = e.target.value;
      render();
    }
    if (e.target.id === 'rb') {
      rb = e.target.value;
      loadRank();
    }
    if (e.target.id === 'rp') {
      rp = e.target.value;
      loadRank();
    }
  });
  window.addEventListener('pageshow', () => {
    arc.sync();
    render();
  });
  const media = matchMedia('(prefers-color-scheme: dark)');
  const theme = document.createElement('select');
  theme.setAttribute('aria-label', '外観');
  theme.innerHTML =
    '<option value="system">端末に合わせる</option><option value="light">ライト</option><option value="dark">ダーク</option>';
  const previous = read(tk, 'system');
  theme.value = ['dark', 'light'].includes(previous) ? previous : 'system';
  function applyTheme() {
    document.documentElement.dataset.theme =
      theme.value === 'system' ? (media.matches ? 'dark' : 'light') : theme.value;
  }
  theme.addEventListener('change', () => {
    write(tk, theme.value);
    applyTheme();
  });
  media.addEventListener?.('change', applyTheme);
  applyTheme();

  const boardFor = { bowling: 'bowling', 'homerun-impact': 'impact', 'zero-dive': 'zero' };
  const ui = window.createAsobiHome({
    header: $('body > header'),
    brand: $('.brand'),
    actions: [$('#profileMenu')],
    theme,
    root: $('#main'),
    games,
    sorts: { ...sharedCatalog.SORTS, name: '名前順' },
    genre: (g) => g.genre,
    matches: (g, q) =>
      sharedCatalog.matchesSearch(
        { ...g, description: [g.description, g.alias, g.dev ? '開発中 DEV' : ''].join(' ') },
        q,
      ),
    sorted: (list, mode, s) =>
      mode === 'name'
        ? list.sort((a, b) => a.title.localeCompare(b.title, 'ja'))
        : sharedCatalog.selectGames(list, { ...s, sort: mode, favorites: fav }),
    navigate(k) {
      if (k === 'profile') pv = 'overview';
      setTab(k);
    },
    period: (p) => {
      period = p;
      load();
    },
    toggle(id) {
      fav.has(id) ? fav.delete(id) : fav.add(id);
      write(fk, [...fav]);
      render();
    },
    played(id) {
      recent[id] = Date.now();
      write(rk, recent);
      try {
        sessionStorage.setItem('library-dev-tab', tab);
      } catch {}
    },
    screenshot: (g) => screens[g.id],
    genres: [
      ['ボード', 'board'],
      ['スロット', 'reel'],
    ],
    details(g) {
      const available = g.tracked ? arc.list(g.id).filter((a) => a.available) : [];
      return {
        board: boardFor[g.id],
        help: g.how,
        tip: g.tip,
        guide: !g.dev ? 'https://asobiroom.net/games.html#' + (guideIds[g.id] || g.id) : '',
        achievement: available.length
          ? '実績 ' + available.filter((a) => a.earned).length + ' / ' + available.length
          : '',
      };
    },
    link(board, id) {
      if (id) {
        pv = 'ach';
        ag = id;
        setTab('profile');
      } else if (board) {
        rm = 'score';
        rb = board;
        setTab('ranking');
        loadRank();
      }
    },
  });
  function render() {
    const me = arc.summary().profile;
    $('#profileName').textContent = me.name;
    if (
      !ui.update(tab, {
        period,
        loaded: !!counts,
        counts: counts || {},
        totalCounts,
        favorites: [...fav],
        recent,
        status,
      })
    ) {
      $('#main').innerHTML = tab === 'profile' ? profileHtml() : rankingHtml();
      if ($('#period'))
        $('#period').onchange = (e) => {
          period = e.target.value;
          load();
        };
    }
    window.paintProfile(me);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-open],[data-close]');
    if (!t) return;
    if (t.dataset.tab === 'profile') pv = 'overview';
    if (t.dataset.tab === 'home') $('a[data-lib-tab=home]').click();
    else if (t.dataset.tab) setTab(t.dataset.tab);
    if (t.dataset.open) ui.show(t.dataset.open);
    if (t.hasAttribute('data-close')) $('#detail').close();
  });

  try {
    tab = sessionStorage.getItem('library-dev-tab') || 'home';
    if (!Object.hasOwn(labels, tab)) tab = 'home';
  } catch {}
  render();
  load();
}
