import { createArchive } from './archive.js';
import { controls } from './input.js';
import { menus } from './menus.js';
import { display } from './hud.js';
import { atlas } from './atlas.js';
import { soundscape } from '../audio/soundscape.js';

const clamp = n => Math.max(0, Math.min(1, n));

export function createExperience(callbacks) {
  const controller = new AbortController(), { signal } = controller;
  const book = createArchive(), { prefs } = book;
  const audio = soundscape({ signal, prefs, blocked:callbacks.blocked, map:callbacks.map, organ:callbacks.organ });
  const el = Object.fromEntries(['loading','menu','hud','opening','chapter','skip','end','curtain'].map(id => [id, document.getElementById(id)]));
  let current = 'boot', state = null;
  const playing = () => current === 'play' && !document.hidden && !globalThis.AsobiRoom?.clock?.paused;
  const bindings = controls({ ...callbacks, signal, state:() => state, playing });
  const hud = display(prefs,callbacks.blocked);
  const screens = menus({book, audio, signal, callbacks, phase:() => current});
  const charts = atlas({ ...callbacks, prefs, signal, phase:() => current });
  function progress(fraction) {
    const gauge = el.loading.querySelector('.gauge');
    const amount = clamp(fraction);
    gauge.setAttribute('aria-valuenow', Math.round(100 * amount));
    gauge.firstElementChild.style.transform = 'scaleX(' + amount + ')';
  }
  function cinematic(blackOpacity, titleOpacity = 0) {
    el.curtain.style.opacity = clamp(blackOpacity);
    el.chapter.style.opacity = clamp(titleOpacity);
  }
  function show(phase, s = null) {
    if (signal.aborted || (current === phase && state === s)) return;
    const previous = current;
    current = phase;
    state = s;
    document.body.dataset.phase = phase;
    bindings.unlock(phase === 'paused');
    screens.close();
    el.loading.hidden = phase !== 'boot';
    el.menu.hidden = phase !== 'menu';
    el.hud.hidden = phase !== 'play';
    el.opening.hidden = phase !== 'intro';
    el.skip.hidden = !book.seen;
    el.end.hidden = phase !== 'end';
    el.curtain.hidden = !['caught','intro','escape'].includes(phase);
    cinematic(phase === 'intro' ? 1 : 0);
    if (phase === 'menu' || phase === 'failed' || (phase === 'end' && s.outcome === 'escape')) charts.release();
    if (phase === 'end' && s.outcome === 'caught') charts.conclude(s);
    if (phase === 'menu') screens.title();
    if (phase === 'play') {
      if (previous !== 'paused') hud.reset(!book.seen);
      book.begin(s);
      hud.update(s);
      charts.update(s,true);
      if (previous === 'paused') bindings.restore();
    }
    if (phase === 'paused') screens.pause(s);
    // Preserve a completed escape even if the tab is closed mid-epilogue.
    if (phase === 'escape' && s?.outcome === 'escape') book.finish(s);
    if (phase === 'end') screens.finish(s);
    audio.scene(phase, s);
  }
  function event(kind, data, s = state) {
    if (signal.aborted) return;
    if (current === 'play') {
      if (kind === 'record') book.keep(data);
      if (kind === 'locked' || kind === 'unlock' || kind === 'lever') charts.note(kind, data);
      hud.event(kind, data, s);
    }
    audio.event(kind, data, s);
  }
  function update(s) {
    if (signal.aborted) return;
    state = s;
    if (current === 'play') {
      hud.update(s);
      charts.update(s);
    }
    audio.update(s);
  }
  return {
    input: bindings.input, trace: charts.trace, prefs, progress, cinematic, show, event, update,
    get seen() { return book.seen; },
    reset: bindings.reset, interrupt: audio.interrupt,
    fail(message) {
      show('failed');
      screens.fail(message);
    },
    dispose() {
      if (signal.aborted) return;
      controller.abort();
      hud.reset();
      screens.close();
      state = null;
    },
  };
}
