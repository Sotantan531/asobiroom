import { esc, icon } from './art';
import { areas, zone } from '../game/board';
import { characterNames, standings, type Match } from '../game/state';
export const cmd = (key: string) => ' data-cmd="' + esc(key) + '"';
export const action = (key: string, text: string, name = '', styles = '', disabled = false) => {
  const sign = name ? icon(name) : '';
  return (
    '<button type="button" class="cap ' +
    styles +
    '"' +
    cmd(key) +
    (disabled ? ' disabled' : '') +
    '>' +
    sign +
    '<span>' +
    esc(text) +
    '</span></button>'
  );
};
export const circle = (key: string, label: string, name: string, style = '') =>
  '<button class="orb ' +
  style +
  '" type="button" aria-label="' +
  esc(label) +
  '"' +
  cmd(key) +
  '>' +
  icon(name) +
  '</button>';
export const pause = () => circle('pause', '一時停止・設定', 'pause', 'pause');
export const portrait = (hero: number, seat: number, more = '') =>
  '<span class="portrait pc' +
  seat +
  ' ' +
  more +
  '"><img src="./art/portraits/' +
  hero +
  '.webp" draggable="false" alt="' +
  characterNames[hero] +
  '"></span>';
export const coin = (val: number | string) =>
  '<span class="coin">' + icon('coin') + '<span>' + esc(val) + '</span></span>';
export const tag = (seat: number) => '<span class="tag pc' + seat + '">' + (seat + 1) + 'P</span>';
export const pointer = (seat: number) => '<div class="pointer pc' + seat + '"><b>' + (seat + 1) + 'P</b></div>';
export function standingsHUD(s: Match) {
  const order = standings(s);
  let out = '<div class="scorebar">';
  for (const p of s.players) {
    const info = p.pendingGate
      ? '関門'
      : p.shield !== -1
        ? '守備'
        : p.slow
          ? '1〜3'
          : p.protection !== -1
            ? 'お守り'
            : '';
    out +=
      '<button type="button" ' +
      cmd('player:' + p.id) +
      ' class="seatCard pc' +
      p.id +
      (s.active === p.id ? ' current' : '') +
      '">' +
      portrait(p.hero, p.id) +
      '<span class="status"><span class="position"><strong>' +
      (p.id + 1) +
      'P</strong><b>' +
      (order.indexOf(p.id) + 1) +
      '<small>位</small></b><b class="spaces">' +
      p.pos +
      '<small>マス</small></b></span>' +
      '<span class="wallet">' +
      coin(p.coins) +
      (info ? '<i class="statusMark">' + info + '</i>' : '') +
      '</span></span></button>';
  }
  return out + '</div>' + pause();
}
export function areaLabel(n: number, round: number) {
  const z = zone(n);
  return (
    '<button class="wood area zone' +
    z +
    '" type="button" aria-label="' +
    areas[z] +
    '　ラウンド' +
    round +
    '　マップを見る"' +
    cmd('map') +
    '>' +
    '<span class="areaName"><b>' +
    areas[z] +
    '</b><span>ラウンド <b>' +
    round +
    '</b></span></span>' +
    icon('compass') +
    (z === 2 ? icon('shards') : icon('plant') + icon('flower')) +
    '</button>'
  );
}
export function bandeau(text: string, area: number = 0) {
  return (
    '<h2 class="wood bandeau zone' +
    area +
    '"><span class="ink">' +
    esc(text) +
    '</span>' +
    icon('compass') +
    icon(area === 2 ? 'shards' : 'flower') +
    '</h2>'
  );
}
export function ringTitle(text: string) {
  return '<h2 class="ink ribbonTitle">' + esc(text) + '</h2>';
}
