import { render, samples } from './foley.js';
import { rooms } from './acoustics.js';

// Build once while the title is visible. No decoder, sample downloads or
// frame-by-frame synthesis. A blocked module worker falls back to idle work.
export function sampleCache(signal) {
  const pcm = new Map(), ready = new Map(), jobs = new Set();
  let context = null;
  const impulses = Object.keys(rooms).map(name => 'ir-' + name);
  const pending = new Map();
  const compatible = (name, rate) => !context || !name.startsWith('ir-') || rate === context.sampleRate;

  function prepare(names, rate) {
    function idle() {
      if (signal.aborted) return;
      pending.delete(idle);
      const name = names.find(id => compatible(id,rate) && !pcm.has(id) && !ready.has(id));
      if (!name) return;
      pcm.set(name, render(name,rate));
      if (globalThis.requestIdleCallback) {
        const ticket = requestIdleCallback(idle);
        pending.set(idle, () => cancelIdleCallback(ticket));
      } else {
        const ticket = setTimeout(idle, 30);
        pending.set(idle, () => clearTimeout(ticket));
      }
    }
    try {
      const worker = new Worker(new URL('./prerender.js', import.meta.url), {type:'module'});
      jobs.add(worker);
      worker.onmessage = ({data}) => {
        if (compatible(data.name,data.rate) && !signal.aborted && !ready.has(data.name)) pcm.set(data.name, data);
        if (data.name === names.at(-1)) jobs.delete(worker);
      };
      worker.onerror = e => {
        e.preventDefault();
        jobs.delete(worker);
        worker.terminate();
        idle();
      };
      worker.postMessage({ names, rate });
    } catch { idle(); }
  }

  function attach(ctx) {
    context = ctx;
    if (ctx.sampleRate !== 48000) {
      for (const id of impulses) pcm.delete(id);
      prepare(impulses, ctx.sampleRate);
    }
  }
  function get(name) {
    if (ready.has(name)) return ready.get(name);
    const {rate, channels} = pcm.get(name) ?? render(name, context.sampleRate);
    const buffer = context.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((channel,i) => buffer.copyToChannel(channel,i));
    ready.set(name, buffer);
    pcm.delete(name);
    return buffer;
  }
  signal.addEventListener('abort', () => {
    for (const cancel of pending.values()) cancel();
    pending.clear();
    for (const worker of jobs) worker.terminate();
    jobs.clear();
    pcm.clear();
    ready.clear();
    context = null;
  }, {once:true});

  prepare([...samples.slice(0,5), impulses[0], ...samples.slice(5), ...impulses.slice(1)], 48000);
  return { attach, get };
}
