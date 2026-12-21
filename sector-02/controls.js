// Pointer capture keeps charging well-defined when a thumb crosses a
// neighbouring button. A held R and one or more pointers are independent.
export function controls(prefs, api, signal) {
  const $ = (id) => document.getElementById(id);
  let drag = null,
    r = false;
  const contacts = new Set();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal });
  function reset() {
    drag = null;
    r = false;
    contacts.clear();
  }
  function tap(el, fn) {
    on(el, 'pointerdown', (e) => {
      if (e.button !== 0 || !api.active()) return;
      e.preventDefault();
      fn(e);
    });
    // Keyboard activation and assistive technology synthesize click only.
    on(el, 'click', (e) => {
      if (!e.detail && api.active()) fn(e);
    });
  }
  for (const btn of document.querySelectorAll('[data-view]')) {
    tap(btn, (e) => api.turn(+btn.dataset.view, e));
  }
  for (const btn of [$('action'), $('track')]) tap(btn, api.press);
  const charge = $('charge');
  on(charge, 'pointerdown', (e) => {
    if (e.button !== 0 || !api.active()) return;
    e.preventDefault();
    contacts.add(e.pointerId);
    charge.setPointerCapture(e.pointerId);
    api.charge(true, e);
  });
  for (const event of ['lostpointercapture', 'pointercancel', 'pointerup'])
    on(charge, event, (e) => {
      if (contacts.delete(e.pointerId) && !contacts.size && !r) api.charge(false, e);
    });
  const field = $('view');
  on(field, 'pointerdown', (e) => {
    if (drag || !api.active() || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX };
    field.setPointerCapture(e.pointerId);
  });
  on(field, 'pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    drag = null;
    if (Math.abs(dx) > 5500 / prefs.sensitivity) api.turn(dx > 0 ? -1 : 1, e);
  });
  for (const event of ['pointercancel', 'lostpointercapture'])
    on(field, event, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });

  const views = { a: -1, arrowleft: -1, d: 1, arrowright: 1, w: 0, s: 0, arrowdown: 0, arrowup: 0 };
  on(window, 'keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey ||
      e.target.closest?.('dialog') ||
      !api.active()
    )
      return;
    const k = e.key.toLowerCase();
    if ((k === ' ' || k === 'enter') && e.target.closest?.('button,a')) return;
    if (!Object.hasOwn(views, k) && ![' ', 'enter', 'e', 'f', 'r', 'escape'].includes(k)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (k === 'escape') {
      api.pause(e);
      return;
    }
    if (k === 'r') {
      r = true;
      api.charge(true, e);
      return;
    }
    if (Object.hasOwn(views, k)) {
      api.turn(views[k], e);
      return;
    }
    if ((k === 'f') !== api.front()) api.press(e);
  });
  on(window, 'keyup', (e) => {
    if (e.key.toLowerCase() === 'r' && r) {
      r = false;
      if (!contacts.size) api.charge(false, e);
    }
  });
  return { reset };
}
