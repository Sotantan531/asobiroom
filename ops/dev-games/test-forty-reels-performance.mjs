// Optional isolated drum diagnostics. Serve the real DEV modules through the
// local allow-list and measure redraws only after setup + shader compilation.
// This deliberately excludes the cabinet, effects, sound and game engine.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { preview, life } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const { server, url } = await preview();
const directory = new URL('./life-jackpot/forty/reels/', import.meta.url);
const hash = createHash('sha256');
for (const file of (await readdir(directory)).filter((f) => f.endsWith('.js')).sort())
  hash.update(await readFile(new URL(file, directory)));
const errors = [];
try {
  const results = { version: browser.version(), source: hash.digest('hex'), samples: [] };
  for (const [width, height, deviceScaleFactor, w, h] of [
    [390, 844, 2, 352, 172],
    [1366, 768, 1, 459, 230],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    const base = url + life + 'forty/reels/';
    await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto(base + 'index.js');
    await page.evaluate(
      async ({ base, w, h }) => {
        const { createReels } = await import(base + 'index.js');
        const stage = document.createElement('main');
        stage.style.cssText = 'width:' + w + 'px;height:' + h + 'px';
        document.body.replaceChildren(stage);
        window.drums = createReels(stage);
        for (let i = 0; i < 3; i++) drums.spin(i);
      },
      { base, w, h },
    );
    await page.waitForFunction(() => document.querySelector('[data-renderer]').dataset.renderer === 'three', null, {
      timeout: 10000,
    });
    const sample = await page.evaluate(async () => {
      const gl = document.querySelectorAll('canvas')[1].getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const backend = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      await wait(2400);
      const times = await new Promise((resolve) => {
        const frames = [];
        requestAnimationFrame((start) => {
          let last = start;
          function sample(now) {
            frames.push(now - last);
            last = now;
            if (now - start < 5400) requestAnimationFrame(sample);
            else resolve(frames);
          }
          requestAnimationFrame(sample);
        });
      });
      times.sort((a, b) => a - b);
      const ms = times.reduce((a, b) => a + b, 0);
      const stop = performance.now();
      ['red7', 'life', 'red7'].forEach((v, i) => drums.stop(i, v));
      while (
        /回転/.test(document.querySelector('[data-renderer]').getAttribute('aria-label')) &&
        performance.now() - stop < 2500
      )
        await new Promise(requestAnimationFrame);
      const settledMs = performance.now() - stop;
      const measured = {
        backend,
        frames: times.length,
        ms,
        fps: (times.length * 1000) / ms,
        p95: times[Math.floor(0.95 * times.length)],
        max: times.at(-1),
        settledMs,
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      };
      drums.destroy();
      return measured;
    });
    assert(sample.settledMs < 2400);
    results.samples.push({ width, height, deviceScaleFactor, w, h, ...sample });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  server.close();
}
