// Browser checks of the visible drum and the save made before the first stop.
// A natural roll of each tier, plus interruption, motion controls and a pause.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { preview, life } from './serve.mjs';
import { create, draw } from './life-jackpot/forty/engine/index.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, url } = await preview(),
  dir = process.env.SNAP_DIR;
if (dir) await mkdir(dir, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const results = [],
  errors = [];
try {
  for (const [seed, expected, opts, action] of [
    [3, [], {}, 'blue'],
    [8, ['lock'], {}, 'gold'],
    [18, ['reverse', 'breakthrough'], {}, 'prism'],
    [147, ['reverse', 'breakthrough'], { quality: 1 }, 'pause'],
    [147, ['reverse'], {}, 'skip'],
    [147, [], { calm: true }, 'calm'],
    [147, [], { dim: true }, 'dim'],
    [147, ['reverse', 'breakthrough'], { fast: true }, 'fast'],
  ]) {
    if (process.env.TIER && process.env.TIER !== action) continue;
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1.5,
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
      if (!r.ok()) errors.push(r.url());
    });
    p.setDefaultTimeout(13000);
    await p.addInitScript(
      ({ seed, opts }) => {
        const original = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? ((a[0] = seed), a) : original(a));
        localStorage.setItem('asobiroom.life-jackpot.forty.v1.settings', JSON.stringify(opts));
      },
      { seed, opts },
    );
    await p.goto(url + life);
    await p.tap('#begin');
    await p.tap('#action');
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('asobiroom.life-jackpot.forty.v1.run')));
    const shot = async (name) => {
      if (dir) await p.screenshot({ path: dir + '/' + name + '.png' });
    };
    await p.waitForSelector('[data-phase=spin]');
    const saved = await read();
    assert.deepEqual(saved.history, draw(create(seed)).history);
    await p.evaluate(() => {
      const lens = document.getElementById('reel-fx');
      window.scenes = [];
      window.timings = {};
      new MutationObserver(() => {
        const scene = lens.dataset.scene;
        if (scene) window.scenes.push(scene);
      }).observe(lens, { attributes: true, attributeFilter: ['data-scene'] });
      let prev = performance.now();
      function sample() {
        const now = performance.now();
        const key = lens.dataset.scene || 'base';
        (window.timings[key] ??= []).push(now - prev);
        prev = now;
        if (document.getElementById('machine').dataset.phase !== 'settled') requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await p.tap('#action');
    if (action === 'gold') {
      await p.waitForSelector('[data-scene=lock]');
      await p.waitForTimeout(300);
      await shot('gold');
      assert.equal(await p.locator('#bank').evaluate((e) => getComputedStyle(e).filter), 'none');
    }
    if (action === 'pause' || action === 'skip') {
      await p.waitForSelector('[data-scene=reverse]');
      if (action === 'skip') await p.tap('#skip');
      else {
        await p.keyboard.press('p');
        const frozen = () => p.evaluate(() => [AsobiRoom.clock.paused, document.querySelector('#reel-fx').toDataURL()]);
        const [paused, image] = await frozen();
        assert(paused);
        await p.waitForTimeout(1250);
        assert.equal((await frozen())[1] === image, true);
        await p.setViewportSize({ width: 844, height: 390 });
        await p.keyboard.press('p');
        await p.waitForSelector('[data-scene=breakthrough]');
        await p.waitForTimeout(420);
        await shot('wide');
        assert(
          await p.locator('#cue').evaluate((e) => {
            const r = e.getBoundingClientRect();
            return (
              e.scrollWidth <= e.clientWidth + 1 &&
              r.bottom <= innerHeight &&
              r.top >= document.querySelector('.panel').getBoundingClientRect().bottom
            );
          }),
        );
      }
    }
    await p.waitForSelector('[data-phase=settled]');
    assert.deepEqual(await read(), saved);
    const sceneInfo = await p.evaluate(() => {
      const data = {};
      for (const [k, a] of Object.entries(timings)) {
        a.sort((a, b) => a - b);
        data[k] = {
          frames: a.length,
          meanFPS: (1000 * a.length) / a.reduce((a, b) => a + b),
          p95: a[Math.floor(0.95 * a.length)],
        };
      }
      return {
        scenes,
        timings: data,
        hidden: document.getElementById('reel-fx').hidden,
        totals: [...document.querySelectorAll('.ability .badge b')].map((e) => Number(e.textContent)),
      };
    });
    assert.deepEqual(sceneInfo.scenes, expected);
    assert(sceneInfo.hidden);
    assert.deepEqual(sceneInfo.totals, saved.talents);
    assert.deepEqual(errors, []);
    const row = { seed, action, opts, ...sceneInfo };
    results.push(row);
    console.log(JSON.stringify(row));
    await p.close();
  }
  if (dir) await writeFile(dir + '/prism.json', JSON.stringify({ version: b.version(), results, errors }, null, 2));
} finally {
  await b.close();
  server.close();
}
