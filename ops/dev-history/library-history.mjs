// Browser functions embedded only in the authenticated DEV library.
// A tracked game records in both systems at slightly different times. Choose the
// correct source per game instead of merging by timestamp or granting extra XP.
export function deviceEvents(games, trackedEvents, recent) {
  const catalog = new Map(games.map((game) => [game.id, game]));
  const rows = [];
  function append(events, tracker) {
    if (!Array.isArray(events)) return;
    for (const event of events) {
      if (!event || !['start', 'clear'].includes(event.action)) continue;
      const game = event.game === 'sector-09' ? 'sector-01' : event.game;
      const info = catalog.get(game);
      if (!info || (tracker ? !info.tracked : info.dev || info.tracked)) continue;
      const time = event.time;
      if (!Number.isSafeInteger(time) || time < 1 || time > 8.64e15) continue;
      rows.push({ game, action: event.action, time });
    }
  }
  append(trackedEvents, true); // newest first
  append(Array.isArray(recent) ? recent.slice().reverse() : [], false); // oldest first
  return rows.sort((a, b) => b.time - a.time);
}

// The portal passes its existing navigation, escaping helper and catalog. The
// only persistent data read here is recent events on this DEV origin.
export function deviceHistoryPanel(games, trackedEvents, state, esc, back, limitedHistory) {
  let recent,
    warning = '';
  try {
    const old = JSON.parse(localStorage.getItem('asobiroom-player-v1') || '{}');
    if (old?.recent !== undefined && !Array.isArray(old.recent)) throw Error('invalid recent');
    recent = old?.recent;
  } catch {
    warning =
      '<p class="note" role="status">一部の端末記録を読み込めません。ブラウザのサイトデータの保存設定を確認してください。</p>';
  }
  if (limitedHistory)
    warning =
      '<p class="note" role="status">DEVの履歴をすべて読み込めなかったため、確認できた記録だけを表示しています。元の履歴は上書きしていません。</p>';
  const events = deviceEvents(games, trackedEvents, recent);
  const available = new Set(events.map((event) => event.game));
  if (!available.has(state.game)) state.game = '';
  const records = state.game ? events.filter((e) => e.game === state.game) : events;
  const limit = 50;
  state.page = Math.max(
    1,
    Math.min(Math.ceil(records.length / limit), Number.isSafeInteger(state.page) ? state.page : 1),
  );
  const offset = (state.page - 1) * limit;
  const range = records.length
    ? offset + 1 + '〜' + Math.min(records.length, offset + limit) + '件 / 全' + records.length + '件'
    : '0件';
  const titles = new Map(games.map((g) => [g.id, g.title]));
  const fmt = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const row = (e) =>
    '<div class="rankrow"><span>' +
    esc(titles.get(e.game)) +
    '<br><small><time datetime="' +
    new Date(e.time).toISOString() +
    '">' +
    esc(fmt.format(e.time)) +
    '</time></small></span>' +
    (e.action === 'clear' ? '<strong>クリア</strong>' : '<small>開始</small>') +
    '</div>';
  const list =
    records
      .slice(offset, offset + limit)
      .map(row)
      .join('') ||
    '<p class="muted">まだ表示できる履歴がありません。対応ゲームでプレイを開始すると、ここに記録が並びます。</p>';
  const button = (delta, label) =>
    '<button type="button" class="action" data-log-page="' + (state.page + delta) + '">' + label + '</button>';
  const paging =
    records.length > limit
      ? '<nav class="tools" aria-label="プレイ履歴のページ">' +
        (offset > 0 ? button(-1, '← 前へ') : '') +
        (offset + limit < records.length ? button(1, '次へ →') : '') +
        '</nav>'
      : '';
  const select = records.length
    ? '<select id="dev-log-game" aria-label="ゲームで絞り込み" class="select" style="min-height:42px;max-width:100%">' +
      '<option value="">すべてのゲーム</option>' +
      games
        .filter((g) => available.has(g.id))
        .map(
          (g) =>
            '<option value="' +
            esc(g.id) +
            '"' +
            (g.id === state.game ? ' selected' : '') +
            '>' +
            esc(g.title) +
            '</option>',
        )
        .join('') +
      '</select>'
    : '';
  return (
    '<section id="dev-log"><div class="intro"><h1 tabindex="-1">プレイ履歴</h1><p>このブラウザで遊んだDEVの記録（日本時間）</p></div>' +
    back.replace('</div>', '<a class="action" href="/dev/stats/history/">本番の履歴へ →</a></div>') +
    '<div class="tools">' +
    select +
    '<small role="status">' +
    range +
    '</small></div>' +
    warning +
    '<div class="ranklist">' +
    list +
    '</div>' +
    paging +
    '<p class="note">実績に未対応の公開作品は、端末に残る直近の開始・クリアを表示します。ゲームを開いただけでは記録されません。</p></section>'
  );
}

export function setupDeviceLog(refresh, isVisible) {
  const state = { page: 1, game: '' };
  const focus = (selector) => document.querySelector(selector)?.focus({ preventScroll: true });
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-log-page]');
    if (!button || !isVisible()) return;
    state.page = Number(button.dataset.logPage);
    refresh();
    focus('#dev-log h1');
    window.scrollTo(0, 0);
  });
  document.addEventListener('change', (event) => {
    if (event.target.id !== 'dev-log-game' || !isVisible()) return;
    state.game = event.target.value;
    state.page = 1;
    refresh();
    focus('#dev-log-game');
  });
  // Show a game played in another DEV tab when the history becomes visible.
  let stale = false;
  function update() {
    if (stale && !document.hidden && isVisible()) {
      stale = false;
      refresh();
    }
  }
  window.addEventListener('storage', (event) => {
    if (isVisible() && ['asobiroom-player-v1', 'asobiroom.dev.progress.v2', null].includes(event.key)) {
      stale = true;
      update();
    }
  });
  document.addEventListener('visibilitychange', update);
  return state;
}
