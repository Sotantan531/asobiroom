// Image export and mocked OS integrations. No external requests or real sharing.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { preview, life } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
const { server, url } = await preview();
const out = process.env.SNAP_DIR;
const errors = [];
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
try {
  await page.route('**/*', (r) => {
    const target = r.request().url();
    if (!target.startsWith(url + '/')) {
      errors.push(target);
      return r.abort();
    }
    if (target === url + life)
      return r.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/dev/refresh/icon-192.png"><link rel="stylesheet" href="./forty/stage.css"><body><div id="overlay"><article><div class="sheet">思い出を残す</div><div id="content"></div></article></div>',
      });
    return r.continue();
  });
  await page.goto(url + life);
  const result = await page.evaluate(
    async (seed) => {
      const { mountShare } = await import('./forty/share.js');
      const { create, next, draw, finish } = await import('./forty/engine/index.js');
      let s = create(seed);
      while (next(s)) s = draw(s, seed % 3, true);
      const r = finish(s);
      window.log = [];
      Object.defineProperties(navigator, {
        canShare: { configurable: true, value: ({ files }) => files?.[0] instanceof File },
        share: {
          configurable: true,
          value: ({ files, text }) => {
            log.push(['share', files[0].name, files[0].size, text]);
          },
        },
        clipboard: {
          configurable: true,
          value: {
            write: async (items) => log.push(['png', (await items[0].getType('image/png')).size]),
            writeText: (text) => log.push(['text', text]),
          },
        },
      });
      window.paint = (state = s, result = r) => mountShare(document.getElementById('content'), state, result);
      paint();
      return r;
    },
    Number(process.env.CARD_SEED || 1317),
  );
  console.log(result.job, result.title, result.rank);
  const image = page.locator('.forty-share img');
  const download = page.getByText('画像を保存');
  const text = page.getByText('結果の文章をコピー');
  const share = page.getByText('共有する');
  const copy = page.getByText('画像コピー');
  for (const [index, [w, h]] of [
    [1080, 1920],
    [1080, 1080],
    [1920, 1080],
  ].entries()) {
    const format = page.locator('.forty-share button[aria-pressed]').nth(index);
    if (index > 0) await format.click();
    await page.waitForFunction(
      ([w, h]) => {
        const img = document.querySelector('.forty-share img');
        return img.complete && img.naturalWidth === w && img.naturalHeight === h;
      },
      [w, h],
    );
    assert.equal(await format.getAttribute('aria-pressed'), 'true');
    assert((await image.getAttribute('alt')).includes(result.catchphrase));
    assert.equal(await page.evaluate(() => log.length), index * 3);
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [1366, 768],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      assert(
        await page.evaluate(() => {
          const root = document.querySelector('article');
          return (
            root.scrollWidth <= root.clientWidth + 1 &&
            Array.from(document.querySelectorAll('button')).every((b) => Math.floor(b.offsetHeight) >= 44)
          );
        }),
      );
    }
    const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
    const name = 'asobiroom-life-' + w + 'x' + h + '.png';
    assert.equal(file.suggestedFilename(), name);
    if (out) await file.saveAs(out + '/' + name);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.readUInt32BE(16), w);
    assert.equal(bytes.readUInt32BE(20), h);
    await share.click();
    await copy.click();
    await text.click();
    const events = await page.evaluate(() => log.slice(-3));
    assert.deepEqual(
      events.map((a) => a[0]),
      ['share', 'png', 'text'],
    );
    assert.equal(events[0][1], name);
    assert.equal(events[0][2], bytes.length);
    assert.equal(events[1][1], bytes.length);
    assert.equal(events[0][3], events[2][1]);
    assert(events[2][1].endsWith('https://asobiroom.net/'));
    console.log(name, bytes.length);
  }
  await page.evaluate(() => {
    const options = document.querySelectorAll('.forty-share button[aria-pressed]');
    for (const i of [1, 2, 1, 0, 2, 1]) options[i].click();
  });
  await page.waitForFunction(
    () =>
      document.querySelector('.forty-share img').naturalHeight === 1080 &&
      document.querySelector('.forty-share img').naturalWidth === 1080,
  );
  assert.equal(await page.evaluate(() => log.length), 9);
  // Unsupported platform: offer a selectable copy and preserve download.
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      share: { value: undefined },
      clipboard: { value: undefined },
    });
    paint(
      { seed: 5, stats: { 資産: 1000013, 年収: 10187 } },
      {
        job: 'ファッションデザイナー',
        rank: 'LEGEND',
        title: '大器晩成',
        catchphrase: '5歳の「商売で成功したい」が、40歳の仕事になった。',
      },
    );
  });
  await page.waitForFunction(() => document.querySelector('.forty-share img').naturalHeight === 1920);
  assert(await share.isHidden());
  assert(await copy.isHidden());
  await text.click();
  const fallback = page.locator('.forty-share textarea');
  assert(await fallback.isVisible());
  const report = await fallback.inputValue();
  assert(report.includes('100億13万円'));
  assert(report.includes('1億187万円'));
  assert(report.includes('ファッションデザイナー'));
  assert(await download.isEnabled());
  assert.deepEqual(errors, []);
  console.log('Three PNGs and mock clipboard, mock system share, latest selection, phone widths OK.');
} finally {
  console.log(errors);
  await browser.close();
  server.close();
}
