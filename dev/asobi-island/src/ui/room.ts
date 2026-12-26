import { levels, modes, characterNames } from '../game/state';
import { seats } from '../game/random';
import { gameInfo, available } from '../mini/catalog';
import { roomModes } from '../net/protocol';
import { Link, savedSeat } from '../net/link';
import { icon, esc } from './art';
import { action, portrait } from './widgets';
import { topBar } from './screens';
import './room.css';
export function roomScreen(link: Link) {
  const l = link.lobby,
    saved = savedSeat();
  const shell = '<div class="roomView">' + topBar('オンライン対戦');
  if (!l) {
    return (
      shell +
      '<div class="wood islandConnect"><div class="joinArt">' +
      seats.map((i) => portrait(i, i)).join('') +
      '</div>' +
      '<h2>仲間と島に出発！</h2><p>6文字のルームコードを共有して、最大4人で対戦</p>' +
      (link.connecting
        ? '<strong role="status">ルームに接続しています…</strong>'
        : action('createRoom', 'ルームをつくる', 'plus', 'shine') +
          '<div class="joinGroup"><input id="join-key" type="text" maxlength="6" aria-label="ルームコード" placeholder="コード" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
          action('joinRoom', '参加する', 'network', 'aqua') +
          '</div>' +
          (saved ? action('resumeRoom', saved.code + ' に復帰する', 'retry', 'blue small') : '')) +
      '</div></div>'
    );
  }
  const { seat, host } = link,
    { config: c, members } = l;
  const ready = members.find((p) => p.seat === seat)?.ready;
  const all = members.every((p) => !p.live || p.ready);
  const select = (
    key: string,
    list: readonly (number | string)[],
    value: string | number,
    label: (id: any) => string,
    title: string,
  ) =>
    '<select id="room-' +
    key +
    '" aria-label="' +
    title +
    '" ' +
    (!host ? 'disabled' : '') +
    '>' +
    list
      .map(
        (v) =>
          '<option value="' +
          esc(v) +
          '"' +
          (value === v ? ' selected' : '') +
          '>' +
          esc(label(v)) +
          '</option>',
      )
      .join('') +
    '</select>';
  return (
    shell +
    '<div class="roomPack wood"><div class="roomCode"><button type="button" data-cmd="copyCode" aria-label="ルームコードをコピー"><small>ルームコード</small><b>' +
    l.code +
    '</b>' +
    icon('copy') +
    '</button><span>' +
    members.filter((m) => m.live).length +
    ' / 4 人</span></div>' +
    '<div class="roomSettings">' +
    select('mode', roomModes, c.mode, (m: keyof typeof modes) => modes[m][0], '対戦モード') +
    (c.mode === 'free'
      ? select(
          'game',
          available,
          c.game,
          (id) => String(id).padStart(2, '0') + '  ' + gameInfo(id).title,
          'ミニゲーム',
        )
      : '') +
    select('level', seats, c.level, (id) => 'CPU ' + levels[id], 'CPUの強さ') +
    '</div>' +
    '<div class="roomSeats">' +
    seats
      .map((i) => {
        const member = members.find((p) => p.seat === i);
        const mine = i === seat;
        return (
          '<button type="button" class="crewSlot pc' +
          i +
          (mine ? ' own' : '') +
          (!member ? ' vacant' : '') +
          '" data-cmd="roomHero:' +
          c.heroes[i] +
          '" ' +
          (member && !mine ? 'disabled' : '') +
          '><span class="crewTop">' +
          (l.host === i ? icon('crown') : '') +
          (i + 1) +
          'P' +
          (mine ? ' あなた' : '') +
          '</span>' +
          portrait(c.heroes[i], i) +
          '<b>' +
          characterNames[c.heroes[i]] +
          '</b><small class="' +
          (member?.ready ? 'readyText' : '') +
          '">' +
          (!member ? 'CPU と交代' : !member.live ? '再接続を待機中' : member.ready ? '準備完了！' : '選択中') +
          '</small></button>'
        );
      })
      .join('') +
    '</div><p>' +
    (link.connecting ? '再接続しています…' : '好きな冒険家を選ぼう！ 空いている席はCPUが担当します。') +
    '</p><div class="roomButtons">' +
    action('back', '退室', 'exit', 'small navy') +
    action('readyRoom', ready ? '準備を取り消す' : '準備完了', 'check', ready ? 'blue' : 'aqua') +
    (host ? action('beginRoom', '出発！', 'play', 'shine', !all) : '') +
    '</div></div></div>'
  );
}

// A ready or hero message from a different seat can arrive between pointerdown
// and click. Keep the unchanged controls attached so that their click, focus
// and open native picker survive. A change of room or phase replaces the page.
export function drawRoom(app: HTMLElement, link: Link) {
  const html = roomScreen(link);
  const panel = app.querySelector('.roomPack');
  if (!panel || !link.lobby || panel.querySelector('.roomCode b')?.textContent !== link.lobby.code) {
    app.innerHTML = html;
    return;
  }
  const template = document.createElement('template');
  template.innerHTML = html;
  const next = template.content.querySelector('.roomPack')!;
  const merge = (current: Element, update: Element) => {
    if (current.isEqualNode(update)) return;
    // These groups have a stable order. If the host or mode changes, the
    // collection may gain or lose a control and must be replaced as a group.
    if (
      current.matches('.roomPack,.roomButtons,.roomSeats,.roomSettings') &&
      current.className === update.className &&
      current.childElementCount === update.childElementCount
    ) {
      const children = Array.from(update.children);
      children.forEach((part, i) => merge(current.children[i], part));
    } else current.replaceWith(update);
  };
  merge(panel, next);
}
