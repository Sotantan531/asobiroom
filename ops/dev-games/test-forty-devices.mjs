import { createRequire } from 'node:module';
import { preview, life } from './serve.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, url } = await preview();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const evidence = { seed: 3, browser: browser.version(), samples: [], errors: [], layouts: [] };
try {
  const prepare = async (p) => {
    // Use the same ordinary spin at both sizes. A guaranteed simultaneous
    // stop skips the indefinite manual spin that this benchmark samples.
    await p.addInitScript((seed) => {
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? ((a[0] = seed), a) : random(a);
    }, evidence.seed);
    p.on('pageerror', (e) => evidence.errors.push(String(e)));
    p.on('response', (r) => {
      if (!r.ok()) evidence.errors.push([r.url(), r.status()]);
    });
  };
  for (const [width, height, deviceScaleFactor] of [
    [390, 844, 2],
    [1366, 768, 1],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor, hasTouch: true });
    await prepare(p);
    await p.goto(url + life);
    await p.click('#begin');
    await p.waitForTimeout(1500);
    await p.click('#action');
    await p.waitForSelector('[data-phase=spin]');
    await p.waitForTimeout(2500);
    evidence.samples.push(
      await p.evaluate(async () => {
        if (document.querySelector('#drums') || document.querySelectorAll('#bank .ability').length !== 6)
          throw Error('Expected six ability reels');
        const renderer = 'six-canvas-2d',
          hardware = 'Chromium 2D (Cloud)';
        const a = [],
          start = performance.now();
        let last = start;
        while (last - start < 6000) {
          await new Promise((r) => requestAnimationFrame(r));
          const now = performance.now();
          a.push(now - last);
          last = now;
        }
        a.sort((x, y) => x - y);
        return {
          renderer,
          hardware,
          width: innerWidth,
          height: innerHeight,
          dpr: devicePixelRatio,
          state: 'spin',
          ms: last - start,
          frames: a.length,
          fps: (a.length * 1000) / (last - start),
          p50: a[Math.floor(a.length * 0.5)],
          p95: a[Math.floor(a.length * 0.95)],
          max: a.at(-1),
          over50: a.filter((x) => x > 50).length,
          assets: performance.getEntriesByType('resource').reduce((sum, v) => sum + v.encodedBodySize, 0),
        };
      }),
    );
    await p.close();
  }
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await prepare(p);
  await p.goto(url + life);
  const sizes = [
    [320, 568],
    [360, 640],
    [375, 667],
    [375, 812],
    [390, 844],
    [412, 915],
    [430, 932],
    [540, 720],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1536, 864],
    [1920, 1080],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
  ];
  async function inspect(name, sel) {
    for (let [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(70);
      const checks = await p.evaluate((sel) => {
        let errors = [];
        for (let b of document.querySelectorAll(sel)) {
          if (!b.offsetWidth || b.disabled) continue;
          let r = b.getBoundingClientRect(),
            x = r.left + r.width / 2,
            y = r.top + r.height / 2;
          if (
            !b.contains(document.elementFromPoint(x, y)) ||
            r.left < 0 ||
            r.top < document.querySelector('asobi-controls').getBoundingClientRect().bottom - 1 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1
          )
            errors.push(b.id || b.innerText);
        }
        return errors;
      }, sel);
      evidence.layouts.push({ name, width, height, checks });
    }
  }
  await inspect('title', '#title button');
  await p.tap('#begin');
  await p.waitForSelector('[data-phase=ready]');
  await p.tap('#action');
  await p.waitForSelector('[data-phase=spin]');
  await inspect('spin', '#play button');
  await p.tap('#skip');
  await p.reload();
  await p.waitForTimeout(1000);
  await inspect('saved', '#title button');
  await p.close();
  console.log(
    evidence.samples,
    evidence.errors,
    evidence.layouts.filter((a) => a.checks.length),
  );
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(evidence, null, 2));
  assert.equal(evidence.layouts.filter((a) => a.checks.length).length, 0);
  assert.deepEqual(evidence.errors, []);
} finally {
  await browser.close();
  server.close();
}
