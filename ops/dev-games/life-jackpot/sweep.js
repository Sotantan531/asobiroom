// The finger travels in a 3 x 2 coordinate system. Intersect the actual
// path, not just its end point. A single pointermove can cross three reels.
const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
export const cellAt = ([x, y]) => clamp(Math.floor(x), 2) + 3 * clamp(Math.floor(y), 1);

export function crossedCells([x, y], [u, v]) {
  const dx = u - x,
    dy = v - y,
    contacts = [];
  if (!dx && !dy) return contacts;
  // Keep a thin dead zone at corners. A diagonal stroke between two
  // adjacent centres must not claim the two cells it only grazes.
  for (let i = 0; i < 6; i++) {
    const left = (i % 3) + 0.065,
      top = Math.floor(i / 3) + 0.075;
    const right = left + 0.87,
      bottom = top + 0.85;
    let start = 0,
      finish = 1;
    if (!dx) {
      if (x < left || x > right) continue;
    } else {
      start = Math.max(start, (dx > 0 ? left - x : right - x) / dx);
      finish = Math.min(finish, (dx > 0 ? right - x : left - x) / dx);
    }
    if (!dy) {
      if (y < top || y > bottom) continue;
    } else {
      start = Math.max(start, (dy > 0 ? top - y : bottom - y) / dy);
      finish = Math.min(finish, (dy > 0 ? bottom - y : top - y) / dy);
    }
    if (start <= finish) contacts.push([start, i]);
  }
  return contacts.sort((a, b) => a[0] - b[0]).map(([, i]) => i);
}

// Aim at the near side of the cabinet. Phones put it above the button,
// wide screens put it on the left. A tap and small drifts still click.
export function drawAxis(rect, x, y) {
  const dx = Math.max(rect.left, Math.min(x, rect.right)) - x;
  const dy = Math.max(rect.top, Math.min(y, rect.bottom)) - y;
  const length = Math.hypot(dx, dy);
  if (!length) return null;
  return { x, y, ux: dx / length, uy: dy / length, travel: Math.max(21, Math.min(38, length * 0.32)) };
}
export function tension(axis, x, y) {
  const dx = x - axis.x,
    dy = y - axis.y;
  const forward = dx * axis.ux + dy * axis.uy;
  const sideways = Math.abs(dy * axis.ux - dx * axis.uy);
  // Allow either thumb to launch diagonally. A sideways drag off the
  // button, even one with a few pixels of lift, must not draw a ticket.
  return clamp(Math.min(forward, 2 * forward - 0.37 * sideways) / axis.travel, 1);
}

export function sweep(canvas, active, press, launcher) {
  const { button, ready, wind, launch, ink, inspect } = launcher;
  let preview = null;
  let finger = null,
    blockClick = false;
  function release(click = false) {
    const prior = finger;
    finger = null;
    if (!prior) return;
    if (prior.owner === button) {
      if (!click || prior.live) blockClick = true;
      if (!prior.live) wind(0);
    }
    if (prior.owner.hasPointerCapture(prior.id)) prior.owner.releasePointerCapture(prior.id);
  }
  function project(e) {
    const { x, y, width, height } = finger.rect;
    return [(3 * (e.clientX - x)) / width, (2 * (e.clientY - y)) / height];
  }
  function point(e) {
    if (!finger.live) {
      if (!ready()) return release();
      const pull = tension(finger.axis, e.clientX, e.clientY);
      wind(pull);
      if (pull < 1) return;
      // The only draw is the ordinary start action. From here on the button
      // can change shape while we keep capture on the same DOM element.
      finger.live = true;
      blockClick = true;
      launch();
      if (!finger || !active()) return release();
      ink(finger.axis.x, finger.axis.y, true);
    }
    if (!active()) return release();
    const next = project(e);
    for (const i of crossedCells(finger.last, next)) press(i);
    ink(e.clientX, e.clientY);
    finger.last = next;
  }
  function down(e) {
    const owner = e.currentTarget,
      fromButton = owner === button;
    preview = null;
    if (!e.isPrimary || e.button !== 0 || finger) return;
    // A stationary tap before the spin opens this ability. Swipes and the
    // synthetic clicks after a brake must never open a modal over the game.
    if (!fromButton && inspect && ready()) {
      const rect = canvas.getBoundingClientRect();
      preview = { id: e.pointerId, x: e.clientX, y: e.clientY, lane: aim(e, rect), rect };
      return;
    }
    if (fromButton) blockClick = false;
    if (fromButton ? !ready() : !active()) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const axis = fromButton ? drawAxis(rect, e.clientX, e.clientY) : null;
    if (fromButton && !axis) return;
    if (!fromButton) e.preventDefault();
    owner.setPointerCapture(e.pointerId);
    finger = { rect, owner, axis, id: e.pointerId, live: !fromButton };
    finger.last = project(e);
    if (!fromButton) {
      press(cellAt(finger.last));
      ink(e.clientX, e.clientY, true);
    }
  }
  function aim(e, r) {
    if (e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom) return -1;
    return cellAt([(3 * (e.clientX - r.x)) / r.width, (2 * (e.clientY - r.y)) / r.height]);
  }
  function move(e) {
    if (preview && e.pointerId === preview.id) {
      if (
        !ready() ||
        Math.hypot(e.clientX - preview.x, e.clientY - preview.y) > 10 ||
        aim(e, preview.rect) !== preview.lane
      )
        preview = null;
      else if (e.type === 'pointerup') preview.released = true;
      return;
    }
    if (e.pointerId !== finger?.id || finger.owner !== e.currentTarget) return;
    if (e.type === 'pointermove') {
      const samples = e.getCoalescedEvents?.();
      if (samples)
        for (const sample of samples) {
          point(sample);
          if (!finger) return;
        }
    }
    point(e);
    if (e.type === 'pointerup') release(true);
  }
  for (const el of [canvas, button]) {
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    // A high-speed stroke can arm Chromium's kinetic scroll even with
    // touch-action:none. It then swallows the next button's click. Claim
    // only an active reel stroke, leaving taps, reading and zoom alone.
    el.addEventListener(
      'touchmove',
      (e) => {
        if (finger?.owner === el && finger.live && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
    el.addEventListener('pointerup', move);
    for (const type of ['lostpointercapture', 'pointercancel']) {
      el.addEventListener(type, (e) => {
        if (preview?.id === e.pointerId && (!preview.released || type === 'pointercancel')) preview = null;
        if (e.pointerId === finger?.id && finger.owner === el) release();
      });
    }
    // Keep the browser-generated click after a stroke from stopping a
    // seventh reel or advancing a result. Keyboard activation has detail=0.
    el.addEventListener(
      'click',
      (e) => {
        if (e.detail && (el === canvas || blockClick)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const tap = preview;
          preview = null;
          if (el === canvas && tap?.released && tap.lane >= 0 && ready()) inspect(tap.lane);
        }
      },
      true,
    );
  }
  function cancel() {
    preview = null;
    // A plain press on Stop doesn't own a sweep. If the drums settle
    // while it's held, the same button now says Next. Ignore the pending
    // browser click, but accept the next pointerdown or keyboard press.
    blockClick = true;
    release();
  }
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
  return cancel;
}
