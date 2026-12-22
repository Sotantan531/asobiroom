/* Shared game time and Web Audio buses. Only the game code opts in. Network
 * retries, accessibility, menu interaction and persisted dates use wall time. */
(() => {
  'use strict';
  if (globalThis.AsobiRoom) return;
  const script = document.currentScript;
  const game = script?.dataset.game;
  const root = script?.src ? new URL('.', script.src) : null;
  // Only mandatory game files opt in. A missing sound, remote ranking,
  // optional renderer or advertisement must never stop a playable game.
  let missing = false;
  function showRecovery() {
    const guide = document.querySelector('link[rel=help]');
    if (!document.body || document.getElementById('asobi-recovery')) return;
    const panel = document.createElement('dialog');
    panel.id = 'asobi-recovery';
    panel.setAttribute('aria-labelledby', 'asobi-recovery-title');
    panel.setAttribute('aria-describedby', 'asobi-recovery-help');
    panel.innerHTML = [
      '<h2 id="asobi-recovery-title">ゲームを読み込めませんでした</h2>',
      '<p id="asobi-recovery-help">必要なファイルがそろいませんでした。通信を確認して、もう一度読み込んでください。</p>',
      '<button type="button" autofocus>再読み込み</button>',
      '<a class="lesson"></a><a href="/about.html#trouble">起動できないときの対処法</a>',
      '<a class="back">ホームへ戻る</a>',
    ].join('');
    const lesson = panel.querySelector('.lesson');
    if (guide) {
      lesson.href = guide.href;
      lesson.textContent = guide.title || '遊び方を読む';
    } else lesson.remove();
    panel.querySelector('.back').href = script.dataset.home || '/';
    panel.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(panel);
    if (panel.showModal) panel.showModal();
    else panel.setAttribute('open', '');
  }
  function loadFailed() {
    if (missing) return;
    missing = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showRecovery, { once: true });
    else showRecovery();
  }
  function checkEntry(event) {
    if (event.target?.matches?.('script[data-asobi-required]')) loadFailed();
  }
  if (script?.hasAttribute?.('data-check-entry')) {
    addEventListener('error', checkEntry, true);
    addEventListener('load', () => removeEventListener('error', checkEntry, true), { once: true });
  }
  const jobs = new Map();
  let seq = 0,
    stopped = null,
    elapsed = 0;
  const now = () => (stopped ?? performance.now()) - elapsed;
  const stamp = (t) => (t > 0 && t < 1e12 ? t - elapsed : now());

  function arm(job) {
    if (stopped !== null) return;
    if (job.frame) {
      job.handle = requestAnimationFrame((t) => {
        if (!jobs.delete(job.id)) return;
        job.fn(stamp(t));
      });
    } else {
      job.handle = setTimeout(
        () => {
          if (!jobs.has(job.id)) return;
          if (job.repeat) {
            // Advance to the next beat, but never replay a backlog on a slow device.
            job.due = Math.max(job.due + job.repeat, now());
            arm(job);
          } else jobs.delete(job.id);
          job.fn(...job.args);
        },
        Math.max(0, job.due - now()),
      );
    }
  }
  function schedule(fn, delay, args, repeat, frame) {
    const start = now();
    const job = { id: ++seq, fn, args, frame, repeat, start, due: start + (+delay || 0) };
    jobs.set(job.id, job);
    arm(job);
    return job.id;
  }
  function disarm(job) {
    if (job.frame) cancelAnimationFrame(job.handle);
    else clearTimeout(job.handle);
    job.handle = undefined;
  }
  function cancel(id) {
    const job = jobs.get(id);
    if (!job) return;
    if (job.handle !== undefined) disarm(job);
    jobs.delete(id);
  }
  const clock = {
    performance: { now },
    stamp,
    get paused() {
      return stopped !== null;
    },
    requestAnimationFrame: (fn) => schedule(fn, 0, [], 0, true),
    cancelAnimationFrame: cancel,
    setTimeout: (fn, ms, ...args) => schedule(fn, ms, args, 0, false),
    setInterval: (fn, ms, ...args) => schedule(fn, ms, args, Math.max(1, +ms || 0), false),
    clearTimeout: cancel,
    clearInterval: cancel,
  };

  const volumeKey = 'asobiroom.mix.v1';
  const defaults = { master: 100, music: 100, effects: 100, muted: false };
  const mix = { ...defaults };
  function readMix() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(volumeKey));
    } catch {
      return;
    }
    for (const [name, initial] of Object.entries(defaults)) {
      const v = saved?.[name];
      mix[name] =
        typeof initial === 'boolean' ? v === true : Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : initial;
    }
  }
  readMix();
  const contexts = new Map();
  const level = (role) => (role === 'master' && mix.muted ? 0 : mix[role] / 100);
  const savePower = (ctx) => {
    if (ctx.state !== 'running') return;
    const row = contexts.get(ctx);
    row.held = true;
    ctx.suspend().catch(() => {});
  };
  function output(ctx, role = 'master', target) {
    if (!contexts.has(ctx)) {
      contexts.set(ctx, { routes: new Map(), held: false });
      ctx.addEventListener?.('statechange', () => {
        if (ctx.state === 'closed') contexts.delete(ctx);
        else if (ctx.state === 'running' && stopped !== null) savePower(ctx);
      });
      if (stopped !== null) savePower(ctx);
    }
    const routes = contexts.get(ctx).routes;
    // A game may put its own compressor, ambience or reverb after a channel.
    const dest = target || (role === 'master' ? ctx.destination : output(ctx));
    if (!routes.has(dest)) routes.set(dest, new Map());
    const inputs = routes.get(dest);
    if (!inputs.has(role)) {
      const bus = ctx.createGain();
      bus.gain.value = level(role);
      bus.connect(dest);
      inputs.set(role, bus);
    }
    return inputs.get(role);
  }
  function applyMix() {
    for (const [ctx, row] of contexts) {
      if (ctx.state === 'closed') {
        contexts.delete(ctx);
        continue;
      }
      for (const routes of row.routes.values()) {
        for (const [role, bus] of routes) {
          bus.gain.cancelScheduledValues(ctx.currentTime);
          if (ctx.state === 'running') bus.gain.setTargetAtTime(level(role), ctx.currentTime, 0.009);
          else bus.gain.setValueAtTime(level(role), ctx.currentTime);
        }
      }
    }
    document.dispatchEvent(new Event('asobi:mix'));
  }
  function setVolume(name, value) {
    if (name === 'muted') mix.muted = !!value;
    else if (['master', 'music', 'effects'].includes(name) && Number.isFinite(value)) {
      mix[name] = Math.max(0, Math.min(100, Math.round(value)));
      if (name === 'master' && mix.master > 0) mix.muted = false;
    } else return;
    try {
      localStorage.setItem(volumeKey, JSON.stringify(mix));
    } catch {}
    applyMix();
  }
  addEventListener('storage', (e) => {
    if (e.key === volumeKey) {
      readMix();
      applyMix();
    }
  });

  const bridge = {};
  let heldAnimations = [];
  const isLive = () => !!bridge.online?.();
  function pause() {
    if (clock.paused) return true;
    if (isLive()) return false;
    stopped = performance.now();
    for (const job of jobs.values()) disarm(job);
    for (const ctx of contexts.keys()) savePower(ctx);
    heldAnimations = (document.getAnimations?.() || []).filter(
      (a) => a.playState === 'running' && a.effect?.target?.getRootNode() === document,
    );
    for (const a of heldAnimations) a.pause();
    document.dispatchEvent(new Event('asobi:pause'));
    return true;
  }
  function resume() {
    if (stopped === null) return;
    elapsed += performance.now() - stopped;
    stopped = null;
    for (const job of jobs.values()) arm(job);
    for (const [ctx, row] of contexts) {
      if (!row.held) continue;
      row.held = false;
      if (ctx.state !== 'closed') ctx.resume().catch(() => {});
    }
    for (const a of heldAnimations) {
      if (a.playState === 'paused' && a.effect?.target?.isConnected) a.play();
    }
    heldAnimations = [];
    document.dispatchEvent(new Event('asobi:resume'));
  }
  globalThis.AsobiRoom = {
    game,
    root,
    clock,
    output,
    pause,
    resume,
    isLive,
    setVolume,
    get levels() {
      return { ...mix };
    },
    loadFailed,
    connect(hooks) {
      Object.assign(bridge, hooks);
    },
    get notice() {
      return bridge.notice?.() || '';
    },
    get active() {
      return bridge.active?.() ?? true;
    },
    get home() {
      return script.dataset.home || '/';
    },
    get themeKey() {
      return script.dataset.themeKey;
    },
    get favoriteKey() {
      return script.dataset.favoriteKey;
    },
    get experimental() {
      return script.dataset.experimental !== undefined;
    },
  };
})();
