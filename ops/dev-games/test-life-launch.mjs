// Begin a spin and stop all six drums with a single continuous pointer.
// Exercise the real button and pointer capture. No game-state test hooks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
import { labels } from './life-jackpot/catalog.js';
import { drawAxis, tension } from './life-jackpot/sweep.js';

const panel = { left: 0, top: 0, right: 300, bottom: 200 };
for (const [x, y] of [
  [85, 360],
  [20, 227],
  [236, 298],
  [456, 273],
  [712, 55],
  [380, 64],
]) {
  const a = drawAxis(panel, x, y);
  assert.equal(tension(a, x, y), 0);
  assert.equal(tension(a, x - a.ux * 100, y - a.uy * 100), 0);
  assert.equal(tension(a, x + a.uy * 122, y - a.ux * 122), 0);
  for (let d = 0; d < 80; d++) {
    assert.ok(Math.abs(tension(a, x + a.ux * d, y + a.uy * d) - Math.min(1, d / a.travel)) < 1e-7);
  }
}
assert.equal(drawAxis(panel, 220, 122), null);

const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const [width, height, mode] of [
    [390, 844, 'touch'],
    [844, 390, 'touch'],
    [1366, 768, 'mouse'],
    [320, 568, 'still'],
    [568, 320, 'mouse'],
    [412, 915, 'hold'],
    [768, 1024, 'mouse'],
  ]) {
    const touch = mode !== 'mouse';
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: touch ? 2 : 1,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: mode === 'still' ? 'reduce' : 'no-preference',
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    const cdp = await ctx.newCDPSession(p);
    const event = async (action, pt) => {
      if (touch) {
        const touchPoints = pt ? [{ id: 7, x: pt[0], y: pt[1] }] : [];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touch' + action, touchPoints });
      } else {
        if (pt) await p.mouse.move(...pt);
        if (action === 'Start') await p.mouse.down();
        if (action === 'End') await p.mouse.up();
      }
    };
    await p.goto(url + life);
    await p.click('#start');
    const phase = async (name) => p.waitForFunction((name) => document.body.dataset.phase === name, name);
    const save = () => p.evaluate(() => JSON.parse(localStorage['asobiroom.life-jackpot.continue.v1']));
    await phase('ready');
    const rect = async (sel) => p.locator(sel).boundingBox();
    const register = async () => {
      await p.waitForFunction(() => !!document.querySelector('#spin .launchArrow'));
      const b = await rect('#spin'),
        r = await rect('#reels');
      const side = b.x >= r.x + r.width - 2;
      const center = [b.x + b.width * 0.5, b.y + b.height * 0.5];
      const pos = (i) => [r.x + (r.width * (0.5 + (i % 3))) / 3, r.y + (r.height * (0.5 + Math.floor(i / 3))) / 2];
      const path = side ? [5, 3, 0, 2] : [3, 5, 2, 0];
      const partial = (q) => center.map((v, i) => v + (pos(path[0])[i] - v) * q);
      return { center, side, path, pos, partial };
    };
    let { center, side, path, pos, partial } = await register();
    const first = await save();
    // Cancel without committing, both with an actual touch cancel and a
    // pause that invalidates the capture during a gesture.
    if (touch) {
      await event('Start', center);
      await event('Move', partial(0.04));
      await event('Cancel');
      await phase('ready');
      assert.deepEqual(await save(), first);
    }
    const pause = async () => {
      await p.keyboard.press('p');
      await p.waitForFunction(() => window.AsobiRoom.clock.paused);
    };
    const resume = async () => {
      await p.keyboard.press('p');
      await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
    };
    await event('Start', center);
    await pause();
    await event('Move', pos(2));
    await event('End');
    await resume();
    await phase('ready');
    assert.deepEqual(await save(), first);
    await p.evaluate(() => {
      window.stops = [];
      const out = document.getElementById('outcome');
      new MutationObserver((changes) => {
        for (const c of changes) {
          const text = c.addedNodes[0]?.textContent;
          if (text?.includes(' ＋')) window.stops.push(text.split(' ＋')[0]);
        }
      }).observe(out, { childList: true });
    });
    await event('Start', center);
    await event('Move', partial(0.48));
    await phase('spin');
    const ticket = (await save()).reserved.round;
    for (const i of path) await event('Move', pos(i));
    if (mode === 'hold') await phase('result');
    await event('End');
    await phase('result');
    const after = await save();
    assert.deepEqual(after.stats, ticket.pending);
    assert.deepEqual(after.log[0].v, ticket.pending);
    assert.equal(after.reserved, null);
    assert.equal(after.log.length, 1);
    const order = side ? [5, 4, 3, 0, 1, 2] : [3, 4, 5, 2, 1, 0];
    assert.deepEqual(
      await p.evaluate(() => window.stops),
      order.map((i) => labels[i]),
    );
    assert.match(await p.textContent('#rarity'), /^6つの星/);
    await p.waitForFunction(() => document.querySelector('#sparks').hidden);
    // A click synthesized by releasing the captured pointer must not
    // advance to the next year. Subsequent real taps must still work.
    assert.equal((await save()).index, 0);
    await p.click('#spin');
    if (await p.evaluate(() => document.body.dataset.phase === 'fork')) await p.click('#forkoptions button');
    await phase('ready');
    ({ center, pos, partial } = await register());
    await event('Start', center);
    await event('Move', partial(0.44));
    await phase('spin');
    const second = await save();
    await event('Move', pos(5));
    await p.setViewportSize({ width: height, height: width });
    await event('End');
    await phase('result');
    assert.deepEqual((await save()).log[1].v, second.reserved.round.pending);
    assert.equal((await save()).log.length, 2);
    // A stop press may span the end of an animation. Its release must
    // never activate the different action now occupying the same area.
    for (const target of ['#spin', '#instant']) {
      await p.click('#spin');
      if (await p.evaluate(() => document.body.dataset.phase === 'fork')) await p.click('#forkoptions button');
      await phase('ready');
      await p.click('#spin');
      await phase('spin');
      const b = await rect(target);
      await event('Start', [b.x + b.width / 2, b.y + b.height / 2]);
      await p.keyboard.press('s');
      await phase('result');
      const result = await save();
      await event('End');
      assert.equal(await p.getAttribute('body', 'data-phase'), 'result', mode + ' held ' + target);
      assert.deepEqual(await save(), result);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log('PASS', mode, width, height, side ? 'side' : 'up', order.join(''));
  }
} finally {
  await browser?.close();
  server.close();
}
