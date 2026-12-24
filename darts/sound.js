// Local gain sits between the shared effects/music buses and the shared master.
let audioContext,
  master,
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
      master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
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
const fxURL = document.currentScript && new URL('audio/impact.mp3?v=soft1', document.currentScript.src);
const fxRegions = {
  hit: [0, 0.177],
  miss: [0.187, 0.205],
  throw: [0.402, 0.265],
  bull: [0.677, 0.254],
  center: [0.941, 0.732],
  bust: [1.683, 0.507],
  award: [2.2, 1.142],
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
  gain.connect(globalThis.AsobiRoom?.output(audioContext, 'effects', master) ?? master);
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
  if (h.n) playEffect('hit', 0.65, [1, 1, 1.05, 1.1][h.m]);
  else playEffect('miss', 0.51, 0.77);
  if (bust) playEffect('bust', 0.2, 1, 0.06);
  else if (h.n === 25) playEffect(h.m === 2 ? 'center' : 'bull', 0.52, 1, 0.04);
  else if (win) playEffect('center', 0.48, 1.15, 0.05);
}
function awardSound(name) {
  const speed = { 'HAT TRICK': 1, 'TON 80': 0.88, 'WHITE HORSE': 1.13 }[name];
  playEffect('award', name === 'NICE ONE' ? 0.23 : 0.53, speed ?? 1.2, 0.28);
}
function arcadeCue(kind) {
  if (kind === 'finish') playEffect('award', 0.36, 0.94);
  else if (kind === 'draw') playEffect('bull', 0.19, 0.8);
  else if (kind === 'start') playEffect('bull', 0.21, 1.2);
  else playEffect('throw', 0.12, 0.71);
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
function toggleMute() {
  quiet = kit.volume ? !quiet : false;
  if (!kit.volume) {
    kit.volume = 0.5;
    storeKit();
  }
  try {
    localStorage.setItem('flightline-muted', quiet ? '1' : '0');
  } catch {}
  setLevel();
  unlockSound();
  if (!quiet) {
    playEffect('bull', 0.18);
    if (countedDartsMatch) startMusic();
  }
}
