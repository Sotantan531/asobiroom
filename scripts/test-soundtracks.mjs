// Run with node scripts/test-soundtracks.mjs. No samples or network involved.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createSound } from '../new-year-jump/sound.js';
import { STAGES } from '../new-year-jump/rules.js';

function render(game, key) {
  const src = readFileSync(new URL('../' + game + '/bgm-synth-worker.js', import.meta.url), 'utf8');
  let data;
  const self = { postMessage: (msg) => { data = msg; } };
  runInNewContext(src, { self, Math, Float32Array });
  self.onmessage({ data: { key } });
  assert(!data.error, data.error);
  assert.equal(data.key, key);
  assert.equal(data.sr, 44100);
  assert.equal(data.channels.length, 2);
  for (const channel of data.channels) {
    assert.equal(channel.length, (key === 'urgent' ? 30 : 90) * data.sr);
    for (let s = 0; s < channel.length; s += data.sr) {
      let peak = 0;
      for (let k = s; k < s + data.sr; k++) peak = Math.max(peak, Math.abs(channel[k]));
      assert(peak > 0.01 && peak < 1, game + ' ' + key + ' peak at ' + s / data.sr);
    }
  }
  return data.channels;
}
render('choice-ten', 'normal');
const rush = render('choice-ten', 'urgent');
const dobon = render('dobon-quiz', 'urgent');
for (let i = 0; i < 2; i++) {
  assert(rush[i].some((v, j) => Math.abs(v - dobon[i][j]) > 0.01));
}
console.log('PASS 90s + 30s, stereo, finite levels, distinct quiz finales');

// Observe the real scheduling calls in a tiny clock stub. Every source must
// stop while the watch is still fully visible, including on a second visit.
const noop = () => {};
const outputs = new Map();
const param = { setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop,
  setValueCurveAtTime: noop, cancelScheduledValues: noop, setTargetAtTime: noop };
function node() {
  return {
    connect: dest => dest, disconnect: noop, setPeriodicWave: noop,
    gain: param, frequency: param, detune: param, Q: {},
    start(t) { outputs.set(this, { at: t }); },
    stop(t) { outputs.get(this).end = t; },
  };
}
const context = {
  state: 'running', currentTime: 10, sampleRate: 48000,
  createPeriodicWave: () => ({}), createGain: node, createOscillator: node,
  createBiquadFilter: node, createBufferSource: node,
  createBuffer: (_, count) => ({ getChannelData: () => new Float32Array(count) }),
};
globalThis.window = { AudioContext: function () { return context; } };
globalThis.document = { hidden: false };
const button = { setAttribute: noop };
const sound = createSound(button);
for (let stage = 0; stage < STAGES.length; stage++) {
  for (let i = 0; i < 2; i++) {
    sound.intro(stage);
    assert(outputs.size > 0 && outputs.size <= 64);
    for (const [source, { at, end }] of outputs) {
      assert(at >= context.currentTime && end > at && end < context.currentTime + 3, STAGES[stage]);
      source.onended();
    }
    outputs.clear();
  }
}
button.onclick();
sound.intro(1);
sound.launch();
sound.midnight(true);
assert.equal(outputs.size, 0);
console.log('PASS silent blind count in all ten venues, repeat visits and mute');
