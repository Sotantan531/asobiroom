import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { ids } from './life-jackpot/forty/reels/atlas.js';
import { motion, restTime } from './life-jackpot/forty/reels/transport.js';

// Identical stop decisions at different sampling rates. Vary delay, speed,
// direction and input order. A brake must not redraw the visible payout row.
for (const hz of [15, 30, 60, 120]) {
  const m = motion();
  let t = 0;
  for (let k = 0; k < 2520; k++) {
    const i = (k * 7) % 3,
      key = k % ids.length;
    m.spin(i, [1, -1, -0.25, 0.5][k % 4], t);
    const stop = t + ((k * 107) % 931);
    for (; t < stop; t += 1000 / hz) m.frame(t);
    t = stop;
    m.frame(t);
    const index = i * 5 + 2;
    const before = m.cells[index];
    m.stop(i, ids[key], false, t);
    m.frame(t);
    assert.equal(m.cells[index], before);
    const end = t + restTime + 1;
    for (; t < end; t += 1000 / hz) m.frame(t);
    assert.equal(m.frame(t), false);
    assert.equal(m.cells[index], key);
    assert.notEqual(m.cells[index - 1], key);
    assert.notEqual(m.cells[index + 1], key);
    assert(m.drums[i].replacements.size <= 8);
  }
}
console.log('10,080 transport checks OK');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const path = 'http://localhost/dev/refresh/labs/life-jackpot/forty/reels/';
const errors = [];
const page = await browser.newPage({ viewport: { width: 1792, height: 1008 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
await page.route('**/*', (r) => {
  const u = r.request().url();
  if (u === path)
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ja"><meta charset="utf-8"><body style="margin:0;background:#fffae6"><main></main>',
    });
  const prefix = 'http://localhost/dev/refresh/billiards/vendor/';
  const name = u.startsWith(prefix)
    ? '../../billiards/vendor/' + u.slice(prefix.length)
    : './life-jackpot/forty/reels/' + u.slice(path.length);
  if ((!u.startsWith(prefix) && !u.startsWith(path)) || !/^[-a-z.]+\.js$/.test(u.split('/').at(-1))) return r.abort();
  return readFile(new URL(name, import.meta.url))
    .then((body) => r.fulfill({ contentType: 'text/javascript', body }))
    .catch(() => r.abort());
});
const snap = process.env.SNAP_DIR;
// Check visible pixels as well as state. A transparent shutter texture can
// leave the entire reel blank even though the stop logic still passes.
async function checkPaint(shell, name) {
  const png = await shell.screenshot();
  if (snap) await writeFile(snap + '/' + name + '.png', png);
  const coverage = await page.evaluate(async (image) => {
    const photo = new Image();
    photo.src = 'data:image/png;base64,' + image;
    await photo.decode();
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 144;
    const ctx = c.getContext('2d');
    ctx.drawImage(photo, 0, 0, 300, 144);
    return [0, 1, 2].map((i) => {
      const pixels = ctx.getImageData(i * 100 + 22, 31, 56, 82).data;
      let dark = 0;
      for (let j = 0; j < pixels.length; j += 4) if (pixels[j] + pixels[j + 1] + pixels[j + 2] < 570) dark++;
      return dark;
    });
  }, png.toString('base64'));
  assert(
    coverage.every((n) => n > 130 && n < 4550),
    name + ' empty reel ' + coverage,
  );
}
try {
  await page.goto(path);
  const art = await page.evaluate(async () => {
    const { ids, createAtlas, symbolImage } = await import('./atlas.js');
    const t = performance.now();
    const sheet = createAtlas();
    document.body.append(sheet);
    return {
      count: ids.length,
      ms: Math.round(performance.now() - t),
      coverage: ids.map((id) => {
        const c = symbolImage(id);
        const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0,
          edge = 0;
        for (let j = 3; j < data.length; j += 4)
          if (data[j] > 128) {
            n++;
            const i = j >> 2;
            if (i % c.width === 0 || i % c.width === c.width - 1 || i < c.width || i >= c.width * (c.height - 1))
              edge++;
          }
        return { id, n, edge };
      }),
    };
  });
  console.log(
    art.count,
    art.ms,
    art.coverage.filter((c) => c.edge || c.n < 3900),
  );
  if (snap) await page.screenshot({ path: snap + '/atlas.png' });
  assert.equal(art.count, 42);
  assert(
    art.coverage.every((c) => c.n >= 3900 && !c.edge),
    'art crosses an adjacent cell or is empty',
  );
  for (const gl of [true, false]) {
    await page.evaluate(async (gl) => {
      if (!gl) window.WebGL2RenderingContext = undefined;
      document.querySelector('canvas')?.remove();
      const { createReels } = await import('./index.js');
      const stage = document.querySelector('main');
      stage.style.cssText = 'width:930px;height:442px;';
      window.machine = createReels(stage);
    }, gl);
    const shell = page.locator('[data-renderer]');
    const engine = gl ? 'three' : 'canvas';
    if (gl)
      await page.waitForFunction(() => document.querySelector('[data-renderer]').dataset.renderer === 'three', null, {
        timeout: 5000,
      });
    assert.equal(await shell.getAttribute('data-renderer'), engine);
    assert.equal(await shell.getAttribute('aria-label'), 'リール　赤７・人生・赤７');
    await checkPaint(shell, engine);
    await page.evaluate(() => {
      [1, -1, 1].forEach((v, i) => machine.spin(i, v));
    });
    await page.waitForTimeout(470);
    await checkPaint(shell, engine + '-spin');
    await page.evaluate(() => {
      machine.pause();
      machine.stop(0, 'melon');
      machine.stop(2, 'bell');
      machine.stop(1, 'diamond');
    });
    await page.waitForTimeout(410);
    assert.equal(await shell.getAttribute('aria-label'), 'リール回転中');
    await page.evaluate(() => machine.resume());
    await page.waitForFunction(
      () => document.querySelector('[data-renderer]').getAttribute('aria-label') !== 'リール回転中',
      null,
      { timeout: 3000 },
    );
    assert.equal(await shell.getAttribute('aria-label'), 'リール　スイカ・ダイヤモンド・ベル');
    for (const [w, h, q] of [
      [320, 190, 1],
      [440, 170, 2],
      [540, 264, 3],
      [936, 461, 4],
      [379, 179, 0],
    ]) {
      await page.evaluate(
        ({ w, h, q }) => {
          const stage = document.querySelector('main');
          stage.style.width = w + 'px';
          stage.style.height = h + 'px';
          machine.quality(q);
          machine.light('#fe3614');
        },
        { w, h, q },
      );
      assert.deepEqual(await shell.boundingBox(), { x: 0, y: 0, width: w, height: h });
      if (snap) await shell.screenshot({ path: snap + '/' + engine + w + '.png' });
    }
    await page.evaluate(() => {
      machine.spin(1, -1);
      machine.spin(1, 0);
      for (let i = 0; i < 3; i++) machine.stop(i, 'rainbow7', true);
    });
    assert.equal(await shell.getAttribute('aria-label'), 'リール　虹７・虹７・虹７');
    if (gl) {
      const supportsLoss = await page.evaluate(() => {
        window.loss = document.querySelectorAll('canvas')[1].getContext('webgl2').getExtension('WEBGL_lose_context');
        loss?.loseContext();
        return !!loss;
      });
      if (supportsLoss) {
        await page.waitForFunction(() => document.querySelector('[data-renderer]').dataset.renderer === 'canvas');
        await page.evaluate(() => loss.restoreContext());
        await page.waitForFunction(() => document.querySelector('[data-renderer]').dataset.renderer === 'three');
        assert.equal(await shell.getAttribute('aria-label'), 'リール　虹７・虹７・虹７');
      }
    }
    await page.evaluate(() => {
      const stage = document.querySelector('main');
      stage.style.display = 'none';
      machine.quality(0);
      machine.spin(0, -1);
    });
    await page.waitForTimeout(90);
    await page.evaluate(() => {
      document.querySelector('main').style.display = '';
      machine.stop(0, 'cherry');
    });
    await page.waitForFunction(
      () => document.querySelector('[data-renderer]').getAttribute('aria-label') === 'リール　チェリー・虹７・虹７',
      null,
      { timeout: 3000 },
    );
    await checkPaint(shell, engine + '-restored');
    await page.evaluate(() => machine.destroy());
    assert.equal(await page.locator('canvas').count(), 0);
    console.log(engine, 'OK');
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser.close();
}
