export const $ = (id) => document.getElementById(id);
const paths = {
  heart: 'M12 21 3 12C-3 4 7 0 12 6 17 0 27 4 21 12Z',
  mute: 'M2 9H6L12 4V20L6 15H2Z M16 9L22 15 M16 15L22 9',
  volume: 'M2 9H6L12 4V20L6 15H2Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
  gear: 'M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5Z M15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12Z',
  cup: 'M6 3H18V8Q18 15 12 16Q6 15 6 8Z M6 5H2Q2 12 7 12 M18 5H22Q22 12 17 12 M12 16V21M7 21H17',
  book: 'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  solo: 'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7Z M4 21V19C4 12 20 12 20 19V21Z',
  coop: 'M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7Z M2 20V19C2 12 16 12 16 19V20Z M16 4Q22 7 16 11 M18 14Q23 16 22 20',
  battle:
    'M3 3L7 4L19 16L16 19L4 7Z M14 20L20 14 M18 18L22 22 M3 21L9 15 M14 8L18 4L21 3L20 7L16 11 M4 14L10 20',
  practice: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12Z M12 1V7 M1 12H7 M12 23V17 M23 12H17 M11 12H13',
  endless: 'M12 12C3 -3 -3 22 7 17L17 7C27 2 21 27 12 12Z',
  choice: 'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',
  keyboard: 'M2 5H22V19H2Z M6 9H7M11 9H12M16 9H17 M6 12H7M11 12H12M16 12H17 M9 15H15',
  kana: 'M5 11V8A2 2 0 0 1 9 8V4A2 2 0 0 1 13 4V9C15 6 17 8 17 10Q21 9 21 13V16L18 22H9L3 15Q2 10 8 14 M9 8V14',
  voice: 'M9 5A3 3 0 1 1 15 5V11A3 3 0 1 1 9 11Z M5 10C5 21 19 21 19 10 M12 18V22 M9 22H15',
  timer: 'M20 14A8 8 0 1 1 4 14A8 8 0 1 1 20 14Z M12 14L15 10 M10 2H14 M18 7L20 5',
  pause: 'M7 5H9V19H7Z M15 5H17V19H15Z',
  close: 'M5 5L19 19M5 19L19 5',
  rise: 'M3 12L12 5L21 12 M3 20L12 13L21 20',
  down: 'M6 9L12 15L18 9',
  arrow: 'M5 12H19M13 6L19 12L13 18',
  play: 'M6 3L20 12L6 21Z',
  check: 'M3 12L9 18L21 5',
};
export const icon = (key) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${key === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"><path d="${paths[key === 'mic' ? 'voice' : key]}"/></svg>`;
export const modes = {
  solo: 'ソロ',
  coop: '協力',
  battle: 'チーム対戦',
  practice: '練習',
  endless: 'エンドレス',
};
export const inputs = { choice: '4択', keyboard: 'キーボード', kana: 'かな入力', voice: '音声' };
export const copy = {
  solo: '60秒間で10問連続正解を目指そう。10階を突破すれば屋上へ！',
  coop: '2〜5人で交代。正解で次の人へ。ミスした人は1階からもう一度。',
  battle: 'チームごとに60秒。最終到達階で勝負！ 屋上同士は速い方が勝ち。',
  practice: '総時間は無制限。答えと解説を確認してから次の問題へ。',
  endless: '総時間は無制限。10階を超えて全問に挑戦。終了は一時停止から。',
  choice: 'タップか数字キー 1〜4 で即回答。',
  keyboard: '日本語・ローマ字に対応。Enterで確定。',
  kana: '専用のかなパネルで入力。濁点や小文字は文字の後にタップ。',
  voice: '日本語で発声し、認識された答えを確認して「回答」。再認識もできます。',
};
export const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function write(id, s) {
  if ($(id).textContent !== String(s)) $(id).textContent = s;
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}
export const stage = (n, endless = false) => (n === 11 && !endless ? '屋上' : n + '階');
export const seconds = (ms) => (ms == null ? '—' : (ms / 1000).toFixed(2) + '秒');
export const button = (id, label, primary = false) =>
  `<button class="${primary ? 'primary' : 'secondary'}" id="${id}">${label}</button>`;
export function open(title, html, action) {
  write('heading', title);
  $('close').hidden = !action;
  $('close').onclick = action;
  $('popup').oncancel = (e) => {
    e.preventDefault();
    action?.();
  };
  $('panel').innerHTML = html;
  if (!$('popup').open) $('popup').showModal();
  $('overlay').scrollTop = 0;
}
export function close() {
  $('popup').close();
}
for (const el of document.querySelectorAll('[data-icon]'))
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
