import { prefix, visibleRecord } from '../storage';
import { games } from '../mini/catalog';
import { dispatchEvent, stampBook, orderOfDay, jst, type EventSource } from './stamps.mjs';

// Access through lazy calls. Access to localStorage itself can fail, e.g. in
// an embedded browser with its permission denied.
const device = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};
export const marks = stampBook(device, prefix, visibleRecord);
export function hasPost() {
  try {
    return (
      [0, 1, 2].some((n) => device.getItem(prefix + 'airmail.v1.stars.' + n + '.shore') !== null) ||
      device.getItem(prefix + 'airmail.v1.visible') === '1'
    );
  } catch {
    return false;
  }
}
export function rememberStation() {
  const key = prefix + 'airmail.v1.visible';
  try {
    if (device.getItem(key) === null) device.setItem(key, '1');
  } catch {}
}

export function award(meta: EventSource) {
  const stamp = dispatchEvent(meta);
  if (!stamp) return '';
  const old = marks.game(stamp.id);
  if (!marks.stamp(stamp)) return '';
  if (typeof document !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function') {
    document.dispatchEvent(
      new CustomEvent('asobi:airmail', {
        detail: { id: crypto.randomUUID(), game: stamp.id, won: stamp.won, remote: stamp.remote },
      }),
    );
  }
  rememberStation();
  const name =
    stamp.pair && !old.pair
      ? '金の連名消印'
      : stamp.joint && !old.joint
        ? '連名消印'
        : !old.played
          ? '新しい消印'
          : stamp.won && !old.won
            ? '優勝の星'
            : '';
  const today = orderOfDay(games, games[stamp.id - 1].area).id === stamp.id && old.day !== jst();
  if (!name && !today) return '';
  return '島の郵便局　' + (today ? '本日の手伝い達成' : name) + (marks.temporary ? '（今回のみ）' : '');
}
