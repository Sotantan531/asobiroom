import { ids, symbols, createAtlas } from './atlas.js';
import { motion, pitchFor } from './transport.js';
import { glass } from './window.js';
import { raster, blur } from './raster.js';
import { gpu } from './gpu.js';
export { symbolImage, symbols } from './atlas.js';

export function createReels(container) {
  const shell = document.createElement('div');
  shell.style.cssText =
    'position:relative;width:100%;height:100%;overflow:hidden;pointer-events:none;isolation:isolate';
  shell.setAttribute('role', 'img');
  function add() {
    const layer = document.createElement('canvas');
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    shell.append(layer);
    return layer;
  }
  const paint = add(),
    surface = add(),
    lens = add();
  container.appendChild(shell);
  const source = motion(),
    atlas = createAtlas(),
    soft = blur(atlas);
  source.setSubtle(matchMedia('(prefers-reduced-motion:reduce)').matches);
  let backup,
    screen,
    accelerated,
    lost = false;
  let requested = 0,
    dead = false,
    paused = false,
    elapsed = 0,
    previous = performance.now();
  let color = '#46edff',
    preset = 0,
    qualityFactor = 1,
    width = 0,
    height = 0;
  let movingMs = 0,
    movingFrames = 0;
  function resize(force = false) {
    if (dead) return;
    const w = shell.clientWidth,
      h = shell.clientHeight;
    if (!w || !h) {
      width = height = 0;
      return;
    }
    if (!force && w === width && h === height) return;
    width = w;
    height = h;
    const density = [2.25, 1, 1.55, 2.1, 3][preset];
    const ratio = Math.min(devicePixelRatio || 1, density, Math.sqrt(1100000 / (w * h))) * (preset ? 1 : qualityFactor);
    const cw = Math.max(3, 3 * Math.round((w * ratio) / 3)),
      ch = Math.max(2, Math.round(h * ratio));
    lens.width = cw;
    lens.height = ch;
    screen.size(cw, ch, pitchFor(w, h));
    glass(lens, color);
    render();
  }
  function select() {
    screen = accelerated && !lost ? accelerated : (backup ??= raster(paint, atlas, soft, source));
    shell.dataset.renderer = screen === backup ? 'canvas' : 'three';
    paint.style.display = screen === backup ? 'block' : 'none';
    surface.style.display = screen === backup ? 'none' : 'block';
    resize(true);
  }
  function contextLost(e) {
    e.preventDefault();
    lost = true;
    select();
  }
  function contextRestored() {
    lost = false;
    select();
  }
  function now() {
    const t = performance.now();
    if (!paused) elapsed += Math.max(0, t - previous);
    previous = t;
    return elapsed;
  }
  function request() {
    if (!dead && width && height && !paused && !requested) requested = requestAnimationFrame(tick);
  }
  function render() {
    const active = source.frame(now());
    if (width && height) screen.paint();
    if (active) request();
    else {
      const hold = source.drums.some((d) => d.mode === 'hold');
      shell.setAttribute(
        'aria-label',
        hold ? 'リール一時停止中' : 'リール　' + source.drums.map((d) => symbols[ids[d.mark]]).join('・'),
      );
      movingMs = 0;
      movingFrames = 0;
    }
  }
  function tick() {
    requested = 0;
    if (paused || dead) return;
    const ms = performance.now() - previous;
    if (!preset && ms > 0 && ms < 110) {
      movingMs += ms;
      movingFrames++;
      if (movingMs > 1700 && movingFrames >= 20) {
        const avg = movingMs / movingFrames;
        const scale = Math.min(1, Math.max(0.72, qualityFactor + (avg > 26 ? -0.12 : avg < 18.5 ? 0.08 : 0)));
        movingMs = 0;
        movingFrames = 0;
        if (scale !== qualityFactor) {
          qualityFactor = scale;
          return resize(true);
        }
      }
    }
    render();
  }
  select();
  const observer = new ResizeObserver(() => resize());
  observer.observe(shell);
  if (window.WebGL2RenderingContext) {
    // Same-origin Three r181, shared by the other Asobiroom DEV games.
    // Boot directly on the raster surface while the dependency is in flight.
    import('../../../../billiards/vendor/three.module.min.js')
      .then((T) => {
        if (dead) return;
        const gl = surface.getContext('webgl2', {
          alpha: false,
          antialias: false,
          stencil: false,
          powerPreference: 'low-power',
        });
        if (!gl) return;
        accelerated = gpu(T, surface, gl, atlas, soft, source);
        surface.addEventListener('webglcontextlost', contextLost);
        surface.addEventListener('webglcontextrestored', contextRestored);
        select();
      })
      .catch(() => {
        accelerated?.destroy();
        accelerated = undefined;
        if (!dead) select();
      });
  }
  return {
    spin(i, direction = 1) {
      if (dead || !source.drums[i]) return;
      source.spin(i, direction, now());
      shell.setAttribute('aria-label', 'リール回転中');
      request();
    },
    stop(i, id, instant = false) {
      if (dead || !source.drums[i]) return;
      source.stop(i, id, instant, now());
      if (paused || instant) render();
      else request();
    },
    pause() {
      now();
      paused = true;
      cancelAnimationFrame(requested);
      requested = 0;
    },
    resume() {
      if (dead || !paused) return;
      previous = performance.now();
      paused = false;
      render();
    },
    light(value) {
      if (dead || value === color || !value) return;
      color = CSS.supports('color', value) ? value : '#46edff';
      if (width) glass(lens, color);
    },
    quality(id) {
      preset = [0, 1, 2, 3, 4].includes(Number(id)) ? Number(id) : 0;
      resize(true);
    },
    subtle(b) {
      source.setSubtle(Boolean(b));
    },
    destroy() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(requested);
      observer.disconnect();
      surface.removeEventListener('webglcontextlost', contextLost);
      surface.removeEventListener('webglcontextrestored', contextRestored);
      accelerated?.destroy();
      shell.remove();
      for (const c of [surface, paint, lens, atlas, soft]) c.width = 1;
    },
  };
}
