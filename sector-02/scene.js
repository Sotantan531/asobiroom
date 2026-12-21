import { stage, assets, snapshot } from './stage.js?v=20261220b';
import { gpu } from './webgl.js?v=20261220b';
import { software } from './software.js?v=20261220b';
import { makeSurface } from './pigment.js?v=20261220';
import { STAGE_DISTANCES } from './rules.js?v=20261220';
import { smooth, mix } from './forms.js?v=20261220';

export function camera() {
  let from = 0,
    to = 0,
    began = 0,
    duration = 0;
  function at(time) {
    return duration ? mix(from, to, smooth((time - began) / duration)) : to;
  }
  function turn(side, time, snap = false) {
    const yaw = (side * Math.PI) / 2;
    if (to === yaw && !snap) return;
    from = at(time);
    to = yaw;
    began = time;
    duration = snap ? 0 : 0.078 + (0.082 * Math.abs(to - from)) / (Math.PI * 0.5);
  }
  return { turn, at };
}

export function createManorRenderer(element, events = {}) {
  let canvas = element,
    engine,
    set,
    worker,
    output;
  let newest = null,
    busy = null,
    first = true,
    lastKey = '',
    projected = {},
    wait = 0;
  let halted = false,
    closed = false,
    ready = false;
  let deferred = false,
    queued = false,
    lag = Infinity,
    warmup = 0,
    sizeKey = '',
    turnSide = 0,
    snapTurn = false;
  const cached = new Map();
  const stills = [0, -1, 1].map((side) => ({ side, key: side }));
  // Warm both possible directions equally, independently of the enemy.
  // Only snapshot() can request an exposure and only during a real reveal.
  const exposure = (side, d) => 'exposure' + side + '/' + d;
  for (const d of STAGE_DISTANCES.slice(0, -1)) {
    for (const side of [-1, 1]) stills.push({ side, d, key: exposure(side, d) });
  }
  function clearCache() {
    clearTimeout(warmup);
    for (const shot of cached.values()) shot.bitmap.close();
    cached.clear();
  }
  const listeners = new AbortController();
  function replace() {
    // Once WebGL has claimed a canvas, its context type cannot change.
    const next = canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas = next;
  }
  function shown(info) {
    projected = info;
    if (!ready) {
      ready = true;
      events.ready?.();
    }
  }
  function paint(packet) {
    if (!newest || newest.group !== packet.group) return;
    const { view, w, h, aspect } = packet;
    const { frame, camera, projected: info } = stage(set, view, aspect);
    engine.render(frame, camera, w, h);
    shown(info);
  }
  function local() {
    clearCache();
    queued = false;
    clearTimeout(wait);
    worker?.terminate();
    worker = null;
    busy = null;
    if (closed) return;
    set ??= assets();
    engine = software(canvas, makeSurface());
    if (!engine) throw Error('2D canvas unavailable');
    if (newest) paint(newest);
  }
  function schedule(packet) {
    busy = packet;
    busy.sent = performance.now();
    clearTimeout(wait);
    wait = setTimeout(local, 10000);
    worker.postMessage(packet);
  }
  function present({ bitmap, projected: info }) {
    if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
    }
    output.drawImage(bitmap, 0, 0);
    shown(info);
  }
  // Three fixed directions plus six first exposures at the three safe
  // distances. At most 5.6 MiB of bitmaps for the software path. Just one
  // job is allowed in the queue, and resize releases all of them.
  function warm() {
    if (!worker || closed || busy || !(newest?.group === 'cover' || newest?.cache)) return;
    const next = stills.find(({ key }) => !cached.has(key));
    if (!next) return;
    const { aspect, screenWidth, screenHeight } = newest;
    const { side, d, key } = next;
    const yaw = (side * Math.PI) / 2;
    const view = snapshot({ phase: 'end', success: false }, 0, 0, aspect);
    view.yaw = yaw;
    if (d) {
      view.model = { side, distance: d, age: 0, travel: d === 5 ? 5 : d === 10 ? 6 : 4 };
      view.flash = 1.04;
    }
    const ratio = Math.min(
      1,
      Math.sqrt((d ? 110592 : 256000) / (screenWidth * screenHeight)),
      4096 / Math.max(screenWidth, screenHeight),
    );
    const w = Math.max(1, Math.round(screenWidth * ratio)),
      h = Math.max(1, Math.round(screenHeight * ratio));
    schedule({ view, w, h, aspect, group: key, sizeKey, cache: true, warm: true });
  }
  function warmLater() {
    if (cached.size < stills.length && (newest.group === 'cover' || newest.cache)) {
      clearTimeout(warmup);
      warmup = setTimeout(warm, newest.group === 'cover' ? 54 : 129);
    }
  }
  function receive({ data }) {
    if (!busy || !worker || closed) {
      data.bitmap.close();
      return;
    }
    clearTimeout(wait);
    const done = busy;
    busy = null;
    lag = performance.now() - done.sent;
    const keep = done.cache && done.sizeKey === sizeKey;
    if (keep) {
      cached.get(done.group)?.bitmap.close();
      cached.set(done.group, data);
    }
    if (done.sizeKey === sizeKey && done.group === newest.group && (!done.warm || newest.cache)) {
      // A late frame must never replace a fixed view already presented.
      if (done === newest || queued || done.warm) present(data);
      if (keep && newest.cache) queued = false;
    }
    if (!keep) data.bitmap.close();
    if (queued && !busy) {
      queued = false;
      schedule(newest);
    } else warmLater();
  }
  function fallback() {
    clearTimeout(wait);
    if (closed) return;
    engine?.dispose();
    engine = null;
    replace();
    lastKey = '';
    halted = false;
    first = true;
    set = null;
    if (
      typeof Worker === 'function' &&
      typeof OffscreenCanvas === 'function' &&
      OffscreenCanvas.prototype.transferToImageBitmap
    ) {
      try {
        output = canvas.getContext('2d', { alpha: false });
        worker = new Worker(new URL('./paint.js?v=20261220b', import.meta.url), { type: 'module' });
        worker.onmessage = receive;
        worker.onerror = (e) => {
          e.preventDefault();
          local();
        };
      } catch {
        local();
      }
    } else local();
  }
  function lost(e) {
    if (closed || halted || e.target !== canvas) return;
    e.preventDefault();
    halted = true;
    // A restored context no longer owns the previous handles. Drop our
    // references now, while isContextLost() suppresses invalid deletes.
    engine?.dispose();
    engine = null;
    events.lost?.();
    wait = setTimeout(() => {
      fallback();
      events.recovered?.();
    }, 2200);
  }
  function restored(e) {
    if (closed || !halted || e.target !== canvas) return;
    clearTimeout(wait);
    try {
      engine = gpu(canvas, makeSurface);
    } catch {}
    if (!engine) fallback();
    halted = false;
    lastKey = '';
    first = true;
    events.recovered?.();
  }
  canvas.addEventListener('webglcontextlost', lost, { signal: listeners.signal });
  canvas.addEventListener('webglcontextrestored', restored, { signal: listeners.signal });
  try {
    engine = gpu(canvas, makeSurface);
  } catch {}
  if (engine) set = assets();
  else fallback();

  function render(s, yaw, motion, width, height, dpr = 1) {
    if (closed || halted || !width || !height) return;
    const aspect = width / height;
    const soft = !!worker || engine?.kind === 'software';
    // On a slow software rasterizer, waiting for a turn that takes longer
    // to draw than to perform would obscure the first instant of a flash.
    if (soft) {
      if (turnSide !== s.look) {
        turnSide = s.look;
        snapTurn = lag > 58;
      }
      if (snapTurn) yaw = s.look * Math.PI * 0.5;
    }
    const view = snapshot(s, yaw, motion, aspect);
    if (view.portrait && aspect < 0.97) {
      const compact = 1 - smooth((height - 540) / 196);
      view.fov += 11 * compact;
      view.rise -= 0.056 * compact;
    }
    const size = width + 'x' + height;
    if (sizeKey !== size) {
      clearCache();
      sizeKey = size;
    }

    const key = [
      width,
      height,
      dpr,
      view.portrait,
      view.yaw,
      view.model?.age,
      view.model?.side,
      view.flash,
      view.progress,
      view.attack,
      view.open,
      view.eye[2],
      motion,
    ].join('|');
    deferred = false;
    if (!first && key === lastKey) return;
    if (engine?.pending?.()) {
      deferred = true;
      return;
    }

    lastKey = key;
    first = false;
    const moving =
      !!(view.model && !view.portrait) || view.exit || view.flash || view.yaw !== s.look * Math.PI * 0.5;
    const budget = soft ? (view.portrait ? 460800 : moving ? 110592 : 256000) : view.portrait ? 2073600 : 1536000;
    const ratio = Math.min(
      soft ? 1 : Math.min(dpr, 1.65),
      Math.sqrt(budget / (width * height)),
      4096 / Math.max(width, height),
    );
    const w = Math.max(1, Math.round(width * ratio)),
      h = Math.max(1, Math.round(height * ratio));
    const side = Math.round(view.yaw / (Math.PI * 0.5));
    const previous = newest?.group;
    const group = view.portrait
      ? 'cover'
      : view.attack
        ? 'attack'
        : view.exit
          ? 'walk'
          : view.model
            ? 'show' + s.look + '/' + view.model.distance
            : view.flash
              ? 'light' + s.look
              : s.look;
    newest = {
      view,
      w,
      h,
      aspect,
      group,
      sizeKey,
      screenWidth: width,
      screenHeight: height,
      cache: !moving && !view.portrait && side === group,
    };
    if (worker) {
      clearTimeout(warmup);
      const held = cached.get(group);
      queued = false;
      if (newest.cache && held) {
        present(held);
        warmLater();
      } else {
        if (busy) queued = true;
        else schedule(newest);
        if (previous !== group && view.flash && !view.attack) {
          const pulse = view.model?.age < 0.33 && cached.get(exposure(s.look, view.model.distance));
          const base = pulse || cached.get(s.look);
          if (base) present(base);
        }
      }
    } else paint(newest);
  }
  function dispose() {
    if (closed) return;
    closed = true;
    clearTimeout(wait);
    clearCache();
    listeners.abort();
    worker?.terminate();
    engine?.dispose();
    engine = set = newest = worker = busy = output = null;
  }
  return {
    render,
    dispose,
    get canvas() {
      return canvas;
    },
    get lights() {
      return projected;
    },
    get kind() {
      return worker ? 'worker' : engine?.kind;
    },
    get deferred() {
      return deferred;
    },
    get pending() {
      return deferred || !!(busy && !busy.warm) || queued;
    },
    get lost() {
      return halted;
    },
  };
}
