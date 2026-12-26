// Render the actual graph offline, including the limiter, stereo buses and
// voice release paths. No microphone, playback device or external samples.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { cues, soundtrack } from './life-jackpot/foley.js';
import { frames } from './life-jackpot/picture.js';
import { stepSeconds } from './life-jackpot/song.js';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
assert.deepEqual(
  cues.map((r) => r.length),
  frames.map((r) => r.length),
);
assert.equal(new Set(cues.flat()).size, 60);
let maxVoices = 0;
const signatures = new Set();
for (const [i, row] of cues.entries())
  for (const [j, id] of row.entries()) {
    const calls = [];
    soundtrack(i, j, {
      note: (...args) => calls.push(['note', ...args]),
      noise: (...args) => calls.push(['noise', ...args]),
    });
    signatures.add(JSON.stringify(calls));
    maxVoices = Math.max(calls.length, maxVoices);
    assert(calls.length >= 2 && calls.length <= 24, id);
    for (const [kind, q, f, d, g, side = 0] of calls) {
      assert(q >= 0.86 && q <= 2.38 && Number.isFinite(q), id);
      assert(f >= 80 && f <= 9000 && g > 0 && g < 0.17 && d > 0.02 && d < 0.8, id);
      assert([-1, 0, 1].includes(side));
      if (kind === 'noise') assert(d <= 0.35);
    }
    if (id === 'coin') assert.equal(Math.min(...calls.map((e) => e[1])), 1.84);
    if (id === 'ball') assert.deepEqual([...new Set(calls.map((e) => e[1]))], [1, 2]);
  }
assert.equal(signatures.size, 60);
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const p = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await p.goto(url + life);
  await p.locator('#start').waitFor();
  const result = await p.evaluate(
    async ({ rows, stepSeconds }) => {
      const { score } = await import('./music.js');
      const source = window.AudioContext;
      const sampleRate = 48000;
      const levels = { effects: 100, music: 0, muted: false };
      const room = { levels, output: (ac, name, dest) => dest || ac.destination };
      const clock = { paused: false };
      const stats = [];
      try {
        for (const [index, row] of rows.entries()) {
          for (const [tier, id] of row.entries()) {
            const ac = new OfflineAudioContext(2, 2.4 * sampleRate, sampleRate);
            // Keep the real scene controls. Only the final audio sink is offline.
            window.AudioContext = class {
              constructor() {
                return ac;
              }
            };
            const audio = score(room, clock);
            audio.unlock();
            audio.scene('result', index);
            audio.memory(index, tier);
            const buffer = await ac.startRendering();
            const a = buffer.getChannelData(0),
              b = buffer.getChannelData(1);
            let sum = 0,
              peak = 0,
              pan = 0,
              start = -1,
              end = 0,
              last = 0;
            for (let j = 0; j < a.length; j++) {
              const level = Math.max(Math.abs(a[j]), Math.abs(b[j]));
              if (level > 1e-5) {
                if (start === -1) start = j;
                end = j;
              }
              if (j > a.length - 12000) last = Math.max(last, level);
              peak = Math.max(peak, level);
              pan = Math.max(pan, Math.abs(a[j] - b[j]));
              sum += (a[j] * a[j] + b[j] * b[j]) * 0.5;
            }
            const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
            const onset = start / sampleRate;
            stats.push({
              id,
              onset,
              duration: end / sampleRate - onset,
              rms: db(Math.sqrt(sum / a.length)),
              peak: db(peak),
              pan,
              last,
            });
          }
        }
        const quiet = [];
        for (const mode of ['skip', 'pause', 'muted', 'effects', 'album', 'release', 'toggle']) {
          const ac = new OfflineAudioContext(2, 2.4 * sampleRate, sampleRate);
          window.AudioContext = class {
            constructor() {
              return ac;
            }
          };
          levels.effects = mode === 'effects' ? 0 : 100;
          levels.muted = mode === 'muted';
          clock.paused = false;
          const audio = score(room, clock);
          audio.unlock();
          audio.scene('result', 3);
          clock.paused = mode === 'pause';
          audio.memory(3, 2);
          if (mode === 'skip') audio.scene('ready', 4);
          if (mode === 'album') audio.scene('ending', 12, false, []);
          if (mode === 'toggle') audio.toggle();
          if (mode === 'release') audio.endStory();
          const b = await ac.startRendering();
          quiet.push([
            mode,
            b.getChannelData(0).some((x) => Math.abs(x) > 1e-7) ||
              b.getChannelData(1).some((x) => Math.abs(x) > 1e-7),
          ]);
        }
        // End a note midway through its exponential decay. Stopping must
        // not revive it at attack level. Also cancel an attack still inside
        // the lookahead, before any sample is rendered.
        const cuts = [];
        levels.effects = 100;
        levels.muted = false;
        for (const when of [0, 0.32]) {
          const ac = new OfflineAudioContext(1, sampleRate, sampleRate);
          window.AudioContext = class {
            constructor() {
              return ac;
            }
          };
          const audio = score(room, clock);
          audio.unlock();
          audio.scene('result', 0);
          audio.tone(440, 0.64, 0.12, when ? 0 : 0.012);
          if (!when) audio.silence();
          const atCut = when && ac.suspend(when);
          const rendered = ac.startRendering();
          if (when) {
            await atCut;
            audio.silence();
            await ac.resume();
          }
          const arr = (await rendered).getChannelData(0);
          const peak = (a, b) =>
            arr.subarray(a * sampleRate, b * sampleRate).reduce((m, s) => Math.max(m, Math.abs(s)), 0);
          cuts.push({ before: peak(0.3, 0.32), after: peak(when, 0.42), tail: peak(0.42, 0.92) });
        }
        return { stats, quiet, cuts };
      } finally {
        window.AudioContext = source;
      }
    },
    { rows: cues, stepSeconds },
  );
  const { stats, quiet, cuts } = result;
  assert.equal(cuts[0].after, 0, JSON.stringify(cuts));
  assert(cuts[1].before > 0 && cuts[1].after <= cuts[1].before * 1.01, JSON.stringify(cuts));
  for (const { tail } of cuts) assert(tail < 1e-7);
  console.log('PASS two stops, 48 kHz', JSON.stringify(cuts));
  if (process.env.AUDIO_DETAIL)
    for (const r of stats)
      console.log(r.id, r.peak.toFixed(2), r.rms.toFixed(2), r.onset.toFixed(3), r.duration.toFixed(2));
  for (const r of stats) {
    assert(r.onset > 0.45 && r.onset < 1.35 && r.duration > 0.047 && r.duration < 1.52, JSON.stringify(r));
    assert(r.rms > -58 && r.rms < -17 && r.peak > -32 && r.peak < -3 && r.last < 1e-5, JSON.stringify(r));
    if (r.id === 'ball' || r.id === 'coin') {
      const beat = r.id === 'coin' ? 1.84 : 1;
      assert(Math.abs(r.onset - beat * stepSeconds * 4) < 0.02, JSON.stringify(r));
    }
  }
  assert(stats.filter((r) => r.pan > 0.001).length >= 54);
  assert.deepEqual(
    quiet.filter(([, active]) => active),
    [],
  );
  assert.deepEqual(errors, []);
  const bounds = (k) =>
    [Math.min(...stats.map((r) => r[k])), Math.max(...stats.map((r) => r[k]))]
      .map((x) => x.toFixed(1))
      .join(' to ');
  console.log(
    'PASS',
    stats.length,
    'unique stereo renders, 48 kHz, peak',
    bounds('peak'),
    'dBFS, RMS',
    bounds('rms'),
    'dBFS, maximum',
    maxVoices,
    'voices,',
    quiet.length,
    'silence cases',
  );
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
