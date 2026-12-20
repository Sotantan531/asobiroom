import { recorder, tip } from './tape.js';
import { plot } from './plot.js';
const $ = (id) => document.getElementById(id);
const set = (id, label) => ($(id).textContent = label);
const press = (id, active) => $(id).setAttribute('aria-pressed', String(active));
const on = (id) => $(id).getAttribute('aria-pressed') === 'true';
const clock = globalThis.AsobiRoom?.clock ?? globalThis;
const now = () => clock.performance.now();

export function training({ sim, sound, controls, reduce, start, show, resume, menu }) {
  const tapes = recorder(sim),
    view = plot($('diagram'));
  let index = 0,
    current,
    practice = false,
    running = false,
    t = 0,
    frame = 0,
    then = 0,
    holdUntil = 0,
    flash = 0,
    drag;
  const observer = new ResizeObserver(() => {
    if (current) {
      view.resize();
      draw();
    }
  });
  function begin(mode, retry) {
    practice = mode;
    tapes.reset(retry && mode);
    $('app').classList.toggle('practice', mode);
    $('inspect').hidden = !mode;
    $('inspect').disabled = !tapes.history.length;
    set('skip', mode ? '軌道へ ›' : '結果へ ›');
  }
  function event(kind, b) {
    if (!tapes.event(kind, b) || !practice) return;
    $('inspect').disabled = false;
    if (!reduce.matches)
      $('inspect').animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.06)' }, { transform: 'none' }], {
        duration: 275,
      });
  }
  function draw() {
    if (!current) return;
    const seconds = t.toFixed(3) + '秒';
    $('seek').value = Math.round((10000 * t) / current.end);
    $('seek').setAttribute('aria-valuetext', seconds);
    $('frameTime').value = seconds;
    view.paint(t, reduce.matches ? 1 : Math.min(1, (now() - flash) / 475));
  }
  function stop() {
    if (frame) clock.cancelAnimationFrame(frame);
    frame = 0;
    running = false;
    holdUntil = 0;
    set('runFilm', '再生');
  }
  function frameStep() {
    frame = 0;
    if (!running || !current) return;
    const stamp = now();
    if (stamp >= holdUntil) {
      const next = t + Math.min(75, stamp - then) * (Math.abs(t - current.time) < 0.093 ? 0.00023 : 0.00062);
      if (t < current.time && next >= current.time) {
        t = current.time;
        flash = stamp;
        holdUntil = stamp + 385;
        sound.play(current.success ? 'slow' : 'hook');
      } else t = Math.min(current.end, next);
    }
    then = stamp;
    draw();
    if (t >= current.end && stamp >= holdUntil) stop();
    else frame = clock.requestAnimationFrame(frameStep);
  }
  function focus(inward) {
    press('scope', inward);
    view.magnify(inward);
  }
  function play() {
    if (running) return stop();
    if (t >= current.end - 0.001 || Math.abs(t - current.time) < 0.0001) t = 0;
    if (t === 0) focus(false);
    then = now();
    running = true;
    set('runFilm', '停止');
    frame = clock.requestAnimationFrame(frameStep);
  }
  function keyframe() {
    stop();
    focus(true);
    t = current.time;
    draw();
  }
  function load(n) {
    stop();
    flash = -10000;
    current = tapes.history[n];
    index = n;
    const previous = tapes.history[n + 1];
    const compare = previous && previous.target === current.target ? previous : null;
    $('past').disabled = !previous;
    $('newer').disabled = n === 0;
    $('compare').disabled = !compare;
    $('prevKey').hidden = true;
    press('side', false);
    press('compare', false);
    set(
      'filmLevel',
      'ROOM ' +
        String(current.level).padStart(2, '0') +
        (current.level === 9 ? ' · ' + (current.target + 1) + '/3' : ''),
    );
    set('shotNo', current.shot + ' 投目');
    set('flightStatus', current.success ? '成功' : current.type === 'detach' ? '落下' : 'ミス');
    const d = current.closest.dist * 100;
    set('gap', '最短 ' + d.toFixed(1) + ' cm');
    set('setting', current.angle.toFixed(1) + '°　強さ ' + current.power.toFixed(1));
    set('advice', tip(current));
    $('cue').style.left = (current.time * 100) / current.end + '%';
    $('study').classList.toggle('caught', current.success);
    $('dragHelp').hidden = false;
    view.load(current, compare);
    keyframe();
  }
  function open() {
    set('leaveFilm', practice ? (sim.winner ? '部屋選択' : '戻る') : '結果へ');
    set('againStudy', practice ? (sim.winner ? 'もう一度' : '練習を続ける') : '結果へ');
    set('dialIn', practice ? '調整して投げる' : 'この一投を練習');
    load(0);
    observer.observe($('diagram'));
  }
  function close() {
    stop();
    observer.disconnect();
    drag = current = null;
    view.close();
  }
  function back() {
    if (!practice) return show('end');
    if (sim.winner) return menu();
    resume();
  }
  function move(value) {
    stop();
    t = value;
    flash = -10000;
    if (Math.abs(t - current.time) > 0.15 && on('scope')) focus(false);
    draw();
  }
  $('trial').onclick = () => start(false, true);
  $('inspect').onclick = $('finishStudy').onclick = () => {
    if (tapes.history.length) show('study');
  };
  $('leaveFilm').onclick = back;
  $('againStudy').onclick = () => (practice ? resume() : show('end'));
  $('dialIn').onclick = () => {
    const shot = current;
    if (practice) resume();
    else start(false, true);
    controls.recall(shot);
  };
  $('past').onclick = () => load(index + 1);
  $('newer').onclick = () => load(index - 1);
  $('scope').onclick = () => {
    focus(!on('scope'));
    draw();
  };
  $('side').onclick = () => {
    press('side', !on('side'));
    view.preset(on('side'));
    draw();
  };
  $('compare').onclick = () => {
    press('compare', !on('compare'));
    view.compare(on('compare'));
    if (on('compare')) focus(false);
    $('prevKey').hidden = !on('compare');
    draw();
  };
  $('freeze').onclick = () => {
    keyframe();
    sound.play('swing', 2);
  };
  $('runFilm').onclick = play;
  $('seek').oninput = () => move(($('seek').valueAsNumber * current.end) / 10000);
  const canvas = $('diagram');
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  canvas.onpointermove = (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    $('dragHelp').hidden = true;
    press('side', false);
    view.rotate(e.clientX - drag.clientX, e.clientY - drag.clientY);
    drag = e;
    draw();
  };
  canvas.onlostpointercapture = () => (drag = null);
  document.addEventListener('asobi:pause', () => (drag = null));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && current) stop();
  });
  document.addEventListener('keydown', (e) => {
    if (!current || e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(Math.max(0, Math.min(current.end, t + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : 1 / 120))));
    } else if (e.code === 'Space' && !e.repeat && !e.target.matches('button')) {
      e.preventDefault();
      play();
    }
  });
  return { begin, event, open, back, close, sample: tapes.sample };
}
