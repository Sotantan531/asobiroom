import { characterNames, modes, type Match } from '../game/state';
import type { Save, Prefs } from '../storage';
import { qualityNames } from '../view/host';
import { esc, icon } from './art';
import { action, circle, tag, portrait, cmd } from './widgets';
import { labels } from '../input';
import { gameInfo } from '../mini/catalog';
import { tiles, zone, areas } from '../game/board';

export function modal(body: string, extra = '') {
  return (
    '<section class="veil"><section role="dialog" aria-modal="true" tabindex="-1" class="modal wood ' +
    extra +
    '">' +
    circle('close', '閉じる', 'close', 'cornerClose') +
    body +
    '</section></section>'
  );
}
export const replaceSave = (save: Save) => {
  const s = save.s;
  const previous =
    s.config.mode === 'free' || s.config.mode === 'record'
      ? gameInfo(s.challenge.id).title
      : modes[s.config.mode][0] + '　ラウンド ' + s.round;
  return (
    '<h2>中断データがあります</h2><p>「最初から」で中断データを上書きします。</p>' +
    '<div class="prior">' +
    portrait(s.players[0].hero, 0) +
    '<div>' +
    esc(previous) +
    '<small>' +
    esc(new Date(save.updated).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })) +
    '</small></div></div>' +
    '<div class="btnLine">' +
    action('restore', 'つづきから', 'play', 'aqua small') +
    action('fresh', '最初から', 'check', 'small') +
    '</div>'
  );
};
export function pausePanel(s: Match, online: boolean, practice: boolean, debug: boolean) {
  return (
    '<h2>' +
    icon(online ? 'network' : 'pause') +
    (online ? ' 対戦中' : ' ひとやすみ') +
    '</h2>' +
    (online ? '<p>オンライン対戦中は時間が進みます。</p>' : '') +
    '<div class="pauseGrid">' +
    action('close', 'つづける', 'play', 'shine') +
    (s.config.mode === 'adventure' ? action('map', '島のマップ', 'map', 'small aqua') : '') +
    action('log', '冒険の履歴', 'list', 'small aqua') +
    action('settings', '設定', 'gear', 'small blue') +
    action('help', '遊び方', 'help', 'small blue') +
    (practice ? action('endPractice', '練習をやめる', 'back', 'small navy') : '') +
    (!online && s.stage.type !== 'finish' && !practice && !debug
      ? action('suspend', '中断して保存', 'save', 'small navy')
      : '') +
    action('leave', online ? '対戦から抜ける' : 'タイトルへ', 'exit', 'small navy') +
    '</div>'
  );
}
export function leavePanel(online: boolean, saved: boolean) {
  return (
    '<h2>' +
    (online ? '対戦から抜けますか？' : 'タイトルに戻りますか？') +
    '</h2>' +
    '<p>' +
    (online
      ? '対戦中の席はCPUに交代します。'
      : saved
        ? '次回は「つづきから」で再開できます。'
        : '現在のゲームは保存されません。') +
    '</p>' +
    '<div class="btnLine">' +
    action('close', 'つづける', 'back', 'small aqua') +
    action('exit', online ? '抜ける' : 'タイトルへ', 'exit', 'small red') +
    '</div>'
  );
}
export function logPanel(s: Match) {
  const rows = s.log
    .slice()
    .reverse()
    .map(
      ({ round, seat, n, text }) =>
        '<li><small>R' +
        round +
        '</small>' +
        (seat >= 0 ? tag(seat) : icon('star')) +
        '<span>' +
        esc(text) +
        '</span>' +
        (n > 0 ? '<b>' + n + 'マス</b>' : '') +
        '</li>',
    )
    .join('');
  return (
    '<h2>' +
    icon('list') +
    ' 冒険の履歴</h2><ol class="journal">' +
    (rows || '<li>冒険は始まったばかり！</li>') +
    '</ol>'
  );
}
export function settings(p: Prefs, online = false) {
  const l = window.AsobiRoom.levels;
  const vols = [
    ['master', '全体', l.master],
    ['music', 'BGM', l.music],
    ['effects', '効果音', l.effects],
    ['environment', '環境音', p.environment],
  ] as const;
  const toggle = (key: string, text: string, state: boolean) =>
    '<button ' +
    cmd(key) +
    ' class="switch' +
    (state ? ' on' : '') +
    '" role="switch" aria-checked="' +
    state +
    '"><span>' +
    text +
    '</span><b>' +
    (state ? 'ON' : 'OFF') +
    '</b></button>';
  return (
    '<h2>' +
    icon('gear') +
    ' 設定</h2><div class="settings">' +
    '<div class="audioControls">' +
    vols
      .map(
        ([k, t, v]) =>
          '<label><span>' +
          t +
          '</span><input data-volume="' +
          k +
          '" type="range" min="0" max="100" value="' +
          v +
          '"><output>' +
          v +
          '%</output></label>',
      )
      .join('') +
    '<small>全体・BGM・効果音と消音は全ゲーム共通</small></div>' +
    '<div class="options"><label>画質<select name="quality" aria-label="画質">' +
    qualityNames
      .map(
        (name, id) =>
          '<option value="' + id + '" ' + (p.quality === id ? 'selected' : '') + '>' + name + '</option>',
      )
      .join('') +
    '</select></label>' +
    toggle('mute', '消音', l.muted) +
    toggle('motion', '画面の演出', p.motion) +
    (!online ? toggle('quick', 'CPUの早送り', p.fastCPU) : '') +
    '</div></div><div class="btnLine">' +
    action('favorite', 'その他', 'heart', 'small navy') +
    (document.fullscreenEnabled
      ? action('screen', document.fullscreenElement ? '全画面を終了' : '全画面', 'full', 'small aqua')
      : '') +
    action('close', '決定', 'check', 'small') +
    '</div>'
  );
}
