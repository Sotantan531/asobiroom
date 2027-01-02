// Mounted inside the authenticated DEV portal. This module has no public fetch handler.
// Only the existing DB binding is needed. Never store or log a page of player data.
const DAY = 86_400_000;
const JST = 32_400_000;
const PATH = '/dev/stats/history/';
const PERIODS = new Map([
  ['today', '今日'],
  ['yesterday', '昨日'],
  ['week', '今週'],
  ['month', '今月'],
  ['all', '全期間'],
  ['custom', '指定期間'],
]);
// One formatter per isolate, not one Intl object per event.
const dateTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const ACTIONS = [
  ['', 'すべて'],
  ['start', '開始'],
  ['clear', 'クリア'],
];
const SIZES = [25, 50, 100];
const ORDERS = new Map([
  ['new', ['新しい順', 'c.created DESC,c.id DESC']],
  ['old', ['古い順', 'c.created,c.id']],
  ['name', ['名前順', 'COALESCE(p.name,c.name) COLLATE NOCASE,c.created DESC,c.id DESC']],
  ['game', ['ゲーム順', 'c.game,c.created DESC,c.id DESC']],
  ['xp', ['獲得XP順', 'c.xp DESC,c.created DESC,c.id DESC']],
]);

// Keep the filter available even on an empty day or during an outage.
// The first sector continues to use its original wire ID.
export const HISTORY_GAMES = {
  'ore-sushi': '俺は回転寿司。',
  yacht: 'ヨット',
  'otoshidama-gacha': 'お年玉ガチャ',
  'new-year-jump': '年越しジャンプ 2027',
  'gravity-crash': 'GRAVITY CRASH',
  shogi: '3D将棋',
  reversi: '3Dリバーシ',
  'hanger-toss': 'HANGER TOSS',
  'choice-ten': '2択ラッシュ',
  kyudo: '弓道 — 一射の間',
  'sector-02': '隔離区画 02｜呪われた屋敷',
  'sector-03': '隔離区画03｜無音倉庫',
  gunman: '早撃ちガンマン',
  'homerun-impact': 'ホームラン・インパクト',
  'zero-dive': '深海ゼロダイブ',
  darts: 'FLIGHTLINE DARTS',
  'dobon-quiz': 'ドボンクイズ',
  'sector-09': '隔離区画 01｜石像の庭園',
  billiards: 'BILLIARDS CLUB',
  bowling: 'ポケット・ボウリング',
  'crystal-pop': 'クリスタル・ポップ',
};

function midnight(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return NaN;
  const utc = Date.parse(text + 'T00:00:00Z');
  return Number.isFinite(utc) && new Date(utc).toISOString().startsWith(text) ? utc - JST : NaN;
}

export function parseHistory(url, now) {
  const query = new URL(url).searchParams;
  const field = (id, max) => (query.get(id) || '').trim().slice(0, max);
  const from = field('from', 16),
    to = field('to', 16);
  const sort = ORDERS.has(query.get('sort')) ? query.get('sort') : 'new';
  const action = ACTIONS.some(([v]) => v === query.get('action')) ? query.get('action') : '';
  const size = SIZES.includes(Number(query.get('size'))) ? Number(query.get('size')) : 50;
  const requestedPage = Number(query.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000_000) : 1;
  const period = from || to ? 'custom' : PERIODS.has(query.get('period')) ? query.get('period') : 'today';
  const filters = { name: field('name', 80), game: field('game', 64), action, sort, size: String(size) };
  const today = Math.floor((now + JST) / DAY) * DAY - JST;
  const date = new Date(now + JST);
  // Use half-open intervals. Explicit dates replace the preset rather than
  // intersecting every historical search with the default "today".
  const since = {
    today,
    yesterday: today - DAY,
    week: today - ((date.getUTCDay() + 6) % 7) * DAY,
    month: Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - JST,
    // Just opening the date picker must not scan the entire database.
    custom: from ? midnight(from) : to ? null : today,
    all: null,
  }[period];
  const until = period === 'yesterday' ? today : to ? midnight(to) + DAY : now + 1;
  const error =
    (from && !Number.isFinite(since)) || !Number.isFinite(until)
      ? '日付を確認してください。'
      : from && to && since >= until
        ? '終了日は開始日以降にしてください。'
        : '';
  return { filters, period, from, to, since, until: Math.min(now + 1, until), size, page, error };
}

const EVENTS = ' FROM community_events c LEFT JOIN player_aliases a ON a.alias_id=c.player_id';
const PROFILE = ' LEFT JOIN player_profiles p ON p.player_id=COALESCE(a.player_id,c.player_id)';
// Even a standalone COUNT(*) over the log is billed per row by D1. Check
// only the newest timestamp and its ties via community_by_time. Never send
// an event or player ID. A full count is available in the "all" report.
const VERSION =
  'SELECT COUNT(*) ties,MAX(created) latest FROM community_events ' +
  'WHERE created=(SELECT MAX(created) FROM community_events)';
function stamp(info, now) {
  // Refresh renamed profiles and aliases at least every 5 minutes, including
  // quiet periods. JST midnight is also a five-minute boundary.
  return [Number(info.ties), Number(info.latest) || 0, Math.floor(now / 300000)].join('.');
}

export async function readHistory(db, options, now, previous) {
  if (previous && /^\d+\.\d+\.\d+$/.test(previous)) {
    const info = await db.prepare(VERSION).first();
    if (previous === stamp(info, now)) return null;
  }
  const { filters, since, until, size, page } = options;
  const { name, game, action, sort } = filters;
  const conditions = ['c.created<?'],
    params = [until];
  function add(clause, ...values) {
    conditions.push(clause);
    params.push(...values);
  }
  if (since !== null) add('c.created>=?', since);
  if (game) add('c.game=?', game);
  if (action) add('c.action=?', action);
  if (name) add('(instr(lower(c.name),lower(?))>0 OR instr(lower(p.name),lower(?))>0)', name, name);
  const where = ' WHERE ' + conditions.join(' AND ');
  // Filter by the time index before resolving aliases. Profiles are only
  // relevant to the count when searching by a current or historical name.
  const summary = db
    .prepare(
      "SELECT COUNT(*) n,COUNT(CASE WHEN c.action='start' THEN 1 END) starts," +
        "COUNT(CASE WHEN c.action='clear' THEN 1 END) clears," +
        'COUNT(DISTINCT COALESCE(a.player_id,c.player_id)) players' +
        EVENTS +
        (name ? PROFILE : '') +
        where,
    )
    .bind(...params);
  const pageQuery = (number) =>
    db
      .prepare(
        'SELECT c.name recorded_name,COALESCE(p.name,c.name) name,c.avatar,c.game,c.action,c.xp,c.created' +
          EVENTS +
          PROFILE +
          where +
          ' ORDER BY ' +
          ORDERS.get(sort)[1] +
          ' LIMIT ? OFFSET ?',
      )
      .bind(...params, size, (number - 1) * size);
  const [info, totals, rows] = await db.batch([db.prepare(VERSION), summary, pageQuery(page)]);
  const stats = totals.results[0];
  const pages = Math.max(1, Math.ceil(stats.n / size));
  const current = Math.min(page, pages);
  const items = !stats.n ? [] : page === current ? rows.results : (await pageQuery(current).all()).results;
  return { stats, version: stamp(info.results[0], now), pages, current, items };
}

// D1 can wrap the original binding error in "cause". SQL failures, authentication
// failures and a real zero-result search are not evidence of daily exhaustion.
export function isDailyLimit(error) {
  for (let depth = 0; error && depth < 4; depth++, error = error.cause) {
    if (
      /exceeded.*(?:daily row (?:read|write) limit|daily (?:read|write) limit)/i.test(
        String(error.message ?? error),
      )
    )
      return true;
  }
  return false;
}

function filtersHtml(options, ui) {
  const { period, from, to, filters } = options;
  const { name, game, action, size, sort } = filters;
  const known = new Map(Object.entries({ ...ui.GAMES, ...HISTORY_GAMES }));
  if (game && !known.has(game)) known.set(game, game);
  const choose = (label, key, items, selected) =>
    '<label>' + label + '<select name="' + key + '">' + ui.opts(items, selected) + '</select></label>';
  const fields = [
    '<label>プレイヤー名<input name="name" value="' +
      ui.esc(name) +
      '" placeholder="現在の名前・記録時の名前" maxlength="80"></label>',
    choose('ゲーム', 'game', [['', 'すべてのゲーム'], ...known], game),
    choose('行動', 'action', ACTIONS, action),
    choose(
      '並び替え',
      'sort',
      Array.from(ORDERS, ([id, [title]]) => [id, title]),
      sort,
    ),
    choose(
      '表示件数',
      'size',
      SIZES.map((n) => [String(n), n + '件']),
      size,
    ),
  ].join('');
  const pickingDates = period === 'custom' && !from && !to;
  const range = pickingDates
    ? '日付を選択（現在は今日の分）'
    : period === 'custom'
      ? from === to
        ? from
        : (from || '最初') + '〜' + (to || '今日')
      : PERIODS.get(period);
  const selected = [
    range,
    game && known.get(game),
    action && ACTIONS.find(([key]) => key === action)[1],
    name && '名前「' + name + '」',
    sort !== 'new' && ORDERS.get(sort)[0],
    size !== '50' && size + '件ずつ',
  ]
    .filter(Boolean)
    .join(' · ');
  const open = options.error || pickingDates ? ' open' : '';
  return (
    '<style>#history-filters{margin-bottom:14px}#history-filters summary{cursor:pointer;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--gold);font-weight:700;overflow-wrap:anywhere}' +
    '#history-filters summary span{margin-left:10px;color:var(--muted);font-weight:500}#history-filters[open] summary{margin-bottom:8px}#history-filters[open] .panelhead{display:none}' +
    '#history-message{color:var(--gold)}#page-data .record-game{overflow-wrap:anywhere}</style>' +
    '<details id="history-filters"' +
    open +
    '><summary>期間・絞り込み<span>' +
    ui.esc(selected) +
    '</span></summary>' +
    ui.filterBox(PATH, period, from, to, fields, filters) +
    '</details>'
  );
}

function resultsHtml(data, options, ui) {
  const { kpi, fmt, box, esc } = ui;
  const { stats, current, pages, items } = data;
  const { filters, period, from, to, size } = options;
  const cards = items
    .map((record) => {
      const created = Number(record.created);
      const validDate = Number.isFinite(created) && Math.abs(created) <= 8.64e15;
      const game = Object.hasOwn(HISTORY_GAMES, record.game) ? HISTORY_GAMES[record.game] : record.game;
      const currentName = ui.safeName(record.name);
      const oldName = ui.safeName(record.recorded_name);
      const previous = currentName === oldName ? '' : '<small>記録時の名前　' + esc(oldName) + '</small>';
      return (
        '<div class="record"><time>' +
        esc(validDate ? dateTime.format(created) : '日時不明') +
        '</time>' +
        '<div class="who"><span class="avatar">' +
        ui.av(record.avatar) +
        '</span><div><b>' +
        esc(currentName) +
        '</b>' +
        previous +
        '</div></div>' +
        '<span class="record-game">' +
        esc(game) +
        '</span>' +
        ui.badge(record.action) +
        '<span class="xp">+' +
        fmt(record.xp) +
        ' XP</span></div>'
      );
    })
    .join('');
  const link = (page, label) => {
    const params = new URLSearchParams({ ...filters, period, from, to, page: String(page) });
    return '<a class="btn" href="' + PATH + '?' + esc(params.toString()) + '">' + label + '</a>';
  };
  const pager =
    '<div class="pager"><p>' +
    fmt(stats.n ? (current - 1) * size + 1 : 0) +
    '–' +
    fmt(Math.min(current * size, stats.n)) +
    ' / ' +
    fmt(stats.n) +
    '件（' +
    current +
    ' / ' +
    pages +
    '）</p><div>' +
    (current > 1 ? link(current - 1, '← 前へ') : '') +
    ' ' +
    (current < pages ? link(current + 1, '次へ →') : '') +
    '</div></div>';
  const heads =
    '<div class="record-head"><span>日時（JST）</span><span>プレイヤー</span><span>ゲーム</span><span>行動</span><span>XP</span></div>';
  const empty = stats.n ? '' : ui.empty('該当する履歴はありません。');
  const all = period === 'all' && !filters.name && !filters.action && !filters.game;
  const total = all
    ? '<p class="note">全期間の保存済み履歴は' + fmt(stats.n) + '件です。</p>'
    : '<p><a class="btn" href="' + PATH + '?period=all">絞り込みを外して全期間を見る</a></p>';
  return (
    '<div class="kpis">' +
    kpi('該当履歴', fmt(stats.n)) +
    kpi('プレイ開始', fmt(stats.starts), '', 'blue') +
    kpi('クリア', fmt(stats.clears), '', 'green') +
    kpi('プレイヤー', fmt(stats.players), 'プロフィール単位') +
    '</div>' +
    box('行動履歴', heads + cards + empty + pager, '<span class="sub">' + fmt(stats.n) + '件</span>') +
    total +
    '<p class="note">公開設定がオフのプレイや、まだ送信されていない記録は含まれません。</p>'
  );
}

export async function historyView(req, env, ui) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { ...ui.H, Allow: 'GET, HEAD' } });
  }
  const now = Date.now();
  const options = parseHistory(req.url, now);
  let version = '',
    state = 'ready',
    status = 200,
    retry = 0,
    body = '';
  if (options.error) {
    state = 'invalid';
    status = 400;
    body = ui.box('期間の指定を確認してください', ui.empty(options.error));
  } else {
    try {
      const report = await readHistory(env.DB, options, now, req.headers.get('X-Asobi-History'));
      if (!report) return new Response(null, { status: 204, headers: ui.H });
      version = report.version;
      body = resultsHtml(report, options, ui);
    } catch (error) {
      status = 503;
      if (isDailyLimit(error)) {
        state = 'limit';
        const reset = (Math.floor(now / DAY) + 1) * DAY;
        retry = Math.max(1, Math.ceil((reset - now) / 1000));
        const date = new Date(reset + JST);
        const label = date.getUTCMonth() + 1 + '月' + date.getUTCDate() + '日 午前9時（日本時間）';
        body = ui.box(
          '本日のデータベース利用上限に達しました',
          '<p>保存済みの履歴は残っています。Cloudflare D1の利用枠は<strong>' +
            label +
            '</strong>にリセットされます。</p>' +
            '<p>自動更新をオンにしておくと、その時刻を過ぎてから再度読み込みます。</p>',
        );
      } else {
        state = 'retry';
        retry = 60;
        // Do not log SQL, search criteria or record contents.
        console.error('DEV play history could not be loaded');
        body = ui.box(
          '履歴を読み込めませんでした',
          '<p>通信状態を確認し、しばらくしてから「更新」を押してください。</p>',
        );
      }
    }
  }
  const message = '<p id="history-message" role="status" class="note" hidden></p>';
  const view =
    '<div id="page-data" data-state="' +
    state +
    '" data-retry="' +
    retry +
    '" data-version="' +
    ui.esc(version) +
    '">' +
    body +
    '</div>';
  const page = ui.shell(
    req,
    'history',
    'プレイ履歴',
    '日時・ゲーム・プレイヤー名で検索できます。日付の指定を優先します。',
    message + filtersHtml(options, ui) + view,
  );
  const headers = new Headers(page.headers);
  if (retry) headers.set('Retry-After', String(retry));
  return new Response(req.method === 'HEAD' ? null : page.body, { status, headers });
}
