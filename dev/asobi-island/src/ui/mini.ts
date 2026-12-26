import type { MiniSim } from '../contracts';
import { featureIds, gameInfo } from '../mini/catalog';
import type { Session } from '../game/session';
import type { Match } from '../game/state';
import { esc, icon } from './art';
import { action, bandeau, pause, portrait, tag } from './widgets';
import { labels } from '../input';
import { visibleRecord } from '../storage';

export function signal(el: HTMLElement, session: Session, fx: (name: string) => void) {
  const node = el.querySelector<HTMLElement>('.signal');
  if (!node) return;
  const n = session.countdown;
  const label = session.ended
    ? 'FINISH!'
    : n > 0
      ? String(Math.ceil(Math.min(3, n)))
      : n > -0.66
        ? 'START!'
        : '';
  if (label !== node.dataset.sign) {
    if (label) fx(label === 'FINISH!' ? 'finish' : label === 'START!' ? 'start' : 'count');
    node.dataset.sign = label;
    node.innerHTML = label ? '<b>' + label + '</b>' : '';
  }
}
export function miniScreen(s: Match, focus: number, practice: boolean) {
  const { challenge: c } = s;
  const game = gameInfo(c.id);
  const rule = c.teams ? 'チーム対戦' : c.duel ? (c.players.length === 4 ? '全員対戦' : '1対1') : '';
  const clock = '<span class="timer plaque">' + icon('watch') + '<strong class="timeLeft">0.0</strong></span>';
  const goal =
    '<div class="raceTrack plaque"><div class="paceLine"><b></b><span class="percent"></span>' +
    (c.id === 36 ? c.players.map((id) => '<i class="mapPin pc' + id + '"></i>').join('') : '') +
    '</div><span class="meters"></span>' +
    icon('goal') +
    '</div>';
  const rank =
    '<div class="raceRank plaque pc' +
    focus +
    '">' +
    (c.id === 36 ? portrait(s.players[focus].hero, focus) : tag(focus)) +
    '<b class="rank"></b></div>';
  const count = '<div class="plaque alive">残り <b class="remaining"></b>人</div>';
  const details = '<div class="miniInfo plaque"><span></span></div>';
  return (
    '<div class="miniHud g' +
    c.id +
    '">' +
    bandeau(game.title, game.area) +
    pause() +
    '<div class="liveStats">' +
    (c.id === 18 || c.id === 36 || c.id === 50
      ? goal
      : (c.id === 45 ? '' : clock) + (c.id === 9 ? count : details)) +
    '</div>' +
    (c.id === 18 || c.id === 36 || c.id === 50 ? rank : '') +
    '<div hidden class="miniHint plaque"></div>' +
    (rule ? '<small class="battleMode ink">' + rule + '</small>' : '') +
    (practice
      ? '<div class="practice">' + action('endPractice', '練習をやめる', 'back', 'small aqua') + '</div>'
      : '') +
    '<div class="signal"></div></div>'
  );
}
function put(el: HTMLElement, sel: string, value: string) {
  const node = el.querySelector<HTMLElement>(sel);
  if (node && node.textContent !== value) node.textContent = value;
}
export function miniLive(el: HTMLElement, ctl: HTMLElement, sim: MiniSim, s: Match, id: number) {
  const info = sim.hud?.(id) ?? {};
  if (info.primary) {
    ctl.querySelectorAll<HTMLElement>('[data-action-seat]').forEach((word) => {
      const player = Number(word.dataset.actionSeat);
      const value = player === id ? info.primary : sim.hud?.(player).primary;
      if (value && word.textContent !== value) word.textContent = value;
    });
  }
  put(el, '.timeLeft', Math.max(0, sim.duration - sim.time).toFixed(1));
  put(el, '.remaining', String(info.remaining ?? s.challenge.players.length));
  if (info.rank != null) {
    const n = info.rank + '位';
    put(el, '.rank', s.challenge.id === 36 ? n + ' / ' + s.challenge.players.length + '人' : n);
  }
  if (info.progress != null) {
    const bar = el.querySelector<HTMLElement>('.paceLine>b');
    if (bar) bar.style.width = info.progress * 100 + '%';
    put(el, '.percent', Math.round(info.progress * 100) + '%');
    put(el, '.meters', '残り  ' + (info.distance ?? 0) + ' m');
    if (info.markers)
      el.querySelectorAll<HTMLElement>('.mapPin').forEach((pin, i) => {
        pin.style.left = info.markers![s.challenge.players[i]] * 100 + '%';
      });
  }
  if (info.speed != null) {
    put(ctl, '.speedNum', String(Math.round(info.speed)));
    const needle = ctl.querySelector<SVGElement>('.needle');
    if (needle)
      needle.style.transform = 'rotate(' + Math.max(-88, Math.min(88, -90 + info.speed * 1.5)) + 'deg)';
  }
  const hint = el.querySelector<HTMLElement>('.miniHint');
  if (hint) {
    hint.hidden = !info.hint;
    put(el, '.miniHint', info.hint ?? '');
  }
  if (!featureIds.includes(s.challenge.id))
    put(
      el,
      '.miniInfo span',
      info.label ?? id + 1 + 'P　' + Math.round(sim.scores[id]) + gameInfo(s.challenge.id).unit,
    );
}
export function brief(s: Match, local: number[], online: boolean) {
  const c = s.challenge;
  const g = gameInfo(c.id),
    best = visibleRecord(c.id);
  const pad = g.pad === 'stick' ? '移動' : g.pad === 'horizontal' ? '左右' : '';
  const versus = c.players.map((p, i) => (c.teams && i === 2 ? '<b>VS</b>' : '') + tag(p)).join('');
  const moves = [pad, g.primary, g.secondary];
  const tips = moves
    .map((k, i) => (!k ? '' : '<span><kbd>' + ['＋', 'A', 'B'][i] + '</kbd>' + esc(k) + '</span>'))
    .join('');
  const keys = local
    .map(
      (id, row) =>
        '<div>' +
        tag(id) +
        moves
          .map((k, i) => (!k ? '' : '<span><kbd>' + labels[row][i] + '</kbd> ' + esc(k) + '</span>'))
          .join('') +
        '</div>',
    )
    .join('');
  return (
    '<section class="brief">' +
    '<div class="briefHeader">' +
    bandeau(g.title, g.area) +
    pause() +
    '</div>' +
    '<div class="demoBadge ink">お手本 ' +
    (best ? (best.previous ? '　旧ルール ' : '　ベスト ') + best.score + g.unit : '') +
    '</div>' +
    '<div class="rulesCard wood">' +
    '<div class="rulesMeta"><span>No. ' +
    String(c.id).padStart(2, '0') +
    '</span><b>' +
    (c.teams ? 'チーム対戦' : c.duel ? 'ボーナス対戦' : 'ラウンド ' + s.round) +
    '</b></div>' +
    '<h2>' +
    esc(g.aim) +
    '</h2><div class="miniKeys">' +
    tips +
    '</div>' +
    '<p>' +
    esc(g.tip) +
    '</p><div class="duelIds">' +
    versus +
    '</div>' +
    (keys ? '<section class="keyboardTips">' + keys + '</section>' : '') +
    '</div>' +
    '<div class="playNow">' +
    (local.length && !online ? action('practice', '練習する', 'retry', 'aqua') : '') +
    action('next', online ? '準備完了' : local.length ? '本番へ！' : '観戦する', 'play', 'shine') +
    '</div></section>'
  );
}
