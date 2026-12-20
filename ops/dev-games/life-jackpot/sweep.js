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

export function sweep(canvas, active, press) {
  let finger = null;
  function release() {
    const prior = finger;
    finger = null;
    if (prior && canvas.hasPointerCapture(prior.id)) canvas.releasePointerCapture(prior.id);
  }
  function project(e) {
    const { x, y, width, height } = finger.rect;
    return [(3 * (e.clientX - x)) / width, (2 * (e.clientY - y)) / height];
  }
  function point(e) {
    const next = project(e);
    for (const i of crossedCells(finger.last, next)) press(i);
    finger.last = next;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (finger || !e.isPrimary || e.button !== 0 || !active()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    finger = { rect: canvas.getBoundingClientRect(), id: e.pointerId };
    finger.last = project(e);
    press(cellAt(finger.last));
  });
  function move(e) {
    if (e.pointerId !== finger?.id) return;
    if (!active()) return release();
    if (e.type === 'pointermove') {
      const samples = e.getCoalescedEvents?.();
      if (samples) for (const sample of samples) point(sample);
    }
    point(e);
    if (e.type === 'pointerup') release();
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', move);
  for (const type of ['lostpointercapture', 'pointercancel']) {
    canvas.addEventListener(type, (e) => {
      if (e.pointerId === finger?.id) release();
    });
  }
  // Suppress the synthetic click that would otherwise also stop the next reel.
  canvas.addEventListener('click', (e) => {
    if (e.detail) e.stopPropagation();
  });
  window.addEventListener('blur', release);
  window.addEventListener('resize', release);
  return release;
}
