import { esc, icon } from '../ui/art';
import { areas, tiles } from '../game/board';
import { games, gameInfo } from '../mini/catalog';
import { letters, districts } from './records';
import { grades, ranks, counters, routes, progressLine, ceremony, canVisit } from './colours';
import { hours, views } from './vista';
import { chart, grade, hz, modes, type Flight, type Service, type District } from './flight.mjs';
import { spots } from './walk.mjs';
import { formats } from './paper';
import type { Best, Progress, Cover } from './postbook.mjs';

function key(action: string, body: string, style = '', selected?: boolean, disabled = false) {
  return (
    '<button type="button" class="post-key ' +
    style +
    '" data-cmd="delivery:' +
    esc(action) +
    '"' +
    (selected === undefined ? '' : ' aria-pressed="' + selected + '"') +
    (disabled ? ' disabled' : '') +
    '>' +
    body +
    '</button>'
  );
}
const line = (value: string) => '<p class="post-line">' + value + '</p>';
const pair = (...items: string[]) => '<div class="post-two">' + items.join('') + '</div>';
const bar = (...items: string[]) => '<div class="post-links">' + items.join('') + '</div>';
const head = (label: string, mark = 'envelope') => '<h2>' + icon(mark) + label + '</h2>';
const distance = (n: number) => (n / hz).toFixed(2) + ' 秒';
const marks = ['帆', '葉', '星'];
const medals = (n: number) =>
  '<span class="post-stars" aria-label="星' +
  n +
  '個">' +
  [1, 2, 3].map((i) => '<i' + (i > n ? ' class="empty"' : '') + '>' + icon('star') + '</i>').join('') +
  '</span>';
const bestLine = (best: Best) => best.score.toLocaleString('ja-JP') + ' pt　' + distance(best.tick);
const ghostName = '自己ベストの機影';
const invite = () => key('friends', icon('network') + '仲間を招く');
const icons = ['compass', 'plant', 'shard'];
const routeLabel = (id: Service) => routes[id].name;
const serviceDate = (d: number) => new Date(d * 86400_000).toISOString().slice(0, 10).replaceAll('-', '.');
const marker = (target: string, action: string, active: boolean) => key(action, target, 'tab', active);

function seal(id: District) {
  const stroke = [
    'M50 18V58H19ZM57 24L76 53H57ZM16 64H83L71 76H30ZM28 82H71',
    'M21 65C16 34 49 29 74 18C85 39 76 78 41 74M22 82L63 41M40 64V44M53 54H70',
    'M50 15L60 41L85 43L65 59L72 84L50 68L28 84L35 59L15 43L40 41ZM50 39V57',
  ];
  return (
    '<svg class="post-seal" viewBox="-5 -5 110 110" aria-label="' +
    marks[id] +
    'の消印" fill="none" stroke="currentColor" stroke-width="4">' +
    '<circle cx="50" cy="50" r="51"/><circle cx="50" cy="50" r="44" stroke-width="2" stroke-dasharray="4 2"/>' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="' +
    stroke[id] +
    '"/></svg>'
  );
}
export function screen(
  id: District,
  page: string,
  title: string,
  main: string,
  stage: string,
  choose = false,
  temporary = false,
) {
  const c = counters[id];
  return (
    '<section class="island-post district-' +
    id +
    ' post-' +
    page +
    '" aria-label="島の郵便局" style="--district:' +
    c.ink +
    ';--deep:' +
    c.sky +
    ';--seal:' +
    c.seal +
    '">' +
    '<header><button type="button" data-cmd="back" aria-label="戻る">' +
    icon('back') +
    '</button>' +
    (choose
      ? '<nav aria-label="地域">' +
        districts.map((i) => marker(icon(icons[i]) + areas[i], 'district.' + i, id === i)).join('') +
        '</nav>'
      : '<h1>' + title + '</h1>') +
    '<button type="button" data-cmd="settings" aria-label="設定">' +
    icon('gear') +
    '</button></header>' +
    '<div class="post-layout"><div class="post-stage">' +
    stage +
    '</div>' +
    '<div class="post-paper"><section class="post-page interactive">' +
    main +
    (temporary
      ? '<p class="post-caution" role="status">この端末に保存できない記録があります。画面を閉じると失われます。</p>'
      : '') +
    '</section></div></div></section>'
  );
}

export function counter(p: Progress, party: boolean) {
  return (
    '<div class="post-location">' +
    icon('envelope') +
    counters[p.area].site +
    (party ? '　灯りの夜' : '') +
    '</div>' +
    '<button type="button" class="post-look" data-cmd="delivery:greet" aria-label="' +
    counters[p.area].name +
    'にあいさつ"></button>'
  );
}
export function desk(p: Progress, total: number, party: boolean) {
  const c = counters[p.area];
  return (
    '<div class="post-name">' +
    seal(p.area) +
    '<div><small>島の郵便局　・　' +
    ranks[p.level] +
    '</small><h2>' +
    c.name +
    '</h2></div></div>' +
    '<p class="post-speech">' +
    c.notes[p.level] +
    '</p>' +
    '<div class="post-jobs">' +
    key(
      'route',
      icon('rocket') + '<span>空の配達便<small>飛行艇を操縦　' + p.trips + ' / 4</small></span>',
      'bright',
    ) +
    key(
      'walk',
      icon('map') + '<span>島をおさんぽ<small>なぞ解き便　' + total + ' / 9</small></span>',
      'terrain',
    ) +
    '</div>' +
    pair(
      key('album', icon('star') + '消印帳 ' + p.stamps + ' / ' + p.marks.length),
      key('letter', icon('envelope') + '手紙 ' + (p.level + 1) + ' / 5'),
    ) +
    bar(
      key('photo', icon('save') + '絵はがき'),
      canVisit(p, total) ? key('vista', icon('compass') + '絶景へ') : '',
      invite(),
    ) +
    (party ? line('三つの郵便局に灯りが戻ったよ。記念撮影をしよう！') : line(progressLine(p)))
  );
}

export function vista(p: Progress, walk: number, party: boolean, angle: number, hour: number) {
  const resident = counters[p.area];
  const gifts = [
    p.level > 1 ? '動き始めた' + resident.device : '',
    walk === 9 ? 'なぞ解きの飛行旗' : p.level > 2 ? '郵便局の赤い旗' : '',
    p.posted ? '本日の翼つきの手紙' : '',
    p.joint ? '仲間との連名の旗' : '',
    party || p.level === 4 ? '空を渡る灯り' : '',
  ].filter(Boolean);
  return (
    head(areas[p.area] + 'の' + resident.device, 'compass') +
    '<p class="post-speech">' +
    resident.view +
    '</p>' +
    '<div class="post-tabs">' +
    hours.map((label, i) => marker(label, 'hour.' + i, hour === i)).join('') +
    '</div>' +
    '<div class="post-tabs">' +
    views.map((label, i) => marker(label, 'angle.' + i, angle === i)).join('') +
    '</div>' +
    line(gifts.length ? gifts.join('　・　') : '「顔なじみ」になると、' + resident.device + 'が動き出すよ。') +
    key('photo', icon('save') + 'この景色を絵はがきに', 'bright')
  );
}

export function letterPage(p: Progress, n: number, books: Progress[]) {
  return (
    head('島からの手紙') +
    '<div class="post-tabs">' +
    ranks
      .map((rank, i) =>
        key(
          'read.' + i,
          (i < p.level + 1 ? icon('envelope') : '') + String(i + 1),
          'tab',
          i === n,
          i > p.level,
        ),
      )
      .join('') +
    '</div>' +
    '<article class="post-note"><small>' +
    ranks[n] +
    '　・　' +
    counters[p.area].role +
    '</small>' +
    '<p>' +
    counters[p.area].notes[n] +
    '</p><strong>' +
    counters[p.area].name +
    '</strong></article>' +
    line(progressLine(p)) +
    '<p class="post-speech">' +
    (ceremony(books) ? '灯りの夜を開催中。' : '３地域の住民全員と「顔なじみ」になると、灯りの夜が始まるよ。') +
    '　' +
    counters[p.area].device +
    'はすごろくの島からも探せるよ。</p>' +
    key('desk', '窓口に戻る', 'primary')
  );
}

export function routePage(p: Progress, mode: Service, ghost: boolean, day: number) {
  const route = chart(p.area, mode, day);
  const best = letters.best(route),
    item = routes[mode];
  const keys =
    mode === 'pair'
      ? '１Ｐ　← → と Space　／　２Ｐ　W S と G'
      : (route.easy ? '← →' : '矢印キー') + '　加速 Space　減速 X';
  return (
    head('空の配達便', 'rocket') +
    '<div class="post-trips">' +
    modes
      .map((m, i) =>
        key(
          'mode.' + m,
          '<span>' + routeLabel(m) + '<small>' + routes[m].skill + '</small></span>' + medals(p.stars[i]),
          'tab',
          mode === m,
        ),
      )
      .join('') +
    '</div>' +
    line(item.tips + (mode === 'today' ? ' 星は通算、自己ベストは当日分。' : '')) +
    '<p class="post-speech">' +
    (mode === 'today' ? serviceDate(day) + '　' : '') +
    route.gates.length +
    ' 輪中 ' +
    route.needed +
    ' 輪で成功。白い機体を小さな内側の輪に合わせると満点！' +
    (route.easy ? '' : counters[p.area].air) +
    '</p>' +
    line(keys) +
    (best
      ? key(
          'ghost',
          icon(ghost ? 'check' : 'plus') + ghostName + '　' + (ghost ? '表示' : '非表示'),
          'light',
          ghost,
        ) + line('自己ベスト　' + bestLine(best))
      : '') +
    key('start', icon('play') + '出発する', 'bright')
  );
}

export function paused(run: Flight) {
  return (
    '<section class="post-hold"><div class="post-page interactive">' +
    head('一時停止', 'pause') +
    line(routeLabel(run.route.mode) + '　' + run.hits + ' / ' + run.route.needed + ' 通') +
    key('resume', icon('play') + '配達を再開', 'bright') +
    pair(key('retry', icon('retry') + 'やり直す'), key('route', '便を選び直す')) +
    line('再開以外を選ぶと、飛行中の記録は残りません。') +
    '</div></section>'
  );
}

export function result(run: Flight, p: Progress, best: Best | null, record: boolean, advanced: boolean) {
  const score = grade(run);
  const tip =
    !run.pilot || (run.route.mode === 'pair' && !run.navigator)
      ? run.route.mode === 'pair'
        ? '１人目が左右、２人目が上下。二人とも舵を動かそう。'
        : '左右の舵を動かして操縦しよう。'
      : !score.clear
        ? '次の輪の位置は、白い機体のある計器で確認できるよ。'
        : score.stars < 3
          ? '全ての輪を抜けて半分以上を真ん中に届けると、特等配達人だよ。'
          : progressLine(p);
  const delta = best ? score.score - best.score : 0;
  return (
    head(grades[score.stars], score.clear ? 'crown' : 'envelope') +
    (run.route.mode === 'today' ? line('きょうの航路　' + serviceDate(run.route.day)) : '') +
    '<div class="post-score">' +
    medals(score.stars) +
    '<b>' +
    score.score.toLocaleString('ja-JP') +
    ' pt</b></div>' +
    line(
      '配達 ' +
        run.hits +
        ' / ' +
        run.route.gates.length +
        '　真ん中 ' +
        run.perfect +
        '　最長 ' +
        run.bestChain +
        ' 連続',
    ) +
    line(distance(run.tick) + '　速達ボーナス ＋' + score.bonus + ' pt') +
    (best ? line('前のベスト ' + bestLine(best) + '（' + (delta > 0 ? '＋' : '') + delta + ' pt）') : '') +
    (record ? '<b class="post-tag">' + (best ? '自己ベスト更新' : '初めての配達成功') + '</b>' : '') +
    '<p class="post-speech">' +
    tip +
    '</p>' +
    key('retry', icon('retry') + 'もう一度飛ぶ', 'bright') +
    pair(
      key('route', '便を選ぶ'),
      advanced ? key('letter', icon('envelope') + '新しい手紙', 'terrain') : key('photo', '絵はがき'),
    ) +
    key('desk', '窓口に戻る', 'light')
  );
}

const oneGame = (id: number, mark: Cover, main = false) => {
  const title = gameInfo(id).title;
  return key(
    'show.' + id,
    '<img loading="lazy" decoding="async" src="./captures/' +
      id +
      '.webp" alt="">' +
      '<span><b>' +
      esc(title) +
      '</b><small>' +
      (mark.played
        ? (mark.pair ? '金の連名' : mark.joint ? '連名' : '消印') +
          (mark.won ? '　優勝' : '') +
          (mark.remote ? '　通信' : '')
        : '未挑戦') +
      '</small></span>',
    'post-game ' + (main ? 'hot ' : '') + (mark.played ? 'played' : ''),
  );
};
export function album(p: Progress, filter: number, total: number) {
  const sample = p.marks.find((mark) => mark.id === p.task.id)!;
  const display = p.marks.filter((m) =>
    filter === 1 ? !m.played : filter === 2 ? m.joint : filter === 3 ? m.won : true,
  );
  return (
    head('消印帳　全島 ' + total + ' / ' + games.length, 'star') +
    '<div class="post-daily"><b>' +
    (p.posted ? 'お手伝い完了' : '本日のお手伝い') +
    '</b>' +
    oneGame(p.task.id, sample, true) +
    '</div>' +
    '<small>' +
    (p.posted
      ? '翼つきの手紙を掲げたよ！'
      : '結果まで遊ぶと、' + counters[p.area].device + 'に翼つきの手紙が現れるよ。') +
    ' 日本時間０時に交代。</small>' +
    line('島の競技を結果まで遊ぶと消印。２人以上で同じ競技を終えると連名、個人戦で１・２位を取ると金の連名！') +
    bar(invite(), key('desk', '窓口に戻る')) +
    '<div class="post-tabs">' +
    ['全て', '未挑戦', '連名', '優勝'].map((label, i) => marker(label, 'filter.' + i, filter === i)).join('') +
    '</div>' +
    (display.length
      ? '<div class="post-tiles">' + display.map((mark) => oneGame(mark.id, mark)).join('') + '</div>'
      : line(filter === 1 ? 'この地方の全ての消印を集めたよ！' : 'この地方の対象の消印はまだありません。'))
  );
}
export function detail(id: number, p: Progress) {
  const info = gameInfo(id),
    mark = p.marks.find((m) => m.id === id)!;
  return (
    head(esc(info.title), 'star') +
    '<img class="post-capture" alt="' +
    esc(info.title) +
    'のゲーム画面" src="./captures/' +
    id +
    '.webp">' +
    line(esc(info.aim)) +
    '<p class="post-speech">' +
    esc(info.tip) +
    '</p>' +
    line(
      mark.day
        ? '最後の消印　' + serviceDate(mark.day)
        : mark.played
          ? 'これまでの競技記録から取得'
          : 'この地方の消印を集めよう',
    ) +
    key('game.' + id, icon('play') + 'この競技に挑戦', 'bright') +
    key('host.' + id, icon('network') + 'この競技で部屋を作る', 'terrain') +
    pair(key('album', '消印帳へ'), invite())
  );
}
export function friends(p: Progress) {
  return (
    head('連名の消印', 'players') +
    '<div class="post-name">' +
    seal(p.area) +
    '<div><b>連名 ' +
    p.joint +
    '　金の連名 ' +
    p.pair +
    '</b>' +
    '<small>' +
    areas[p.area] +
    'の競技</small></div></div>' +
    line(
      'オンライン対戦でルームを作り、番号を仲間に伝えよう。参加者どうしで同じ競技を最後まで遊ぶと、島に連名の旗が掲がるよ。',
    ) +
    line(
      '個人戦で１位と２位を仲間で取ると金の連名。ひとつの端末でも、２人以上でミニゲームを遊ぶと集められるよ。',
    ) +
    key('online', icon('network') + 'オンライン対戦へ', 'bright') +
    key('album', 'この端末で競技を選ぶ') +
    key('pair', icon('players') + '１台で空の配達を分担', 'terrain')
  );
}
export function walk(
  index: number,
  id: District,
  tile: number,
  list: boolean[],
  misses: number,
  received: boolean,
) {
  const clue = spots(id, index),
    solved = list[index],
    count = list.filter(Boolean).length;
  return (
    head('島をおさんぽ　' + count + ' / 9', 'map') +
    '<div class="post-scroll interactive"><div class="post-tabs">' +
    list.map((found, i) => key('slip.' + i, (found ? '✓' : '') + (i + 1), 'tab', i === index)).join('') +
    '</div></div>' +
    '<article class="post-note"><b>' +
    clue.name +
    '</b><p>' +
    esc(received ? clue.reply : clue.clue) +
    '</p></article>' +
    (received
      ? line(count === 9 ? '９通完了！　郵便局の模型と島に飛行旗が掲がったよ。' : '残りの宛先も見つけよう。') +
        pair(key('again', '同じ手紙'), key('more', count === 9 ? '窓口へ' : '次の手紙', 'bright'))
      : '<div class="post-tabs">' +
        clue.choices.map((n) => marker(n + ' 番', 'place.' + n, tile === n)).join('') +
        '</div>' +
        '<div class="post-address">' +
        key('prev', icon('back') + '前', '', undefined, tile === clue.lower) +
        '<strong>' +
        tile +
        '　' +
        esc(tiles[tile].title) +
        '</strong>' +
        key('next', '次' + icon('next'), '', undefined, tile === clue.upper) +
        '</div>' +
        line(esc(tiles[tile].detail)) +
        (misses
          ? line(
              misses === 1
                ? '違う場所みたい。ほかの候補のマスをのぞこう。'
                : 'ヒント　' + esc(tiles[clue.tile].title) + ' を探そう。',
            )
          : line('３つの候補から宛先を探そう。前後のマスも歩けるよ。')) +
        key('give', icon('envelope') + 'ここに届ける', 'bright') +
        (solved ? key('reply', '届いた返事を読む', 'light') : ''))
  );
}

export function photo(size: number) {
  return (
    head('島の絵はがき', 'envelope') +
    '<div class="post-tabs">' +
    formats.map((label, i) => marker(label, 'format.' + i, size === i)).join('') +
    '</div>' +
    '<canvas class="post-picture" aria-label="絵はがきのプレビュー"></canvas>' +
    '<p data-output role="status">写真を準備中…</p>' +
    pair(
      key('print', icon('save') + '画像を保存', 'bright', undefined, true),
      key('share', '共有する', 'terrain', undefined, true),
    ) +
    line('自分の端末で作成します。名前とルーム番号は入りません。')
  );
}
