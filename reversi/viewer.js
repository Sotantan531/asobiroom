const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { boardContext } from '../asobi-board.js?v=1';
import { projection, smooth } from './motion.js?v=20261220';
import { surface, makeFrame, makeFelt } from './surface.js?v=20261220';
import { relief } from './relief.js?v=20261220b';
import { highlights } from './highlights.js?v=20261220b';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion:reduce)');

export function createViewer(board) {
  const host = $('scene'),
    canvas = $('table'),
    flat = $('flat');
  const art = { wood: surface(1536, makeFrame), felt: surface(1024, makeFelt) };
  const overlay = highlights($('effects'));
  const backup = relief(flat, art);
  let three = null,
    destroyed = false,
    raf = 0,
    dirty = true,
    camera = null,
    pitch = 0.836,
    yaw = -0.217,
    angle = null;
  let ui = { last: -1, legal: [], side: 1, target: -1, hints: true, captured: [] };
  let seq = null,
    started = 0,
    progress = null,
    complete = null,
    end = 0,
    changed = 0,
    rate = 1;
  function request() {
    if (!raf && !destroyed && !document.hidden) raf = playClock.requestAnimationFrame(frame);
  }
  function invalidate() {
    dirty = true;
    request();
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || destroyed) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (w < 10 || h < 10) return;
    if (angle) {
      const u = reduced.matches ? 1 : smooth((now - angle.start) / angle.ms);
      pitch = angle.from + (angle.pitch - angle.from) * u;
      yaw = angle.y0 + (angle.yaw - angle.y0) * u;
      if (u >= 1) angle = null;
      dirty = true;
    }
    const t = seq ? Math.max(0, (now - started) * rate) : 0;
    const finishing = seq && (t >= seq.duration || reduced.matches);
    const impact = seq && !finishing && seq.accent && t >= seq.drop ? (t - seq.drop) / 220 : -1;
    const kick = impact > 0 && impact < 1 ? Math.sin(impact * Math.PI) * (1 - impact) : 0;
    if (seq) dirty = true;
    if (dirty || !camera || w !== camera.w || h !== camera.h) {
      camera = projection(w, h, pitch, yaw, kick);
      dirty = false;
      try {
        const layer = three || backup;
        layer.draw(camera, board, finishing ? null : seq, t);
        flat.hidden = !!three;
        canvas.hidden = !three;
        if (three && flat.width > 1) backup.release();
        $('loading').hidden = true;
      } catch (e) {
        if (!three) throw e;
        console.warn('3D view unavailable', e.message);
        gpu.fallback();
        return;
      }
    }
    if (seq) progress?.(finishing ? seq.duration : t);
    if (finishing) {
      const done = complete;
      seq = complete = progress = null;
      done?.();
    }
    const wave = end ? Math.max(0, (now - end) / 900) : 0;
    if (wave >= 1 || reduced.matches) end = 0;
    overlay(camera, ui, seq, t, end ? wave : 0);
    if (seq || angle || end) request();
  }
  function view(style, immediate = false) {
    const target = style === 'title' ? 0.836 : style === 'top' ? Math.PI / 2 : 1.224;
    const turn = style === 'title' ? -0.217 : 0;
    if (!immediate && !reduced.matches && (pitch !== target || yaw !== turn)) {
      angle = {
        start: playClock.performance.now(),
        from: pitch,
        pitch: target,
        y0: yaw,
        yaw: turn,
        ms: style === 'title' ? 360 : 300,
      };
    } else {
      angle = null;
      pitch = target;
      yaw = turn;
    }
    invalidate();
  }
  function stop() {
    seq = complete = progress = null;
    end = 0;
  }
  function reset(next) {
    board = next;
    stop();
    invalidate();
  }
  function play(next, anim, step, done, speed = 1) {
    rate = speed;
    board = next;
    seq = anim;
    started = playClock.performance.now();
    progress = step;
    complete = done;
    end = 0;
    invalidate();
  }
  function hit(e) {
    const r = host.getBoundingClientRect();
    if (!camera || camera.w !== host.clientWidth || camera.h !== host.clientHeight) return -1;
    return camera.hit(e.clientX - r.left, e.clientY - r.top);
  }
  function marks(data) {
    ui = { ...ui, ...data };
    request();
  }
  function finale() {
    if (!reduced.matches) {
      end = playClock.performance.now();
      request();
    }
  }
  function visibility() {
    if (document.hidden) {
      playClock.cancelAnimationFrame(raf);
      raf = 0;
      changed = playClock.performance.now();
    } else {
      if (changed && seq) started += playClock.performance.now() - changed;
      changed = 0;
      invalidate();
    }
  }
  function dispose() {
    destroyed = true;
    observer.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    playClock.cancelAnimationFrame(raf);
    gpu.dispose();
    backup.release();
  }
  const observer = new ResizeObserver(invalidate);
  observer.observe(host);
  document.addEventListener('visibilitychange', visibility);
  request();
  const gpu = boardContext(
    canvas,
    import('./wood-board.js?v=20261220b').then(
      ({ createTable }) =>
        () =>
          createTable(canvas, art),
    ),
    (next) => {
      three = next;
      invalidate();
    },
  );
  return { view, hit, marks, reset, play, finale, dispose };
}
