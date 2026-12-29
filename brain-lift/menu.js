import { $, read, save, open, close, button, write, icon, modes, inputs, copy, escape } from './ui.js';
import { canSpeak } from './entry.js';
import { fetchBoard, local, player, scoreText, list } from './records.js';
import { questions } from './questions.js';

const k = 'brain-lift.prefs.1',
  favorites = 'asobiroom.catalog.favorites.v1';
const genres = [...new Set(questions.map((q) => q.genre))];
const opts = {
  mode: 'solo',
  input: 'choice',
  times: {},
  genre: '',
  difficulty: 0,
  players: ['プレイヤー1', 'プレイヤー2'],
  teams: ['チームA', 'チームB'],
  tie: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  low: false,
  day: true,
  fast: false,
  ...read(k, {}),
};
opts.fast = opts.fast === true;
const mixer = window.AsobiRoom;
export function options() {
  return { ...opts, seconds: opts.times[opts.input] || 5 };
}
function refresh() {
  $('app').dataset.day = String(opts.day);
  save(k, opts);
  for (const [key, names] of [
    ['input', inputs],
    ['mode', modes],
  ]) {
    const value = opts[key];
    $(key).innerHTML = icon(value) + names[value] + icon('down');
  }
  $('start').innerHTML = icon('play') + 'スタート';
  $('mute').innerHTML = icon(mixer.levels.muted ? 'mute' : 'volume');
  $('mute').setAttribute('aria-pressed', mixer.levels.muted);
  $('favorite').setAttribute('aria-pressed', read(favorites, []).includes('brain-lift'));
}
function choose(key, names, title) {
  open(
    title,
    Object.entries(names)
      .map(
        ([v, name]) =>
          `<button class="option" data-value="${v}" aria-pressed="${opts[key] === v}">${icon(v)}<span>${name}<small>${v === 'voice' && !canSpeak ? 'この環境は音声認識に非対応です。ほかの方法を選んでください。' : copy[v]}</small></span>${icon('check')}</button>`,
      )
      .join(''),
    close,
  );
  for (const el of document.querySelectorAll('.option')) {
    const v = el.dataset.value;
    el.disabled = v === 'voice' && !canSpeak;
    el.onclick = () => {
      opts[key] = v;
      refresh();
      close();
      if (key === 'mode' && ['battle', 'practice', 'coop'].includes(v)) configure();
    };
  }
}
const check = (id, label, on) =>
  `<label>${label}<input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
function select(id, label, entries, value) {
  return `<label>${label}<select id="${id}">${entries.map(([v, s]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`;
}
function secondsPicker() {
  return select(
    'duration',
    '1問の制限時間',
    [5, 8, 12, 20].map((t) => [t, t + '秒']),
    options().seconds,
  );
}
function setSeconds() {
  $('duration').onchange = () => {
    opts.times[opts.input] = +$('duration').value;
    refresh();
  };
}
export function configure(begin = null) {
  const battle = opts.mode === 'battle',
    practice = opts.mode === 'practice';
  const names = battle ? opts.teams : opts.players;
  const name = (i) => (battle ? 'チーム' + 'ABCDE'[i] : 'プレイヤー' + (i + 1));
  const mode = modes[opts.mode];
  const rules = practice
    ? select('genreSelect', 'ジャンル', [['', 'すべて'], ...genres.map((g) => [g, g])], opts.genre) +
      select(
        'difficulty',
        '難易度',
        [[0, '階に応じて'], ...[1, 2, 3, 4, 5, 6].map((t) => [t, 'レベル ' + t])],
        opts.difficulty,
      ) +
      '<p id="available"></p>'
    : `<div id="names"></div><button class="secondary" id="add">＋ ${battle ? 'チーム' : 'プレイヤー'}を追加</button>` +
      (battle ? check('tie', '同点なら再挑戦', opts.tie) : '');
  open(
    mode + 'の設定',
    `<p>${copy[opts.mode]}</p>${rules}${secondsPicker()}${button('go', begin ? 'この設定でスタート' : '決定', true)}`,
    close,
  );
  setSeconds();
  if (practice) {
    const update = () => {
      opts.genre = $('genreSelect').value;
      opts.difficulty = +$('difficulty').value;
      const n = questions.filter(
        (q) =>
          (!opts.genre || q.genre === opts.genre) && (!opts.difficulty || q.difficulty === opts.difficulty),
      ).length;
      write('available', n ? n + '問を練習できます' : '該当する問題がありません。条件を変えてください。');
      $('go').disabled = !n;
      refresh();
    };
    $('genreSelect').onchange = $('difficulty').onchange = update;
    update();
  } else {
    const rows = () => {
      $('names').innerHTML = names
        .map(
          (s, i) =>
            `<div class="rename"><b>${i + 1}</b><input aria-label="${name(i)}" maxlength="12" value="${escape(s)}" placeholder="${name(i)}"><button aria-label="前へ移動" ${!i ? 'disabled' : ''}>${icon('rise')}</button><button aria-label="削除" ${names.length < 3 ? 'disabled' : ''}>${icon('close')}</button></div>`,
        )
        .join('');
      Array.from($('names').children).forEach((row, i) => {
        const [up, remove] = row.querySelectorAll('button');
        row.querySelector('input').oninput = (e) => (names[i] = e.target.value);
        up.onclick = () => {
          [names[i - 1], names[i]] = [names[i], names[i - 1]];
          rows();
        };
        remove.onclick = () => {
          names.splice(i, 1);
          rows();
        };
      });
      $('add').disabled = names.length >= 5;
    };
    rows();
    $('add').onclick = () => {
      names.push(name(names.length));
      rows();
    };
    if (battle) $('tie').onchange = (e) => (opts.tie = e.target.checked);
  }
  $('go').onclick = () => {
    names.forEach((s, i) => (names[i] = s.trim() || name(i)));
    if (battle && new Set(names).size !== names.length) {
      write('go', 'チーム名を分けてください');
      return;
    }
    close();
    refresh();
    begin?.();
  };
}
export function settings(onBack = close, paused = false) {
  const mix = mixer.levels;
  const volume = (id, label) =>
    `<label>${label}<input type="range" id="${id}" min="0" max="100" value="${mix[id]}"><output>${mix[id]}</output></label>`;
  open(
    '設定',
    volume('master', '全体') +
      volume('music', 'BGM') +
      volume('effects', '効果音') +
      check('muted', '消音', mix.muted) +
      check('day', '昼のタワー（オフで夜景）', opts.day) +
      check('low', '軽量表示', opts.low) +
      check('reduced', '揺れを抑える', opts.reduced) +
      (paused
        ? ''
        : check('fast', '高速上昇（2.2秒 → 0.79秒）', opts.fast) +
          secondsPicker() +
          '<p>' +
          inputs[opts.input] +
          'の設定です。記録は上昇速度・回答方法・秒数・モード別に保存されます。</p>') +
      button('done', '戻る', true),
    onBack,
  );
  for (const id of ['master', 'music', 'effects'])
    $(id).oninput = (e) => {
      e.target.nextElementSibling.value = e.target.value;
      mixer.setVolume(id, +e.target.value);
      $('muted').checked = mixer.levels.muted;
    };
  $('muted').onchange = (e) => mixer.setVolume('muted', e.target.checked);
  if (!paused) setSeconds();
  for (const id of paused ? ['low', 'day', 'reduced'] : ['low', 'day', 'reduced', 'fast'])
    $(id).onchange = (e) => {
      opts[id] = e.target.checked;
      refresh();
    };
  $('done').onclick = onBack;
}
async function ranking() {
  const o = options(),
    r = local(o);
  const endless = ['endless', 'practice'].includes(o.mode);
  open(
    'ランキング・記録',
    `<h3>${modes[o.mode]}　/　${inputs[o.input]}　/　${o.seconds}秒　/　${o.fast ? '高速上昇' : '標準上昇'}</h3>
  <p>${escape(player.name)}　プレイ ${r.plays} 回　クリア ${r.clears} 回</p>
  <p>自己ベスト　${scoreText(r.best, endless)}　正答率 ${Math.round((100 * r.correct) / Math.max(1, r.correct + r.wrong))}%</p>
  <div id="remote">${o.mode === 'practice' ? '練習は端末内の記録のみです。' : 'DEVの記録を取得中…'}</div>${button('back', '戻る')}`,
    close,
  );
  $('back').onclick = close;
  if (o.mode === 'practice') return;
  const el = $('remote');
  const data = await fetchBoard(o);
  el.innerHTML = data
    ? `<h3>DEV 上位20人</h3>${list(data.rows, endless)}
    <p>全${data.plays}プレイ ／ クリア ${data.stats.clears}回</p><h3>プレイ速報</h3>${list(data.recent.slice(0, 5), endless)}`
    : '<p>DEVに接続できません。端末の記録を表示しています。</p>' + list(r.best ? [r.best] : [], endless);
}
export function initMenu(start) {
  refresh();
  $('start').disabled = false;
  $('start').onclick = () =>
    ['battle', 'practice', 'coop'].includes(opts.mode) ? configure(start) : start();
  $('settings').onclick = () => settings();
  $('favorite').onclick = () => {
    const f = new Set(read(favorites, []));
    if (f.has('brain-lift')) f.delete('brain-lift');
    else f.add('brain-lift');
    save(favorites, [...f]);
    refresh();
  };
  $('mute').onclick = () => mixer.setVolume('muted', !mixer.levels.muted);
  document.addEventListener('asobi:mix', refresh);
  $('input').onclick = () => choose('input', inputs, '回答方法');
  $('mode').onclick = () => choose('mode', modes, 'ゲームモード');
  $('ranking').onclick = ranking;
  $('guide').onclick = () =>
    open(
      '遊び方',
      `<h3>60秒で屋上を目指そう</h3>
  <p>1階から出発。正解で1階上昇、ミスや回答時間切れで1階まで落下します。何度でも登り直せます。</p>
  <p>全体の時間は移動中も進みます。10階の問題に正解すれば完全クリア。時間切れなら最後の回答で決まった階が記録になります。</p>
  <h3>${modes[opts.mode]}　/　${inputs[opts.input]}</h3><p>${copy[opts.mode]} ${copy[opts.input]}</p>
  <p>全${questions.length}問。1問の時間と上昇速度はタイトルの設定から変更できます。</p><a href="./guide.html">モードと操作の詳細を見る →</a>${button('ok', '閉じる', true)}`,
      close,
    );
  $('guide').addEventListener('click', () => ($('ok').onclick = close));
}
export const prefs = opts;
