import { levels } from './layout.js?v=20261223garden';

const $ = (s) => document.querySelector(s);
const devPreview = location.hostname === 'asobiroom-dev.aza106302.workers.dev';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const settingsKey = 'sector09-controls';
const bestKey = (level) => 'asobiroom.sector01.bestSeconds.' + level;
export const reduced = () => motion.matches;
export const prefs = {
  level: 'normal',
  sensitivity: 100,
  bob: reduced() ? 0 : 1,
  invert: false,
  left: false,
  solo: false,
  sound: true,
  volume: 80,
  music: true,
  devRadar: false,
};
export const debugRadar = () => devPreview && prefs.devRadar;
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
  if (Object.hasOwn(levels, saved.level)) prefs.level = saved.level;
  if (Number.isFinite(saved.sensitivity)) prefs.sensitivity = Math.max(50, Math.min(180, saved.sensitivity));
  if (Number.isFinite(saved.volume)) prefs.volume = Math.min(100, Math.max(0, saved.volume));
  if ([0, 0.5, 1].includes(saved.bob)) prefs.bob = saved.bob;
  for (const k of ['invert', 'left', 'solo', 'music', 'sound'])
    if (typeof saved[k] === 'boolean') prefs[k] = saved[k];
  if (devPreview) prefs.devRadar = localStorage.getItem('sector01-dev-radar') === '1';
} catch {}
function persist() {
  try {
    const data = { ...prefs };
    delete data.devRadar;
    localStorage.setItem(settingsKey, JSON.stringify(data));
    if (devPreview) localStorage.setItem('sector01-dev-radar', prefs.devRadar ? '1' : '0');
  } catch {}
}
export function duration(seconds) {
  return (
    String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
  );
}
export function best(level) {
  try {
    const value = Number(localStorage.getItem(bestKey(level)));
    if (Number.isFinite(value) && value > 0) return value;
  } catch {}
  return null;
}
export function saveBest(level, seconds) {
  if (devPreview || seconds <= 0 || !Number.isFinite(seconds)) return false;
  const previous = best(level);
  if (previous !== null && previous <= seconds) return false;
  try {
    localStorage.setItem(bestKey(level), String(seconds));
    return true;
  } catch {
    return false;
  }
}
const options = $('#options');
export function refreshSettings() {
  for (const input of options.querySelectorAll('[name]')) {
    if (input.type === 'checkbox') input.checked = prefs[input.name];
    else input.value = prefs[input.name];
    if (input.type === 'range') input.parentElement.querySelector('output').value = prefs[input.name] + '%';
  }
  const level = levels[prefs.level],
    fog = { easy: '薄め', normal: '標準', hard: '非常に濃い' }[prefs.level],
    pb = best(prefs.level);
  $('.level-info').textContent =
    '欠片 ' +
    level.count +
    '個　加速開始 ' +
    level.accelStart +
    'm　最高 ' +
    level.farSpeed.toFixed(2) +
    'm/s　霧 ' +
    fog;
  $('#difficultyNote').textContent =
    '欠片 ' +
    level.count +
    '個　·　' +
    (pb ? '最速 ' + duration(pb) : '加速 ' + level.accelStart + 'm から') +
    '　·　霧 ' +
    fog;
  document
    .querySelectorAll('[data-difficulty]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.difficulty === prefs.level)));
  document.body.classList.toggle('left-hand', prefs.left);
  const enabled = prefs.sound && prefs.volume > 0;
  $('.audio').setAttribute('aria-pressed', String(enabled));
  $('.audio').setAttribute('aria-label', enabled ? 'サウンドをオフにする' : 'サウンドをオンにする');
  $('.audio span').textContent = enabled ? '音あり' : '消音';
  $('.audio use').setAttribute('href', enabled ? '#i-sound' : '#i-mute');
}
export function controls(sound) {
  if (devPreview) $('#devRadarSetting').hidden = false;
  else $('#devRadarSetting').remove();
  const changed = () => {
    refreshSettings();
    persist();
    sound.volume();
  };
  $('.audio').onclick = () => {
    prefs.sound = !(prefs.sound && prefs.volume > 0);
    if (prefs.sound && !prefs.volume) prefs.volume = 60;
    sound.unlock();
    changed();
    if (prefs.sound) sound.play('preview');
  };
  options.addEventListener('input', (e) => {
    const input = e.target,
      key = input.name;
    if (!Object.hasOwn(prefs, key) || (key === 'devRadar' && !devPreview)) return;
    if (key === 'level' && (input.disabled || !Object.hasOwn(levels, input.value))) return;
    prefs[key] = input.type === 'checkbox' ? input.checked : key === 'level' ? input.value : Number(input.value);
    if (key === 'volume') prefs.sound = prefs.volume > 0;
    if (key === 'sound' && prefs.sound && prefs.volume === 0) prefs.volume = 60;
    changed();
  });
  options.addEventListener('change', (e) => {
    if (e.target.name === 'volume' || e.target.name === 'sound') {
      sound.unlock();
      sound.play('preview');
    }
  });
  document.querySelectorAll('[data-difficulty]').forEach((b) => {
    b.onclick = () => {
      prefs.level = b.dataset.difficulty;
      changed();
    };
  });
  refreshSettings();
  return function show(paused) {
    options.querySelector('select[name="level"]').disabled = paused;
    refreshSettings();
    options.showModal();
    options.scrollTop = 0;
  };
}
