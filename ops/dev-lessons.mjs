// Build the private DEV lesson bundle from a single revision of the public
// sources. Existing /dev/refresh/guides/ stay independent for comparison.
const base = '/dev/platform/features/';
const home = '/dev/home-library/';
const games = [
  'billiards', 'bowling', 'choice-ten', 'crystal-pop', 'darts', 'dobon-quiz', 'gravity-crash',
  'gunman', 'hanger-toss', 'homerun-impact', 'kyudo', 'new-year-jump', 'otoshidama-gacha',
  'reversi', 'sector-01', 'sector-02', 'shogi', 'zero-dive',
];
const interactive = ['bowling', 'crystal-pop', 'darts', 'kyudo', 'new-year-jump', 'reversi', 'sector-02', 'zero-dive'];
const theme = 'asobiroom.library.dev.theme.v1';
const favorites = 'asobiroom.library.dev.favorites.v1';

function destination(url) {
  if (url.startsWith('#') || url.startsWith('./') || /^practice\.(js|css)\?/.test(url)) return url;
  if (url === '/' || url === '/games.html') return home;
  if (url.startsWith('/assets/home/previews/')) return '/dev/platform' + url;
  if (url === '/kyudo.html') return '/dev/kyudo/';
  if (url === '/choice-ten/') return base + 'guides/choice-ten/';
  if (url === '/choice-ten/play.html' || url === '/homerun-impact.html' || url === '/gunman.html')
    return '/dev/refresh' + url;
  if (url.startsWith('/reversi/?practice=') || url.startsWith('/darts/practice.html?')) return base + url.slice(1);
  if (games.includes(url.split('?')[0].slice(1, -1)) && url.split('?')[0].endsWith('/')) return '/dev/refresh' + url;
  if (/^\/(?:guides\/|assets\/home\/|thumbs\/|crystal-pop\/|darts\/|asobi-|icon-192\.png|info\.css|launch-help\.css)/.test(url))
    return base + url.slice(1);
  if (/^[\w-]+\.(js|css)\?/.test(url)) return url;
  throw new Error('Unreviewed lesson URL: ' + url);
}

function page(html) {
  return html
    .replace(/<meta (?:property="og:[^"]+"|name="(?:twitter:[^"]+|robots)")[^>]*>/g, '')
    .replace(/<link rel="canonical"[^>]*>/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace('<head>', '<head><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">')
    .replace('<title>', '<title>DEV · ')
    .replace(/\b(href|src|poster)="([^"]+)"/g, (_, attr, url) => attr + '="' + destination(url) + '"')
    .replace('data-check-entry ', 'data-check-entry data-home="' + home + '" ');
}

function guide(html) {
  // Preserve external source names as plain text in the quiz explanations.
  return page(html
    .replace(/<link [^>]*official-links\.css[^>]*>/, '')
    .replace(/<nav aria-label="サイト案内">[\s\S]*?<\/nav>/, '<nav aria-label="サイト案内"><a href="/">DEV ゲーム一覧</a></nav>')
    .replace(/<footer[\s\S]*?<\/footer>/, '<footer class="site-footer"><a href="/">DEV ゲーム一覧に戻る</a></footer>')
    .replace(/<a href="https?:[^"]+">([^<]*)<\/a>/g, '$1')
    .replace(/<p class="note">記事の訂正[^\n]*?<\/p>/g, '')
    .replace(/<p>問題ごとの正答率を計算するため[^\n]*?<\/p>/, '<p>このDEV版では、公開ランキングや正答率の集計には参加しません。</p>')
    .replace(/<p>終了時にプロフィールの表示名[^\n]*?<\/p>/, '<p>DEVで遊んだ結果は公開ランキングに送信されません。</p>')
    .replace(/<a href="\/(?:contact\.html|privacy-policy\.html|#arcade)[^"]*">([^<]*)<\/a>/g, '$1')
    .replace(/^ +<a href="\/genres\/[^"]+">[^<]+<\/a>$/gm, '')
    .replace(/<a href="\/genres\/[^"]+">[^<]+<\/a>/g, '<a href="/">DEVのゲーム一覧</a>')
    .replace('<main class="info-main" id="main">', '<main class="info-main" id="main"><p class="note">DEV · 公開版の遊び方を紹介しています。練習はランキングやXPの対象外です。</p>'));
}

function practice(html) {
  return page(html.replace(/<script[^>]+src="\/asobi-(?:config|player|progress|activity|share|guides|controls)\.js[^"]*"[^>]*><\/script>/g, '')
    .replace('3Dリバーシ｜無料オンライン対戦・CPU20段階', '3Dリバーシ｜角を守る一手を練習')
    .replace('data-page="settings"', 'data-page="practice"')
    .replace('id="settings" aria-label="対局の設定"', 'id="settings" hidden aria-label="対局の設定"'));
}

function lessonScript(path, js) {
  if (path === 'reversi/wood-board.js')
    js = js.replace(/const T = await import\([\s\S]*?\n\);/, "import * as T from '/dev/platform/billiards/vendor/three.module.min.js';");
  if (path === 'reversi/game.js') {
    // Always start one of the two curated positions. No online adapter,
    // credentials, player records or game-start hooks are loaded here.
    js = js.replace(/import \{ online \} from [^;]+;/, '')
      .replace(/const network = online\(\{[\s\S]*?\n\}\);/, 'const network = null;')
      .replaceAll('network.', 'network?.')
      .replace("localStorage.setItem('asobiroom.reversi.cpuLevel'", "if (!training) localStorage.setItem('asobiroom.reversi.cpuLevel'")
      .replace("cornerPosition(new URLSearchParams(location.search).get('practice'));",
        "cornerPosition(new URLSearchParams(location.search).get('practice')) || cornerPosition('corner-1');");
    if (!js.includes("|| cornerPosition('corner-1')") || js.includes('network = online('))
      throw new Error('Review changed Reversi practice entry');
  }
  if (path === 'asobi-runtime.js') {
    js = js.replace(/<a href="\/about\.html#trouble">[^<]*<\/a>/, '')
      .replaceAll("script.dataset.home || '/'", "script.dataset.home || '" + home + "'")
      .replace('asobiroom.mix.v1', 'asobiroom.dev.lesson.mix.v1');
  }
  if (path === 'asobi-theme.js' || path === 'asobi-brand.js') {
    js = js.replaceAll("'/icon-192.png'", "'" + base + "icon-192.png'")
      .replaceAll("brand.href = '/'", "brand.href = '" + home + "'")
      .replace("location.assign('/')", "location.assign('" + home + "')")
      .replaceAll('location.pathname', "location.pathname.slice(" + (base.length - 1) + ")");
  }
  return js
    .replaceAll('asobiroom-theme', theme)
    .replaceAll('asobiroom.catalog.favorites.v1', favorites)
    .replaceAll('asobiroom.reversi.', 'asobiroom.dev.lesson.reversi.')
    .replaceAll(/(['"])\/(guides|new-year-jump|kyudo-range|sector-02)\//g, '$1' + base + '$2/');
}

export function addLessons(files, read) {
  const next = {};
  const text = path => read(path).toString('utf8');
  function add(path) {
    next[path] = path.endsWith('.js') ? lessonScript(path, text(path))
      : path.endsWith('.css') || path.endsWith('.svg') ? text(path) : read(path);
  }
  for (const id of games) {
    const path = 'guides/' + id + '/index.html';
    next[path] = guide(text(id === 'choice-ten' ? 'choice-ten/index.html' : path));
    if (!next[path].includes('/dev/platform/assets/home/previews/' + id + '.webm'))
      throw new Error('Missing gameplay clip in ' + path);
  }
  for (const id of interactive)
    for (const ext of ['css', 'js']) add('guides/' + id + '/practice.' + ext);
  for (const id of ['billiards', 'bowling', 'gunman', 'homerun-impact', 'kyudo'])
    add('assets/home/' + id + '.webp');
  for (const path of [
    'info.css', 'guides/clip.css', 'guides/bowling/throws.js', 'guides/sector-02/hall.webp',
    'asobi-theme.js', 'asobi-board.js', 'asobi-runtime.js', 'asobi-brand.js', 'asobi-brand.css',
    'asobi-stage.css', 'launch-help.css', 'new-year-jump/rules.js',
    'darts/audio/arena.mp3', 'darts/layout.css', 'darts/style.css', 'reversi/club.css', 'reversi/cloth.svg',
  ]) add(path);
  for (const [dir, modules] of Object.entries({
    'crystal-pop': 'art engine sound',
    'kyudo-range': 'flight pacing bows enteki targets',
    'sector-02': 'audio rules foley forms',
    darts: 'arena board flight game modes party practice rival sound workshop',
    reversi: 'corners game highlights lens motion opponent relief rules sound surface viewer wood-board',
  })) for (const name of modules.split(' ')) add(dir + '/' + name + '.js');
  for (const path of ['reversi/index.html', 'darts/practice.html']) next[path] = practice(text(path));

  for (const [path, payload] of Object.entries(next)) {
    if (typeof payload !== 'string') continue;
    if (/https?:\/\/(?!www\.w3\.org\/2000\/svg)|googlesyndication|adsbygoogle|asobiroom\.net|workers\.dev/.test(payload))
      throw new Error('Unexpected outbound dependency in ' + path);
  }
  return Object.assign(files, next);
}
