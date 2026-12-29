// Keep the fixed step simulation independent of DOM timing. As in sector 01,
// advance with the old input before the next change, even between two frames.
const motion = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const useKey = 'KeyE';
const holdMs = 320;
// A deliberate swipe across this part of the viewport should turn the
// camera exactly halfway round at the default .004 radians per unit.
const halfTurn = .41, sweepKnee = .12 ** 2;
const fullGain = Math.PI / (.004 * halfTurn);
const shape = 1 + sweepKnee / (halfTurn * halfTurn);

export function controls({ signal, state, playing, sync, look, act, pause }) {
  const hud = document.querySelector('#hud');
  const pad = hud.querySelector('#stick'), nub = pad.firstElementChild;
  const buttons = { run: hud.querySelector('#run'), use: hud.querySelector('#use') };
  const clock = globalThis.AsobiRoom?.clock ?? globalThis;
  const input = {x:0, y:0, keys:{}, use:false, direct:false};
  const pointers = new Map();
  let stick = null, swipe = null, runningFinger = null, action = null, hadLock = false;

  const coarse = matchMedia('(pointer:coarse)');
  function touch(enabled) {
    document.body.classList.toggle('touch', enabled);
  }
  touch(coarse.matches);
  coarse.addEventListener?.('change', () => touch(coarse.matches), {signal});
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') touch(true);
    else if (e.pointerType === 'mouse' && !pointers.size && !e.target.closest?.('#stick, #use, #run')) touch(false);
  }, {capture:true, signal});

  function advance() {
    if (!playing()) return false;
    sync?.();
    return playing();
  }
  function resetStick() {
    stick = null;
    pad.classList.remove('engaged');
    nub.style.transform = '';
    input.x = input.y = 0;
  }
  function reset() {
    resetStick();
    swipe = runningFinger = null;
    holdEnd(null, true);
    for (const b of Object.values(buttons)) b.classList.remove('engaged');
    input.keys = {};
    const ids = [...pointers.keys()];
    pointers.clear();
    for (const id of ids) if (hud.hasPointerCapture?.(id)) hud.releasePointerCapture(id);
  }
  let relock = false;
  function unlock(pausing = false) {
    if (pausing === true) relock = hadLock || document.pointerLockElement === hud;
    reset();
    hadLock = false;
    if (document.pointerLockElement === hud) document.exitPointerLock?.();
  }
  function lock() {
    try { hud.requestPointerLock?.()?.catch(() => {}); } catch {}
  }
  // A deliberate map or pause temporarily releases the mouse. Request
  // capture again during the user's resume gesture only if it was in use.
  function restore() {
    if (relock && !document.body.classList.contains('touch') && playing()) lock();
    relock = false;
  }
  function move(e) {
    const dx = (e.clientX - stick.x) / stick.r;
    const dy = (stick.y - e.clientY) / stick.r;
    const gain = 1 / Math.max(1, Math.hypot(dx, dy));
    input.x = dx * gain;
    input.y = dy * gain;
    nub.style.transform = 'translate(' + input.x * stick.r + 'px,' + -input.y * stick.r + 'px)';
  }

  // A normal interaction fires on press. Only a closed door needs to
  // distinguish a tap, a pull while backing up and a held, narrow opening.
  function holdStart(id) {
    if (action || !advance()) return;
    const focus = state().focus;
    input.use = true;
    const press = action = {id, door:null, timer:null, pull:false};
    if (focus?.type !== 'door') {
      act('use');
      return;
    }
    press.pull = input.y < -.15 || input.keys.KeyS || input.keys.ArrowDown;
    press.door = focus.id;
    press.timer = clock.setTimeout(() => {
      if (!advance() || action !== press || press.door !== state().focus?.id) return;
      press.door = null;
      act('peek');
    }, holdMs);
  }
  function holdEnd(id, cancel) {
    const press = action;
    if (!press || (id !== null && press.id !== id)) return;
    if (press.timer !== null) clock.clearTimeout(press.timer);
    if (!cancel && !advance()) return;
    action = null;
    input.use = false;
    if (!cancel && press.door !== null && press.door === state().focus?.id) {
      act(press.pull ? 'pull' : 'use');
    }
  }
  function beginLook(e) {
    const span=e.pointerType==='mouse'?0:Math.max(480, innerWidth);
    // Start with the garden's pixel gain on a phone. Limit that gain on
    // wide touch displays so a longer gesture never becomes less responsive.
    const fine=Math.min(span,1440);
    return {id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,
      span,fine,boost:(fullGain-fine)*shape,vertical:.72*fine};
  }
  function turn(finger,e,enabled) {
    let dx=e.clientX-finger.x, dy=e.clientY-finger.y;
    if(finger.span) {
      // Integrate signed travel, not event speed. A precise glance stays
      // slow. A deliberate sweep across 41% of the screen turns ~180°,
      // even if a slow browser coalesces a dozen pointer events into one.
      const x=dx/finger.span,y=dy/finger.span;
      // Keep the axes independent. Panning after looking up to a balcony
      // must preserve pitch, including when returning along the same path.
      const angle=x*(finger.fine+finger.boost*x*x/(x*x+sweepKnee));
      const tilt=y*(finger.vertical+(1550-finger.vertical)*y*y/(y*y+.0064));
      dx=angle-finger.dx;
      dy=tilt-finger.dy;
      finger.dx=angle;
      finger.dy=tilt;
    } else {
      finger.x=e.clientX;
      finger.y=e.clientY;
    }
    if(enabled&&(dx||dy)&&advance()) look(dx,dy);
  }
  function down(e) {
    if (!playing() || e.button !== 0 || e.target.closest('#pause,#objective,#miniature') || document.pointerLockElement) return;
    const id = e.pointerId;
    if (pointers.has(id)) return;
    const target = e.target.closest('#stick,#run,#use')?.id ?? 'look';
    if ((target === 'stick' && stick) || (target === 'look' && swipe)) return;
    if ((target === 'run' || target === 'use') && [...pointers.values()].includes(target)) return;
    e.preventDefault();
    pointers.set(id, target);
    // Capture first. If pointer lock succeeds the UA releases capture.
    // Drag deltas remain a fallback on unsupported or denied requests.
    try { hud.setPointerCapture(id); } catch {}
    if (target === 'stick') {
      if (!advance()) return;
      const r = pad.getBoundingClientRect();
      stick = {id, x:r.left + r.width / 2, y:r.top + r.height / 2, r:r.width * .29};
      input.direct = e.pointerType !== 'mouse';
      pad.classList.add('engaged');
      move(e);
    } else if (target === 'use') {
      buttons.use.classList.add('engaged');
      holdStart(id);
    } else if (target === 'run') {
      buttons.run.classList.add('engaged');
      // A thumb can drag the dash button to look. It never owns the
      // main look pointer, regardless of which finger landed first.
      runningFinger = beginLook(e);
      if (advance()) act('run');
    } else {
      swipe = beginLook(e);
      if (e.pointerType === 'mouse') lock();
    }
  }
  function drag(e) {
    if (!playing()) return;
    if (e.pointerId === stick?.id) {
      if (advance() && stick) move(e);
    } else if (document.pointerLockElement === hud) {
      if ((e.movementX || e.movementY) && advance()) look(e.movementX, e.movementY);
    } else if (e.pointerId === swipe?.id) {
      turn(swipe,e,true);
    } else if (e.pointerId === runningFinger?.id) {
      turn(runningFinger,e,!swipe);
    }
  }
  function release(e) {
    const id = e.pointerId, role = pointers.get(id);
    if (!role) return;
    pointers.delete(id);
    if (id === stick?.id) {
      advance();
      resetStick();
    }
    // A short flick can end before the next display refresh on iOS.
    // Integrate its last position once. A cancellation has no final sample.
    if (e.type === 'pointerup' && e.pointerType !== 'mouse' && playing()) {
      if (id === swipe?.id) turn(swipe,e,true);
      else if (id === runningFinger?.id) turn(runningFinger,e,!swipe);
    }
    if (id === swipe?.id) swipe = null;
    if (id === runningFinger?.id) runningFinger = null;
    if (buttons[role]) buttons[role].classList.remove('engaged');
    if (role === 'use') holdEnd(id, e.type !== 'pointerup');
  }
  hud.addEventListener('pointerdown', down, {signal});
  hud.addEventListener('pointermove', drag, {signal});
  hud.addEventListener('contextmenu', e => e.preventDefault(), {signal});
  for (const key of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(key, release, {signal});
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === hud;
    if (locked && !playing()) {
      document.exitPointerLock?.();
      return;
    }
    if (locked) swipe = null;
    if (!locked && hadLock && playing()) pause();
    hadLock = locked;
  }, {signal});

  window.addEventListener('keydown', e => {
    if (!playing() || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (motion.has(e.code)) {
      e.preventDefault();
      if (!input.keys[e.code] && advance()) {
        if(!stick)input.direct=false;
        input.keys[e.code] = true;
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat && advance()) pause();
    } else if (e.code === useKey) {
      e.preventDefault();
      if (!e.repeat) holdStart(useKey);
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      if (!e.repeat && advance()) act('run');
    }
  }, {signal});
  window.addEventListener('keyup', e => {
    if (e.code === useKey) holdEnd(useKey, !playing());
    if (input.keys[e.code]) {
      advance();
      delete input.keys[e.code];
    }
  }, {signal});
  for (const [kind,b] of Object.entries(buttons)) {
    b.addEventListener('click', e => {
      // Assistive keyboard activation doesn't generate pointerdown.
      if (e.detail === 0 && advance()) act(kind);
    }, {signal});
  }
  hud.querySelector('#pause').addEventListener('click', () => { if (advance()) pause(); }, {signal});
  window.addEventListener('blur', reset, {signal});
  window.addEventListener('resize', reset, {signal});
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); }, {signal});
  document.addEventListener('asobi:pause', unlock, {signal});
  signal.addEventListener('abort', unlock, {once:true});
  return {input, reset, unlock, restore};
}
