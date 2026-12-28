import {broadcast} from './diamond/broadcast.js?v=stadium1228a';
const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Bat, ball, organ and stands. All short voices share one audio clock;
// only the active game schedules music. A pause cancels queued notes too.
export function ballparkAudio(options) {
  let bank,context,
    main,
    organ,
    air,
    keys,
    timer,
    step = 0,
    next = 0,
    running = false;
  const sounding = new Set();
  const tune = (n) => 440 * 2 ** ((n - 69) / 12);
  function unlock() {
    if (options.muted || options.volume === 0) return;
    try {
      if (!context) {
        const ctx = (context = new (window.AudioContext || window.webkitAudioContext)());
        main = ctx.createGain();
        organ = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 10;
        limiter.ratio.value = 5;
        main.connect(limiter).connect((globalThis.AsobiRoom?.output(ctx, 'master') ?? ctx.destination));
        organ.connect(globalThis.AsobiRoom?.output(ctx, 'music', main) ?? main);
        bank=broadcast(ctx,organ,globalThis.AsobiRoom?.output(ctx,'effects',main)??main,options,setup);
        keys = ctx.createPeriodicWave(
          new Float32Array(9),
          Float32Array.from([0, 0.85, 0.41, 0.23, 0.38, 0.12, 0.08, 0.03, 0.1]),
        );
        air = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.93), ctx.sampleRate);
        const data = air.getChannelData(0);
        let low = 0;
        for (let i = 0; i < data.length; i++) {
          const sample = Math.random() * 2 - 1;
          low = 0.91 * low + 0.09 * sample;
          data[i] = low * 0.7 + sample * 0.3;
        }
        main.gain.value = options.volume;
      }
      if (context.state !== 'running') context.resume()?.catch(() => {});
      setup();
    } catch {
      /* The game remains playable without Web Audio. */
    }
  }
  function stop(bus) {
    for (const node of sounding)
      if (!bus || node.music) {
        try {
          node.stop();
        } catch {}
        sounding.delete(node);
      }
  }
  function setup() {
    if (!main) return;
    main.gain.setTargetAtTime(options.muted ? 0 : options.volume, context.currentTime, 0.012);
    organ.gain.setTargetAtTime(options.music ? 0.85 : 0, context.currentTime, 0.025);
    if (options.muted || !options.volume) stop();
    if (!options.music) stop('music');
    bank.gate(running);
    if (bank.fallback && running && options.music && options.volume && !options.muted) {
      if (!timer) {
        next = context.currentTime + 0.035;
        timer = playClock.setInterval(schedule, 64);
        schedule();
      }
    } else if (timer) {
      playClock.clearInterval(timer);
      timer = null;
      stop('music');
    }
  }
  function gate(on) {
    running = on;
    if (!on) stop();
    setup();
  }
  function start(node, out, time, duration, level, attack, pan, music) {
    const env = context.createGain(),
      gain = env.gain;
    gain.setValueAtTime(0.00001, time);
    gain.linearRampToValueAtTime(level, time + attack);
    gain.exponentialRampToValueAtTime(0.00001, time + duration);
    const target = music ? organ : (globalThis.AsobiRoom?.output(context, 'effects', main) ?? main);
    out.connect(env);
    if (pan && context.createStereoPanner) {
      const p = context.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      env.connect(p).connect(target);
    } else env.connect(target);
    node.music = music;
    sounding.add(node);
    node.onended = () => {
      sounding.delete(node);
      node.disconnect();
      env.disconnect();
    };
    node.start(time);
    node.stop(time + duration + 0.02);
  }
  function tone(at, hz, end, duration, level, type = 'sine', pan = 0, music = false) {
    if (sounding.size > 49) return;
    const source = context.createOscillator();
    if (type === 'keys') source.setPeriodicWave(keys);
    else source.type = type;
    source.frequency.setValueAtTime(hz, at);
    source.frequency.exponentialRampToValueAtTime(end, at + duration * 0.8);
    start(source, source, at, duration, level, type === 'keys' ? 0.012 : 0.002, pan, music);
  }
  function noise(at, hz, duration, level, q = 0.7, attack = 0.002, pan = 0, end = hz, music = false) {
    if (sounding.size > 49) return;
    const node = context.createBufferSource(),
      eq = context.createBiquadFilter();
    node.buffer = air;
    eq.type = 'bandpass';
    eq.frequency.setValueAtTime(hz, at);
    eq.frequency.exponentialRampToValueAtTime(end, at + duration);
    eq.Q.value = q;
    node.connect(eq);
    start(node, eq, at, duration, level, attack, pan, music);
  }
  const roots = [38, 45, 40, 43],
    melody = [66, 69, 74, 0, 73, 0, 69, 64, 67, 71, 0, 66, 67, 69, 71, 62];
  function schedule() {
    const now = context.currentTime;
    if (next < now - 0.2) next = now + 0.016;
    while (next < now + 0.2) {
      const slot = step % 8,
        bar = Math.floor(step / 8) % 4,
        bass = roots[bar] + (slot === 4 ? 7 : 0);
      if (slot % 4 === 0) tone(next, tune(bass), tune(bass), 0.44, 0.08, 'keys', -0.23, true);
      if (slot % 4 === 2) {
        const note = melody[Math.floor(step / 2) % melody.length];
        if (note) tone(next, tune(note), tune(note), 0.37, 0.043, 'keys', 0.26, true);
      }
      if (slot % 2) noise(next, 5600, 0.075, 0.063, 1, 0.003, slot % 4 === 1 ? 0.4 : -0.4, 4400, true);
      if (slot === 2 || slot === 6) noise(next, 870, 0.17, 0.075, 0.55, 0.003, -0.12, 590, true);
      next += 60 / 112 / 2;
      step = (step + 1) % 32;
    }
  }
  function play(name, power = 1, pan = 0) {
    if (!main || options.muted || !options.volume || document.hidden) return;
    const at = context.currentTime;
    const riff = (notes, delay = 0.084, vol = 0.12) => {
      notes.forEach((n, i) => {
        const start = at + delay * i;
        const pitch = tune(n);
        tone(start, pitch, pitch, 0.46, vol, 'keys', i % 2 ? 0.23 : -0.23);
        if (i === notes.length - 1)
          for (const offset of [4, 7, 12]) {
            const f = tune(n + offset);
            tone(start, f, f, 0.79, vol * 0.45, 'keys');
          }
      });
    };
    const played=bank.cue(name,power,pan);
    if(played&&name==='hit'){
      tone(at,159,61,.139,.21*power,'triangle',pan);
      noise(at+.019,1200,.14,.092*power,.62,.002,-pan,450);
      return;
    }
    if(played&&name!=='hr')return;
    switch (name) {
      case 'relay':
        noise(at,790,.155,.66,.55,.002,pan,270);return;
      case 'throw':
        noise(at,620,.125,.33,.79,.024,pan,2370);return;
      case 'strikeout':
        noise(at,510,.74,.26,.66,.07,pan,1400);return;
      case 'hit':
        noise(at, 3450, 0.081, power * 1.4, 0.7, 0.001, pan);
        noise(at + 0.005, 770, 0.22, 0.46, 0.9, 0.003, pan, 365);
        tone(at, 203, 69, 0.21, 0.47 * power, 'triangle', pan);
        tone(at, 880, 502, 0.11, 0.23 * power, 'sine', pan);
        if (power >= 1) {
          tone(at + 0.013, 1925, 1780, 0.36, 0.12);
          tone(at + 0.018, 2765, 2562, 0.27, 0.064);
          noise(at + 0.082, 2650, 0.095, 0.22, 0.76, 0.004, -pan);
        }
        return;
      case 'swing':
        noise(at, 330, 0.158, 0.65, 0.74, 0.044, pan, 2370);
        return;
      case 'pitch':
        noise(at, 1150, 0.094, 0.23, 0.88, 0.006, 0.03, 460);
        return;
      case 'mitt':
        noise(at, 510, 0.16, 0.77, 0.64);
        tone(at, 175, 62, 0.13, 0.28, 'triangle');
        return;
      case 'stands': {
        const p=Math.max(.17,Math.min(.82,power));
        noise(at,1100,.15,.43*p,.72,.002,pan,340);
        noise(at+.024,2350,.049,.28*p,.78,.001,pan);
        for(let j=0;j<4;j++)noise(at+.055+.039*j,568+360*j,.91,.27*p,.55,.04,pan+(j-1.5)*.16,739);
        return;
      }
      case 'wall':
        noise(at, 430, 0.26, 0.76 * power, 0.7, 0.004, pan);
        tone(at, 146, 48, 0.33, 0.33 * power, 'triangle', pan);
        return;
      case 'miss':
        tone(at, 286, 103, 0.18, 0.13, 'triangle');
        return;
      case 'hitScore':
        riff([62, 66, 69 + Math.min(5, power - 1)], 0.072, 0.095);
        return;
      case 'rise':
        tone(at, 130, 286, 0.35, 0.102);
        noise(at, 225, 0.27, 0.33, 0.7, 0.088, pan, 1290);
        return;
      case 'hr':
        if(played){
          tone(at,104,39,.36,.26,'triangle');
          noise(at+.08,1920,.31,.26,.7,.04,pan,510);
          return;
        }
        for (const s of [-1, 1]) {
          noise(at, 931 + s * 203, 1.86, 0.64, 0.41, 0.19, s * 0.81, 1400);
          noise(at + 0.26, 710, 1.64, 0.47, 0.79, 0.24, s * 0.41, 440);
        }
        tone(at, 119, 43, 0.45, 0.37, 'triangle');
        riff([62, 69, 74, 78, 81], 0.104, 0.154);
        return;
      case 'large':
        riff([74, 78, 81, 85, 86], 0.075, 0.113);
        return;
      case 'replay':
        noise(at, 191, 0.32, 0.41, 0.72, 0.062, 0.6, 2214);
        return;
      case 'finish':
        riff(power ? [57, 62, 66, 69, 73, 74] : [62, 66, 73, 69], 0.12, 0.121);
        return;
      case 'start':
        riff([62, 66, 69], 0.074, 0.099);
        return;
      case 'bonus':
        riff([74, 81], 0.067, 0.079);
        return;
      default:
        tone(at, 640, 514, 0.072, 0.079 * power);
    }
  }
  return {
    unlock,
    play,
    setup,
    gate,
    phase(next){bank?.phase(next)},
    reset() {
      bank?.reset();
      gate(false);
      step = 0;
    },
    dispose() {
      gate(false);
      bank?.dispose();
      context?.close()?.catch(() => {});
    },
  };
}
