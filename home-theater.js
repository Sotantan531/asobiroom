/* Home presentation only. Catalog and player modules own filtering and state. */
(() => {
  'use strict';
  const catalog = window.asobiCatalog;
  if (!catalog) return;

  const asset = id => '/assets/home/' + id + '.webp';
  const features = [
    { id: 'bowling', headline: 'ポケット・\nボウリング', guide: '/guides/bowling/' },
    { id: 'billiards', headline: 'BILLIARDS\nCLUB', guide: '/guides/billiards/' },
    { id: 'kyudo', headline: '弓道\n一射の間', guide: '/guides/kyudo/' },
    { id: 'sector-02', headline: '隔離区画 02\n呪われた屋敷', guide: '/guides/sector-02/' },
  ].map(item => ({ ...catalog.games.find(game => game.id === item.id), ...item }));
  const hero = document.querySelector('main > .hero');
  hero.className = 'theater-hero';
  hero.innerHTML = `
    <section class="theater-feature" aria-label="注目のゲーム">
      <div class="theater-feature-art"><img alt="" fetchpriority="high" width="1010" height="647"></div>
      <div class="theater-feature-copy">
        <p class="theater-kicker"><i aria-hidden="true"></i> 注目のゲーム <span></span></p>
        <h1 id="homeTheaterTitle"></h1>
        <p class="theater-description"></p>
        <div class="theater-actions"><a class="theater-play"><span aria-hidden="true">▶</span> プレイする</a><a class="theater-guide">遊び方 <span aria-hidden="true">↗</span></a></div>
      </div>
      <div class="theater-feature-controls" role="group" aria-label="注目作品の切り替え">
        <button type="button" data-step="-1" aria-label="前の注目作品">‹</button>
        <span role="status" aria-live="polite"></span>
        <button type="button" data-step="1" aria-label="次の注目作品">›</button>
      </div>
    </section>`;
  const feature = hero.querySelector('.theater-feature');
  let selected = 0;
  function showFeature() {
    const game = features[selected];
    const image = feature.querySelector('img');
    image.fetchPriority = selected === 0 ? 'high' : 'auto';
    image.src = asset(game.id);
    feature.querySelector('h1').textContent = game.headline;
    feature.querySelector('.theater-kicker span').textContent = game.genre;
    feature.querySelector('.theater-description').textContent = game.description;
    feature.querySelector('.theater-play').href = game.href;
    feature.querySelector('.theater-play').setAttribute('aria-label', game.title + 'をプレイする');
    feature.querySelector('.theater-guide').href = game.guide;
    const status = feature.querySelector('[role="status"]');
    status.textContent = (selected + 1) + ' / ' + features.length;
    status.setAttribute('aria-label', game.title + '、' + status.textContent);
  }
  feature.querySelector('.theater-feature-controls').addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    selected = (selected + Number(button.dataset.step) + features.length) % features.length;
    showFeature();
  });
  showFeature();
  const header = document.querySelector('.asobi-site-header');
  const menu = document.querySelector('#asobiMenuTrigger');
  header.querySelector('.asobi-top-links').innerHTML = '<a href="#homeGames">ゲーム</a><a href="#asobiCommunity">プレイルーム</a><a href="/games.html">遊び方</a>';
  const profile = document.createElement('a');
  profile.className = 'theater-profile';
  profile.href = '#arcadeProfile';
  profile.innerHTML = '<span class="theater-avatar"></span><span class="theater-profile-text"><strong></strong><small></small></span>';
  header.insertBefore(profile, header.querySelector('.asobi-theme-control') || menu);
  function syncProfile() {
    const me = window.asobiPlayer?.get();
    if (!me) return;
    profile.querySelector('.theater-avatar').textContent = me.avatar;
    profile.querySelector('.theater-avatar').dataset.frame = me.frame || 'classic';
    profile.querySelector('strong').textContent = me.name;
    const summary = 'Lv. ' + me.level + ' · ' + me.xp.toLocaleString('ja-JP') + ' XP';
    profile.querySelector('small').textContent = summary;
    profile.setAttribute('aria-label', 'プロフィール ' + me.name + ' ' + summary);
    const rail = document.querySelector('.theater-rail');
    if (rail) {
      rail.querySelector('.theater-rail-player strong').textContent = me.name;
      rail.querySelector('.theater-rail-player small').textContent = summary;
      rail.querySelector('.theater-rail-avatar').textContent = me.avatar;
      rail.querySelector('.theater-rail-avatar').dataset.frame = me.frame || 'classic';
      const missions = window.asobiPlayer.missions();
      rail.querySelector('.theater-mission-count').textContent = missions.filter(m => m.current >= m.target).length + ' / ' + missions.length;
    }
  }
  const heading = document.querySelector('.asobi-games-heading');
  heading.id = 'homeGames';
  heading.querySelector('h2').textContent = 'ゲーム一覧';
  heading.querySelector('small').textContent = `${catalog.games.length}作品`;
  const shortcuts = document.createElement('div');
  shortcuts.className = 'theater-shortcuts';
  shortcuts.setAttribute('aria-label', 'ゲームの見つけ方');
  shortcuts.innerHTML = '<button type="button" data-sort="popular">人気</button><button type="button" data-sort="newest">新着</button><button type="button" data-sort="recommended">おすすめ</button><button type="button" data-sort="recent">最近遊んだ</button>';
  const sort = document.querySelector('#catalogSort');
  const detail = document.createElement('details');
  detail.className = 'theater-filter-options';
  detail.open = !matchMedia('(max-width:760px)').matches;
  detail.innerHTML = '<summary>詳細な絞り込み</summary>';
  const quick = document.querySelector('.catalog-quick');
  quick.before(detail);
  const filterGroup = document.createElement('div');
  filterGroup.className = 'theater-filter-group';
  filterGroup.append(quick, document.querySelector('#catalogPeriodLabel'));
  detail.append(filterGroup);
  const sortMessage = document.createElement('p');
  sortMessage.className = 'theater-sort-message';
  sortMessage.setAttribute('role', 'status');
  document.querySelector('#catalogPopularityStatus').after(sortMessage);
  const syncSort = () => {
    shortcuts.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sort === sort.value)));
    const hasRecent = [...document.querySelectorAll('#catalogPersonal strong')].some(el => el.textContent === '最近遊んだゲーム');
    sortMessage.textContent = sort.value === 'recent' && !hasRecent ? 'この端末で遊んだ作品はまだありません。' : '';
  };
  shortcuts.addEventListener('click', event => {
    const button = event.target.closest('[data-sort]');
    if (!button) return;
    sort.value = button.dataset.sort;
    sort.dispatchEvent(new Event('change'));
  });
  sort.addEventListener('change', syncSort);
  document.querySelector('#catalogReset').addEventListener('click', syncSort);
  addEventListener('pageshow', syncSort);
  syncSort();
  heading.append(shortcuts);
  const notice = document.querySelector('.catalog-privacy-note');
  const hub = document.querySelector('#asobiCommunity');
  hub.before(notice);
  const rail = document.createElement('aside');
  rail.className = 'theater-rail';
  rail.innerHTML = `
    <h2>プレイルーム</h2>
    <a class="theater-rail-player" href="#arcadeProfile"><span class="theater-rail-avatar"></span><span><strong></strong><small></small></span><b aria-hidden="true">↗</b></a>
    <nav aria-label="プレイルームへの移動">
      <a href="#arcadeMissions"><span aria-hidden="true">◈</span> 今日のミッション <b class="theater-mission-count"></b></a>
      <a href="#arcadeFeed"><span aria-hidden="true">◉</span> プレイ速報 <b aria-hidden="true">↗</b></a>
      <a href="#arcadeRankings"><span aria-hidden="true">≋</span> ランキング <b aria-hidden="true">↗</b></a>
    </nav>`;
  hero.append(rail);
  hub.querySelector('.arcade-grid').prepend(
    hub.querySelector('#arcadeMissions').closest('.arcade-card'),
    hub.querySelector('#arcadeRankings'),
    hub.querySelector('#arcadeFeed').closest('.arcade-card'),
  );
  addEventListener('asobi:player-updated', syncProfile);
  syncProfile();
  const images = new Set(['bowling', 'billiards', 'gunman', 'kyudo', 'homerun-impact', 'sector-01', 'sector-02', 'zero-dive']);
  for (const card of document.querySelectorAll('#shelf > [data-game]')) {
    if (!images.has(card.dataset.game)) continue;
    const cover = card.firstElementChild;
    cover.className = 'theater-card-art';
    cover.removeAttribute('style');
    const img = document.createElement('img');
    img.src = asset(card.dataset.game);
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 640;
    img.height = 400;
    cover.replaceChildren(img);
  }
  for (const card of hub.querySelectorAll('.arcade-card')) {
    const heading = card.querySelector('h3');
    if (heading) heading.textContent = heading.textContent.replace(/^\p{Extended_Pictographic}\s*/u, '');
  }
  hub.querySelector('.arcade-kicker')?.remove();
})();
