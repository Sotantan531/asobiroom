import { addPublishControl } from '/sports-ranking.js?v=20261119identity';
import { rankedRules, symbols } from './match.js?v=20261220';
import { totals } from './score.js?v=20261220';

export const $ = (id) => document.getElementById(id);
export function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
export function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
const settingsKey = 'asobiroom-bowling-options';
export function loadOptions() {
  const o = {
    mode: 'solo',
    camera: 'follow',
    assist: false,
    bumpers: false,
    volume: 0.42,
    weight: 15,
    oil: 'house',
    laneCount: 6,
    laneMethod: 'fixed',
    adjacent: true,
    activeLane: 0,
    challengeKind: 'ladder',
    music: true,
    enabled: true,
  };
  try {
    const data = JSON.parse(read(settingsKey));
    for (const key of ['assist', 'bumpers', 'adjacent', 'music', 'enabled'])
      if (typeof data?.[key] === 'boolean') o[key] = data[key];
    for (const [key, values] of Object.entries({
      camera: ['follow', 'wide', 'fixed'],
      weight: [10, 13, 15],
      oil: ['house', 'short', 'long'],
      laneCount: [2, 4, 6, 8],
      laneMethod: ['fixed', 'american'],
      challengeKind: ['ladder', 'random', 'streak'],
    })) {
      const v = typeof o[key] === 'number' ? +data[key] : data[key];
      if (values.includes(v)) o[key] = v;
    }
    if (Number.isFinite(+data.volume)) o.volume = Math.min(1, Math.max(0, +data.volume));
  } catch {}
  return o;
}
export function saveOptions(o) {
  if (o.mode === 'ranked') {
    const { oil, weight, bumpers, assist } = loadOptions();
    o = { ...o, oil, weight, bumpers, assist };
  }
  write(settingsKey, JSON.stringify(o));
}
export function setup(opts, redraw) {
  addPublishControl($('bowlingPublish'));
  const weights = [...document.querySelectorAll('input[name=weight]')];
  $('modeSetting').value = opts.mode;
  $('challengeSetting').value = opts.challengeKind;
  let unlocked = null;
  const update = () => {
    const ranked = opts.mode === 'ranked';
    const challenge = opts.mode === 'challenge';
    $('challengeLabel').hidden = !challenge;
    $('rankNote').hidden = !ranked;
    $('preview').hidden = ranked || challenge;
    $('preview').textContent =
      {
        solo: '上にスワイプ。後半を横に曲げると、レーンの奥でカーブします。',
        practice: '何投でも自由に投球。すべて倒すと次の10本が並びます。',
        local: '同じ端末で交互にプレイ。フレームごとに交代します。',
      }[opts.mode] || '';
    $('oilSetting').disabled = ranked;
    $('oilSetting').value = opts.oil;
    for (const el of weights) {
      el.checked = +el.value === opts.weight;
      el.disabled = ranked;
      el.onchange = () => {
        if (!ranked) opts.weight = +el.value;
        updated();
      };
    }
    redraw();
  };
  function updated() {
    saveOptions(unlocked ? { ...opts, ...unlocked } : opts);
    redraw();
  }
  $('modeSetting').onchange = (e) => {
    if (e.target.value === 'ranked') {
      const { weight, assist, oil, bumpers } = opts;
      unlocked = { weight, assist, oil, bumpers };
    } else if (unlocked) {
      Object.assign(opts, unlocked);
      unlocked = null;
    }
    opts.mode = e.target.value;
    rankedRules(opts);
    update();
  };
  $('challengeSetting').onchange = (e) => {
    opts.challengeKind = e.target.value;
    updated();
  };
  $('oilSetting').onchange = (e) => {
    opts.oil = e.target.value;
    updated();
  };
  update();
  return update;
}
export function scoreHTML(card) {
  const scores = totals(card.frames);
  return Array.from({ length: 10 }, (_, i) => {
    const rolls = symbols(card.frames[i] || []).map((s, r) =>
      card.splits[i]?.[r] ? '<span class="split-mark">' + s + '</span>' : s,
    );
    return (
      '<div class="frame ' +
      (i === card.frame && !card.done ? 'current' : '') +
      '"><small>' +
      (i + 1) +
      '</small><b>' +
      (rolls.join(' ') || '·') +
      '</b><strong>' +
      (scores[i] ?? '—') +
      '</strong></div>'
    );
  }).join('');
}
export function fullScore(match) {
  return match.cards
    .map((card, i) => {
      const s = match.stats[i];
      return (
        '<p>PLAYER ' +
        (i + 1) +
        '　' +
        card.total +
        ' 点<br>ストライク ' +
        s.strikes +
        ' ／ スペア ' +
        s.spares +
        ' ／ 最長 ' +
        s.longest +
        ' 連続</p><div class="frames">' +
        scoreHTML(card) +
        '</div>'
      );
    })
    .join('');
}
export function challengeLog(c) {
  return c.results.length
    ? '<ol class="result-log">' +
        c.results
          .map(
            (r) =>
              '<li>' +
              r.title +
              '　' +
              (r.success ? '○' : '×') +
              '　' +
              r.knocked.length +
              ' / ' +
              r.pins.length +
              ' 本</li>',
          )
          .join('') +
        '</ol>'
    : '<p>まだ投球していません。</p>';
}
export function score(match) {
  const { card, turn, challenge: c, practice } = match;
  const strip = $('scoreStrip');
  strip.classList.toggle('history', !!c || practice);
  $('scoreDetails').textContent = c || practice ? '投球記録' : 'スコア表';
  if (c) {
    $('scoreTotal').textContent = c.cleared;
    $('playerName').textContent = c.current.title;
    $('frameLabel').textContent = c.progress;
    const n = c.kind === 'ladder' ? 8 : c.kind === 'random' ? 5 : 1;
    strip.style.setProperty('--n', n);
    strip.innerHTML =
      n === 1
        ? '<span>1投ですべて倒して記録を伸ばそう</span>'
        : Array.from({ length: n }, (_, i) => {
            const mark =
              c.kind === 'ladder'
                ? i < c.cleared
                  ? '○'
                  : '·'
                : c.results[i]
                  ? c.results[i].success
                    ? '○'
                    : '×'
                  : '·';
            return (
              '<div class="frame ' +
              (i === c.index ? 'current' : '') +
              '"><small>' +
              (i + 1) +
              '</small><strong>' +
              mark +
              '</strong></div>'
            );
          }).join('');
  } else if (practice) {
    $('scoreTotal').textContent = match.practiceRolls;
    $('playerName').textContent = 'PRACTICE';
    $('frameLabel').textContent = '投球数';
    strip.style.setProperty('--n', 1);
    strip.innerHTML =
      '<span>ストライク ' + match.stats[0].strikes + ' ／ スペア ' + match.stats[0].spares + '</span>';
  } else {
    $('scoreTotal').textContent = card.total;
    $('playerName').textContent =
      match.mode === 'local'
        ? 'PLAYER ' + (turn + 1) + '　相手 ' + match.cards[1 - turn].total + ' 点'
        : match.mode === 'ranked'
          ? 'RANKED'
          : 'PLAYER 01';
    $('frameLabel').textContent = card.done
      ? '終了'
      : '第 ' + (card.frame + 1) + ' / 10 F · ' + (card.current.length + 1) + '投目';
    strip.innerHTML = scoreHTML(card);
  }
}
export function pinMap() {
  const spots = [];
  for (const row of [[7, 8, 9, 10], [4, 5, 6], [2, 3], [1]]) {
    const el = document.createElement('div');
    for (const i of row) {
      const pin = document.createElement('i');
      spots[i] = pin;
      el.append(pin);
    }
    $('pinMini').append(el);
  }
  return (poses, falling = false) => {
    const alive = [];
    for (let i = 1; i <= 10; i++) {
      const down = poses[i].down || !poses[i].visible;
      const list = spots[i].classList;
      if (!falling) list.remove('fall');
      else if (down && !list.contains('down')) list.add('fall');
      list.toggle('down', down);
      if (!down) alive.push(i);
    }
    $('pinsCount').textContent = alive.length;
    $('pinMini').setAttribute('aria-label', alive.length ? '残りのピン ' + alive.join('、') : 'すべて倒れました');
  };
}
export function catalog() {
  const key = 'asobiroom.catalog.favorites.v1',
    system = matchMedia('(prefers-color-scheme:dark)');
  let saved = new Set();
  const paint = () => {
    const on = saved.has('bowling');
    $('favorite').textContent = on ? '♥' : '♡';
    $('favorite').setAttribute('aria-pressed', on);
  };
  const sync = () => {
    const theme = read('asobiroom-theme');
    document.documentElement.dataset.asobiTheme =
      theme === 'dark' || (theme !== 'light' && system.matches) ? 'dark' : 'light';
    try {
      const games = JSON.parse(read(key) || '[]');
      if (Array.isArray(games)) saved = new Set(games);
    } catch {}
    paint();
  };
  $('favorite').onclick = () => {
    if (saved.has('bowling')) saved.delete('bowling');
    else saved.add('bowling');
    write(key, JSON.stringify([...saved]));
    paint();
  };
  sync();
  addEventListener('storage', sync);
  system.addEventListener?.('change', sync);
}
