import { createDesk } from './desk.js';
import { soundList, effect, storySound } from './effects.js';
import { score, musicList } from './score.js';

export { soundList, musicList };

const clamp = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const localVoice = () =>
  globalThis.speechSynthesis?.getVoices().find((v) => v.localService && /^ja(?:[-_]|$)/i.test(v.lang));

// One context and one transport per cabinet. The 145 ms scheduling window
// lives on the audio clock. Paused or backgrounded tabs never replay a queue.
export function createAudio(room) {
  const clock = room?.clock ?? globalThis;
  const prefs = { bgm: 0.73, se: 0.8, voice: 0.68, mute: false };
  const recent = new Map();
  const phrases = new Map();
  let ac,
    desk,
    current = '',
    sheet = null,
    nextTime = 0,
    tick = 0,
    timer;
  let paused = false,
    broken = false,
    disposed = false,
    wheelMask = 0,
    reading = null;
  const held = () => paused || clock.paused || document.hidden || disposed;
  function audible(bus) {
    const global = room?.levels;
    return !!(
      ac &&
      !held() &&
      !prefs.mute &&
      prefs[bus] &&
      !global?.muted &&
      global?.master !== 0 &&
      global?.[bus === 'bgm' ? 'music' : 'effects'] !== 0
    );
  }
  function disarm() {
    if (timer !== undefined) clock.clearInterval(timer);
    timer = undefined;
  }
  function pump() {
    if (!sheet || !audible('bgm')) return;
    const now = ac.currentTime;
    if (nextTime < now - 0.04) {
      // Discard missed ticks instead of piling them up after a long frame.
      const missed = Math.ceil((now - nextTime) / sheet.step);
      tick += missed;
      nextTime += missed * sheet.step;
    }
    while (nextTime <= now + 0.145) {
      sheet.play(tick++, desk.music.output(Math.max(now, nextTime)));
      nextTime += sheet.step;
    }
  }
  function sync() {
    if (!sheet || !audible('bgm')) {
      disarm();
      return;
    }
    if (timer === undefined) timer = clock.setInterval(pump, 42);
    pump();
  }
  function music(id) {
    const selected = Object.hasOwn(musicList, id) ? id : '';
    if (current === selected) return;
    desk?.music.stop();
    // Return to the next bar of a stage theme after a short bonus or spin.
    // A new run and a manual audition both start on the downbeat.
    if (!selected || selected === 'title') phrases.clear();
    else if (['child', 'youth', 'adult', 'draw'].includes(current))
      phrases.set(current, Math.ceil(tick / sheet.width) * sheet.width);
    current = selected;
    sheet = selected ? score(current) : null;
    tick = phrases.get(current) ?? 0;
    nextTime = (ac?.currentTime || 0) + 0.009;
    sync();
  }
  function reels(mask = 0) {
    wheelMask = mask & 7;
    desk?.fx.reels(audible('se') ? wheelMask : 0);
  }
  function se(id) {
    if (!Object.hasOwn(soundList, id) || !audible('se')) return;
    const now = ac.currentTime;
    // A tap, its compatibility click and a key repeat share one transient.
    if (now - (recent.get(id) ?? -1) < (id === 'count' ? 0.026 : 0.048)) return;
    recent.set(id, now);
    if (id === 'spin') return desk.fx.reels(7, true);
    effect(id, desk.fx.output(now + 0.002));
  }
  function scene(row) {
    if (row) se(storySound(row));
  }
  function stopVoice() {
    if (reading) {
      reading = null;
      globalThis.speechSynthesis?.cancel();
    }
  }
  // Optional device accessibility readout. Never send the script to a remote
  // speech service, and never queue another line behind a previous scene.
  function voice(text) {
    stopVoice();
    if (!text || !audible('voice')) return;
    try {
      const v = localVoice();
      if (!v) return;
      const line = new SpeechSynthesisUtterance(text);
      line.voice = v;
      line.lang = 'ja-JP';
      line.rate = 1.08;
      const levels = room?.levels;
      line.volume = prefs.voice * ((levels?.master ?? 100) / 100) * ((levels?.effects ?? 100) / 100);
      reading = line;
      line.onend = line.onerror = () => {
        if (reading === line) reading = null;
      };
      speechSynthesis.speak(line);
    } catch {
      reading = null;
    }
  }
  function mix() {
    if (!desk) return;
    desk.music.volume(prefs.mute ? 0 : prefs.bgm);
    desk.fx.volume(prefs.mute ? 0 : prefs.se);
    if (!audible('voice')) stopVoice();
    if (!held()) {
      if (!audible('se')) desk.fx.stop();
      else if (wheelMask) reels(wheelMask);
      if (!audible('bgm')) desk.music.stop();
    }
    sync();
  }
  function set(values = {}) {
    for (const k of ['bgm', 'se', 'voice']) {
      if (Number.isFinite(values[k])) prefs[k] = clamp(values[k]);
    }
    if (values.mute !== undefined) prefs.mute = !!values.mute;
    mix();
  }
  function silence() {
    music('');
    desk?.fx.stop();
    wheelMask = 0;
    stopVoice();
    recent.clear();
  }
  function stateChange() {
    if (ac?.state === 'running' && !held()) sync();
    else disarm();
  }
  function visibility() {
    if (held()) {
      disarm();
      stopVoice();
      if (ac?.state === 'running') ac.suspend().catch(() => {});
    } else if (ac && ac.state !== 'closed') {
      if (ac.state !== 'running') ac.resume().catch(() => {});
      mix();
    }
  }
  function pause() {
    paused = true;
    visibility();
  }
  function resume() {
    paused = false;
    visibility();
  }
  function unlock() {
    if (broken || disposed || held()) return;
    try {
      if (!ac) {
        ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: 'interactive' });
        desk = createDesk(ac, room);
        nextTime = ac.currentTime + 0.008;
        ac.addEventListener('statechange', stateChange);
        mix();
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
      sync();
    } catch {
      broken = true;
      disarm();
      ac?.close?.().catch(() => {});
      ac = desk = null;
    }
  }
  const handlers = {
    'asobi:mix': mix,
    'asobi:pause': visibility,
    'asobi:resume': visibility,
    visibilitychange: visibility,
  };
  for (const [name, fn] of Object.entries(handlers)) document.addEventListener(name, fn);
  function close() {
    if (disposed) return;
    disposed = true;
    silence();
    disarm();
    for (const [name, fn] of Object.entries(handlers)) document.removeEventListener(name, fn);
    ac?.removeEventListener('statechange', stateChange);
    ac?.close?.().catch(() => {});
    ac = desk = null;
  }
  return { unlock, music, se, set, voice, pause, resume, silence, reels, scene, close };
}
