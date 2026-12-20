import { $, now, clock, room, common, reduced, memory, reveal } from '../arcade/hall.js';
import { configs, mission, clamp, pad, direction, steering } from './route.js';
import { intercom } from './sound.js';
import { controller } from './move.js';

const ward = $('ward'),
  options = $('options');
const settings = memory('sector04-blackout');
const records = memory('asobiroom.sector04.escapes.v1');
const prefs = { sensitivity: 100, invert: false, bob: 1, left: false, soft: reduced, sound: true };
const old = settings.load();
for (const k of ['invert', 'left', 'soft', 'sound']) if (typeof old?.[k] === 'boolean') prefs[k] = old[k];
if (Number.isFinite(old?.sensitivity)) prefs.sensitivity = clamp(old.sensitivity, 30, 300);
if ([0, 0.5, 1].includes(old?.bob)) prefs.bob = old.bob;
let ledger = records.load();
if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) ledger = {};
const names = { easy: 'やさしい', normal: 'ふつう', hard: 'むずかしい' };
const audio = intercom(prefs, reflectPrefs);
let stage,
  game,
  level = 'normal',
  mode = 'title',
  frame = 0,
  disposed = false;
let last = 0,
  renderTime = 0,
  acc = 0,
  cutAt = -10,
  since = 0,
  walk = 0,
  bob = 0,
  walking = 0;
let flashUntil = 0,
  flash = '',
  lastText = '',
  shakeAt = -10;
let stored = false;
const controls = controller(
  () => (mode === 'play' ? game : null),
  advance,
  prefs,
  () => audio.event('align'),
);
const lamps = Array.from({ length: 10 }, () => $('checkpoints').appendChild(document.createElement('i')));
const indicator = $('align').firstElementChild;
const dt = 1 / 120;
function text(id, value) {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
}
function active() {
  return ['play', 'scare', 'exit'].includes(mode);
}
function stop() {
  controls.release();
}
common({ active, release: stop, notice: () => (mode === 'play' ? '再開するまで消灯の時計も止まります。' : '') });
function reflectPrefs() {
  ward.classList.toggle('right', prefs.left);
  ward.classList.toggle('gentle', prefs.soft || reduced);
  text('sound', prefs.sound ? '音 ON' : '音 OFF');
  $('sound').setAttribute('aria-pressed', String(prefs.sound));
}
function savePrefs() {
  settings.save({ ...old, ...prefs });
  reflectPrefs();
}
reflectPrefs();
$('sound').onclick = () => {
  prefs.sound = !prefs.sound;
  audio.mute(!prefs.sound);
  savePrefs();
};
function best() {
  const ms = ledger[level]?.fastest;
  return Number.isFinite(ms) && ms > 0 ? (ms / 1000).toFixed(2) + ' 秒' : '';
}
function pick(value) {
  level = value;
  const cfg = configs[level];
  for (const btn of document.querySelectorAll('[data-difficulty]'))
    btn.setAttribute('aria-pressed', String(btn.dataset.difficulty === level));
  text('difficultyNote', `追手 ${cfg.enemies}体　${cfg.speed.toFixed(1)} m/s${best() ? '　最速 ' + best() : ''}`);
}
for (const b of document.querySelectorAll('[data-difficulty]')) b.onclick = () => pick(b.dataset.difficulty);
pick(level);
const form = options.querySelector('form');
function adjust() {
  stop();
  room?.pause();
  for (const item of form.elements) {
    if (!item.name) continue;
    if (item.type === 'checkbox') item.checked = prefs[item.name];
    else item.value = item.name === 'level' ? level : prefs[item.name];
  }
  options.querySelector('output').value = prefs.sensitivity + '%';
  reveal('tier', mode === 'title');
  options.showModal();
}
form.oninput = () => (options.querySelector('output').value = form.elements.sensitivity.value + '%');
options.onclose = () => {
  for (const item of form.elements) {
    if (!item.name) continue;
    if (item.name === 'level') {
      if (mode === 'title') pick(item.value);
      continue;
    }
    prefs[item.name] = item.type === 'checkbox' ? item.checked : Number(item.value);
  }
  savePrefs();
  room?.resume();
  schedule();
};
$('settings').onclick = $('pauseSettings').onclick = adjust;
$('guide').onclick = () => room?.open?.('help');
$('reload').onclick = () => location.reload();

function record(kind) {
  // The shared DEV host may provide this bridge. No public score endpoint.
  try {
    window.devArcade?.record?.('sector-04', kind);
  } catch {}
}
function set(next) {
  mode = next;
  stop();
  since = now();
  acc = 0;
  audio.scene(mode);
  ward.dataset.mode = mode;
  for (const id of ['title', 'hud', 'result', 'impact'])
    reveal(id, { title: 'title', hud: 'play', result: 'end', impact: 'scare' }[id] === mode);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  stage?.invalidate();
  schedule();
}
function title() {
  game = null;
  pick(level);
  set('title');
  ward.removeAttribute('data-alarm');
  ward.style.setProperty('--alarm', '0');
  ward.style.setProperty('--relief', '0');
}
function begin() {
  if (!stage || active()) return;
  audio.unlock();
  game = mission(level, event);
  cutAt = shakeAt = -10;
  flashUntil = bob = walk = walking = 0;
  flash = lastText = '';
  stored = false;
  ward.classList.remove('win');
  $('radio').textContent = '';
  reveal('near', false);
  set('play');
  last = renderTime = since;
  record('start');
  hud();
}
$('back').onclick = $('leave').onclick = title;
$('start').onclick = $('retry').onclick = begin;

function notify(message, seconds) {
  flash = message;
  flashUntil = game.time + seconds;
}
function event(name, g) {
  if (name === 'cut') cutAt = g.time;
  if (name === 'return') notify('復電　先へ進め', 0.92);
  if (name === 'newRoom') notify(pad(g.room.index) + '　安全室に到達', 0.89);
  if (name === 'save') {
    shakeAt = g.time;
    notify('安全室に滑り込んだ', 1.25);
  }
  audio.event(name, g);
}
function finish() {
  const win = game.end === 'clear',
    ms = Math.round(game.time * 1000);
  const prev = ledger[level] || {};
  const bestTime = win && (!Number.isFinite(prev.fastest) || prev.fastest <= 0 || ms < prev.fastest);
  const progress = Math.floor(clamp((game.furthest - 5.5) / 104.5) * 100);
  if (!stored) {
    ledger[level] = {
      ...prev,
      attempts: (Number.isSafeInteger(prev.attempts) ? prev.attempts : 0) + 1,
      cleared: (Number.isSafeInteger(prev.cleared) ? prev.cleared : 0) + Number(win),
      furthest: Math.max(progress, Number(prev.furthest) || 0),
    };
    if (bestTime) ledger[level].fastest = ms;
    stored = records.save(ledger);
  }
  ward.classList.toggle('win', win);
  text('outLevel', names[level]);
  text('verdict', win ? '脱出成功' : '捕食された');
  text(
    'why',
    win
      ? '重い扉の向こうに、朝の音がする。'
      : (game.power.fake ? '一瞬の明かりは偽物だった。' : game.power.dark ? '廊下で追手に捕まった。' : '') +
          '点滅が始まったら水色の線の内側へ。',
  );
  text('elapsed', (ms / 1000).toFixed(2) + ' 秒');
  text('count', game.cuts + ' 回');
  text('saves', game.escapes + ' 回');
  const trace = $('line');
  trace.replaceChildren();
  for (let i = 1; i <= 10; i++) {
    const marker = document.createElement('span');
    marker.textContent = pad(i);
    marker.classList.toggle('lit', game.visited.has(i));
    trace.append(marker);
  }
  const target = win
    ? '安全室 ' + game.visited.size + ' / 10'
    : '出口まで ' + Math.max(1, Math.ceil(110 - game.player.z)) + ' m';
  const log = bestTime ? '自己最速' : best() ? '最速 ' + best() : '到達率 ' + progress + '%';
  text('pb', target + '　' + log + (stored ? '' : '　保存不可'));
  set('end');
}
function advance(stamp) {
  if (mode !== 'play' || clock.paused || stamp <= last) return;
  acc += Math.min(0.24, (stamp - last) * 0.001);
  last = stamp;
  while (acc >= dt && !game.end) {
    controls.tick(game, dt);
    acc -= dt;
  }
  if (game.end) {
    const won = game.end === 'clear';
    if (won) record('clear');
    set(won ? 'exit' : 'scare');
  }
}

function hud() {
  const g = game,
    p = g.power;
  const exposed = p.dark && !g.room;
  const alarm = exposed ? 'danger' : p.dark ? 'dark' : p.warning ? 'warn' : 'lit';
  if (ward.dataset.alarm !== alarm) ward.dataset.alarm = alarm;
  const remaining = Math.max(1, Math.ceil(110 - g.player.z));
  text('remaining', remaining + ' m');
  text('alert', p.dark ? '消灯中' : p.warning ? '照明異常' : '点灯中');
  text('here', g.room ? pad(g.room.index) + '　安全室' : exposed ? '危険　廊下' : '廊下');
  lamps.forEach((l, i) => {
    const state = g.room?.index === i + 1 ? 'at' : g.visited.has(i + 1) ? 'visited' : '';
    if (l.className !== state) l.className = state;
  });
  text('pace', g.energy < 0.25 ? '息切れ' : g.moving ? '疾走中' : g.energy > 0.998 ? '体力' : '回復中');
  $('energy').style.transform = `scaleX(${g.energy.toFixed(3)})`;
  const aim = direction(g),
    angle = steering(g, aim);
  indicator.style.transform = `rotate(${(-angle).toFixed(3)}rad)`;
  text('route', aim.name);
  const hint = p.fake
    ? 'まだ消灯中'
    : exposed
      ? '安全室に逃げろ'
      : p.warning && !g.room
        ? '点滅　安全室へ'
        : g.time < flashUntil
          ? flash
          : p.dark
            ? '明かりが戻るまで待て'
            : g.walk < 0.49
              ? Math.abs(angle) > 0.46
                ? '矢印ボタンで廊下を向く'
                : '前に進んで廊下へ'
              : '';
  if (lastText !== hint) {
    text('radio', hint);
    lastText = hint;
  }
  reveal('near', g.time - g.nearAt < 1.16);
  const pulse = exposed ? clamp(1 - g.danger / 16) : 0;
  ward.style.setProperty(
    '--alarm',
    String((pulse * (prefs.soft ? 0.52 : 0.71 + 0.29 * Math.cos(g.time * 11))).toFixed(2)),
  );
  ward.style.setProperty('--relief', String(clamp(1 - (g.time - g.nearAt) / 0.86).toFixed(2)));
}
function schedule() {
  if (!frame && stage && !disposed && !document.hidden) frame = clock.requestAnimationFrame(tick);
}
function tick(stamp) {
  frame = 0;
  if (disposed || document.hidden) return;
  const delta = clamp((stamp - renderTime) / 1000, 0, 0.24);
  renderTime = stamp;
  advance(stamp);
  const title = mode === 'title',
    scare = mode === 'scare',
    out = mode === 'exit';
  const t = Math.max(0, (stamp - since) * 0.001);
  const reduce = prefs.soft || reduced;
  if (mode === 'play') {
    audio.tick(game);
    hud();
    walking = game.walk > walk + 0.00001 ? 1 : 0;
    walk = game.walk;
    bob += (walking - bob) * (1 - Math.exp(-delta * 13));
  }
  const f = game?.time || 0;
  const flare = Math.max(0, 1 - (f - shakeAt) / 0.96);
  const cut = reduce ? 0 : Math.max(0, 1 - (f - cutAt) * 3.2) * Math.sin((f - cutAt) * 39);
  const normalized = title
    ? 0.292
    : out
      ? 1
      : mode === 'end'
        ? game.end === 'clear'
          ? 1
          : 0
        : scare
          ? 0.038
          : game.power.power;
  const power =
    reduce && !title && !scare && !out && mode !== 'end'
      ? game.power.dark
        ? 0
        : game.power.warning
          ? 0.73
          : 1
      : normalized;
  const flash = out ? clamp(t * 1.1) : 0;
  $('flare').style.opacity = String(flash * (reduce ? 0.18 : 0.88));
  stage.draw(
    game,
    mode,
    {
      t,
      cut,
      echo: flare,
      fov: reduce ? 0 : -flare * 5.4 + cut * 2.8,
      bob: reduce ? 0 : bob * prefs.bob,
      step: gait(walk),
      power,
      reduce,
    },
    delta,
  );
  if ((scare || out) && t >= 1.2) {
    finish();
    return;
  }
  if (active()) schedule();
}
function gait(metres) {
  return (metres / 0.764) * Math.PI * 2;
}
function resize() {
  if (!stage) return;
  controls.release();
  stage.size();
  schedule();
}
const observer = new ResizeObserver(resize);
document.addEventListener('asobi:resume', schedule);
document.addEventListener('visibilitychange', schedule);
window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  disposed = true;
  observer.disconnect();
  if (frame) clock.cancelAnimationFrame(frame);
  audio.dispose();
  stage?.dispose();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) resize();
});
try {
  const { renderer } = await import('./render.js');
  stage = renderer($('world'), $('soft'), schedule);
  observer.observe(ward);
  title();
  $('start').disabled = false;
} catch (error) {
  console.warn('消灯区画', error);
  text('difficultyNote', '描画の準備に失敗しました。');
  reveal('reload');
}
