// Two concurrent pointers (look and move) plus independent action buttons.
// Settle time before a changed input, including a key-up between two frames.
export function bindings({ playing, sync, act, look, pause }) {
  const hud = document.querySelector('#hud'),
    pad = document.querySelector('#stick'),
    nub = pad.firstElementChild;
  const input = { x: 0, y: 0, keys: {} };
  let stick = null,
    swipe = null,
    hadLock = false;
  function release(e) {
    const id = e.pointerId;
    if (id === stick?.id) {
      if (playing()) sync();
      input.x = input.y = 0;
      stick = null;
      nub.style.transform = '';
    }
    if (id === swipe?.id) swipe = null;
  }
  function reset() {
    const ids = [stick?.id, swipe?.id];
    stick = swipe = null;
    input.x = input.y = 0;
    input.keys = {};
    nub.style.transform = '';
    for (const id of ids) if (id !== undefined && hud.hasPointerCapture(id)) hud.releasePointerCapture(id);
  }
  function unlock() {
    reset();
    hadLock = false;
    if (document.pointerLockElement === hud) document.exitPointerLock?.();
  }
  function move(e) {
    const x = (e.clientX - stick.x) / stick.r,
      y = (stick.y - e.clientY) / stick.r,
      m = Math.max(1, Math.hypot(x, y));
    input.x = x / m;
    input.y = y / m;
    nub.style.transform = 'translate(' + input.x * stick.r + 'px,' + -input.y * stick.r + 'px)';
  }
  hud.addEventListener('pointerdown', (e) => {
    if (!playing() || e.button !== 0 || e.target.closest('button,a')) return;
    // Pointer capture is invalid while a pointer lock is active. Acquire
    // drag fallback first. The browser releases it as soon as lock succeeds.
    if (document.pointerLockElement) return;
    if (e.target.closest('#stick')) {
      if (stick) return;
      sync();
      if (!playing()) return;
      const r = pad.getBoundingClientRect();
      stick = { id: e.pointerId, x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, r: r.width * 0.29 };
      hud.setPointerCapture(stick.id);
      move(e);
      return;
    }
    if (!swipe) {
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
      hud.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') {
        try {
          hud.requestPointerLock?.()?.catch(() => {});
        } catch {}
      }
    }
  });
  hud.addEventListener('pointermove', (e) => {
    if (!playing()) return;
    if (e.pointerId === stick?.id) {
      sync();
      if (stick) move(e);
    } else if (document.pointerLockElement === hud) look(e.movementX, e.movementY);
    else if (swipe?.id === e.pointerId) {
      const dx = e.clientX - swipe.x,
        dy = e.clientY - swipe.y;
      swipe.x = e.clientX;
      swipe.y = e.clientY;
      look(dx, dy);
    }
  });
  hud.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const key of ['pointerup', 'pointercancel', 'lostpointercapture']) hud.addEventListener(key, release);
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === hud;
    if (locked && !playing()) {
      document.exitPointerLock?.();
      return;
    }
    if (locked) swipe = null;
    if (!locked && hadLock && playing()) pause();
    hadLock = locked;
  });
  const movement = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const action = { ShiftLeft: 'run', ShiftRight: 'run', KeyR: 'detect', KeyE: 'use' };
  window.addEventListener('keydown', (e) => {
    if (!playing() || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (movement.includes(e.code)) {
      e.preventDefault();
      if (!input.keys[e.code]) {
        sync();
        if (playing()) input.keys[e.code] = true;
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) pause();
    } else if (action[e.code] && !e.repeat) {
      e.preventDefault();
      act(action[e.code]);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (!input.keys[e.code]) return;
    if (playing()) sync();
    delete input.keys[e.code];
  });
  for (const key of ['run', 'detect', 'use']) {
    const b = document.getElementById(key);
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !playing() || b.disabled) return;
      e.preventDefault();
      act(key);
    });
    // Keyboard/assistive activation doesn't generate pointerdown.
    b.addEventListener('click', (e) => {
      if (e.detail === 0 && playing()) act(key);
    });
  }
  document.getElementById('pause').onclick = pause;
  return { input, reset, unlock };
}
