import {
  levels,
  modes,
  characterNames,
  characterLines,
  type Config,
  type Match,
  standings,
  seatName,
  special,
} from '../game/state';
import { areas, zone, tiles } from '../game/board';
import { reward, metalName } from '../game/dice';
import { gameInfo, available } from '../mini/catalog';
import { nextTip } from '../mini/hints';
import { loadLocal, visibleRecord, recordFor } from '../storage';
import { recommend, shelfGames, shelfPageSize } from '../mini/recommend';
import { labels } from '../input';
import { logo } from './logo';
import { icon, esc } from './art';
import { circle, action, bandeau, cmd, pause, coin, portrait, tag } from './widgets';

export type Page =
  'title' | 'menu' | 'mode' | 'library' | 'count' | 'choose' | 'difficulty' | 'guide' | 'match' | 'room';
export const brand = () =>
  '<button type="button" class="brand" data-cmd="home"><img width="32" height="32" src="./room/icon-192.png" alt="">Asobiroom</button>';
export const topBar = (title: string, extra = '') =>
  '<div class="pageBar">' +
  circle('back', '戻る', 'back') +
  bandeau(title) +
  extra +
  circle('settings', '設定', 'gear') +
  '</div>';
const homeBar = () =>
  '<div class="homeBar">' +
  brand() +
  '<div>' +
  circle('favorite', 'お気に入り・その他', 'heart') +
  circle('help', '遊び方', 'help') +
  circle('settings', '設定', 'gear') +
  '</div></div>';
export function home(play: boolean) {
  const save = loadLocal();
  const resume = save ? action('restore', 'つづきから', 'play', 'small aqua') : '';
  const profile = window.devArcade?.summary?.()?.profile?.name;
  return (
    '<div class="homeView ' +
    (play ? 'mainMenu' : 'welcome') +
    '">' +
    homeBar() +
    (profile ? '<small class="profileName ink">' + esc(profile.slice(0, 24)) + '</small>' : '') +
    logo() +
    (play
      ? '<div class="adventureOptions">' +
        action('adventure', '冒険すごろく', 'die', 'shine startButton') +
        '<div>' +
        action('free', 'ミニゲーム', 'star', 'aqua') +
        action('modes', '大会モード', 'crown', 'blue') +
        '</div>' +
        '<div>' +
        action('online', 'オンライン対戦', 'network', 'berry small') +
        resume +
        '</div></div>'
      : '<div class="startOptions">' +
        action('menu', 'スタート', 'play', 'shine startButton') +
        resume +
        '</div>') +
    '</div>'
  );
}
const modeDetails = [
  ['five', '5', '短い時間で腕試し'],
  ['ten', '10', 'いろいろな種目に挑戦'],
  ['king', '王', '最後は得点が2倍'],
  ['survival', '命', 'ライフ2個で挑戦'],
  ['record', '記', 'この端末の記録を更新'],
] as const;
export function modeMenu() {
  return (
    '<div class="menuView">' +
    topBar('大会モード') +
    '<div class="modeGrid">' +
    modeDetails
      .map(
        ([id, letter, tip], i) =>
          '<button class="wood modeItem" ' +
          cmd('mode:' + id) +
          '><b class="badgeIcon">' +
          icon(['star', 'goal', 'crown', 'heart', 'chart'][i]) +
          '</b><span>' +
          modes[id][0] +
          '<small>' +
          tip +
          '</small></span>' +
          icon('next') +
          '</button>',
      )
      .join('') +
    '</div></div>'
  );
}
export function countScreen(config: Config) {
  return (
    '<div class="menuView">' +
    topBar('何人であそぶ？') +
    '<div class="choiceGroup"><p class="ink">' +
    modes[config.mode][0] +
    '　' +
    (config.mode === 'free' ? esc(gameInfo(config.game).title) : '') +
    '</p><div class="counts">' +
    [1, 2, 3, 4]
      .map(
        (n) =>
          '<button class="wood countItem pc' +
          (n - 1) +
          '"' +
          cmd('count:' + n) +
          '>' +
          '<span class="busts">' +
          Array.from({ length: n }, (_, i) => portrait(i, i)).join('') +
          '</span>' +
          '<span class="countName"><b>' +
          n +
          '</b>人</span><small>' +
          (n === 4 ? 'みんなで対戦' : '＋ CPU ' + (4 - n) + '人') +
          '</small></button>',
      )
      .join('') +
    '</div><p class="ink note">1台の画面をシェア！　タッチ・キーボード・ゲームパッド対応</p></div></div>'
  );
}
export function chooseScreen(config: Config, next: number, selected: number) {
  const party = config.heroes.slice(0, next),
    done = next === config.humans;
  return (
    '<div class="crewView">' +
    topBar('冒険家を選ぼう') +
    '<h3 class="pickWho ink">' +
    (done ? 'このメンバーで出発！' : tag(next) + ' の冒険家をタッチ！') +
    '</h3>' +
    '<div class="heroRow">' +
    characterNames
      .map((name, id) => {
        const owner = party.indexOf(id);
        return (
          '<button class="heroPick pc' +
          id +
          (owner !== -1 ? ' chosen' : '') +
          (selected === id ? ' seen' : '') +
          '"' +
          cmd('select:' + id) +
          '>' +
          (owner >= 0 ? tag(owner) : done ? '<i class="tag pc' + id + '">CPU</i>' : '') +
          '<b>' +
          esc(name) +
          '</b></button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="crewBottom">' +
    (done || next ? action('undo', '選び直す', 'back', 'small aqua') : '') +
    '<p class="ink">' +
    (selected >= 0 ? esc(characterLines[selected]) : '4人の性能は同じ。好きな冒険家で遊ぼう！') +
    '</p>' +
    (done ? action('team', '決定', 'check', 'shine') : '') +
    '</div></div>'
  );
}
export function difficultyScreen() {
  return (
    '<div class="menuView">' +
    topBar('CPUの強さ') +
    '<div class="choiceGroup"><p class="ink">みんなのライバルを選ぼう</p><div class="counts">' +
    levels
      .map(
        (name, i) =>
          '<button class="wood countItem difficulty pc' +
          [2, 1, 3, 0][i] +
          '"' +
          cmd('level:' + i) +
          '>' +
          '<span class="stars">' +
          Array.from({ length: i + 1 }, () => icon('star')).join('') +
          '</span>' +
          '<span class="countName">' +
          name +
          '</span><small>' +
          ['ゆっくり練習', 'おすすめ！', '手ごわい相手', '本気の勝負'][i] +
          '</small></button>',
      )
      .join('') +
    '</div></div></div>'
  );
}
export const screenShot = (id: number) =>
  '<img alt="' + esc(gameInfo(id).title) + 'のゲーム画面" src="./captures/' + id + '.webp" draggable="false">';
export function library(config: Config, area: number, page: number) {
  const ids = shelfGames(area);
  const per = shelfPageSize,
    last = Math.ceil(ids.length / per) - 1;
  return (
    '<div class="menuView library">' +
    topBar(config.mode === 'record' ? '自己ベストに挑戦' : 'ミニゲームを選ぼう') +
    '<div class="libControls">' +
    ['すべて', ...areas, '新着35']
      .map((a, i) =>
        action(
          'filter:' + (i - 1),
          a,
          i === 4 ? 'star' : '',
          area === i - 1 ? 'small' : i === 4 ? 'small berry' : 'small navy',
        ),
      )
      .join('') +
    '</div>' +
    '<div class="bookShelf">' +
    ids
      .slice(page * per, page * per + per)
      .map((id) => {
        const g = gameInfo(id),
          best = visibleRecord(id);
        return (
          '<button class="gameTile wood zone' +
          g.area +
          '"' +
          cmd('game:' + id) +
          '>' +
          screenShot(id) +
          '<span class="gameTileTag">No. ' +
          String(id).padStart(2, '0') +
          '</span>' +
          '<b>' +
          esc(g.title) +
          '</b>' +
          (best
            ? '<small>' + icon('star') + (best.previous ? ' 旧 ' : ' ') + best.score + g.unit + '</small>'
            : '') +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="bookPages">' +
    (last > 0 ? circle('libpage:' + (page > 0 ? page - 1 : last), '前のページ', 'back') : '') +
    '<label class="bookIndex ink">' +
    (page + 1) +
    ' / ' +
    (last + 1) +
    '　' +
    ids.length +
    ' 種目  ▾' +
    '<select id="island-pages" aria-label="ページへ移動">' +
    Array.from(
      { length: last + 1 },
      (_, i) =>
        '<option value="' +
        i +
        '"' +
        (page === i ? ' selected' : '') +
        '>' +
        (i + 1) +
        '　No. ' +
        String(ids[i * per]).padStart(2, '0') +
        ' 〜 ' +
        String(ids[Math.min((i + 1) * per, ids.length) - 1]).padStart(2, '0') +
        '</option>',
    ).join('') +
    '</select></label>' +
    (last > 0 ? circle('libpage:' + (page < last ? page + 1 : 0), '次のページ', 'next') : '') +
    '</div></div>'
  );
}
export function guideScreen(c: Config) {
  const desc =
    c.mode === 'adventure'
      ? [
          '毎ラウンド、まずはミニゲーム！ 上位ほど強いサイコロを獲得。',
          '順番にサイコロを振って進もう。アイテムは手番に1つまで。',
          '80番の黄金神殿で3つの鍵穴から正解を選んだ人が優勝！',
        ]
      : [
          modes[c.mode][1],
          c.mode === 'survival' ? '最下位の人はライフが1つ減るよ。' : '順位順に5・3・2・1ポイントを獲得。',
          '本番の前にお手本を見て、何度でも練習できるよ。',
        ];
  return (
    '<div class="menuView">' +
    topBar(modes[c.mode][0]) +
    '<section class="guideCard wood"><div class="partyList">' +
    c.heroes
      .map(
        (id, i) =>
          '<div>' +
          portrait(id, i) +
          tag(i) +
          '<b>' +
          characterNames[id] +
          '</b><span>' +
          (i < c.humans ? 'プレイヤー' : 'CPU ' + levels[c.level]) +
          '</span></div>',
      )
      .join('') +
    '</div>' +
    '<ol class="howTo">' +
    desc.map((line, i) => '<li><b>' + (i + 1) + '</b>' + esc(line) + '</li>').join('') +
    '</ol>' +
    '<div class="guideFooter">' +
    action('help', '詳しい遊び方', 'help', 'small aqua') +
    action('begin', '出発！', 'play', 'shine') +
    '</div></section></div>'
  );
}
export function tourScreen(s: Match) {
  return (
    '<div class="tourScene">' +
    pause() +
    '<p class="wood bandeau">黄金神殿を目指そう！' +
    icon('compass') +
    '</p>' +
    action('next', 'スキップ', 'next', 'small navy') +
    '</div>'
  );
}
export function drawGame(s: Match) {
  const c = s.challenge;
  const g = gameInfo(c.id);
  const deck = available.slice(),
    goal = deck.indexOf(g.id);
  const reel = Array.from({ length: 15 }, (_, i) => deck[(goal + i - 12 + 12 * deck.length) % deck.length]);
  return (
    '<div class="drawScene">' +
    pause() +
    '<h2 class="plaque">' +
    icon(special(s) ? 'crown' : 'compass') +
    ' ラウンド ' +
    s.round +
    (special(s) ? '　スペシャル！' : '') +
    '</h2>' +
    '<div class="reel"><div>' +
    reel
      .map(
        (id) =>
          '<div class="reelSlide wood">' +
          screenShot(id) +
          '<strong>' +
          esc(gameInfo(id).title) +
          '</strong></div>',
      )
      .join('') +
    '</div></div>' +
    '<div class="reelMarker">' +
    icon('star') +
    '</div>' +
    '<p class="ink">' +
    (special(s) ? 'ボーナスアップ！' : 'つぎのミニゲームは…') +
    '</p>' +
    action('next', 'スキップ', 'next', 'small navy') +
    '</div>'
  );
}
export function podiumScreen(s: Match, online: boolean, replay = false) {
  const st = s.stage;
  if (st.type !== 'podium') return '';
  const c = s.challenge,
    adv = s.config.mode === 'adventure',
    series = ['five', 'ten', 'king'].includes(s.config.mode),
    quick = !online && !c.duel && (s.config.mode === 'free' || s.config.mode === 'record');
  const headline = st.comeback
    ? st.order[0] + 1 + 'Pが中盤の' + st.comeback.from + '位から逆転！'
    : adv && !c.duel
      ? 'サイコロ獲得！　1位から出発！'
      : series
        ? '総合トップは' + (standings(s)[0] + 1) + 'P！'
        : s.config.mode === 'survival'
          ? '残り' + s.players.filter((p) => p.lives > 0).length + '人'
          : 'つぎの作戦';
  return (
    '<div class="podiumView">' +
    pause() +
    bandeau(gameInfo(c.id).title, gameInfo(c.id).area) +
    '<div class="podiumData">' +
    st.order
      .map((id, k) => {
        const p = s.players[id],
          dice = reward(k, s.round % 5 === 0);
        return (
          '<div class="podiumEntry pc' +
          id +
          '"><div class="place"> ' +
          (k + 1) +
          '位 ' +
          tag(id) +
          '</div>' +
          '<b>' +
          Math.round(st.scores[id]) +
          '<small> ' +
          gameInfo(c.id).unit +
          '</small></b>' +
          (adv ? coin('+' + st.gains[id]) : '<span>＋' + st.gains[id] + ' pt</span>') +
          (adv && !c.duel
            ? '<div class="rewardLine">' +
              dice
                .map((d) => '<span class="d-' + d + '" title="' + metalName[d] + '">' + icon('die') + '</span>')
                .join('') +
              '</div>'
            : '') +
          (series ? '<strong class="eventTotal">合計 ' + p.points + ' pt</strong>' : '') +
          (s.config.mode === 'survival' ? '<strong class="eventTotal">ライフ ' + p.lives + '</strong>' : '') +
          '</div>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="podiumNext"><div class="resultTip"><p>' +
    (st.newRecord ? '<strong>' + icon('star') + '自己ベスト更新！</strong>' : '') +
    (!st.newRecord || st.comeback ? '<b>' + esc(headline) + '</b>' : '') +
    '</p><span>' +
    esc(nextTip(c.id)) +
    '</span></div>' +
    '<div class="podiumButtons">' +
    (replay ? action('watch', 'リプレイ', 'play', 'navy') : '') +
    (quick ? action('rematch', 'すぐ再戦', 'retry', 'shine') : '') +
    action(
      'next',
      online ? '準備完了' : adv ? '島に戻る' : quick ? '成績へ' : 'つぎへ',
      'next',
      quick ? 'aqua' : 'shine',
    ) +
    '</div></div></div>'
  );
}
function nextChallenge(s: Match, area: number) {
  const id = recommend(s.challenge.id, area, s.challenge.seed, (n) => recordFor(n)?.plays ?? 0);
  if (!id) return '';
  const game = gameInfo(id);
  return (
    '<button class="playNext" type="button"' +
    cmd('suggested:' + id) +
    '>' +
    screenShot(id) +
    '<span><small>次のおすすめ　No.' +
    String(id).padStart(2, '0') +
    '</small>' +
    '<b>' +
    esc(game.title) +
    '</b></span>' +
    icon('play') +
    '</button>'
  );
}
export function finalScreen(s: Match, online: boolean, host: boolean, area = -1) {
  const single = !online && (s.config.mode === 'free' || s.config.mode === 'record');
  const suggestion = single ? nextChallenge(s, area) : '';
  const adv = s.config.mode === 'adventure',
    order = standings(s);
  return (
    '<div class="resultScene">' +
    pause() +
    bandeau(adv ? '冒険の記録' : modes[s.config.mode][0]) +
    '<div class="winnerName ink">' +
    icon('crown') +
    tag(s.winner) +
    ' ' +
    seatName(s, s.winner) +
    ' 優勝！</div>' +
    '<div class="statsBook wood' +
    (suggestion ? ' withNext' : '') +
    '"><h2>最終順位 <small>' +
    s.round +
    ' ラウンド</small></h2><table><thead><tr><th>冒険家</th>' +
    (adv ? '<th>到達</th><th>獲得</th><th>移動</th>' : '<th>得点</th><th>表彰点</th>') +
    '<th>勝利</th></tr></thead><tbody>' +
    order
      .map((id, i) => {
        const p = s.players[id];
        return (
          '<tr class="pc' +
          id +
          '"><th><span>' +
          (i + 1) +
          '位</span>' +
          portrait(p.hero, id) +
          ' ' +
          tag(id) +
          '</th>' +
          (adv
            ? '<td>' + p.pos + 'マス</td><td>' + coin(p.earned) + '</td><td>' + p.distance + 'マス</td>'
            : '<td>' + p.points + ' pt</td><td>' + p.medals + '</td>') +
          '<td>' +
          p.wins +
          '回</td></tr>'
        );
      })
      .join('') +
    '</tbody></table>' +
    suggestion +
    '<div class="endNav">' +
    action('log', '履歴', 'list', 'small aqua') +
    (single
      ? action('browse', '種目一覧', 'list', 'small navy')
      : action('exit', 'タイトル', 'home', 'small navy')) +
    (online && !host ? '' : action('retry', online ? 'ルームへ' : 'もう一度', 'retry', 'small shine')) +
    '</div></div></div>'
  );
}
