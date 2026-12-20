import { $, clock, stamp } from '../arcade/hall.js';
import { clamp, steering } from './route.js';
export function controller(active, stepTo, prefs, chime) {
  const pad = $('hud'),
    stick = $('stick'),
    tip = stick.firstElementChild;
  const keys = new Set(),
    handled = new Set(['KeyA', 'KeyW', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ']);
  let look = null,
    drive = null,
    turn = null,
    mx = 0,
    my = 0;
  const live = () => !clock.paused && !document.hidden && active();
  const key = (code) => (keys.has(code) ? 1 : 0);
  function release() {
    keys.clear();
    for (const item of [look, drive])
      if (item && pad.hasPointerCapture(item.id)) pad.releasePointerCapture(item.id);
    look = turn = drive = null;
    mx = my = 0;
    tip.style.transform = '';
  }
  function aim() {
    const g = live();
    if (!g) return;
    const angle = steering(g);
    chime();
    if (prefs.soft) {
      g.yaw += angle;
      g.pitch = 0;
      return;
    }
    turn = { yaw: g.yaw, pitch: g.pitch, angle, duration: 0.152 + 0.102 * Math.abs(angle), age: 0 };
  }
  $('align').onclick = aim;
  function move(e) {
    const game = live();
    if (!game) return;
    if (e.pointerId === drive?.id) {
      stepTo(stamp(e));
      if (!drive) return;
      const dx = (e.clientX - drive.x) / drive.size,
        dy = (e.clientY - drive.y) / drive.size;
      const scale = Math.max(1, Math.hypot(dx, dy));
      mx = dx / scale;
      my = -dy / scale;
      tip.style.transform = `translate3d(${mx * drive.size}px,${-my * drive.size}px,0)`;
    } else if (e.pointerId === look?.id) {
      stepTo(stamp(e));
      if (!look) return;
      turn = null;
      const rate = prefs.sensitivity / 100;
      game.yaw -= (e.clientX - look.x) * 0.004 * rate;
      game.pitch = clamp(game.pitch - (e.clientY - look.y) * 0.003 * rate * (prefs.invert ? -1 : 1), -0.4, 0.4);
      look.x = e.clientX;
      look.y = e.clientY;
    }
  }
  pad.oncontextmenu = (e) => e.preventDefault();
  pad.onpointerdown = (e) => {
    if (!live() || e.target.closest('button')) return;
    const id = e.pointerId;
    if (e.target.closest('#stick')) {
      if (drive) return;
      const r = stick.getBoundingClientRect();
      drive = { id, x: r.x + r.width * 0.5, y: r.y + r.height * 0.5, size: Math.min(38, r.width * 0.318) };
    } else {
      if (look) return;
      look = { id, x: e.clientX, y: e.clientY };
    }
    pad.setPointerCapture(id);
    move(e);
  };
  pad.onpointermove = move;
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => {
        if (e.pointerId === drive?.id) {
          if (live()) stepTo(stamp(e));
          drive = null;
          mx = my = 0;
          tip.style.transform = '';
        }
        if (e.pointerId === look?.id) look = null;
      };
  addEventListener('keydown', (e) => {
    if (!live() || e.metaKey || e.altKey || e.ctrlKey || !handled.has(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    stepTo(stamp(e));
    if (e.code === 'KeyQ') return aim();
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') turn = null;
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => {
    if (!keys.has(e.code)) return;
    if (live()) stepTo(stamp(e));
    keys.delete(e.code);
  });
  addEventListener('blur', release);
  function tick(g, dt) {
    if (turn) {
      turn.age += dt;
      const x = Math.min(1, turn.age / turn.duration);
      const u = x * x * (3 - 2 * x);
      g.yaw = turn.yaw + turn.angle * u;
      g.pitch = turn.pitch * (1 - u);
      if (x >= 1) turn = null;
    }
    g.tick(
      dt,
      my + (key('KeyW') || key('ArrowUp')) - (key('KeyS') || key('ArrowDown')),
      mx + key('KeyD') - key('KeyA'),
      key('ArrowLeft') - key('ArrowRight'),
    );
  }
  return { release, tick };
}
