import { lifeScore, progression } from './song.js';
import { bar, SECONDS } from './short.js';
import { dice } from './paint.js';
export const RATE = 48000;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// Keep the five notes of each recorded phrase. A two-beat exam response in
// the long version becomes a higher call on the last two beats of the short.
export function phrases(log) {
  const source = lifeScore(log);
  if (!source || log.length !== 12) throw new Error('Expected a completed career');
  const result = Array.from({ length: 14 }, () => []);
  for (const note of source.ticks)
    if (note.pitch) {
      const reply = note.pos >= 16;
      result[note.bar].push({
        pos: reply ? 8 + (note.pos - 16) : note.pos,
        pitch: note.pitch,
        length: note.length,
        reply,
        bright: note.bright,
      });
    }
  return result;
}
// Add voices directly to one Web Audio buffer. Each voice only visits its
// own samples. The 24 s score has no long-lived graph of silent filters.
export async function compose(log, signal) {
  const length = RATE * SECONDS;
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const pcm =
    typeof AudioBuffer === 'function'
      ? new AudioBuffer({ length, numberOfChannels: 2, sampleRate: RATE })
      : new Context(2, 1, RATE).createBuffer(2, length, RATE);
  const L = pcm.getChannelData(0),
    R = pcm.getChannelData(1);
  const N = 4096;
  function wave(partials) {
    const table = new Float32Array(N + 1);
    let peak = 0;
    for (let j = 0; j < N; j++) {
      let v = 0;
      for (let p = 1; p < partials.length; p++) v += partials[p] * Math.sin((j * p * 2 * Math.PI) / N);
      table[j] = v;
      peak = Math.max(peak, Math.abs(v));
    }
    for (let j = 0; j < N; j++) table[j] /= peak;
    return table;
  }
  const piano = wave([0, 1, 0.28, 0.126, 0.015, 0.06, 0.03, 0, 0.011, 0.011]);
  const bass = wave([0, 0.95, 0.38, 0.16, 0.08, 0.035, 0.01]);
  const strings = wave([0, 1, 0.58, 0.041, 0.14, 0.028, 0.044, 0.001, 0.004, 0.012]);
  const bells = wave([0, 1, 0.09, 0.016, 0.191, 0.035, 0.05, 0.059]);
  const sine = wave([0, 1]),
    tri = wave([0, 1, 0, -1 / 9, 0, 1 / 25, 0, -1 / 49, 0, 1 / 81]);
  const random = dice(38480),
    noise = Float32Array.from({ length: Math.ceil(RATE * 0.35) }, () => 2 * random() - 1);
  const echoSteps = Math.round(RATE * 0.15);
  let last = performance.now();
  function voice(time, f, duration, amount, kind, end = f, pan = 0, attack = 0.006, echo = false) {
    const brush = kind === 'brush';
    const ramp = Math.round(attack * RATE),
      start = Math.round(time * RATE),
      count = Math.min(length - start, Math.round(duration * RATE));
    const left = Math.cos(((1 + pan) * Math.PI) / 4),
      right = Math.sin(((1 + pan) * Math.PI) / 4);
    const stop = Math.floor(count * 0.72);
    const sweep = Math.pow(end / f, 1 / Math.max(1, stop));
    const fall = Math.pow(0.00001 / amount, 1 / Math.max(1, count - ramp));
    const table = kind === 'sine' ? sine : kind === 'triangle' ? tri : kind;
    let phase = 0,
      amp = 0,
      lead = 0,
      low = 0,
      tail = 0;
    for (let j = 0; j < count; j++) {
      amp = j < ramp ? (amount * j) / ramp : amp * fall;
      if (amp < 0.000015 && j > ramp) break;
      let sample;
      if (brush) {
        // Difference of two low-pass curves for the short drum brushes.
        const k = f / RATE,
          v = noise[j % noise.length];
        lead += (v - lead) * Math.min(0.97, k * 7);
        low += (lead - low) * Math.min(0.94, k * 3);
        sample = (lead - low) * 2.3;
      } else {
        const i = phase | 0;
        sample = table[i] + (table[i + 1] - table[i]) * (phase - i);
        phase += f * (N / RATE);
        if (phase >= N) phase -= N;
      }
      if (j < stop) f *= sweep;
      const x = sample * amp,
        at = start + j;
      L[at] += x * left;
      R[at] += x * right;
      if (echo && at + echoSteps < length) {
        tail += (x - tail) * 0.37;
        L[at + echoSteps] += tail * 0.162 * right;
        R[at + echoSteps] += tail * 0.162 * left;
      }
    }
  }
  // The stops on the title cabinet land at frames 10, 20 and 30.
  for (const [i, m] of [55, 60, 64, 67].entries()) {
    const t = i * 0.4;
    voice(t, hz(m), 0.67, 0.145, strings, hz(m), -0.24 + 0.16 * i, 0.006, true);
    voice(t, 173, 0.118, 0.116, 'triangle', 54);
    voice(t, 2218, 0.091, 0.072, 'brush', 511);
    if (i === 0) voice(t + 0.035, 153, 0.29, 0.094, 'brush', 2890, 0, 0.035);
  }
  const score = phrases(log);
  for (let i = 0; i < score.length; i++) {
    if (signal?.aborted) throw new DOMException('中断', 'AbortError');
    if (performance.now() - last > 9) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      last = performance.now();
    }
    const [root, ...chord] = progression[i];
    const base = bar * (i + 1),
      dt = bar / 16;
    const high = log[i]?.freeze || log[i]?.fever || log[i]?.exam?.pass || log[i]?.battle?.win;
    for (const n of score[i]) {
      const t = base + dt * (n.pos + (n.pos % 2) * 0.09);
      const f = hz(n.pitch),
        on = n.pos === 0;
      const length = dt * n.length;
      if (n.reply) voice(t, f * 1.002, 0.51, 0.066, bells, f * 1.002, 0.43, 0.014, true);
      else {
        voice(t, f, length + 0.165, on ? 0.136 : 0.088, strings, f, -0.13, 0.009, true);
        voice(t + 0.014, f * 0.5, length + 0.32, on ? 0.069 : 0.044, piano, f * 0.5, 0.07, 0.013);
        if (n.bright) voice(t, f * 2.002, 0.32, 0.019, 'sine', f * 2.002, 0.32);
      }
    }
    for (const j of [0, 6, 10]) {
      if (i === 13 && j !== 0) break;
      const t = base + j * dt;
      const n = i === 13 ? 36 : root + (j === 0 ? 0 : j === 6 ? 12 : 7);
      voice(t, hz(n), j === 0 ? 0.76 : 0.53, 0.15, bass, hz(n), 0, 0.013);
      const triad = i === 13 ? progression[12].slice(1) : chord;
      triad.forEach((pitch, k) =>
        voice(
          t + k * 0.012,
          hz(pitch),
          j === 0 ? 1.16 : 0.77,
          0.048 - k * 0.002,
          piano,
          hz(pitch),
          k * 0.24 - 0.34,
          0.018,
          true,
        ),
      );
    }
    for (let j = 0; j < 16; j += 2) {
      const t = base + j * dt;
      if (i === 13 && j > 0) break;
      if (j % 8 === 0 || (high && j === 6)) voice(t, 121, 0.234, 0.154, 'sine', 43);
      if (j % 8 === 4) {
        voice(t, 1733, 0.208, 0.075, 'brush', 516, 0.09);
        voice(t, 178, 0.105, 0.057, 'triangle', 113);
      }
      if (i >= 2) voice(t, 6670, j === 14 ? 0.126 : 0.072, j % 4 === 2 ? 0.047 : 0.025, 'brush', 3872, -0.14);
    }
    if (high || i === 12) {
      chord.forEach((n, j) =>
        voice(base + j * 0.065, hz(n + 12), 0.62, 0.069, bells, hz(n + 12), -0.32 + j * 0.22, 0.008, true),
      );
    }
  }
  // Resolve the loop's dominant back to the player's home chord.
  for (const [j, m] of [60, 64, 67, 72, 76, 84].entries()) {
    const f = hz(m);
    voice(SECONDS - 1.03 + j * 0.071, f, 0.95, 0.098, bells, f, -0.27 + 0.1 * j, 0.012, true);
  }
  const fade = Math.floor(0.38 * RATE);
  for (let i = 0; i < fade; i++) {
    const k = length - i - 1;
    L[k] *= i / fade;
    R[k] *= i / fade;
  }

  let peak = 0;
  for (let ch = 0; ch < 2; ch++) {
    const samples = pcm.getChannelData(ch);
    for (let j = 0; j < samples.length; j++) peak = Math.max(peak, Math.abs(samples[j]));
  }
  if (!Number.isFinite(peak) || peak < 0.001) throw new Error('Invalid music buffer');
  const gain = Math.min(4, 0.87 / Math.max(0.01, peak));
  for (let ch = 0; ch < 2; ch++) {
    const samples = pcm.getChannelData(ch);
    for (let j = 0; j < samples.length; j++) samples[j] *= gain;
  }
  return pcm;
}
