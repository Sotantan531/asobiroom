// Local gain sits between the shared effects/music buses and the shared master.
let audioContext,
  master,
  effectsBus,
  musicLoop = null,
  quiet = false;
const voices = new Set();
try {
  quiet = localStorage.getItem('flightline-muted') === '1';
} catch {}
function setLevel() {
  $('sound').textContent = quiet || !kit.volume ? '音 OFF' : '音 ON';
  $('sound').setAttribute('aria-pressed', String(!quiet && !!kit.volume));
  if (!master) return;
  master.gain.setTargetAtTime(quiet ? 0 : kit.volume, audioContext.currentTime, 0.009);
  if (quiet || !kit.volume) stopAudio();
}
function unlockSound() {
  if (!kit.volume || quiet) return;
  try {
    if (!audioContext) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      const ac = (audioContext = new Context());
      master = ac.createGain();
      master.gain.value = kit.volume;
      master.connect(globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination);
      // Catch overlapping hit and award peaks before the shared volume controls.
      effectsBus = ac.createDynamicsCompressor();
      effectsBus.threshold.value = -5;
      effectsBus.knee.value = 4;
      effectsBus.ratio.value = 12;
      effectsBus.attack.value = 0.002;
      effectsBus.release.value = 0.12;
      effectsBus.connect(globalThis.AsobiRoom?.output(ac, 'effects', master) ?? master);
    }
    loadImpacts();
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  } catch {}
}
function stopAudio() {
  for (const v of voices) {
    try {
      v.stop();
    } catch {}
  }
  voices.clear();
  musicLoop = null;
}
// Non-musical one-shots made for FLIGHTLINE with Sound. Each region
// includes a short silent guard for MP3 decoder padding.
let fxBuffer;
const fxURL = document.currentScript && new URL('audio/arena.mp3?v=1', document.currentScript.src);
const fxRegions = {
  hit: [0, 0.304],
  miss: [0.314, 0.209],
  throw: [0.533, 0.269],
  ring: [0.812, 0.404],
  power: [1.226, 0.963],
  spark: [2.199, 1.077],
  bull: [3.286, 1.017],
  center: [4.313, 1.39],
  crowd: [5.713, 2.041],
};
// Prefetch without opening a Web Audio context. Decode on the first gesture.
function getImpacts() {
  return fetch(fxURL)
    .then((response) => response.ok ? response.arrayBuffer() : null)
    .catch(() => null);
}
let fxBytes = fxURL && !quiet && kit.volume ? getImpacts() : null;
let fxLoading;
function loadImpacts() {
  if (fxLoading || fxBuffer) return;
  fxLoading = (fxBytes ?? getImpacts())
    .then((bytes) => bytes && audioContext.decodeAudioData(bytes))
    .then((data) => { fxBuffer = data; })
    .catch(() => { /* Leave play responsive when audio is unavailable. */ })
    .finally(() => { fxLoading = fxBytes = null; });
}
function playEffect(key, level, speed = 1, delay = 0) {
  if (!canHear() || !fxBuffer) return;
  const [start, length] = fxRegions[key];
  const src = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  src.buffer = fxBuffer;
  src.playbackRate.value = speed;
  gain.gain.value = level;
  src.connect(gain);
  gain.connect(effectsBus);
  voices.add(src);
  src.onended = () => {
    voices.delete(src);
    src.disconnect();
    gain.disconnect();
  };
  src.start(audioContext.currentTime + delay, start, length);
}
function canHear() {
  return master && !quiet && kit.volume && !document.hidden && voices.size < 48;
}
function launchSound(cpu) {
  if (!paused()) startMusic();
  playEffect('throw', cpu ? 0.14 : 0.21, cpu ? 0.93 : 1);
}
function impactSound(h, bust, win) {
  if (!h.n) playEffect('miss', 0.58, 0.74);
  else playEffect('hit', h.n === 25 ? 0.46 : 0.63, h.m === 3 ? 1.06 : 1);
  if (bust) {
    playEffect('ring', 0.5, 0.63, 0.04);
    playEffect('power', 0.35, 0.78, 0.14);
  } else if (h.n === 25) {
    // Let the point bite before the bass and electrical discharge arrive.
    const inner = h.m === 2;
    playEffect('power', inner ? 0.52 : 0.4, inner ? 0.94 : 1.18, 0.032);
    playEffect(inner ? 'center' : 'bull', inner ? 0.77 : 0.71, 1, 0.056);
    if (inner) playEffect('spark', 0.26, 1.04, 0.191);
  } else if (win) {
    playEffect('power', 0.5, 1, 0.035);
    playEffect('spark', 0.52, 0.88, 0.075);
  } else if (h.m === 3) {
    playEffect('power', 0.36, 1.48, 0.038);
    playEffect('bull', 0.42, 1.55, 0.065);
  } else if (h.m === 2) {
    playEffect('ring', 0.56, 1.25, 0.018);
    playEffect('power', 0.25, 1.62, 0.041);
  }
}
// [sample, gain, playback rate, delay in seconds]. Keep the initial
// impact clear, then accent the reveal and let the crowd outlast it.
const awardLayers = {
  'HAT TRICK': [
    ['crowd', 0.61, 1.08, 0.19],
    ['spark', 0.36, 0.88, 0.39],
  ],
  'TON 80': [
    ['power', 0.6, 0.8, 0.28],
    ['center', 0.47, 1.28, 0.31],
    ['crowd', 0.67, 1.03, 0.34],
  ],
  'THREE IN THE BLACK': [
    ['crowd', 0.6, 0.98, 0.21],
    ['power', 0.55, 0.73, 0.53],
    ['bull', 0.38, 0.83, 0.57],
  ],
  'WHITE HORSE': [
    ['throw', 0.33, 0.56, 0.18],
    ['spark', 0.43, 0.76, 0.36],
    ['crowd', 0.52, 1.14, 0.43],
  ],
  'HIGH TON': [
    ['crowd', 0.4, 1.18, 0.23],
    ['ring', 0.42, 0.9, 0.27],
  ],
  'THREE IN A BED': [
    ['ring', 0.48, 1.14, 0.23],
    ['spark', 0.35, 1.18, 0.41],
  ],
  'LOW TON': [['bull', 0.35, 1.17, 0.32]],
  'NICE ONE': [['throw', 0.19, 0.64, 0.28]],
};
function awardSound(name) {
  for (const layer of awardLayers[name] ?? []) playEffect(...layer);
}
function arcadeCue(kind) {
  if (kind === 'finish') playEffect('crowd', 0.39, 1.05);
  else if (kind === 'draw') playEffect('ring', 0.28, 0.85);
  else if (kind === 'start') playEffect('ring', 0.33, 1.15);
  else playEffect('throw', 0.14, 0.71);
}

// Optional four-bar backing track. Render once, then loop sample-accurately
// without a JS metronome. Keep it low behind the impact effects.
let backing;
function makeBacking() {
  const rate = 22050,
    beat = 60 / 108;
  const b = audioContext.createBuffer(1, Math.round(rate * beat * 16), rate);
  const a = b.getChannelData(0),
    tau = 2 * Math.PI;
  for (let i = 0; i < 32; i++) {
    const f = [98, 73.416, 82.407, 65.406][i >> 3];
    const start = Math.round(i * beat * 0.5 * rate);
    for (let n = 0; n < rate * 0.48; n++) {
      const t = n / rate,
        attack = Math.min(1, t * 152),
        k = (n + start) % a.length;
      let v = Math.random() * 0.025 * Math.exp(-55 * t);
      if (i % 4 === 0) v += 0.19 * Math.sin(tau * (49 * t + 0.91 * (1 - Math.exp(-75 * t)))) * Math.exp(-13 * t);
      if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6)
        v += 0.15 * Math.sin(f * tau * t * (i % 8 === 3 ? 2 : 1)) * Math.exp(-9 * t);
      if (i % 4 === 2) {
        v += 0.039 * (Math.random() * 2 - 1) * Math.exp(-33 * t);
        for (const ratio of [2, 3, 4.5]) v += 0.019 * Math.sin(tau * t * f * ratio) * Math.exp(-15 * t);
      }
      a[k] += v * attack;
    }
  }
  return b;
}
function startMusic() {
  if (!kit.music || !canHear() || musicLoop || paused() || over) return;
  backing ??= makeBacking();
  const loop = audioContext.createBufferSource(),
    gain = audioContext.createGain();
  loop.loop = true;
  loop.buffer = backing;
  gain.gain.value = 0.49;
  loop.connect(gain);
  gain.connect(globalThis.AsobiRoom?.output(audioContext, 'music', master) ?? master);
  voices.add(loop);
  loop.onended = () => {
    voices.delete(loop);
    loop.disconnect();
    gain.disconnect();
  };
  loop.start();
  musicLoop = loop;
}
function toggleMute(persist = true) {
  quiet = kit.volume ? !quiet : false;
  if (!kit.volume) {
    kit.volume = 0.5;
    if (persist) storeKit();
  }
  try {
    if (persist) localStorage.setItem('flightline-muted', quiet ? '1' : '0');
  } catch {}
  setLevel();
  unlockSound();
  if (!quiet) {
    playEffect('ring', 0.25, 1.17);
    if (countedDartsMatch) startMusic();
  }
}
