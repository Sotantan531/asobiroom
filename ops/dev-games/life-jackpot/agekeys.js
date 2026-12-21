// The replay timeline uses the same recorded notes as the print. Keep the
// native range for assistive technologies and for keyboard operation.
import { colors, labels } from './catalog.js';
import { iconElement } from './paint.js';
import { glide } from './glide.js';

export function ageKey(ratio, count, previous = -1) {
  const at = ratio * count;
  if (previous >= 0 && Math.abs(at - previous - 0.5) < 0.59) return previous;
  return Math.max(0, Math.min(count - 1, Math.floor(at)));
}

export function ageKeys({ clock, audio, range, available, hold, render, reduced }) {
  const keys = document.getElementById('ageKeys');
  const stage = document.getElementById('memoryStage');
  let scenes = [],
    shown = -1,
    stroke = null,
    wait = 0,
    voice = null;
  const notes = glide(clock, (i) => {
    if (!available()) return;
    voice?.pluck(i, false);
    if (!reduced) {
      const key = keys.children[i];
      key.animate?.(
        [{ boxShadow: 'inset 0 -7px 12px -3px var(--tone)' }, { boxShadow: 'inset 0 0 0 0 transparent' }],
        { duration: 260, easing: 'ease-out' },
      );
    }
  });
  function select(i) {
    const scene = scenes[i];
    if (!scene) return;
    keys.querySelector('[data-lit]')?.removeAttribute('data-lit');
    keys.children[i].dataset.lit = '';
    range.value = String(i);
    const detail = scene.job ? scene.value : labels[scene.who] + ' ＋' + scene.gains[scene.who];
    range.setAttribute('aria-valuetext', scene.stamp + ' ' + scene.title + '、' + detail);
    const preview = !!stroke && i !== shown;
    stage.toggleAttribute('data-scrubbing', preview);
    stage.textContent = preview
      ? scene.job
        ? '♪ 就職'
        : '♪ ' + scene.stamp + '　' + detail
      : scene.stamp + '　' + scene.title;
  }
  function locate(i) {
    shown = i;
    select(i);
  }
  function free() {
    const old = stroke;
    stroke = null;
    clock.clearTimeout(wait);
    wait = 0;
    if (old && range.hasPointerCapture(old.id)) range.releasePointerCapture(old.id);
  }
  function cancel() {
    notes.clear();
    voice = null;
    if (!stroke) return;
    free();
    select(shown);
  }
  function load(list) {
    cancel();
    scenes = list;
    shown = -1;
    range.max = Math.max(0, scenes.length - 1);
    range.disabled = scenes.length < 2;
    keys.replaceChildren(
      ...scenes.map((scene) => {
        const pad = document.createElement('i');
        pad.style.setProperty('--tone', scene.job ? '#ffdb76' : colors[scene.who]);
        if (scene.job) pad.append(iconElement('crown'));
        else pad.textContent = scene.stamp.replace('歳', '');
        if (scene.exam || scene.type === 'hot' || scene.type === 'freeze') pad.dataset.special = '';
        return pad;
      }),
    );
  }
  // A tap commits immediately. As the finger travels only the playhead,
  // age label and notes move. Repaint a whole scene once the finger rests.
  function commit(i) {
    wait = 0;
    if (available() && scenes[i]) render(i);
  }
  function point(e) {
    if (!stroke || e.pointerId !== stroke.id) return;
    if (!available()) return cancel();
    const i = ageKey((e.clientX - stroke.bounds.left) / stroke.bounds.width, scenes.length, notes.key);
    if (i === notes.key) return;
    notes.move(i);
    select(i);
    clock.clearTimeout(wait);
    wait = clock.setTimeout(() => commit(i), 158);
  }
  range.addEventListener('pointerdown', (e) => {
    if (!available() || range.disabled || stroke || !e.isPrimary || e.button) return;
    const bounds = range.getBoundingClientRect();
    if (!bounds.width) return;
    e.preventDefault();
    if (e.pointerType !== 'touch') range.focus({ preventScroll: true });
    cancel();
    hold();
    voice = audio.instrument();
    stroke = { id: e.pointerId, bounds };
    range.setPointerCapture(e.pointerId);
    point(e);
  });
  range.addEventListener('pointermove', point);
  range.addEventListener('pointerup', (e) => {
    if (e.pointerId !== stroke?.id) return;
    point(e);
    if (!stroke) return;
    const pending = wait;
    free();
    if (pending) commit(notes.key);
  });
  for (const event of ['lostpointercapture', 'pointercancel'])
    range.addEventListener(event, (e) => {
      if (e.pointerId === stroke?.id) cancel();
    });
  function jump(i) {
    if (!available() || !scenes[i]) return;
    cancel();
    voice = audio.instrument();
    notes.move(i);
    render(i);
  }
  range.addEventListener('input', () => {
    if (stroke) range.value = notes.key;
    else if (!available()) range.value = shown;
    else if (range.valueAsNumber !== shown) jump(range.valueAsNumber);
  });
  document.addEventListener('asobi:pause', cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', () => {
    if (stroke) cancel();
  });
  return { load, locate, jump, cancel };
}
