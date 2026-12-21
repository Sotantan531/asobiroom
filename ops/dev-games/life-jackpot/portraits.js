import { workMark } from './stars.js';

// The book can have 100 full-colour portraits. Keep a little more than a
// row ready beyond the viewport. Only the backing stores are windowed:
// the whole list stays searchable, keyboard-accessible and measurable.
export function portraits(panel, list) {
  const jobs = new Map();
  let last = -Infinity;

  function add(job) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 1;
    jobs.set(tile, job);
    return tile;
  }
  function update() {
    if (!jobs.size) return;
    last = panel.scrollTop;
    const view = panel.getBoundingClientRect();
    const show = [],
      release = [];
    // Read all positions before changing any intrinsic canvas sizes.
    for (const [canvas, job] of jobs) {
      const bounds = canvas.isConnected && canvas.getBoundingClientRect();
      if (bounds && bounds.bottom >= view.top - 180 && bounds.top <= view.bottom + 180) {
        if (canvas.width === 1) show.push([canvas, job]);
      } else if (canvas.width > 1) release.push(canvas);
    }
    for (const canvas of release) canvas.width = canvas.height = 1;
    for (const [canvas, job] of show) workMark(canvas, job);
  }
  function move() {
    if (Math.abs(panel.scrollTop - last) > 82) update();
  }
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
  if (resize) {
    resize.observe(panel);
    resize.observe(list);
  } else window.addEventListener('resize', update);
  panel.addEventListener('scroll', move, { passive: true });
  function close() {
    panel.removeEventListener('scroll', move);
    if (resize) resize.disconnect();
    else window.removeEventListener('resize', update);
    jobs.clear();
  }
  return { add, update, close };
}
