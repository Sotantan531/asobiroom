import { TIME_STEP as dt } from './layout.js';
import { engine, maxSteps } from './engine.js';
// The canvas consumes complete fixed steps, about two ticks behind the clock.
// A slow device slows down uniformly instead of skipping contacts or prizes.
export function transport({ clock, ready, onEvent, onError }) {
  let worker = null,
    local = null,
    token = 0,
    closed = false,
    busy = false,
    step = 0,
    scheduled = 0,
    running = false,
    elapsed = 0,
    last = 0,
    current = null,
    read = 0;
  const pending = [],
    inputs = [],
    pool = [];
  const now = () => clock.performance.now();
  function release(frame) {
    if (frame) pool.push(frame.body.buffer);
  }
  function receive({ token: reply, frames, unavailable }) {
    if (closed || reply !== token) return;
    if (unavailable) {
      if (!current) fallback();
      else onError();
      return;
    }
    busy = false;
    if (!current) {
      current = frames[0];
      ready(current);
    } else {
      for (const f of frames) pending.push(f);
      step += frames.length;
    }
  }
  function send(n, reset = false) {
    busy = true;
    const msg = { steps: n, reset, inputs: inputs.splice(0), buffers: pool.splice(0), token };
    if (worker) worker.postMessage(msg, msg.buffers);
    else if (local) {
      try {
        receive({ token, frames: local(msg) });
      } catch (e) {
        onError(e);
      }
    }
  }
  async function fallback() {
    worker?.terminate();
    worker = null;
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js');
      if (closed) return;
      local = engine(mod);
      reset();
    } catch (e) {
      onError(e);
    }
  }
  function reset() {
    token++;
    running = false;
    release(current);
    current = null;
    for (const f of pending) release(f);
    inputs.length = pending.length = 0;
    read = elapsed = step = scheduled = 0;
    send(0, true);
  }
  function init() {
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => receive(data);
      worker.onerror = (e) => {
        e.preventDefault();
        if (!current) fallback();
        else onError(e);
      };
      reset();
    } catch {
      fallback();
    }
  }
  function start() {
    if (!current || running) return;
    running = true;
    last = now();
  }
  function stop() {
    running = false;
    for (const i of [0, 1]) input('hold', i, false);
  }
  function input(command, i, value) {
    if (closed || !current) return;
    const t = running ? elapsed + Math.max(0, (now() - last) * 0.001) : elapsed;
    const at = Math.min((step + maxSteps) * dt, t);
    const tail = inputs.at(-1);
    if (
      tail &&
      command === 'angle' &&
      tail.i === i &&
      tail.command === 'angle' &&
      Math.floor(tail.at / dt) === Math.floor(at / dt)
    ) {
      tail.value = value;
    } else inputs.push({ command, i, value, at });
  }
  function advance() {
    const wall = now();
    if (running) {
      elapsed = Math.min(elapsed + Math.max(0, (wall - last) * 0.001), (step + maxSteps) * dt);
      if (!busy) {
        const required = Math.floor(elapsed / dt + 1e-7) - step;
        if (required > 0) send(Math.min(local ? 3 : maxSteps, required));
      }
      scheduled = Math.max(0, elapsed - dt * 2);
      while (pending.length && scheduled + 1e-7 >= read * dt) {
        release(current);
        current = pending.shift();
        read++;
        for (const e of current.events) onEvent(e, current);
      }
    }
    last = wall;
    const alpha = read === 0 ? 1 : Math.min(1, Math.max(0, scheduled / dt - (read - 1)));
    return { frame: current, alpha, time: Math.min(read * dt, scheduled) };
  }
  function dispose() {
    closed = true;
    running = false;
    worker?.terminate();
    local = worker = current = null;
    pending.length = pool.length = inputs.length = 0;
  }
  return { init, start, stop, reset, input, advance, dispose };
}
