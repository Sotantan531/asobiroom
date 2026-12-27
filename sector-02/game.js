const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { createGame } from './rules.js?v=20261220';
import { timeline } from './timeline.js?v=20261220';
import { camera, createManorRenderer } from './scene.js?v=20261220b';
import { atmosphere } from './atmosphere.js?v=20261220b';
import { hud } from './hud.js?v=20261220b';
import { createAudio } from './audio.js?v=20261220room';
import { installSettings, refreshSettings, prefs, record } from './settings.js?v=20261220';
import { controls } from './controls.js?v=20261220';

const $ = (id) => document.getElementById(id);
const panel = $('terminal'),
  confirm = $('confirm'),
  copy = $('copy');
const listeners = new AbortController(),
  { signal } = listeners;
const audio = createAudio(prefs),
  focus = camera(),
  fx = atmosphere(prefs),
  meter = hud(prefs);
const game = createGame(event),
  s = game.state,
  clock = timeline(game, () => pause());
const input = controls(prefs, { active, front: () => s.look === 0, press, turn, charge, pause }, signal);
let renderer,
  raf = 0,
  stopped = false,
  viewWidth = 0,
  viewHeight = 0,
  paintNeeded = true;
let shownAngle = 0.02,
  startedAt = 0,
  noticeAt = -1;

function phase() {
  document.body.dataset.phase = s.phase;
  const menu = s.phase === 'menu';
  $('menu').hidden = !menu;
  $('hud').hidden = menu || s.phase === 'end' || s.phase === 'scare';
  if (menu || s.phase === 'end' || s.phase === 'escape') document.body.dataset.alarm = '0';
  paintNeeded = true;
}
function event(type, data) {
  audio.play(type, data, s);
  switch (type) {
    case 'start':
      window.asobiActivity?.play('sector-02');
      break;
    case 'step':
      meter.step(s, data);
      break;
    case 'pressure':
      meter.notify(s, data + '% 突破　接近が速くなる', 1.18, 'danger');
      break;
    case 'unlock':
      meter.contact(s, shownAngle, data);
      break;
    case 'miss':
      meter.contact(s, shownAngle, 0);
      meter.notify(s, data?.noticed ? '金属音に気づかれた' : '解錠失敗　少し待とう', 1.05, 'danger');
      break;
    case 'repel':
      focus.turn(s.look, s.time, true);
      meter.notify(s, '気配が遠ざかった', 1.32, 'light');
      break;
    case 'flash':
      focus.turn(s.look, s.time, true);
      meter.notify(s, '姿は見えない', 0.86);
      break;
    case 'escape':
    case 'caught':
      input.reset();
      phase();
      break;
    case 'win':
    case 'lose': {
      const result = record(s);
      if (s.success) window.asobiPlayer?.result?.('sector-02', {
        difficulty: { easy: 1, normal: 2, hard: 3 }[s.level], clean: +(s.misses === 0),
      });
      if (s.success) window.asobiPlayer?.record('sector-02', 'clear');
      phase();
      results(result);
      break;
    }
  }
}
function dialog(title, label, icon, action, paused = false) {
  window.asobiShare?.remove(copy);
  copy.replaceChildren();
  panel.querySelector('h2').textContent = title;
  confirm.querySelector('span').textContent = label;
  confirm.querySelector('use').setAttribute('href', '#i-' + icon);
  confirm.onclick = action;
  $('pauseSettings').hidden = !paused;
  confirm.disabled = !!renderer?.lost;
  if (!panel.open) panel.showModal();
  if (!confirm.disabled) confirm.focus({ preventScroll: true });
}
function line(text) {
  const el = document.createElement('p');
  el.textContent = text;
  copy.append(el);
}
function results({ row, improved, sessionOnly }) {
  dialog(s.success ? '脱出成功' : '屋敷に捕まった', 'もう一度挑戦', 'retry', start);
  if (s.success) line(improved ? '屋敷を抜けた。最速記録を更新！' : '扉が開き、夜風が頬に触れた。');
  else line(s.cause === 'flash' ? '手前の柱で光を当ててしまった。' : '化け物が柱を越え、玄関に着いた。');
  if (!s.success) line('次は足音の方向へ早めにフラッシュ。');
  const stats = document.createElement('div');
  stats.className = 'stats';
  for (const [label, value] of [
    ['解錠', s.progress + '%'],
    ['探索時間', s.time.toFixed(1) + ' 秒'],
    ['成功 / ミス', s.successes + ' / ' + s.misses],
  ]) {
    const col = document.createElement('div'),
      name = document.createElement('span'),
      n = document.createElement('b');
    name.textContent = label;
    n.textContent = value;
    col.append(name, n);
    stats.append(col);
  }
  copy.append(stats);
  line(
    { easy: 'やさしい', normal: 'ふつう', hard: 'むずかしい' }[s.level] +
      '　' +
      row.attempts +
      ' 回挑戦　' +
      row.clears +
      ' 回クリア',
  );
  if (sessionOnly) line('端末に保存できないため、記録はこのページ内のみです。');
  window.asobiShare?.mount(copy, 'sector-02', [
    s.success ? '脱出成功' : '探索終了',
    '解錠 ' + s.progress + '%',
    '探索時間 ' + s.time.toFixed(1) + ' 秒',
  ]);
}
function close() {
  if (panel.open) panel.close();
  window.asobiShare?.remove(copy);
}
function active() {
  return !stopped && s.phase === 'play' && !renderer?.lost && !document.hidden;
}
function home() {
  close();
  game.home();
  input.reset();
  meter.reset();
  phase();
  refreshSettings();
  $('start').focus({ preventScroll: true });
  request();
}
function start() {
  if (stopped || !renderer || renderer.lost || !['menu', 'end'].includes(s.phase) || document.hidden) return;
  close();
  audio.init();
  input.reset();
  meter.reset();
  game.start(prefs.level);
  focus.turn(0, 0, true);
  noticeAt = -1;
  phase();
  meter.draw(s);
  renderer.canvas.focus({ preventScroll: true });
  startedAt = playClock.performance.now();
  clock.start(startedAt);
  request();
}
function pause(e) {
  if (s.phase !== 'play') return;
  if (e) settle(e);
  if (s.phase !== 'play') return;
  input.reset();
  game.pause();
  phase();
  dialog('一時停止', '探索を再開', 'right', resume, true);
  line('再開するまで時間と接近は止まります。');
  line('柱まで来る前に光で追い返そう。');
  if (renderer?.lost) line('描画を復旧しています…');
  request();
}
function resume() {
  if (s.phase !== 'paused' || renderer?.lost || stopped || document.hidden) return;
  close();
  audio.init();
  game.pause();
  phase();
  clock.start(playClock.performance.now());
  renderer.canvas.focus({ preventScroll: true });
  request();
}
function settle(e) {
  const now = playClock.performance.now(),
    at = playClock.stamp?.(e?.timeStamp) ?? e?.timeStamp;
  clock.advance(at >= startedAt && at <= now ? at : now);
}
function press(e) {
  if (!active()) return;
  shownAngle = meter.needle ?? s.needle;
  settle(e);
  if (!active()) return;
  if (!game.action(shownAngle) && s.look && s.energy < 1 && !s.charging && s.time - noticeAt > 0.4) {
    noticeAt = s.time;
    audio.play('dry');
    meter.notify(s, '長押しで充電', 0.83, 'danger');
  }
  meter.draw(s);
  request();
}
function turn(side, e) {
  if (!active()) return;
  settle(e);
  if (!active()) return;
  if (s.look !== side) audio.turn(side);
  game.look(side);
  focus.turn(s.look, s.time, prefs.reduce);
  meter.draw(s);
  request();
}
function charge(down, e) {
  if (!active()) return;
  settle(e);
  if (!active()) return;
  game.charge(down);
  audio.update(s);
  meter.draw(s);
  request();
}
function request() {
  if (!stopped && !raf && !document.hidden) raf = playClock.requestAnimationFrame(frame);
}
function resize() {
  viewWidth = document.body.clientWidth;
  viewHeight = document.body.clientHeight;
  fx.resize(viewWidth, viewHeight);
  paintNeeded = true;
  request();
}
function frame(now) {
  raf = 0;
  if (!renderer || renderer.lost || stopped || document.hidden) return;
  const running = ['play', 'scare', 'escape'].includes(s.phase);
  if (running) clock.advance(now);
  if (paintNeeded || running) {
    meter.draw(s);
    const yaw = focus.at(s.time);
    const view = prefs.reduce && s.phase === 'scare' ? { ...s, scare: 0.065 } : s;
    renderer.render(view, yaw, prefs.reduce ? 0 : prefs.bob, viewWidth, viewHeight, devicePixelRatio || 1);
    paintNeeded = renderer.deferred;
  }
  audio.update(s);
  fx.update(s, renderer.lights, now / 1000);
  if (['play', 'scare', 'escape'].includes(s.phase) || renderer.pending || (s.phase === 'menu' && !prefs.reduce))
    request();
}
function ready() {
  $('loading').hidden = true;
  $('start').disabled = false;
  request();
}
function unavailable() {
  $('bootError').hidden = true;
  $('loading').hidden = false;
  $('loading').textContent = '描画を復旧しています…';
  $('start').disabled = true;
  if (s.phase === 'play') pause();
  if (panel.open) confirm.disabled = true;
}
function recovered() {
  if (stopped) return;
  if (s.phase === 'paused' && copy.lastElementChild?.textContent === '描画を復旧しています…')
    copy.lastElementChild.remove();
  confirm.disabled = false;
  ready();
  clock.start(playClock.performance.now());
  resize();
}
function blur() {
  if (playClock.paused) return;
  input.reset();
  if (s.phase === 'play') pause();
}
function visibility() {
  if (playClock.paused) return;
  if (document.hidden) {
    blur();
    playClock.cancelAnimationFrame(raf);
    raf = 0;
    audio.stop();
  } else {
    clock.start(playClock.performance.now());
    paintNeeded = true;
    request();
  }
}
function dispose() {
  if (stopped) return;
  stopped = true;
  playClock.cancelAnimationFrame(raf);
  listeners.abort();
  input.reset();
  renderer?.dispose();
  audio.dispose();
  meter.reset();
}

installSettings(
  audio,
  () => {
    if (prefs.reduce) focus.turn(s.look, s.time, true);
    paintNeeded = true;
    request();
  },
  signal,
);
$('start').onclick = start;
$('back').onclick = home;
$('pause').onclick = pause;
panel.addEventListener(
  'cancel',
  (e) => {
    e.preventDefault();
    if (s.phase === 'paused') resume();
    else if (s.phase === 'end') home();
  },
  { signal },
);
document.addEventListener('visibilitychange', visibility, { signal });
window.addEventListener('blur', blur, { signal });
window.addEventListener('resize', resize, { signal });
window.visualViewport?.addEventListener('resize', resize, { signal });
window.addEventListener(
  'pagehide',
  (e) => {
    if (e.persisted) {
      blur();
      audio.stop();
    } else dispose();
  },
  { signal },
);
window.addEventListener(
  'pageshow',
  (e) => {
    if (e.persisted) {
      clock.start(playClock.performance.now());
      resize();
    }
  },
  { signal },
);
try {
  renderer = createManorRenderer($('world'), { ready, lost: unavailable, recovered });
  phase();
  resize();
} catch {
  $('loading').hidden = true;
  $('bootError').hidden = false;
}

globalThis.AsobiRoom?.connect({ active: () => !['menu', 'end'].includes(s.phase) });
document.addEventListener('asobi:pause', () => {
  input.reset();
  if (s.phase === 'play' && s.charging) {
    game.charge(false);
    audio.update(s);
  }
}, { signal });
