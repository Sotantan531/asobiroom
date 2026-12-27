const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { createSimulation } from './simulation.js?v=20261222quick';
import { STEP } from './flight.js?v=20261220';
import { layout } from './layout.js?v=20261220';
import { studio } from './studio.js?v=20261222quick';
import { effects } from './sparks.js?v=20261222quick';
import { soundtrack } from './audio.js?v=20261220room';
import { gestures } from './gestures.js?v=20261220b';
import { read, fmt, saveClear, ranking } from './records.js?v=20261220';
import { $, text, press, panels } from './panels.js?v=20261220';

const pages = ['boot', 'menu', 'detail', 'hud', 'cinema', 'end', 'records', 'ranks'];
// Optional training desk is provided only by the DEV prototype. The same
// simulation and real-time controls drive both pages.
export function game(T, C, training = null) {
  const screens = training ? [...pages, 'study'] : pages;
  let practice = false;
  const app = $('app'),
    options = $('options'),
    surface = $('surface');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sim = createSimulation(C, onEvent);
  const sound = soundtrack(read(1).sound);
  const ui = studio(T, sim, { glCanvas: $('view'), flatCanvas: $('fallback'), onChange: resize });
  const fx = effects(surface, sim, ui.focus, reduce);
  const panelsUI = panels(select, show);
  const board = ranking(
    (message, retry = false) => {
      text('rankStatus', message);
      $('submitRank').hidden = !retry;
    },
    (name, active) => {
      text(
        'profileNote',
        active
          ? 'クリア時に「' + name + '」で自動登録 · 表示名はプロフィールで変更できます。'
          : 'クリア記録はこの端末に保存されます。',
      );
    },
  );
  const controls = gestures(sim, ui, { enabled, fire, paint, interact: sound.connect });
  const pips = [...document.querySelectorAll('.swing i')];
  let page = 'boot',
    level = 1,
    loaded = 0,
    frame = 0,
    changed = true,
    flashUntil = 0;
  let startAt = 0,
    clock = 0,
    acc = 0,
    shotTime = 0;
  let highlight = null,
    disposed = false,
    wasMoving = false,
    feedbackMotion = null;
  const desk = training?.({
    sim,
    sound,
    controls,
    reduce,
    start,
    menu,
    show,
    resume() {
      if (sim.winner) start(true);
      else {
        clock = playClock.performance.now();
        show('play');
      }
    },
  });
  globalThis.AsobiRoom?.connect({ active: () => page === 'play' || page === 'cinema' || page === 'study' });
  document.addEventListener('asobi:pause', () => controls.cancel(false));
  document.addEventListener('asobi:resume', () => {
    if (!disposed) paint(true);
  });
  function enabled() {
    return page === 'play' && !options.open && !document.hidden;
  }
  function later() {
    if (!frame && !disposed && !document.hidden) frame = playClock.requestAnimationFrame(update);
  }
  // Use the actual controls (including safe areas and local font metrics).
  // Read layout only on lens or HUD changes, never on each physics tick.
  const timer = app.querySelector('.timebox');
  const power = app.querySelector('.power');
  function playMargins() {
    const height = app.clientHeight;
    const narrow = height <= 610 && app.clientWidth >= 520;
    const challenge = $('challenge').getBoundingClientRect();
    const timerBox = timer.getBoundingClientRect();
    const top = Math.max(challenge.bottom + 21, narrow ? timerBox.top + 15 : timerBox.bottom + 6);
    let edge = power;
    if (!$('finePanel').hidden) edge = $('finePanel');
    else if (!$('camExtra').hidden) edge = $('camExtra');
    const edgeBox = edge.getBoundingClientRect();
    // The landscape meter gains a second row after the first throw. Keep
    // that space clear from the beginning, so the next aim stays aligned.
    const controlTop = narrow && edge === power ? Math.min(edgeBox.top, edgeBox.bottom - 62) : edgeBox.top;
    return { top, bottom: height - controlTop + 8 };
  }
  function paint(lensChanged = false) {
    if (lensChanged && page !== 'boot' && page !== 'cinema') {
      const kind = page === 'menu' ? 'menu' : 'play';
      const margins = page === 'play' ? playMargins() : undefined;
      ui.view(kind, kind === 'menu' ? $('heroPort').getBoundingClientRect() : null, margins);
    }
    changed = true;
    later();
  }
  function resize() {
    const w = app.clientWidth,
      h = app.clientHeight;
    if (!w || !h || disposed) return;
    controls.cancel(false);
    ui.resize(w, h);
    fx.resize(w, h, ui.ratio);
    $('fallbackNote').hidden = ui.gpu;
    paint(true);
  }
  function load(n) {
    if (loaded === n) {
      sim.reset();
      return;
    }
    const room = layout(n);
    sim.load(n, room.boxes);
    ui.load(room);
    loaded = n;
  }
  function show(next) {
    if (page === 'study') desk.close();
    if (practice && next === 'end') next = 'study';
    if (page === 'ranks') panelsUI.cancelRank();
    controls.cancel(false);
    fx.clear();
    const old = page;
    page = next;
    app.dataset.page = page;
    const current = page === 'play' ? 'hud' : page;
    for (const key of screens) $(key).hidden = key !== current;
    if (page === 'study') desk.open();
    const pane = $(current).querySelector('.panel, .paper');
    if (pane) pane.scrollTop = 0;
    if (old !== page && document.activeElement instanceof HTMLElement) document.activeElement.blur();
    $('tools').hidden = page === 'boot';
    $('pauseBtn').hidden = page !== 'play';
    $('menuBtn').hidden = page === 'menu' || page === 'boot';
    $('favorite').hidden = page === 'play' || page === 'cinema';
    sound.running(enabled());
    paint(true);
  }
  function menu() {
    load(1);
    level = 1;
    highlight = null;
    ui.focus.restart(false);
    panelsUI.levels();
    show('menu');
  }
  function select(n) {
    level = n;
    load(n);
    ui.focus.restart(false);
    ui.setHeading(null);
    panelsUI.detail(n);
    board.refresh();
    show('detail');
  }
  function start(retry = false, rehearse = retry && practice) {
    practice = !!desk && rehearse;
    desk?.begin(practice, retry);
    if (options.open) options.close();
    sound.connect();
    sim.reset();
    highlight = null;
    controls.restart(!retry);
    text('feedback', '');
    flashUntil = 0;
    text('time', fmt(0));
    text('best', fmt(read(level).best));
    show('play');
    if (!practice) board.start();
    sound.play('begin');
    wasMoving = false;
    acc = 0;
    clock = startAt = playClock.performance.now();
    hud(clock);
  }
  function announce(message, ms = 950) {
    text('feedback', message);
    flashUntil = playClock.performance.now() + ms;
    if (reduce.matches) return;
    $('feedback').animate(
      [
        { transform: 'translateY(6px) scale(.916)', opacity: 0.25 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 160 },
    );
  }
  function kick(pixels) {
    if (reduce.matches) return;
    feedbackMotion?.cancel();
    feedbackMotion = $('scene').animate(
      [
        { transform: 'scale(1.008) translateY(' + pixels + 'px)' },
        { transform: 'translateY(-1px)' },
        { transform: 'none' },
      ],
      { duration: 137, easing: 'ease-out' },
    );
  }
  function miss(b) {
    const c = b.closest;
    if (b.obstacle && (!c || c.dist > 0.15)) return '障害物に接触';
    if (c?.dist < 0.1) return 'あと少し！ フックの回転を合わせよう';
    if (c && Math.abs(c.dx) > 0.045) return 'ラックの' + (c.dx > 0 ? '左' : '右') + 'を通過';
    if (c?.dy > 0.05) return 'バーより高め · 少し弱く';
    return 'バーの手前 · 少し強く';
  }
  function onEvent(type, b, speed) {
    desk?.event(type, b);
    sound.play(type, type === 'launch' ? b.power : type === 'swing' ? b.swing.halves : speed);
    const p = b.body.position;
    const rod = sim.ROD;
    const at = [Math.min(rod.x + rod.half, Math.max(rod.x - rod.half, p.x)), rod.y, rod.z];
    switch (type) {
      case 'launch':
        text('feedback', '');
        fx.pulse([p.x, p.y, p.z], 'tap', shotTime);
        break;
      case 'hook':
        fx.pulse(at, type, shotTime);
        kick(1.5);
        break;
      case 'swing':
        fx.pulse(at, type, shotTime);
        break;
      case 'rack':
        fx.pulse(at, 'clear', shotTime);
        announce(sim.target + 1 + ' / 3 成功！ 次のラックへ', 1180);
        break;
      case 'metal':
        if (speed > 1.6) fx.pulse([p.x, p.y, p.z], 'tap', shotTime);
        break;
      case 'miss':
      case 'detach':
        if (b.shot === sim.throws && !sim.tracked)
          announce(type === 'miss' ? miss(b) : 'フックが外れた！ もう一度', 1240);
        break;
    }
  }
  function complete(now) {
    controls.cancel(false);
    const ms = Math.round(now - startAt);
    if (!practice) {
      const saved = saveClear(level, ms, sim.throws);
      panelsUI.result(ms, sim.throws, sim.winner.shot, saved);
      board.finish(level, ms, sim.throws);
      window.asobiShare?.mount($('rankStatus'), 'hanger-toss',
        ['LEVEL '+level+' CLEAR', fmt(ms), sim.throws+' 投'], { imageOnly:true, best:fmt(saved.record.best) });
    }
    text('time', fmt(ms));
    const clip = sim.winner.clip;
    const { position, quaternion, rodX } = clip.sample(clip.contactTime);
    const center = new T.Vector3(0, 0.19, 0).applyQuaternion(new T.Quaternion().copy(quaternion)).add(position);
    highlight = { clip, offset: Math.max(-0.59, Math.min(0.59, center.x - rodX)) };
    // The timer and controls finish together. Keep the slow-motion clip
    // available on demand without making it part of every retry.
    show('end');
    if (!reduce.matches && !practice) {
      const { x, y, z } = sim.ROD;
      fx.pulse([x, y, z], 'clear', playClock.performance.now());
      kick(2.8);
    }
  }
  function replay() {
    if (!highlight || !sim.winner) return;
    highlight.began = playClock.performance.now();
    highlight.hit = false;
    show('cinema');
  }
  function replayFrame(now) {
    const { clip, offset, began } = highlight;
    const frame = clip.playback(now - began, offset, sim.ROD);
    if (!frame) show('end');
    return frame;
  }
  function advance(now) {
    shotTime = now;
    const seconds = Math.min(0.25, Math.max(0, now - clock) * 0.001);
    clock = now;
    if (!sim.active.length && level !== 8) {
      acc = 0;
      return;
    }
    acc += seconds;
    while (acc >= STEP && !sim.winner) {
      sim.step();
      desk?.sample();
      acc -= STEP;
      if (!sim.active.length && level !== 8) {
        acc = 0;
        break;
      }
    }
    if (sim.winner) complete(now - acc * 1000);
  }
  function fire({ power, heading }) {
    const now = playClock.performance.now();
    advance(now);
    if (!enabled()) return false;
    sound.connect();
    const b = sim.launch(power, heading, now);
    if (!b) announce(sim.active.length === 5 ? '5本投球中です' : '次の1本を準備中', 340);
    paint();
    return !!b;
  }
  function hud(now) {
    text('time', fmt(Math.floor(now - startAt)));
    text('throws', sim.throws);
    text('ballCount', sim.active.length + ' / 5');
    if (now >= flashUntil && flashUntil) {
      text('feedback', '');
      flashUntil = 0;
    }
    const holding = sim.tracked;
    $('verdict').hidden = !holding;
    if (holding) {
      const progress = sim.catchProgress(holding);
      text('hook', holding.shot + ' 投目 · フック確認中');
      pips.forEach((p, i) => p.classList.toggle('lit', progress * pips.length >= i + 1));
    }
    controls.hint(now);
  }
  function update() {
    frame = 0;
    if (disposed || document.hidden || options.open || page === 'study') return;
    const now = playClock.performance.now();
    let replayPose = null;
    if (enabled()) {
      advance(now);
      if (enabled()) {
        hud(now);
        sound.tick();
      }
    }
    if (page === 'cinema') replayPose = replayFrame(now);
    const moving = enabled() && (level === 8 || sim.active.length > 0);
    const redraw = changed || moving || wasMoving || !!replayPose;
    if (redraw) ui.draw(moving ? acc / STEP : 1, replayPose);
    if (replayPose?.hit && !highlight.hit) {
      highlight.hit = true;
      const { x, y, z } = replayPose.point;
      fx.pulse([x, y, z], 'clear', now);
      sound.play('slow');
    }
    if (redraw || fx.active) fx.paint(now, controls.aim, enabled());
    changed = false;
    wasMoving = moving;
    if (enabled() || page === 'cinema' || fx.active) later();
  }
  function mixer() {
    for (const key of ['mute', 'sound']) {
      press(key, sound.enabled);
      text(key, '音 ' + (sound.enabled ? 'ON' : 'OFF'));
    }
    $('fx').value = Math.round(sound.fx * 100);
    $('music').value = Math.round(sound.music * 100);
  }
  function pause() {
    if (options.open) return;
    if (enabled()) advance(playClock.performance.now());
    controls.cancel(false);
    sound.running(false);
    const playing = page === 'play';
    $('optionActions').hidden = $('pauseNote').hidden = !playing;
    text('resume', playing ? '再開' : '戻る');
    options.showModal();
    options.firstElementChild.scrollTop = 0;
  }
  $('resume').onclick = () => options.close();
  $('restart').onclick = () => start(true);
  $('quit').onclick = () => {
    options.close();
    menu();
  };
  options.addEventListener('close', () => {
    clock = playClock.performance.now();
    sound.connect();
    sound.running(enabled());
    paint(true);
  });
  $('pauseBtn').onclick = $('settings').onclick = pause;
  $('sound').onclick = $('mute').onclick = () => {
    sound.set(!sound.enabled);
    mixer();
    sound.play('ui');
  };
  for (const k of ['fx', 'music'])
    $(k).oninput = () => {
      sound.set(sound.enabled, $('fx').value / 100, $('music').value / 100);
      if (k === 'fx') sound.play('ui');
    };
  $('submitRank').onclick = () => void board.flush();
  $('toLevels').onclick = $('back').onclick = $('menuBtn').onclick = menu;
  $('start').onclick = () => start();
  $('retry').onclick = () => start(true);
  $('next').onclick = () => {
    if (level < 10) select(level + 1);
  };
  $('replay').onclick = replay;
  $('skip').onclick = () => show('end');
  document.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) {
      sound.connect();
      if (!event.target.closest('#sound,#mute,#cast')) sound.play('ui');
    }
  });
  document.addEventListener('keydown', (event) => {
    if (options.open || event.repeat) return;
    if (event.key === 'Escape') {
      if (page === 'play') pause();
      else if (page === 'study') desk.back();
      else if (page === 'cinema') show('end');
      else if (page === 'ranks') $('closeRanks').click();
      else if (page === 'records') show('detail');
      else menu();
    } else if (event.key === 'Enter' && !event.target.matches('button,a,input')) {
      if (page === 'detail') start();
      else if (page === 'end') start(true);
      else if (page === 'cinema') show('end');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (page === 'play' && !options.open && !playClock.paused) pause();
      sound.suspend();
      playClock.cancelAnimationFrame(frame);
      frame = 0;
    } else {
      clock = playClock.performance.now();
      if (!options.open) sound.connect();
      paint(true);
    }
  });
  const observer = new ResizeObserver(resize);
  addEventListener('pagehide', (event) => {
    sound.suspend();
    playClock.cancelAnimationFrame(frame);
    frame = 0;
    if (event.persisted) return;
    disposed = true;
    observer.disconnect();
    panelsUI.cancelRank();
    desk?.close();
    ui.dispose();
    sound.dispose();
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted) {
      clock = playClock.performance.now();
      resize();
    }
  });
  mixer();
  resize();
  observer.observe(app);
  const n = Number(new URLSearchParams(location.search).get('level'));
  if (Number.isInteger(n) && n >= 1 && n <= 10) select(n);
  else menu();
}
