// Local foley samples share the existing Web Audio room and volume controls.
// Loading or decoding a sample never gates a shot.
import { bowFor, kgFor } from './bows.js?v=kyudo20261227';
import { sequence, clamp } from './engine.js?v=kyudo20261227';

// One audio graph, one wind loop and a shared, bounded echo per room.
// Dynamics are driven by the same phase transitions as the draw and camera.
export function soundscape(cfg) {
  const random = sequence(144);
  let room,
    feedback,
    echo,
    wind,
    compressor,
    away = false,
    venue,
    volume = 0;
  let lastAtmosphere = '',
    nextPhrase = 0,
    noteIndex = 0;
  const melody = [0, 3, 7, 12, 10, 7, 3, 5, 0, 7, 12, 15, 10, 7, 5, 3];

  let ctx,
    master,
    noiseBuffer,
    windGain,
    enabled = true;
  try {
    enabled = localStorage.getItem('asobiroom-kyudo-audio-v1') !== '0';
  } catch {}
  const samples = new Map();
  let outdoors, leaves;
  async function preload(context, key) {
    try {
      const response = await fetch(new URL('./audio/' + key + '.mp3', import.meta.url));
      if (!response.ok || context !== ctx) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (context !== ctx) return;
      samples.set(key, buffer);
      if(key==='grove') {
        leaves = ctx.createBufferSource();
        leaves.buffer = buffer;
        leaves.loop = true;
        outdoors = ctx.createGain();
        outdoors.gain.value = 0;
        leaves.connect(outdoors).connect(channel('effects'));
        leaves.start();
        volume = -1;
      }
    } catch {
      // Offline and reduced-codec browsers can use the original effects.
    }
  }
  function sample(key, gain, rate=1) {
    if (!master || !enabled || away || !samples.has(key)) return false;
    const source=ctx.createBufferSource(), level=ctx.createGain();
    source.buffer=samples.get(key);
    source.playbackRate.value=rate;
    level.gain.value=gain;
    source.connect(level);
    const send=connectTail(level,venue==='arena'?.23:.13);
    source.onended=()=>{source.disconnect();level.disconnect();send.disconnect()};
    source.start();
    return true;
  }
  function init() {
    if (!enabled) return;

    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (!master) {
        master = ctx.createGain();
        master.gain.value = enabled ? 0.38 : 0;
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        master.connect(compressor).connect((globalThis.AsobiRoom?.output(ctx, 'master') ?? ctx.destination));
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
        wind = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        wind.buffer = noiseBuffer;
        wind.loop = true;
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        windGain = ctx.createGain();
        windGain.gain.value = 0;
        wind.connect(filter).connect(windGain).connect(channel('music'));
        wind.start();
        room = ctx.createDelay(0.4);
        echo = ctx.createBiquadFilter();
        echo.type = 'lowpass';
        echo.frequency.value = 2600;
        feedback = ctx.createGain();
        room.connect(echo).connect(master);
        echo.connect(feedback).connect(room);
        setRoom();
        for(const key of ['release','paper','soil','tabi','gear','grove'])preload(ctx,key);
      }
      ctx.resume().catch(() => {});
    } catch {}
  }

  function setRoom() {
    if (!room) return;
    volume = -1;
    venue = cfg.mode;
    room.delayTime.setTargetAtTime(venue === 'arena' ? 0.105 : 0.068, ctx.currentTime, 0.02);
    feedback.gain.value = venue === 'arena' ? 0.26 : 0.2;
  }
  function channel(role, target = master) {
    return globalThis.AsobiRoom?.output(ctx, role, target) ?? target;
  }
  function connectTail(node, amount = 0.22, role = 'effects') {
    node.connect(channel(role));
    const send = ctx.createGain();
    send.gain.value = amount;
    node.connect(send);
    send.connect(channel(role, room));
    return send;
  }
  function mix() {
    if (!master) return;
    const on = enabled && !away,
      t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(on ? 0.38 : 0, t, 0.014);
  }
  function pluck(f, v = 0.08, delay = 0, d = 1.6, role = 'effects') {
    note(f, d, v, 'sine', delay, true, role);
    note(f * 2.006, d * 0.53, v * 0.45, 'triangle', delay + 0.002, true, role);
    note(f * 3.018, d * 0.28, v * 0.26, 'sine', delay + 0.001, false, role);
  }
  function note(f, d, v = 0.06, type = 'sine', delay = 0, tail = false, role = 'effects') {
    if (!master || !enabled || away) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.97, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    const output = tail ? connectTail(g, 0.22, role) : null;
    if (!tail) g.connect(channel(role));
    o.start(t);
    o.stop(t + d + 0.03);
    o.onended = () => {
      o.disconnect();
      output?.disconnect();
      g.disconnect();
    };
  }
  function noise(d = 0.12, v = 0.1, freq = 900, delay = 0) {
    if (!master || !enabled || away) return;
    const b = ctx.createBufferSource(),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      t = ctx.currentTime + delay;
    b.buffer = noiseBuffer;
    f.type = 'lowpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    b.connect(f).connect(g).connect(channel('effects'));
    b.start(t, random() * 0.5);
    b.stop(t + d + 0.02);
    b.onended = () => {
      b.disconnect();
      g.disconnect();
      f.disconnect();
    };
  }
  function release(c, strength = 1, perfect = false) {
    if (!master || !enabled || away) return;
    const model = bowFor(c);
    const pitch = Math.pow(model.tone/176, .34)*Math.pow(kgFor(c)/13,.14);
    if (sample('release', .85*strength*model.recoil,pitch)) return;
    const t = ctx.currentTime,
      level = 0.3 * clamp(strength, 0.2, 1.15),
      bright = (c.bow === 'bamboo' ? 1.16 : c.bow === 'carbon' ? 1.07 : 1) * (perfect ? 1.1 : 1);
    pluck(Math.sqrt(kgFor(c) / 13) * model.tone, level * 0.27, 0.003, 0.56);
    if (perfect) {
      pluck(659.255, 0.044, 0.042, 0.74);
      noise(0.33, 0.113, 2950, 0.04);
    }
    const burst = ctx.createBufferSource(),
      hi = ctx.createBiquadFilter(),
      lo = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    burst.buffer = noiseBuffer;
    hi.type = 'highpass';
    hi.frequency.value = 2500;
    lo.type = 'lowpass';
    lo.frequency.value = 5000;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level * 1.4, t + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    burst.connect(hi).connect(lo).connect(gain);
    const burstSend = connectTail(gain, 0.15);
    burst.start(t, random() * 0.5);
    burst.stop(t + 0.038);
    burst.onended = () => {
      burstSend.disconnect();
      burst.disconnect();
      hi.disconnect();
      lo.disconnect();
      gain.disconnect();
    };
    const snap = ctx.createOscillator(),
      sg = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(3100 * bright, t);
    snap.frequency.exponentialRampToValueAtTime(690, t + 0.032);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(level * 0.6, t + 0.0015);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    snap.connect(sg);
    const snapSend = connectTail(sg, 0.12);
    snap.start(t);
    snap.stop(t + 0.045);
    snap.onended = () => {
      snapSend.disconnect();
      snap.disconnect();
      sg.disconnect();
    };
    [720, 1080, 1500].forEach((f, i) =>
      note(Math.min(1800, f * bright), 0.32 + i * 0.05, (level * 0.37) / (i + 1), 'sine', 0.008, true),
    );
  }
  return {
    init,
    release,
    applause() {
      for (let i = 0; i < 22; i++)
        noise(
          0.045 + random() * 0.045,
          0.026 + random() * 0.018,
          900 + random() * 2100,
          0.04 + i * 0.055 + random() * 0.025,
        );
    },

    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem('asobiroom-kyudo-audio-v1', enabled ? '1' : '0');
      } catch {}
      if (enabled) init();
      mix();
      return enabled;
    },
    pause(value) {
      away = value;
      mix();
    },
    close() {
      if (!ctx) return;
      leaves?.stop();
      leaves?.disconnect();
      outdoors?.disconnect();
      leaves=outdoors=null;
      samples.clear();
      wind?.stop();
      wind?.disconnect();
      room?.disconnect();
      feedback?.disconnect();
      echo?.disconnect();
      master?.disconnect();
      compressor?.disconnect();
      ctx.close().catch(() => {});
      ctx = master = wind = room = windGain = feedback = echo = compressor = noiseBuffer = null;
    },
    ambience(amount, phase, kai) {
      if (!windGain || !enabled || away) return;
      if (venue !== cfg.mode) setRoom();
      const air = phase === 'kai' ? 0.23 : phase === 'flight' ? 0.08 : 1;
      const level = air * Math.min(0.035, 0.008 + Math.abs(amount) * 0.008);
      if (Math.abs(volume - level) > 0.0006) {
        volume = level;
        const outside=outdoors && venue!=='arena';
        outdoors?.gain.setTargetAtTime(outside ? .38*air : 0,ctx.currentTime,.3);
        windGain.gain.setTargetAtTime(outside ? level*.35 : level, ctx.currentTime, 0.23);
      }
      if (phase !== lastAtmosphere) {
        lastAtmosphere = phase;
        if (phase === 'breathe') sample('gear', .24);
        if (phase === 'hiki') noise(0.64, 0.051, 730);
        if (phase === 'kai') pluck(329.63, 0.041, 0.006, 0.72);
        if (phase === 'menu') nextPhrase = ctx.currentTime + 0.18;
      }
      if (!['menu', 'breathe', 'review'].includes(phase) || nextPhrase > ctx.currentTime) return;
      const base = venue === 'school' ? 196 : venue === 'shrine' ? 146.83 : 164.81;
      pluck(base * 2 ** (melody[noteIndex % melody.length] / 12), 0.038);
      if (noteIndex % 4 === 0) pluck(base * 0.5, 0.043, 0.045, 2);
      nextPhrase = ctx.currentTime + [1.35, 0.77, 1.15, 2.8][noteIndex++ % 4];
    },
    full() {
      pluck(493.88, 0.036);
      pluck(739.99, 0.023, 0.106);
    },
    board() {
      noise(0.075, 0.07, 450);
      note(127, 0.072, 0.049, 'triangle', 0.019);
    },
    select() {
      pluck(440, 0.051, 0, 0.13);
    },
    paper(clean, streak) {
      noise(0.034, 0.144, 5200);
      const f = 329.627 * 2 ** ([0, 3, 5, 7, 10, 12][Math.min(streak, 5)] / 12);
      for (const [i, k] of [1, 1.5, 2].entries()) pluck(f * k, 0.066 / (1 + i), i * 0.042, 0.86 + i * 0.23, 'music');
      if (clean) {
        pluck(1318.5, 0.056, 0.14, 1.6, 'music');
        pluck(1975.53, 0.023, 0.22, 1.9, 'music');
      }
    },
    celebrate() {
      [659, 880, 1047, 1318].forEach((f, i) => note(f, 0.65, 0.07, 'sine', i * 0.075, true, 'music'));
    },
    heartbeat() {
      note(72, 0.1, 0.05);
      note(59, 0.12, 0.035, 'sine', 0.16);
    },
    hit(c, hit, scale = 1) {
      if (sample(hit?'paper':'soil', (hit?.84:.57)*scale, c.arrow==='bamboo'?.95:1)) return;
      if (hit) {
        noise(c.arrow === 'bamboo' ? 0.2 : 0.13, 0.2 * scale, c.arrow === 'bamboo' ? 520 : 1250);
        note(c.arrow === 'bamboo' ? 120 : 210, 0.22, 0.1 * scale, 'triangle');
        if (cfg.mode !== 'school')
          for (let i = 0; i < 7; i++) noise(0.1, 0.035 * scale, 1300 + random() * 1200, 0.15 + i * 0.08);
      } else {
        noise(0.1, 0.07 * scale, 460);
      }
    },
    step() {
      if(!sample('tabi', .4)) noise(0.08, 0.04, 260);
    },
    focus() {
      note(900, 0.12, 0.035);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => note(f, 0.4, 0.05, 'sine', i * 0.12, true, 'music'));
    },
  };
}
