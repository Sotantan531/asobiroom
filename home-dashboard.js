/* asobiroom のサイトメニュー。訪問数やプレイ数を壊さず、右ドロワーへ統合。 */
(() => {
  'use strict';
  const activity = window.asobiActivity;
  const player = window.asobiPlayer;
  if (!activity) return;

  const backdrop = document.createElement('div');
  backdrop.className = 'asobi-menu-backdrop';
  backdrop.hidden = true;
  const drawer = document.createElement('aside');
  drawer.className = 'asobi-site-drawer';
  drawer.id = 'asobiSiteDrawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'サイトメニュー');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.inert = true;
  drawer.innerHTML = `
    <div class="asobi-menu-head">
      <div class="theater-drawer-title"><img src="/icon-192.png" alt="" width="34" height="34"><h2>サイトメニュー</h2></div>
      <button type="button" id="asobiMenuClose" class="asobi-menu-close" aria-label="メニューを閉じる">×</button>
    </div>
    <a class="asobi-menu-profile" href="/#arcadeProfile">
      <span class="asobi-menu-profile-avatar" data-frame="classic" id="asobiMenuAvatar" aria-hidden="true">🐣</span>
      <span class="asobi-menu-profile-copy"><small>マイプロフィール <span aria-hidden="true">✎</span></small><strong id="asobiMenuName">ゲスト</strong><span id="asobiMenuLevel">LEVEL 1 · 0 XP</span></span>
      <span class="asobi-menu-arrow" aria-hidden="true">›</span>
    </a>
    <nav class="theater-drawer-quick" aria-label="プレイルーム">      <a href="/#arcadeRankings">ランキング <b aria-hidden="true">↗</b></a>
      <a href="/#arcadeMissions">ミッション <b aria-hidden="true">↗</b></a>
      <a href="/#arcadeFeed">プレイ速報 <b aria-hidden="true">↗</b></a>
    </nav>
    <div class="asobi-menu-section-label">ゲーム</div>
    <nav class="asobi-menu-nav" aria-label="ゲーム">
      <button type="button" class="asobi-menu-main-link asobi-menu-random" id="asobiMenuRandom"><span>🎲</span> おまかせで遊ぶ <b aria-hidden="true">↗</b></button>
      <a class="asobi-menu-main-link" href="/#shelf"><span>▦</span> すべてのゲーム <b aria-hidden="true">›</b></a>
      <a class="asobi-menu-main-link" href="/games.html"><span>📖</span> ゲームの遊び方 <b aria-hidden="true">›</b></a>
      <a class="asobi-menu-main-link" href="/#dailyPlay"><span>☆</span> 今日の一問 <b aria-hidden="true">›</b></a>
      <div class="asobi-menu-games" aria-label="各ゲーム"></div>

    </nav>
    <div class="asobi-menu-section-label">記録</div>
    <details class="asobi-menu-stats" id="asobiMenuStats">
      <summary><span>▥</span><span>サイトの記録<small>訪問回数・みんなのプレイ数</small></span><b aria-hidden="true">⌄</b></summary>
      <div class="asobi-menu-stats-body">
        <div class="asobi-dashboard-total"><span>🏠 サイト訪問回数</span><strong data-count="visits">—</strong></div>
        <div class="asobi-dashboard-heading"><span>ゲーム別プレイ回数</span><button type="button" class="asobi-dashboard-refresh" id="asobiStatsRefresh">↻ 更新</button></div>
        <ul class="asobi-dashboard-list"></ul>
        <p class="asobi-dashboard-status" role="status" aria-live="polite">開くと最新の記録を取得します。</p>
        <p class="asobi-dashboard-note">訪問はタブごとに1回、プレイはゲーム開始時に加算。集計開始前の履歴は含みません。取得できない項目は「—」で表示します。</p>
      </div>
    </details>
    <div class="asobi-menu-footer">
      <a href="/#arcadeCommunityPublish">名前と記録の公開設定</a><a href="/about.html">サイトについて</a><a href="/updates.html">更新履歴</a><a href="/credits.html">制作・素材について</a><a href="/privacy-policy.html">プライバシー</a><a href="/contact.html">お問い合わせ</a>
    </div>`;
  // Keep one set of destinations in the static footer, including without scripts.
  const socials = document.querySelector('body > footer .official-links');
  if (socials) drawer.querySelector('.theater-drawer-quick').after(socials.cloneNode(true));
  // Use the profile registry for both lists. Its IDs match /api/activity
  // (the original sector-09 key still represents the first garden).
  const games = Object.entries(player?.GAMES ?? {});
  const menuGames = drawer.querySelector('.asobi-menu-games');
  const playCounts = drawer.querySelector('.asobi-dashboard-list');
  for (const [id, game] of games) {
    const shortcut = document.createElement('a');
    shortcut.href = game.href;
    shortcut.textContent = game.icon + ' ' + game.name;
    menuGames.append(shortcut);
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = game.href;
    const name = document.createElement('span');
    name.className = 'game-name';
    name.textContent = shortcut.textContent;
    const count = document.createElement('span');
    count.dataset.count = id;
    count.textContent = '—';
    link.append(name, count);
    item.append(link);
    playCounts.append(item);
  }
  document.body.append(backdrop, drawer);

  const trigger = () => document.querySelector('#asobiMenuTrigger');
  const closeButton = drawer.querySelector('#asobiMenuClose');
  const stats = drawer.querySelector('#asobiMenuStats');
  const status = drawer.querySelector('.asobi-dashboard-status');
  const number = n => Number.isFinite(n) && n >= 0 ? n.toLocaleString('ja-JP') : '—';
  let lastLoaded = 0, loading = false, opened = false;

  function syncProfile() {
    if (!player) return;
    const me = player.get();
    const avatar = drawer.querySelector('#asobiMenuAvatar');
    avatar.textContent = me.avatar;
    avatar.dataset.frame = me.frame || 'classic';
    drawer.querySelector('#asobiMenuName').textContent=me.name+(me.loggedOut?'（ログアウト）':'');if(me.role==='admin'){const badge=document.createElement('small');badge.className='asobi-admin-badge';badge.textContent='運営者 · ADMIN';drawer.querySelector('#asobiMenuName').append(badge);}
    drawer.querySelector('#asobiMenuLevel').textContent = 'LEVEL ' + me.level + ' · ' + number(me.xp) + ' XP';
  }
  async function refresh() {
    if (loading) return;
    loading = true;
    status.textContent = '最新の記録を取得中…';
    try {
      await activity.flush();
      const data = await activity.summary();
      drawer.querySelector('[data-count="visits"]').textContent = number(data.visits);
      
      for (const count of playCounts.querySelectorAll('[data-count]')) {
        const id = count.dataset.count;
        const value = data.games?.[id] ?? (id === 'sector-09' ? data.games?.['sector-01'] : undefined);
        count.textContent = number(value);
      }
      lastLoaded = Date.now();
      status.textContent = '集計更新：' + new Date(lastLoaded).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
    } catch {
      status.textContent = '記録を取得できませんでした。少し待ってから更新してね。';
    } finally { loading = false; }
  }
  function setOpen(next) {
    opened = next;
    drawer.classList.toggle('is-open', next);
    document.body.classList.toggle('asobi-menu-open', next);
    backdrop.hidden = !next;
    drawer.inert = !next;
    drawer.setAttribute('aria-hidden', String(!next));
    trigger()?.setAttribute('aria-expanded', String(next));
    if (next) { syncProfile(); closeButton.focus(); }
  }
  function close(restoreFocus = false) {
    if (!opened) return;
    setOpen(false);
    if (restoreFocus) trigger()?.focus();
  }
  document.addEventListener('click', event => {
    if (event.target.closest('#asobiMenuTrigger')) setOpen(!opened);
  });
  closeButton.addEventListener('click', () => close(true));
  backdrop.addEventListener('click', () => close(true));
  drawer.addEventListener('click', event => { if (event.target.closest('a[href]')) close(); });
  document.addEventListener('keydown', event => {
    if (!opened) return;
    if (event.key === 'Escape') { event.preventDefault(); close(true); return; }
    if (event.key !== 'Tab') return;
    const focusables = [...drawer.querySelectorAll('a[href],button:not(:disabled),summary,input,select')].filter(el => el.getClientRects().length);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  stats.addEventListener('toggle', () => { if (stats.open && Date.now() - lastLoaded > 30000) void refresh(); });
  drawer.querySelector('#asobiStatsRefresh').addEventListener('click', refresh);
  drawer.querySelector('#asobiMenuRandom').addEventListener('click', () => {
    if (window.asobiCatalog) { close(); window.asobiCatalog.pick(); return; }
    const links = [...document.querySelectorAll('#shelf > .card a.play')];
    if (links.length) location.href = links[Math.floor(Math.random() * links.length)].href;
    else location.href = '/games.html';
  });
  addEventListener('asobi:player-updated', syncProfile);
  syncProfile();
  activity.visit();
})();
