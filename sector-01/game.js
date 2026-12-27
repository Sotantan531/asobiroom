const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { expedition, ticker } from './simulation.js?v=20261223garden';
import { prepareVision } from './vision.js?v=20261223garden';
import { gate } from './layout.js?v=20261223garden';
import { lens, scenery, coverFrame, scareFrame, playFrame } from './scene.js?v=20261223garden';
import { stone } from './stone.js?v=20261223garden';
import { webgl } from './webgl.js?v=20261223garden';
import { software } from './software.js?v=20261223garden';
import { feedback } from './feedback.js?v=20261223garden';
import { soundscape } from './audio.js?v=20261223garden';
import { bindings } from './input.js?v=20261223garden';
import { interfaceForGarden, panels } from './hud.js?v=20261223garden';
import { controls, prefs, reduced, refreshSettings, saveBest } from './settings.js?v=20261223garden';
import { inspector } from './inspector.js?v=20261223garden';

const $ = (s) => document.querySelector(s);
const menu = $('#menu'),
  overlay = $('#hud'),
  begin = $('#start');
const sound = soundscape(prefs),
  fx = feedback($('#fx')),
  hud = interfaceForGarden();
const modal = panels({ start, home, resume, options: controls(sound) });
const isModel = new URLSearchParams(location.search).get('model') === '1';
// The catalog and sharing URLs use sector-01. The existing player/activity
// registry, server allowlist and historical records use this older ID.
const activityId = 'sector-09';

let canvas = $('#world'),
  scene,
  renderer,
  model;
let drawnTick = -1,
  drawnAngle = 0,
  drawnPitch = 0;
let state = 'boot',
  simulation,
  game,
  width = 1,
  height = 1,
  aspect = 1,
  sequenceAt = 0,
  record = false;
let raf = 0,
  redraw = 0,
  restoreTimer = 0,
  disposed = false,
  held = false;
function mode(next) {
  state = next;
  document.body.dataset.state = next;
}
function playing() {
  return state === 'play';
}
const controlsInGame = bindings({ playing, sync, act, look, pause });
const timer = ticker(
  () => {
    if (!playing()) return false;
    simulation.update(controlsInGame.input, aspect);
    return playing();
  },
  () => pause(true),
);

function stopFrame() {
  if (raf) playClock.cancelAnimationFrame(raf);
  raf = 0;
}
function request() {
  if (!raf && !disposed && !document.hidden && !held) raf = playClock.requestAnimationFrame(animate);
}
function render(frame) {
  if (!renderer || held || disposed) return;
  const c = lens(frame, aspect);
  renderer.render(frame, c, width, height, playClock.performance.now());
  return c;
}
function drawPlay() {
  const camera = render(playFrame(game));
  if (!camera) return;
  drawnTick = game.tick;
  drawnAngle = game.angle;
  drawnPitch = game.pitch;
  fx.draw(camera, game, reduced(), scene.lamps);
  hud.update(game);
  sound.tick();
}
function sync() {
  if (playing() && !held) timer.advance(playClock.performance.now());
}
function act(kind) {
  sync();
  if (!playing()) return;
  simulation.act(kind);
  if (playing()) hud.update(game);
}
function look(dx, dy) {
  sync();
  if (playing()) simulation.look(dx, dy);
}
function event(kind, data, g) {
  sound.play(kind, data, g);
  if (kind === 'finish') {
    mode(data === 'caught' ? 'scare' : data);
    sequenceAt = playClock.performance.now();
    controlsInGame.unlock();
    hud.clear();
    fx.clear();
    overlay.hidden = true;
    if (data === 'escape') {
      record = saveBest(g.level, g.clock);
      window.asobiPlayer?.result?.(activityId, {
        difficulty: { easy: 1, normal: 2, hard: 3 }[g.level], swift: +(g.clock <= 180),
      });
      window.asobiPlayer?.record(activityId, 'clear');
    }
    return;
  }
  const slot = hud.event(kind, g);
  if (kind === 'seal' || kind === 'scan' || kind === 'picked') {
    fx.add(kind, data, g, lens(playFrame(g), aspect), slot);
  }
}
function start() {
  if (!renderer || held || disposed || !['menu', 'end'].includes(state)) return;
  stopFrame();
  modal.close();
  controlsInGame.reset();
  fx.clear();
  record = false;
  simulation = expedition(prefs, event);
  game = simulation.g;
  mode('play');
  menu.hidden = true;
  overlay.hidden = false;
  sound.begin(game);
  hud.begin(game);
  renderer.reset();
  drawPlay();
  window.asobiActivity?.play(activityId);
  timer.start(playClock.performance.now());
  request();
}
function pause(interrupted = false) {
  if (!playing()) return;
  if (interrupted !== true) sync();
  if (!playing()) return;
  mode('paused');
  stopFrame();
  controlsInGame.unlock();
  sound.stop();
  modal.show('paused', game);
  $('#confirm').disabled = held;
}
function resume() {
  if (state !== 'paused' || held || disposed) return;
  mode('play');
  controlsInGame.reset();
  sound.begin(game, true);
  renderer.reset();
  drawPlay();
  timer.start(playClock.performance.now());
  request();
}
function home() {
  if (disposed) return;
  stopFrame();
  controlsInGame.unlock();
  sound.stop();
  fx.clear();
  hud.clear();
  mode('menu');
  overlay.hidden = true;
  menu.hidden = false;
  simulation = game = null;
  refreshSettings();
  render(coverFrame(aspect));
  menu.scrollTop = 0;
}
function closing(t) {
  const g = game,
    wave = reduced() ? 0 : prefs.bob;
  if (state === 'scare') {
    render(scareFrame(t, wave));
    return t >= 1.2;
  }
  const f = playFrame(g);
  if (state === 'spikes') {
    const fall = Math.min(1, t / 0.21);
    f.pos = [g.p.x, 0.74 - 0.18 * fall, g.p.z];
    f.pitch = g.pitch + (-0.55 - g.pitch) * fall;
    f.time += Math.min(t, 0.24);
    render(f);
    return t >= 0.47;
  }
  const a = Math.min(1, t / 0.62),
    s = a * a * (3 - 2 * a);
  const turn = Math.atan2(-Math.sin(f.yaw), Math.cos(f.yaw));
  f.yaw += turn * s;
  f.pitch += (0.105 - f.pitch) * s;
  f.pos[0] += (gate.x - f.pos[0]) * s;
  f.pos[2] += wave * 0.49 * Math.min(1, t * t * 0.68);
  f.time += t;
  f.exitLight = Math.min(1, t * 0.87);
  render(f);
  return t >= 1.24;
}
function animate() {
  raf = 0;
  if (disposed || held || document.hidden) return;
  sync();
  if (playing()) {
    // At 90–144 Hz, keep mouse aim immediate without submitting the same
    // pose twice between simulation steps.
    if (game.tick !== drawnTick || game.angle !== drawnAngle || game.pitch !== drawnPitch) drawPlay();
    request();
  } else if (state === 'scare' || state === 'spikes' || state === 'escape') {
    if (closing((playClock.performance.now() - sequenceAt) / 1000)) {
      mode('end');
      modal.show(game.outcome, game, record);
    } else request();
  }
}

function measure() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  aspect = width / height;
  fx.resize(width, height);
}
function repaint() {
  redraw = 0;
  if (disposed || held || !renderer) return;
  controlsInGame.reset();
  measure();
  renderer.reset();
  if (state === 'menu') render(coverFrame(aspect));
  drawnTick = -1;
  if (state === 'model') model?.redraw();
  if (state === 'paused') drawPlay();
  if (playing() || state === 'scare' || state === 'spikes' || state === 'escape') request();
  if (state === 'end') render(game.outcome === 'caught' ? scareFrame(1.2, 0) : playFrame(game));
}
function resize() {
  if (!redraw) redraw = playClock.requestAnimationFrame(repaint);
}
function suspend() {
  if (playClock.paused) return;
  if (playing()) pause(true);
  controlsInGame.unlock();
  sound.stop();
}
window.addEventListener('resize', resize);
window.addEventListener('blur', suspend);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    suspend();
    stopFrame();
  } else resize();
});
window.addEventListener('pagehide', (e) => {
  suspend();
  stopFrame();
  if (e.persisted) return;
  disposed = true;
  clearTimeout(restoreTimer);
  playClock.cancelAnimationFrame(redraw);
  model?.dispose();
  renderer?.dispose();
  sound.dispose();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) resize();
});

// A failed GPU context must never leave the player walking blind. Restore
// caches from the CPU meshes or continue the same paused run on a 2D canvas.
function recover(next) {
  clearTimeout(restoreTimer);
  renderer = next;
  held = false;
  if (!renderer) {
    fail();
    return;
  }
  begin.disabled = false;
  if (state === 'model' && model?.canvas !== canvas) {
    model?.dispose();
    model = inspector(canvas, render);
  }
  $('#confirm').disabled = false;
  repaint();
}
function replaceWithSoftware() {
  if (disposed) return;
  const old = canvas;
  canvas = old.cloneNode(false);
  old.replaceWith(canvas);
  measure();
  return software(canvas, scene);
}
function rendererForGarden() {
  const target = canvas;
  let engine;
  try {
    engine = webgl(target, scene);
  } catch {
    return replaceWithSoftware();
  }
  if (!engine) return software(target, scene);
  target.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (disposed || target !== canvas) return;
    held = true;
    begin.disabled = true;
    $('#confirm').disabled = state !== 'menu';
    stopFrame();
    suspend();
    engine.dispose();
    restoreTimer = setTimeout(() => {
      if (held && !disposed) recover(replaceWithSoftware());
    }, 2600);
  });
  target.addEventListener('webglcontextrestored', () => {
    if (!held || disposed || canvas !== target) return;
    try {
      engine = webgl(target, scene);
      recover(engine || replaceWithSoftware());
    } catch {
      recover(replaceWithSoftware());
    }
  });
  return engine;
}
function fail() {
  mode('boot');
  menu.hidden = false;
  $('#bootError').hidden = false;
  begin.disabled = true;
  $('#start span').textContent = '読み込みエラー';
}
const nextPaint = () => new Promise((resolve) => playClock.requestAnimationFrame(resolve));
async function load() {
  measure();
  scene = scenery();
  renderer = rendererForGarden();
  if (!renderer) {
    fail();
    return;
  }
  if (isModel) {
    mode('model');
    menu.hidden = overlay.hidden = true;
    model = inspector(canvas, render);
    return;
  }
  mode('menu');
  render(coverFrame(aspect));
  // Interleave the eight small meshes and the two capture models with first
  // paint. No shader compile, geometry generation or layout read on a sighting.
  for (let k = 0; k < 4; k++) {
    await nextPaint();
    if (disposed) return;
    prepareVision(k);
  }
  await nextPaint();
  stone('pose2');
  await nextPaint();
  stone('scarehead');
  begin.disabled = held;
  $('#start span').textContent = 'ゲーム開始';
}
begin.onclick = start;
load().catch((err) => {
  fail();
  console.error(err);
});

globalThis.AsobiRoom?.connect({ active: () => !['menu', 'boot', 'model', 'end'].includes(state) });
document.addEventListener('asobi:pause', controlsInGame.unlock);
document.addEventListener('asobi:resume', () => {
  if (!disposed && playing()) request();
});
