// Stress a completed book on loopback. The real gallery must show the original
// 162px canvases, preserve positions and leave nothing live after dismissal.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const key = 'asobiroom.life-jackpot.jobs.v1';
const jobs = JSON.stringify(Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i + 1, i + 2])));
const { server, url } = await preview();
let browser;
async function scrollBook() {
  const { workMark } = await import(new URL('./stars.js', location.href).href);
  const { JOBS } = await import(new URL('./catalog.js', location.href).href);
  const panel = document.getElementById('dialogbody');
  const colors = document.createElement('canvas');
  const frame = () => new Promise((ok) => requestAnimationFrame(ok));
  await frame();
  const images = [...panel.querySelectorAll('.jobTile canvas')];
  const top = (e) => e.getBoundingClientRect().y + panel.scrollTop;
  const initial = images.map(top);
  let max = 0,
    drift = 0,
    errors = [];
  const seen = new Set();
  const step = Math.floor(panel.clientHeight * 0.68),
    end = panel.scrollHeight - panel.clientHeight;
  const stops = Array.from({ length: Math.ceil(end / step) }, (_, i) => i * step);
  // Traverse, fling to opposite edges, and jump via the keyboard.
  for (const t of [...stops, end, 0, end, Math.floor(end / 2), 0]) {
    panel.scrollTop = t;
    await frame();
    await frame();
    const area = panel.getBoundingClientRect();
    max = Math.max(max, images.filter((c) => c.width > 1).length);
    for (const [i, c] of images.entries()) {
      drift = Math.max(drift, Math.abs(top(c) - initial[i]));
      const r = c.getBoundingClientRect();
      if (r.bottom <= area.top || r.top >= area.bottom) continue;
      const id = Number(c.closest('button').dataset.num);
      if (c.width !== 162 || c.height !== 162 || r.width < 35 || Math.abs(r.width - r.height) > 0.1) {
        errors.push([id, c.width, c.height, r.width, r.height, t]);
        continue;
      }
      if (seen.has(id)) continue;
      workMark(colors, JOBS[id - 1]);
      if (c.toDataURL() !== colors.toDataURL()) errors.push(['wrong picture', id]);
      seen.add(id);
    }
  }
  return { seen: seen.size, errors: errors.slice(0, 3), max, drift };
}
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [1366, 768],
    [568, 320],
  ]) {
    const touch = width < 1000;
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: touch ? 2 : 1,
      isMobile: touch,
      hasTouch: touch,
      locale: 'ja-JP',
      serviceWorkers: 'block',
    });
    const errors = [];
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await p.route('**/*', (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(url + '/') &&
        r.request().method() === 'GET'
      )
        return r.continue();
      errors.push(r.request().url());
      return r.abort();
    });
    await p.addInitScript(({ key, jobs }) => localStorage.setItem(key, jobs), { key, jobs });
    await p.goto(url + life);
    const click = (sel) => (touch ? p.locator(sel).first().tap() : p.locator(sel).first().click());
    const empty = () =>
      p.waitForFunction(
        () =>
          !document.querySelector('#dialog[open]') &&
          !document.getElementById('dialogbody').childElementCount &&
          !window.AsobiRoom.clock.paused,
        null,
        { timeout: 2500 },
      );
    await click('#bookStart');
    await p.waitForSelector('.jobTile');
    const checks = await p.evaluate(scrollBook);
    assert.deepEqual(checks.errors, []);
    assert.equal(checks.seen, 100);
    assert(checks.max < 70, JSON.stringify(checks));
    assert(checks.drift < 1, JSON.stringify(checks));
    const first = await p.locator('.jobTile').first().elementHandle();
    const search = p.locator('.filters input');
    await search.fill('検索結果なし');
    assert.equal(await p.locator('.jobTile').count(), 0);
    await search.fill('０９４');
    assert.equal(await p.locator('.jobTile').count(), 1);
    assert.equal(await p.locator('.jobTile').getAttribute('data-num'), '94');
    await search.fill('');
    assert(await first.evaluate((b) => b === document.querySelector('.jobTile')), 'recreated the book on input');
    const last = p.locator('.jobTile').last();
    await last.focus();
    await p.waitForFunction(() => document.activeElement.querySelector('canvas')?.width === 162);
    const pos = () => p.locator('#dialogbody').evaluate((b) => b.scrollTop);
    const before = await pos();
    assert(before > 0);
    await p.keyboard.press('Enter');
    await p.waitForSelector('#dialogbody.bio');
    await click('#dialogbody.bio .secondary');
    await p.waitForFunction(() => document.activeElement.querySelector('canvas')?.width === 162);
    assert(Math.abs((await pos()) - before) <= 1);
    const portrait = await last.locator('canvas').elementHandle();
    await p.keyboard.press('Escape');
    await empty();
    assert.deepEqual(await portrait.evaluate((c) => [c.isConnected, c.width, c.height]), [false, 1, 1]);
    // The browser posts a native close event after the new sheet is already open.
    await p.evaluate(() => {
      for (const id of ['bookStart', 'close', 'bookStart']) document.getElementById(id).click();
    });
    await p.waitForTimeout(120);
    assert.equal(await p.locator('.jobTile').count(), 100);
    if (touch) {
      await p.setViewportSize({ width: height, height: width });
      await p.waitForTimeout(150);
      const rotated = await p.evaluate(scrollBook);
      assert.deepEqual(rotated.errors, []);
      assert.equal(rotated.seen, 100);
      assert(rotated.drift < 1, JSON.stringify(rotated));
    }
    await click('#close');
    await empty();
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), jobs);
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, checks, 'filter, focus, back, disposal, rapid reopen, records');
    await p.close();
  }
} finally {
  await browser?.close();
  server.close();
}
