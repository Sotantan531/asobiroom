// Use a real Chromium pointer sequence (including a one-frame swipe).
// Observe only the same text, checkpoint and controls available to players.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
import { labels, colors } from './life-jackpot/catalog.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
const key = 'asobiroom.life-jackpot.continue.v1';
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const [width, height, input] of [
    [390, 844, 'swipe'],
    [844, 390, 'swipe'],
    [320, 568, 'swipe'],
    [1366, 768, 'mouse'],
    [568, 320, 'digits'],
    [390, 844, 'still'],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      hasTouch: input !== 'mouse',
      reducedMotion: input === 'still' ? 'reduce' : 'no-preference',
      deviceScaleFactor: width < 450 ? 2 : 1,
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    await p.goto(url + life);
    await p.click('#start');
    const saved = () => p.evaluate((k) => JSON.parse(localStorage[k]), key);
    const phase = (name) => p.waitForFunction((name) => document.body.dataset.phase === name, name);
    await phase('ready');
    await p.evaluate(() => {
      const out = document.getElementById('outcome');
      window.historyOfStops = [];
      new MutationObserver((changes) => {
        for (const c of changes) {
          const text = c.addedNodes[0]?.textContent;
          if (text?.includes(' ＋')) window.historyOfStops.push(text.split(' ＋')[0]);
        }
      }).observe(out, { childList: true });
    });
    await p.click('#spin');
    await phase('spin');
    const original = await saved();
    const pending = original.reserved.round.pending;
    const box = await p.locator('#reels').boundingBox();
    const point = (i) => [
      box.x + (((i % 3) + 0.5) * box.width) / 3,
      box.y + ((Math.floor(i / 3) + 0.5) * box.height) / 2,
    ];
    const dev = await ctx.newCDPSession(p);
    const drag = async (type, i = 0) => {
      const [x, y] = point(i);
      if (input === 'mouse') {
        await p.mouse.move(x, y);
        if (type === 'touchStart') await p.mouse.down();
        if (type === 'touchEnd') await p.mouse.up();
        return;
      }
      await dev.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: ['touchEnd', 'touchCancel'].includes(type) ? [] : [{ x, y, id: 3, force: 0.6 }],
      });
    };
    const keyboard = input === 'digits' || input === 'still';
    const order = keyboard ? [4, 2, 3, 0, 5, 1] : [5, 4, 3, 0, 1, 2];
    if (keyboard) {
      for (const i of [4, ...order]) await p.keyboard.press(String(i + 1));
    } else {
      await drag('touchStart', 5);
      await drag('touchMove', 3);
      await drag('touchMove', 4);
      await drag('touchMove', 3);
      await drag('touchMove', 0);
      await drag('touchMove', 2);
      await drag('touchEnd', 2);
    }
    await phase('result');
    const result = await saved();
    assert.deepEqual(result.stats, pending);
    assert.deepEqual(result.log[0].v, pending);
    assert.equal(result.log.length, 1);
    assert.equal(result.reserved, null);
    assert.equal(original.key, result.key);
    assert.deepEqual(
      await p.evaluate(() => window.historyOfStops),
      order.map((i) => labels[i]),
    );
    assert.equal(await p.locator('#timeline i.done').count(), 1);
    assert.equal(
      await p.locator('#timeline i.leading').evaluate((e) => e.style.getPropertyValue('--note')),
      colors[pending.indexOf(Math.max(...pending))],
    );
    assert.match(await p.textContent('#rarity'), /^6つの星/);
    if (input === 'still') assert.equal(await p.isVisible('#sparks'), false);
    await p.waitForFunction(() => document.querySelector('#sparks').hidden);
    await p.click('#spin');
    if (await p.evaluate(() => document.body.dataset.phase === 'fork')) await p.click('#forkoptions button');
    await phase('ready');
    await p.click('#spin');
    await phase('spin');
    const second = await saved();
    if (!keyboard) {
      await drag('touchStart', 2);
      await p.keyboard.press('p');
      await p.waitForFunction(() => window.AsobiRoom.clock.paused);
      const t = await p.evaluate(() => window.AsobiRoom.clock.performance.now());
      await drag('touchMove', 0);
      await drag('touchEnd', 0);
      assert.equal(await p.evaluate(() => window.AsobiRoom.clock.performance.now()), t);
      await p.keyboard.press('p');
      await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
    } else await p.keyboard.press('3');
    await p.reload();
    await p.click('#continueGame');
    await phase('ready');
    await p.click('#spin');
    await p.keyboard.press('s');
    await phase('result');
    const resumed = await saved();
    assert.equal(resumed.log.length, 2);
    assert.deepEqual(resumed.log[1].v, second.reserved.round.pending);
    assert.deepEqual(
      resumed.stats,
      resumed.log[1].v.map((v, i) => v + pending[i]),
    );
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log('PASS', width, height, input, order.map((i) => i + 1).join('→'), 'two spins, same saved draw');
  }
} finally {
  await browser?.close();
  server.close();
}
