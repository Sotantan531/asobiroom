import { $, put, clock, now } from '../arcade/hall.js';
import { cooldown, railSeconds } from './layout.js';
export function controls({ angles, sim, audio, active, board, shineAim }) {
  const side = ['L', 'R'],
    held = [new Set(), new Set()],
    drag = new Map(),
    canvas = $('canvas');
  let clack = -1;
  function aim(i, n, silent = false) {
    const key = side[i],
      a = (angles[i] = Math.min(35, Math.max(-35, Math.round(n))));
    $('aim' + key).value = String(a);
    put('angle' + key, (a > 0 ? '+' : '') + a + '°');
    if (silent) return;
    sim.input('angle', i, a);
    shineAim(i);
    const t = now();
    if (t - clack > 89) {
      audio.effect('angle', i);
      clack = t;
    }
  }
  function hold(i, id, on) {
    if (on) {
      if (!active() || clock.paused) return;
      if (!held[i].size) {
        audio.unlock();
        sim.input('tap', i);
        sim.input('hold', i, true);
        $('drop' + side[i]).classList.add('held');
      }
      held[i].add(id);
    } else if (held[i].delete(id) && held[i].size === 0) {
      sim.input('hold', i, false);
      $('drop' + side[i]).classList.remove('held');
    }
  }
  function release() {
    for (let i = 0; i < 2; i++) for (const id of held[i]) hold(i, id, false);
    drag.clear();
  }
  function light(frame) {
    for (let i = 0; i < 2; i++) {
      const b = $('drop' + side[i]),
        q = frame.rails[i];
      const duration = railSeconds + cooldown;
      const fill = frame.full || !frame.info.left ? 0 : q.flight >= 0 ? q.flight / duration : 1 - q.wait / duration;
      const idle = String(fill >= 1);
      if (b.dataset.idle !== idle) b.dataset.idle = idle;
      const next = Math.round(fill * 100);
      if (b.charge !== next) {
        b.charge = next;
        b.firstElementChild.style.transform = 'scaleX(' + next / 100 + ')';
      }
    }
  }
  for (const [i, key] of side.entries()) {
    const fire = $('drop' + key),
      range = $('aim' + key);
    range.oninput = () => {
      if (active() && !clock.paused) aim(i, range.valueAsNumber);
    };
    fire.onpointerdown = (e) => {
      if (e.button !== 0 || !active() || clock.paused) return;
      fire.setPointerCapture(e.pointerId);
      hold(i, e.pointerId, true);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      fire.addEventListener(type, (e) => hold(i, e.pointerId, false));
    fire.oncontextmenu = (e) => e.preventDefault();
    fire.onclick = (e) => {
      if (e.detail === 0 && active() && !clock.paused) {
        audio.unlock();
        sim.input('tap', i);
      }
    };
  }
  for (const type of ['keydown', 'keyup']) {
    document.addEventListener(type, (e) => {
      if (e.defaultPrevented || e.isComposing || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      const i = ['KeyA', 'KeyD'].indexOf(e.code);
      if (i < 0 || !active() || clock.paused || e.target.closest?.('dialog,[contenteditable=true]')) return;
      e.preventDefault();
      hold(i, e.code, type === 'keydown');
    });
  }
  function nearest(x, y) {
    const r = canvas.getBoundingClientRect();
    let best = -1,
      distance = Math.max(26, Math.min(r.width, r.height) * 0.072);
    for (let i = 0; i < 2; i++) {
      const p = board().handle(i);
      const d = Math.hypot(p.x + r.left - x, p.y + r.top - y);
      if (d < distance) {
        best = i;
        distance = d;
      }
    }
    return best;
  }
  canvas.onpointerdown = (e) => {
    if (!active() || clock.paused || e.button !== 0) return;
    const i = nearest(e.clientX, e.clientY);
    if (i < 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag.set(e.pointerId, { i, x: e.clientX, y: e.clientY, a: angles[i] });
    shineAim(i);
    e.preventDefault();
  };
  canvas.onpointermove = (e) => {
    if (!active() || clock.paused) return;
    const d = drag.get(e.pointerId);
    if (!d) {
      if (e.pointerType === 'mouse') canvas.style.cursor = nearest(e.clientX, e.clientY) >= 0 ? 'grab' : '';
      return;
    }
    aim(d.i, d.a + 0.35 * (e.clientY - d.y) + 0.2 * (d.i ? 1 : -1) * (e.clientX - d.x));
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, (e) => drag.delete(e.pointerId));
  window.addEventListener('blur', release);
  return {
    light,
    release,
    reset() {
      release();
      aim(0, 0, true);
      aim(1, 0, true);
    },
  };
}
