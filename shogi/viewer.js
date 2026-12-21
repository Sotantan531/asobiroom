const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { boardContext } from '../asobi-board.js?v=1';
import { point, atlas, makeBoard, surface } from './craft.js?v=20261220';
import { camera, smooth } from './movement.js?v=20261220';
import { makePrint } from './table.js?v=1';
import { makeInk } from './ink.js?v=20261220b';
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const $ = (id) => document.getElementById(id);

export function createViewer(board, single) {
  const host = $('scene'),
    flat = $('flat'),
    canvas = $('pieces');
  const art = { board: surface(1452, 1590, makeBoard), chips: atlas(single) };
  const print = makePrint(flat, art),
    ink = makeInk($('ink')),
    sets = new Map([[single, art.chips]]);
  let stage = null,
    frame = 0,
    dirty = true,
    hidden = 0,
    disposed = false,
    projection;
  let pitch = 1.048,
    yaw = 0,
    pan = null,
    anim = null,
    onStep,
    onDone,
    began = 0;
  let lift = 0,
    raised = 0,
    selected = -1,
    impulse = 0;
  const ui = { b: board, selected: -1, target: -1, moves: [], check: -1, last: null, near: 1 };
  function wake() {
    if (!frame && !disposed && !document.hidden) frame = playClock.requestAnimationFrame(paint);
  }
  function refresh() {
    dirty = true;
    wake();
  }
  function drawBoard(now) {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (w < 10 || h < 10) return false;
    projection = camera(w, h, pitch, yaw, impulse);
    try {
      const draw = stage?.draw || print;
      draw(projection, ui.b, anim, anim ? Math.max(0, now - began) : 0, selected, lift);
      flat.hidden = !!stage;
      canvas.hidden = !stage;
      if (stage && flat.width > 1) print.release();
      $('loading').hidden = true;
    } catch (e) {
      if (!stage) throw e;
      gpu.fallback();
      return false;
    }
    return true;
  }
  function paint(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    const noMotion = reduced.matches;
    if (pan) {
      const u = noMotion ? 1 : smooth((now - pan.at) / 300);
      pitch = pan.p0 + (pan.p1 - pan.p0) * u;
      yaw = pan.y0 + (pan.y1 - pan.y0) * u;
      if (u >= 1) pan = null;
      dirty = true;
    }
    if (raised) {
      lift = noMotion ? 1 : smooth((now - raised) / 118);
      dirty = true;
      if (lift >= 1) raised = 0;
    }
    const t = anim ? Math.max(0, now - began) : 0;
    impulse = 0;
    let finished = null;
    if (anim) {
      dirty = true;
      const u = (t - anim.contact) / 135;
      if (anim.check || anim.m.promote || anim.gone) {
        if (u > 0 && u < 1 && !noMotion) impulse = Math.sin(u * Math.PI) * (1 - u);
      }
      onStep(noMotion ? anim.duration : t);
      if (noMotion || t >= anim.duration) {
        finished = onDone;
        anim = onStep = onDone = null;
      }
    }
    if (dirty) {
      dirty = false;
      if (!drawBoard(now)) {
        dirty = true;
        finished?.();
        return;
      }
    }
    finished?.();
    ink(projection, ui, anim, t);
    if (anim || pan || raised) wake();
  }
  function view(near, style, now = false) {
    const p1 = style === 'title' ? 1.048 : style === 'top' ? Math.PI / 2 : 1.296;
    const base = near === -1 ? Math.PI : 0;
    if (near !== ui.near) yaw = base;
    const y1 = base + (style === 'title' ? -0.091 : 0);
    ui.near = near;
    if (!now && !reduced.matches && (pitch !== p1 || yaw !== y1))
      pan = { p0: pitch, p1, y0: yaw, y1, at: playClock.performance.now() };
    else {
      pan = null;
      pitch = p1;
      yaw = y1;
    }
    refresh();
  }
  function update(data) {
    Object.assign(ui, data);
    if ('selected' in data && selected !== ui.selected) {
      selected = ui.selected;
      raised = selected < 0 ? 0 : playClock.performance.now();
      lift = 0;
      dirty = true;
    }
    if ('b' in data) dirty = true;
    wake();
  }
  function reset(b) {
    anim = onDone = onStep = null;
    lift = raised = 0;
    update({ b, selected: -1, moves: [], target: -1, last: null, check: -1 });
  }
  function play(b, animation, step, done) {
    reset(b);
    anim = animation;
    onStep = step;
    onDone = done;
    began = playClock.performance.now();
  }
  function pointer(e) {
    const r = host.getBoundingClientRect();
    if (!projection || projection.w !== host.clientWidth || projection.h !== host.clientHeight) return -1;
    return projection.hit(e.clientX - r.left, e.clientY - r.top);
  }
  function center(i) {
    const r = host.getBoundingClientRect();
    const [x, y] = projection.xy(...point(i), 0.17);
    return { x: x + r.left, y: y + r.top, size: projection.scale };
  }
  function lettering(one) {
    if (!sets.has(one)) sets.set(one, atlas(one));
    art.chips = sets.get(one);
    refresh();
  }
  function pause() {
    if (document.hidden) {
      hidden = playClock.performance.now();
      playClock.cancelAnimationFrame(frame);
      frame = 0;
    } else {
      if (hidden && anim) began += playClock.performance.now() - hidden;
      hidden = 0;
      refresh();
    }
  }
  const observer = new ResizeObserver(refresh);
  observer.observe(host);
  document.addEventListener('visibilitychange', pause);
  function dispose() {
    disposed = true;
    observer.disconnect();
    playClock.cancelAnimationFrame(frame);
    gpu.dispose();
    print.release();
    document.removeEventListener('visibilitychange', pause);
  }
  view(1, 'title', true);
  const gpu = boardContext(
    canvas,
    import('./board.js?v=20261220b').then(
      ({ createBoard }) =>
        () =>
          createBoard(canvas, art),
    ),
    (next) => {
      stage = next;
      refresh();
    },
  );
  return { update, reset, play, pointer, center, view, lettering, dispose };
}
