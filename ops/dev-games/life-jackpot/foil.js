// Transform only the printed face. The target never shifts underneath a finger.
import { marker } from './card.js';
import { colors } from './catalog.js';
import { maxIndex } from './story.js';
export function keepsake(element, clock, reduced) {
  const face = element.querySelector('.print');
  const indicator = element.querySelector('.noteLight');
  const sheen = element.querySelector('.sheen');
  const clamp = (n) => Math.max(-1, Math.min(1, n));
  let holding = null,
    bounds = null,
    ignore = false,
    lamp = null,
    sweep = null;
  function clear() {
    holding = null;
    bounds = null;
    delete face.dataset.touch;
    for (const prop of ['--rx', '--ry', '--u', '--v']) face.style.removeProperty(prop);
  }
  function cleanLights() {
    lamp?.cancel();
    sweep?.cancel();
    lamp = sweep = null;
  }
  function reset() {
    cleanLights();
    clear();
  }
  function light(index, log) {
    if (reduced || clock.paused || !element.offsetWidth || !log[index]) return;
    const ink = colors[maxIndex(log[index].v)];
    indicator.style.left = marker(index) + '%';
    indicator.style.color = ink;
    lamp?.cancel();
    lamp = indicator.animate?.(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.3)' },
        { opacity: 1, offset: 0.16, transform: 'translate(-50%,-50%) scale(1.2)' },
        { opacity: 0.77, offset: 0.44, transform: 'translate(-50%,-50%) scale(.82)' },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.7)' },
      ],
      { duration: 1080, easing: 'ease-out' },
    );
  }
  function reveal() {
    reset();
    if (reduced) return;
    sweep = sheen.animate?.(
      [
        { opacity: 0, transform: 'translateX(-104%) skewX(-20deg)' },
        { opacity: 0.6, offset: 0.43 },
        { opacity: 0.5, offset: 0.72 },
        { opacity: 0, transform: 'translateX(109%) skewX(-20deg)' },
      ],
      { duration: 1110, delay: 200, easing: 'cubic-bezier(.24,.44,.58,.91)' },
    );
  }
  if (!reduced) {
    function position(e) {
      if (clock.paused || !e.isPrimary) return;
      bounds ??= element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = clamp(((e.clientX - bounds.x) * 2) / bounds.width - 1),
        y = clamp(((e.clientY - bounds.y) * 2) / bounds.height - 1);
      face.dataset.touch = 'true';
      face.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
      face.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
      face.style.setProperty('--u', (50 + 47 * x).toFixed(2) + '%');
      face.style.setProperty('--v', (50 + 47 * y).toFixed(2) + '%');
    }
    element.addEventListener('pointerdown', (e) => {
      if (clock.paused || !e.isPrimary || e.button !== 0) return;
      ignore = false;
      holding = { id: e.pointerId, x: e.clientX, y: e.clientY };
      element.setPointerCapture(e.pointerId);
      position(e);
    });
    element.addEventListener('pointermove', (e) => {
      if (!e.isPrimary) return;
      if (holding) {
        if (e.pointerId !== holding.id) return;
        if (Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > 10) ignore = true;
      } else if (e.pointerType !== 'mouse') return;
      position(e);
    });
    for (const type of ['pointercancel', 'lostpointercapture', 'pointerup', 'pointerleave'])
      element.addEventListener(type, (e) => {
        if (e.isPrimary && !(holding && type === 'pointerleave')) clear();
      });
    element.addEventListener(
      'click',
      (e) => {
        if (ignore && e.detail > 0) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
        ignore = false;
        clear();
      },
      true,
    );
    document.addEventListener('asobi:pause', clear);
    window.addEventListener('resize', clear);
    window.addEventListener('scroll', clear, { passive: true });
  }
  return { light, reveal, reset };
}
