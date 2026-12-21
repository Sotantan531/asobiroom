import { LEVELS, validLevel } from './rules.js?v=20261220';
import { clamp } from './forms.js?v=20261220';

const SETTINGS = 'sector02-settings-v1',
  RECORDS = 'sector02-records-v3';
const $ = (id) => document.getElementById(id);
const buttons = [...document.querySelectorAll('[data-difficulty]')];
const options = $('options'),
  audioButtons = document.querySelectorAll('.audio');
function read(key) {
  const value = JSON.parse(localStorage.getItem(key) || '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid record');
  return value;
}
export const prefs = {
  level: 'normal',
  bob: 1,
  sensitivity: 100,
  sound: true,
  volume: 75,
  music: true,
  captions: false,
  reduce: matchMedia('(prefers-reduced-motion:reduce)').matches,
};
try {
  const p = read(SETTINGS);
  prefs.level = validLevel(p.level);
  if ([0, 0.5, 1].includes(p.bob)) prefs.bob = p.bob;
  for (const key of ['sound', 'captions', 'music', 'reduce']) if (typeof p[key] === 'boolean') prefs[key] = p[key];
  if (Number.isFinite(p.sensitivity)) prefs.sensitivity = clamp(p.sensitivity, 50, 180);
  if (Number.isFinite(p.volume)) prefs.volume = clamp(p.volume, 0, 100);
} catch {}

// Save at the same completion boundary as v3. Malformed or unavailable
// storage is left untouched. Session-only results still work in private mode.
let session = {},
  sessionOnly = false;
function records() {
  if (!sessionOnly)
    try {
      session = read(RECORDS);
    } catch {
      sessionOnly = true;
    }
  return session;
}
function value(row) {
  return Number.isFinite(row?.best) && row.best >= 0 ? row.best : null;
}
export function record(s) {
  const all = records(),
    level = s.level;
  const old = all[level] || {},
    previous = value(old);
  const count = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0);
  const row = {
    ...old,
    attempts: count(old.attempts) + 1,
    clears: count(old.clears) + Number(s.success),
    best: previous,
  };
  if (s.success) row.best = previous == null ? s.time : Math.min(s.time, previous);
  all[level] = row;
  if (!sessionOnly)
    try {
      localStorage.setItem(RECORDS, JSON.stringify(all));
    } catch {
      sessionOnly = true;
    }
  return { row, improved: s.success && (previous === null || s.time < previous), sessionOnly };
}
function best() {
  const row = records()[prefs.level],
    pb = value(row);
  return pb !== null ? '最速脱出 ' + pb.toFixed(1) + ' 秒　·　' + row.clears + ' 回クリア' : '';
}
export function refreshSettings() {
  const { level, sound, volume, reduce } = prefs,
    p = LEVELS[level];
  document.body.classList.toggle('reduce', reduce);
  document.body.classList.toggle('captions', prefs.captions);
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.difficulty === level));
  const label = { easy: '低速・判定広め', normal: '接近も判定も標準', hard: '高速・判定狭め' }[level];
  $('difficultyNote').textContent = label + '　フラッシュ' + p.capacity + '回 / 充電' + p.charge + '秒';
  $('best').textContent = best();
  for (const input of options.querySelectorAll('[name]')) {
    if (input.type === 'checkbox') input.checked = prefs[input.name];
    else input.value = prefs[input.name];
    if (input.type === 'range') input.previousElementSibling.value = input.value + '%';
  }
  const [min, max] = p.interval;
  options.querySelector('.level-info').textContent =
    '接近 ' + min + '〜' + max + ' 秒　フラッシュ ' + p.capacity + ' 回　満充電 ' + p.charge + ' 秒';
  for (const btn of audioButtons) {
    const on = !!(sound && volume);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? '音を消す' : '音を出す');
    btn.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-mute');
    btn.querySelector('span').textContent = on ? '音あり' : '消音中';
  }
}
export function installSettings(audio, onchange, signal) {
  function commit() {
    try {
      localStorage.setItem(SETTINGS, JSON.stringify(prefs));
    } catch {}
    refreshSettings();
    audio.sync();
    onchange();
  }
  for (const b of buttons)
    b.addEventListener(
      'click',
      () => {
        prefs.level = b.dataset.difficulty;
        commit();
      },
      { signal },
    );
  for (const btn of audioButtons)
    btn.addEventListener(
      'click',
      () => {
        prefs.sound = !(prefs.sound && prefs.volume);
        if (prefs.sound && !prefs.volume) prefs.volume = 75;
        if (prefs.sound) audio.init();
        commit();
      },
      { signal },
    );
  options.addEventListener(
    'input',
    (e) => {
      const input = e.target;
      if (!Object.hasOwn(prefs, input.name) || input.disabled) return;
      const value =
        input.type === 'checkbox'
          ? input.checked
          : input.name === 'level'
            ? validLevel(input.value)
            : Number(input.value);
      prefs[input.name] = value;
      if (input.name === 'sound' && value && !prefs.volume) prefs.volume = 75;
      if (prefs.sound) audio.init();
      commit();
    },
    { signal },
  );
  function show(paused) {
    refreshSettings();
    options.querySelector('[name="level"]').disabled = paused;
    options.showModal();
  }
  $('settings').addEventListener('click', () => show(false), { signal });
  $('pauseSettings').addEventListener('click', () => show(true), { signal });
  $('guide').addEventListener('click', () => $('manual').showModal(), { signal });
  refreshSettings();
}
