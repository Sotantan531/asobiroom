import { sampleCache } from './cache.js';
import { stage } from './stage.js';
import { acoustics, rooms } from './acoustics.js';
import { actors } from './actors.js';
import { cues } from './events.js';

const audibleModes = new Set(['menu','intro','play','caught','escape']);
const activity = new Set(['step','stoneFoot','freeze','dash','recharged']);

export function soundscape({ signal, prefs, blocked, organ, map }) {
  const clock = globalThis.AsobiRoom?.clock ?? globalThis;
  const acousticsAt = acoustics(map);
  let cache = prefs.sound && (globalThis.AudioContext || globalThis.webkitAudioContext) ? sampleCache(signal) : null;
  let ctx, field, steps, fx, failed = false;
  let phase = 'boot', state = null, environment = '', hush = false;
  let beds = [], chime = null, parked = false, interrupted = false;
  const audible = () => prefs.sound && prefs.volume > 0;
  const active = () => !signal.aborted && !parked && !interrupted && !document.hidden && !clock.paused && audibleModes.has(phase);
  const level = () => audible() ? .91 * prefs.volume / 100 : 0;

  function run() {
    if (!ctx || ctx.state === 'closed') return;
    if (active() && audible()) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } else if (ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }
  function volume() {
    if (!ctx) return;
    field.volume(level());
    run();
  }
  function weather(name, quiet = false) {
    if (environment === name && quiet === hush) return;
    environment = name;
    hush = quiet;
    field.room(name);
    if (!beds.length) {
      for (const side of ['L','R']) {
        for (const kind of ['wind','rain']) {
          const sound = field.play(kind+side,0,{loop:true,pan:side === 'L' ? -.81 : .81,roomSend:false});
          beds.push({kind,sound});
        }
      }
    }
    for (const {kind,sound} of beds) sound.adjust(quiet ? 0 : rooms[name][kind],quiet ? .076 : .36);
  }
  function clear() {
    if (chime !== null) clock.clearTimeout(chime);
    chime = null;
    beds = [];
    environment = '';
    hush = false;
    steps.reset();
    fx.reset();
    field.silence();
  }
  function titleBell() {
    if (phase !== 'menu' || signal.aborted) return;
    if (audible() && active()) fx.toll(null,.051,.74);
    chime = clock.setTimeout(titleBell, 32500 + Math.random() * 19000);
  }
  function enter(from) {
    if (!ctx) return;
    run();
    const p = state?.player;
    if (phase === 'paused') return;
    if (phase === 'play') {
      if (from !== 'paused' && from !== 'intro') clear();
      field.listen(p,true);
      weather(acousticsAt(p));
      return;
    }
    if (phase === 'escape') {
      steps.reset();
      field.listen(p,true);
      return;
    }
    clear();
    field.listen(p,true);
    if (phase === 'menu') {
      weather('nave');
      chime = clock.setTimeout(titleBell, 2200);
    } else if (phase === 'intro') {
      weather('nave');
    } else if (phase === 'caught') {
      field.room(acousticsAt(p));
      field.play('crush',.25,{point:state?.killer,height:1.45,rate:.87});
      field.play('settle',.069,{rate:.83,delay:.13});
    }
  }
  function scene(name,s) {
    const previous = phase;
    phase = name;
    state = s;
    enter(previous);
  }
  function unlock() {
    if (signal.aborted || !audible()) return;
    if (ctx) { run(); return; }
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try {
      ctx = new Context({latencyHint:'interactive'});
      // Suspend and resume are asynchronous. A quick retry or an immediate
      // pause can change the required state before the request has settled.
      ctx.addEventListener('statechange', () => {
        if (ctx?.state === 'running' || ctx?.state === 'suspended') run();
      }, {signal});
      cache ??= sampleCache(signal);
      cache.attach(ctx);
      field = stage(ctx,cache,blocked);
      field.volume(level());
      steps = actors(ctx,field.play);
      fx = cues(field.play,organ,map);
      failed = false;
      enter(null);
    } catch (error) {
      ctx?.close().catch(() => {});
      ctx = null;
      failed = true;
      console.warn('Web Audio を開始できませんでした',error);
    }
  }
  function event(kind,data,s) {
    if (!ctx || !audible() || !active()) return;
    if (kind === 'quiet') {
      weather(environment || 'nave',true);
    } else if (kind === 'exitDoor') {
      clear();
      // The closing edge gets a single dry transient. No room tail, bell,
      // rain, footsteps or clock-driven event can leak into the silence.
      const edge = field.play('slam',.171,{rate:.64,duration:.144,roomSend:false});
      const time = ctx.currentTime;
      edge.gain.gain.setValueAtTime(.171,time+.052);
      edge.gain.gain.linearRampToValueAtTime(0,time+.125);
    } else if (kind === 'stone') {
      if (phase === 'intro') weather('nave');
      fx.event(kind,data,s);
    } else if (activity.has(kind)) steps.event(kind,data,s);
    else fx.event(kind,data,s);
  }
  function update(s) {
    state = s;
    if (!ctx || !audible() || !active() || !s?.player) return;
    if (phase === 'play') {
      weather(acousticsAt(s.player));
      steps.update(s);
      fx.update(s);
    }
    if (phase === 'play' || phase === 'intro') field.listen(s.player);
  }

  // Safari and desktop browsers require a gesture before their first
  // audible sample. No attempt to start audio behind autoplay restrictions.
  const gesture = e => {
    if (!e.repeat && active() && (!ctx || ctx.state !== 'running')) unlock();
  };
  window.addEventListener('pointerdown', gesture, {capture:true, signal});
  window.addEventListener('keydown', gesture, {capture:true, signal});
  document.addEventListener('visibilitychange', run, {signal});
  document.addEventListener('asobi:resume', run, {signal});
  window.addEventListener('pageshow', () => { parked = false; run(); }, {signal});
  window.addEventListener('pagehide', () => { parked = true; run(); }, {signal});
  signal.addEventListener('abort', () => {
    if (!ctx) return;
    clear();
    ctx.close().catch(() => {});
    state = ctx = field = steps = fx = null;
  }, {once:true});
  return {
    unlock, volume, update, event, scene,
    interrupt(value) { interrupted = value; run(); },
    get unheard() {
      return failed || (phase === 'play' && ctx?.state !== 'running');
    },
    get available() { return Boolean(globalThis.AudioContext || globalThis.webkitAudioContext); },
  };
}
