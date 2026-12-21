import { picture, paintPicture, scenery } from './picture.js';
import { stepSeconds } from './song.js';

const beat = 4000 * stepSeconds;
// Both the reel window and the replay use the same projector. Only its current
// background is retained. A frozen image has no animation frame outstanding.
export function projector(clock, reduced) {
  const stamp = document.getElementById('stamp');
  const screen = document.getElementById('memoryStar');
  const still = document.createElement('canvas');
  let frame = 0,
    canvas = null,
    ctx = null,
    image = null,
    elapsed = 0,
    until = 0,
    start = 0,
    next = 0;
  function paint() {
    if (!canvas) return;
    paintPicture(ctx, image, elapsed / beat, still, canvas.width, canvas.height, canvas === stamp);
  }
  function fit(render = true) {
    if (!canvas) return;
    const { width: w, height: h } = canvas.getBoundingClientRect();
    if (!w || !h) return;
    const density = Math.min(2, devicePixelRatio || 1, Math.sqrt((canvas === screen ? 760000 : 180000) / (w * h)));
    const cw = Math.max(1, Math.round(w * density)),
      ch = Math.max(1, Math.round(h * density));
    if (canvas.width === cw && canvas.height === ch) return;
    canvas.width = cw;
    canvas.height = ch;
    if (render) paint();
  }
  const observer = new ResizeObserver(() => fit());
  function stop() {
    observer.disconnect();
    clock.cancelAnimationFrame(frame);
    frame = 0;
    image = null;
    canvas = null;
    ctx = null;
  }
  function tick(now) {
    if (!image) return;
    const interval = 1000 / (canvas === screen ? 60 : 30);
    const delta = now - start;
    if (delta + 0.6 >= next || delta >= until) {
      elapsed = Math.min(until, Math.max(0, delta));
      next = (Math.floor((elapsed + 0.6) / interval) + 1) * interval;
      paint();
    }
    frame = elapsed < until ? clock.requestAnimationFrame(tick) : 0;
  }
  function play(offset = 0, length = 0) {
    clock.cancelAnimationFrame(frame);
    elapsed = reduced ? 0.4 * beat : offset;
    until = reduced ? 0 : length;
    start = clock.performance.now() - elapsed;
    next = elapsed + 1000 / (canvas === screen ? 60 : 30);
    paint();
    frame = elapsed < until ? clock.requestAnimationFrame(tick) : 0;
  }
  function load(target, scene) {
    stop();
    image = scene;
    canvas = target;
    ctx = canvas.getContext('2d', { alpha: false });
    scenery(scene, still);
    fit(false);
    observer.observe(canvas);
  }
  return {
    stop,
    dispose() {
      stop();
      still.width = still.height = 1;
    },
    career(target, job, settled) {
      load(target, picture(12, null, job));
      play(settled ? 0.4 * beat : 0, settled ? 0 : 2.3 * beat);
    },
    thumbnail(entry, index, settled = false, target = stamp) {
      load(target, picture(index, entry));
      play(settled ? 2.38 * beat : 0, 2.38 * beat);
    },
    show(scene, autoplay) {
      load(screen, scene.art);
      play(autoplay ? 0 : 0.4 * beat, autoplay ? scene.duration || 2.35 * beat : 0);
    },
    resume(position, duration) {
      if (image) play(Math.max(0, position), duration);
    },
    freeze() {
      clock.cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
