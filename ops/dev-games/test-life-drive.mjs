// Check the motion-to-sound mapping at several frame intervals, then
// render an actual spin loop through the game's stereo effects output.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motion, ratchet, sampleRate } from './life-jackpot/bearings.js';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = ratchet(new Float32Array(sampleRate));
assert.deepEqual(a, ratchet(new Float32Array(sampleRate)));
assert(Math.abs(a[0] - a.at(-1)) < 0.012);
assert(Math.abs(a.reduce((sum, x) => sum + x, 0) / a.length) < 1e-7);
assert(a.every((x) => Math.abs(x) < 0.94));
const all = Array(6).fill(false);
const origin = [-2, 10, 13, 51, 3, 8];
const parked = motion(origin, origin, all, 40);
assert.equal(parked.gain, 0);
assert.equal(parked.pan, 0);
for (const ms of [8, 16, 32, 48, 96, 150]) {
  for (let i = 0; i < 6; i++) {
    const locked = Array.from({ length: 6 }, (_, j) => i !== j);
    const progress = (v) => origin.map((x, k) => (locked[k] ? 0 : x + (ms * v) / 1000));
    const sound = (v) => motion(origin, progress(v), locked, ms);
    for (const velocity of [2, 5, 20, 45, 150]) {
      const drive = sound(velocity);
      const target = sound(-velocity);
      assert(Math.abs(drive.rate - target.rate) < 1e-10);
      assert(Math.abs(drive.rate - (0.54 + 0.98 * Math.min(1, velocity / 46))) < 1e-10);
      assert(Math.abs(drive.pan - 0.32 * ((i % 3) - 1)) < 1e-10);
      assert(drive.gain > 0 && drive.gain < 0.022);
    }
    assert.equal(sound(0).gain, 0);
    assert.equal(motion(origin, progress(20), locked, 2000).gain, 0);
    assert.equal(motion(origin, progress(20), Array(6).fill(true), ms).gain, 0);
  }
}

const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await p.goto(url + life);
  await p.waitForFunction(() => !!document.getElementById('start').onclick);
  const capture = await p.evaluate(async () => {
    const { score } = await import('./music.js');
    const Audio = window.AudioContext;
    const rate = 48000;
    const levels = { master: 100, effects: 100, music: 0, muted: false };
    const room = { levels, output: (ctx, name, target) => target || ctx.destination };
    const ac = new OfflineAudioContext(2, rate * 4.5, rate);
    const clock = { paused: false };
    const events = [];
    const buffers = new Set();
    const create = ac.createBufferSource.bind(ac);
    ac.createBufferSource = () => {
      const node = create();
      const start = node.start.bind(node);
      node.start = (...args) => {
        if (node.loop) {
          events.push('start');
          buffers.add(node.buffer);
          node.addEventListener('ended', () => events.push('end'));
        }
        start(...args);
      };
      return node;
    };
    try {
      window.AudioContext = class {
        constructor() {
          return ac;
        }
      };
      const s = score(room, clock);
      s.unlock();
      const pos = Array(6).fill(0);
      s.wheels.begin(pos, 0);
      const visits = Array.from({ length: 66 }, (_, i) => ac.suspend((i + 1) / 16));
      const render = ac.startRendering();
      for (const [i, waiting] of visits.entries()) {
        await waiting;
        const now = ac.currentTime;
        if (i === 48 || i === 55) {
          levels.effects = i === 48 ? 0 : 100;
          document.dispatchEvent(new Event('asobi:mix'));
        }
        if (i === 65) s.wheels.stop();
        else if (i < 32 || i >= 39) {
          const locks = pos.map((_, j) => (i >= 17 && i < 25 ? j !== 0 : i >= 25 && i < 32 ? j !== 5 : false));
          const velocity = i < 8 ? 8 : 40;
          pos.forEach((v, j) => {
            pos[j] = locks[j] ? 0 : v + velocity / 16;
          });
          s.wheels.track(pos, locks, now * 1000);
        }
        await ac.resume();
      }
      const output = await render;
      await new Promise((resolve) => setTimeout(resolve, 30));
      function sample(start, end) {
        const l = output.getChannelData(0).subarray(start * rate, end * rate);
        const r = output.getChannelData(1).subarray(start * rate, end * rate);
        const rms = (arr) => Math.sqrt(arr.reduce((sum, v) => sum + v * v, 0) / arr.length);
        let edges = 0;
        for (let j = 1; j < l.length; j++) if (l[j - 1] < 0 && l[j] >= 0) edges++;
        return { l: rms(l), r: rms(r), hz: edges / (end - start) };
      }
      return {
        events,
        buffers: buffers.size,
        slow: sample(0.22, 0.48),
        fast: sample(0.74, 1.01),
        left: sample(1.31, 1.51),
        right: sample(1.77, 1.97),
        stall: sample(2.36, 2.49),
        resumed: sample(2.72, 2.95),
        muted: sample(3.23, 3.44),
        back: sample(3.72, 3.97),
        end: sample(4.27, 4.47),
      };
    } finally {
      window.AudioContext = Audio;
    }
  });
  console.log('48kHz stereo', JSON.stringify(capture));
  const { events, buffers, slow, fast, left, right, stall, resumed, muted, back, end } = capture;
  assert.deepEqual(errors, []);
  assert.deepEqual(events, ['start', 'end', 'start', 'end']);
  assert.equal(buffers, 1);
  assert(fast.hz > 1.28 * slow.hz);
  assert(fast.l > slow.l * 1.12 && slow.l > 0.00025 && fast.l < 0.026);
  assert(left.l > left.r * 1.22 && right.r > right.l * 1.22);
  assert(left.l < fast.l && right.r < fast.r);
  assert(resumed.l > 0.001 && back.r > 0.001);
  for (const quiet of [stall, muted, end]) assert(quiet.l < 0.00001 && quiet.r < 0.00001);
  console.log('PASS motion, reverse, frame rates, stereo mix, stalled frames, mute and cleanup');

  // Listen only for creation and disposal. All spin, pause and volume
  // commands below go through the same controls as a real game.
  await p.addInitScript(() => {
    const started = AudioBufferSourceNode.prototype.start;
    const probe = (window.driveTest = { created: 0, closed: 0, high: 0, rates: [], buffers: new Set() });
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        probe.ctx = this.context;
        probe.buffers.add(this.buffer);
        probe.created++;
        probe.high = Math.max(probe.high, probe.created - probe.closed);
        this.addEventListener('ended', () => probe.closed++);
        const set = this.playbackRate.setTargetAtTime.bind(this.playbackRate);
        this.playbackRate.setTargetAtTime = (v, ...other) => {
          probe.rates.push(v);
          return set(v, ...other);
        };
      }
      return started.apply(this, args);
    };
  });
  await p.goto(url + life + '?effects=1');
  await p.locator('.effects-menu').waitFor();
  const start = async () => {
    if (!(await p.isVisible('.effects-menu'))) await p.click('#effectsMenu');
    const options = p.locator('.effects-menu select');
    await options.nth(1).selectOption({ label: '全リールフリーズ' });
    await options.nth(2).selectOption('1');
    await p.click('.effects-menu .spin');
    await p.waitForFunction(() => document.body.dataset.phase === 'spin');
  };
  const silent = () => p.waitForFunction(() => driveTest.created === driveTest.closed);
  const result = () => p.waitForFunction(() => document.body.dataset.phase === 'result');
  await start();
  await p.waitForFunction(() => driveTest.rates.length >= 4);
  await p.keyboard.press('p');
  await p.waitForFunction(() => AsobiRoom.clock.paused && driveTest.ctx.state === 'suspended');
  const held = await p.evaluate(() => [driveTest.ctx.currentTime, driveTest.rates.length, driveTest.created]);
  await p.waitForTimeout(190);
  assert.deepEqual(
    await p.evaluate(() => [driveTest.ctx.currentTime, driveTest.rates.length, driveTest.created]),
    held,
  );
  await p.keyboard.press('p');
  await p.waitForFunction(() => !AsobiRoom.clock.paused && driveTest.ctx.state === 'running');
  await p.waitForFunction(() => document.getElementById('machine').dataset.globalfreeze === 'true');
  await silent();
  assert.equal(await p.evaluate(() => driveTest.created), 1);
  await p.waitForFunction(() => driveTest.created === 2);
  await p.keyboard.press('s');
  await result();
  await silent();
  await start();
  await p.waitForFunction(() => driveTest.created === 3);
  await p.evaluate(() => AsobiRoom.setVolume('effects', 0));
  await silent();
  await p.evaluate(() => AsobiRoom.setVolume('effects', 100));
  await p.waitForFunction(() => driveTest.created === 4);
  for (const key of [5, 4, 1, 2, 3, 6]) await p.keyboard.press(String(key));
  await result();
  await silent();
  assert.match(await p.textContent('#rarity'), /^6つの星/);
  await p.evaluate(() => AsobiRoom.setVolume('muted', true));
  await start();
  await p.waitForTimeout(220);
  await p.click('#instant');
  await result();
  const probe = await p.evaluate(() => [
    driveTest.created,
    driveTest.closed,
    driveTest.high,
    driveTest.buffers.size,
    Math.max(...driveTest.rates) - Math.min(...driveTest.rates),
  ]);
  assert.deepEqual(probe.slice(0, 4), [4, 4, 1, 1]);
  assert(probe[4] > 0.1);
  assert.deepEqual(errors, []);
  console.log('PASS live pause/resume, freeze, all-stop, six keys, mute, one shared loop and one buffer');
} finally {
  await browser?.close();
  server.close();
}
