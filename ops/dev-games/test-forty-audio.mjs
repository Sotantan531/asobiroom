// CHROMIUM=/usr/bin/chromium node ops/dev-games/test-forty-audio.mjs
// Browser audio render, no external samples or servers. This does not
// measure speaker response, iOS playback, or Japanese speech availability.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { musicList, score } from './life-jackpot/forty/audio/score.js';
import { effect, soundList, storySound } from './life-jackpot/forty/audio/effects.js';

const { chromium } = createRequire(import.meta.url)('playwright');
assert.equal(Object.keys(musicList).length, 24);
assert.equal(Object.keys(soundList).length, 145);
assert.equal(storySound({ age: 0, title: 'お誕生' }), 'birth');
assert.equal(storySound({ age: 32, title: '猫と暮らす' }), 'pet');
assert.equal(storySound({ age: 30, title: '再会', person: 'friend' }), 'greetings');
assert.equal(storySound({ age: 30, title: '雨上がりの挙式', success: false }), 'rain');
assert.equal(storySound({ age: 30, title: '雨上がりの挙式', success: true }), 'wedding');
assert.equal(storySound({ age: 16, title: '高校全国大会', success: false }), 'run');
const patterns = new Set();
for (const id in musicList) {
  const s = score(id);
  assert.equal(s.bars.length, 8);
  assert.equal(patterns.has(s.bars.join('')), false);
  patterns.add(s.bars.join(''));
  for (const bar of s.bars) {
    assert.match(bar, /^[A-GXVZc-g.\-]+$/);
    assert.equal(bar.length, s.width);
  }
}
for (const id in soundList) {
  assert(soundList[id]);
  if (id === 'spin') continue; // precomputed mechanical buffer
  const notes = [];
  const put = (...events) => notes.push(events);
  effect(id, { tone: put, noise: put });
  assert(notes.length, id);
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const files = {
    '/runtime.js': '../../asobi-runtime.js',
    '/foley.js': 'life-jackpot/foley.js',
    '/bearings.js': 'life-jackpot/bearings.js',
    ...Object.fromEntries(
      ['index', 'desk', 'score', 'effects'].map((key) => [
        '/forty/audio/' + key + '.js',
        'life-jackpot/forty/audio/' + key + '.js',
      ]),
    ),
  };
  await page.route('**/*', async (route) => {
    const { pathname, origin } = new URL(route.request().url());
    if (origin !== 'http://127.0.0.1') return route.abort();
    if (pathname === '/')
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><meta charset="utf-8"><script src="/runtime.js" data-game="life-jackpot" data-experimental></script><button>Start</button>',
      });
    const file = files[pathname];
    if (file)
      return route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        body: await readFile(new URL(file, import.meta.url)),
      });
    return route.fulfill({ status: 404 });
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async () => {
    window.audioModule = await import('./forty/audio/index.js');
    window.scoreModule = await import('./forty/audio/score.js');
  });
  const samples = await page.evaluate(async () => {
    const { createAudio, soundList, musicList } = audioModule;
    const hz = 48000;
    const Real = AudioContext;
    const output = {};
    const render = async (type, id, seconds) => {
      const ac = new OfflineAudioContext(2, Math.ceil(hz * seconds), hz);
      window.AudioContext = class {
        constructor() {
          return ac;
        }
      };
      const callbacks = new Map();
      let seq = 0,
        max = 0,
        voices = 0;
      const clock = {
        setInterval(fn) {
          callbacks.set(++seq, fn);
          return seq;
        },
        clearInterval(key) {
          callbacks.delete(key);
        },
      };
      for (const key of ['createBufferSource', 'createOscillator']) {
        const fn = ac[key].bind(ac);
        ac[key] = () => {
          const s = fn();
          max = Math.max(max, ++voices);
          s.addEventListener('ended', () => --voices);
          return s;
        };
      }
      // Advance the test transport with the actual rendered samples.
      ac.resume = ac.resume.bind(ac);
      const room = { clock };
      const api = createAudio(room);
      const original = ac.resume;
      ac.resume = () => Promise.resolve();
      api.set({ bgm: 1, se: 1 });
      api.unlock();
      api[type](id);
      const stops = [];
      if (type === 'music') {
        for (let t = 0.08; t < seconds - 0.004; t += 0.08) stops.push(ac.suspend(t));
      }
      const pending = ac.startRendering();
      for (const stop of stops) {
        await stop;
        if (callbacks.size !== 1) throw Error('missing or duplicate transport ' + id);
        for (const fn of callbacks.values()) fn();
        await original();
      }
      const b = await pending;
      api.close();
      const left = b.getChannelData(0),
        right = b.getChannelData(1);
      let squares = 0,
        peak = 0,
        onset = -1,
        tail = 0;
      for (let i = 0; i < left.length; i++) {
        const v = Math.max(Math.abs(left[i]), Math.abs(right[i]));
        if (v > 0.001) {
          if (onset === -1) onset = i;
          tail = i;
        }
        peak = Math.max(peak, v);
        squares += left[i] ** 2 + right[i] ** 2;
      }
      return { peak: +peak.toFixed(4), rms: +Math.sqrt(squares / ((tail + 1) * 2)).toFixed(5), onset, max };
    };
    try {
      for (const id in soundList) output['se/' + id] = await render('se', id, 2.5);
      for (const id in musicList) {
        const s = scoreModule.score(id);
        output['music/' + id] = await render('music', id, s.step * s.width * 8 + 0.58);
      }
      return output;
    } finally {
      window.AudioContext = Real;
    }
  });
  for (const type of ['se', 'music']) {
    const rows = Object.entries(samples).filter(([name]) => name.startsWith(type + '/'));
    const extreme = (key, largest = true) => rows.reduce((a, b) => (b[1][key] > a[1][key] === largest ? b : a));
    console.log(type, rows.length, {
      loudest: extreme('rms'),
      quietest: extreme('rms', false),
      peak: extreme('peak'),
      slow: extreme('onset'),
      voices: extreme('max'),
    });
    for (const [id, s] of rows) {
      assert(s.rms > 0.001 && s.peak < 0.95 && s.onset >= 0 && s.onset < 1400, JSON.stringify({ id, s }));
    }
  }
  await page.evaluate(() => {
    const Real = AudioContext;
    window.count = { contexts: 0, starts: 0, active: 0, loops: 0 };
    window.AudioContext = class extends Real {
      constructor(...args) {
        super(...args);
        window.live = this;
        count.contexts++;
        for (const key of ['createOscillator', 'createBufferSource']) {
          const create = this[key].bind(this);
          this[key] = () => {
            const s = create();
            const start = s.start.bind(s);
            s.start = (...args) => {
              count.starts++;
              count.active++;
              if (s.loop && s.buffer?.sampleRate === 24000) count.loops++;
              return start(...args);
            };
            s.addEventListener('ended', () => count.active--);
            return s;
          };
        }
      }
    };
    window.deck = audioModule.createAudio(AsobiRoom);
    document.querySelector('button').onclick = () => {
      for (let i = 0; i < 20; i++) {
        deck.unlock();
        deck.music('title');
        deck.reels(7);
        deck.se('lever');
      }
    };
  });
  await page.click('button');
  await page.waitForTimeout(380);
  assert.equal(await page.evaluate(() => count.contexts), 1);
  assert.equal(await page.evaluate(() => count.loops), 1);
  assert.equal(await page.evaluate(() => AsobiRoom.pause()), true);
  await page.waitForFunction(() => live.state === 'suspended');
  const stamp = await page.evaluate(() => live.currentTime);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => live.currentTime), stamp);
  await page.evaluate(() => {
    AsobiRoom.resume();
    deck.reels(3);
    deck.se('stop2');
  });
  await page.waitForFunction(() => live.state === 'running');
  await page.evaluate(() => {
    deck.set({ mute: true });
  });
  await page.waitForTimeout(180);
  const muted = await page.evaluate(() => count.starts);
  await page.evaluate(() => {
    deck.se('push');
    deck.music('final');
    deck.reels(1);
  });
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(() => count.starts), muted);
  await page.evaluate(() => {
    deck.set({ mute: false });
    for (let i = 0; i < 30; i++) {
      deck.music(i % 2 ? 'final' : 'rush');
      deck.se('rank');
      deck.reels(7);
      deck.reels(3);
      deck.reels(1);
      deck.silence();
    }
  });
  await page.waitForTimeout(340);
  const after = await page.evaluate(() => count);
  assert.equal(after.active, 0);
  await page.evaluate(() => deck.close());
  await page.waitForFunction(() => live.state === 'closed');
  console.log('Rapid changes after silence', after);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
