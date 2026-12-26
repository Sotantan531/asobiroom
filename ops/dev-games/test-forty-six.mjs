import { createRequire } from 'node:module';
import { preview, life } from './serve.mjs';
import { strict as assert } from 'node:assert';
import { create, draw } from './life-jackpot/forty/engine/index.js';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const { server, url } = await preview();
const path = process.env.SNAP_DIR;
if (path) mkdirSync(path, { recursive: true });
const seed = 147;
const errors = [];
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1.5,
  });
  p.on('pageerror', (e) => {
    errors.push(String(e));
    console.error(e);
  });
  p.on('response', (r) => {
    if (!r.ok()) errors.push([r.status(), r.url()]);
  });
  p.setDefaultTimeout(16000);
  await p.addInitScript((seed) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? ((a[0] = seed), a) : original(a));
    window.voiceAttempts = 0;
    Object.defineProperty(window, 'speechSynthesis', {
      get() {
        window.voiceAttempts++;
        return undefined;
      },
    });
    const key = 'asobiroom.life-jackpot.forty.v1.settings';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ voice: 1 }));
  }, seed);
  const wait = (n) => p.waitForTimeout(n);
  const phase = (name) => p.waitForSelector('[data-phase=' + name + ']');
  const snap = async (name) => {
    if (path) await p.screenshot({ path: path + '/' + name + '.png' });
  };
  const slots = p.locator('.ability');
  const totals = () => p.locator('.badge b').evaluateAll((es) => es.map((e) => +e.textContent));
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('asobiroom.life-jackpot.forty.v1.run')));
  await p.goto(url + life);
  await p.tap('#title [data-panel="settings"]');
  assert(!/ボイス|読み上げ/.test(await p.innerText('#content')));
  await snap('settings');
  await p.tap('#back');
  await p.tap('#begin');
  await wait(750);
  await snap('start');
  assert.equal(await slots.count(), 6);
  await slots.nth(1).tap();
  await p.waitForSelector('#overlay:not([hidden])');
  assert.match(await p.innerText('#content'), /知力/);
  await p.tap('#back');
  await p.tap('#action');
  await phase('spin');
  await wait(300);
  await snap('fever');
  const checkpoint = await saved();
  assert.deepEqual(checkpoint.history, draw(create(seed)).history);
  assert(checkpoint.history[0].fever);
  await slots.nth(0).tap();
  await p.keyboard.press('6');
  await p.keyboard.press('6');
  await wait(530);
  assert.equal(await p.locator('.ability.rolling').count(), 4);
  await snap('partial');
  assert.equal(await p.locator('.panel button').count(), 1);
  const control = p.locator('#action');
  const { x, y, width, height } = await control.boundingBox();
  await p.mouse.move(x + width / 2, y + height / 2);
  await p.mouse.down();
  await p.waitForSelector('[data-charge="6"]');
  await snap('charge');
  await p.mouse.up();
  await p.waitForSelector('.last-roll');
  await snap('suspense');
  await phase('collect');
  await p.waitForSelector('[data-scene=breakthrough]');
  await wait(240);
  await snap('wings');
  await p.waitForSelector('.growth-number');
  await wait(385);
  await snap('collect');
  assert.deepEqual(await totals(), checkpoint.talents);
  await phase('settled');
  await wait(460);
  await snap('settled');
  assert.deepEqual(await saved(), checkpoint);
  await p.reload();
  await p.tap('#resume');
  await wait(430);
  assert.deepEqual(await totals(), checkpoint.talents);
  const points = await slots.evaluateAll((es) =>
    es.map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    }),
  );
  const swipe = async (indices) => {
    await p.mouse.move(...points[indices[0]]);
    await p.mouse.down();
    for (const i of indices) await p.mouse.move(...points[i], { steps: 3 });
    await p.mouse.up();
  };
  await p.tap('#action');
  await phase('spin');
  await p.tap('#action');
  await p.evaluate(() => {
    for (let i = 0; i < 8; i++) document.querySelector('#action').click();
  });
  await phase('settled');
  await wait(480);
  await snap('swipe');
  let next = draw(checkpoint);
  assert.deepEqual(await totals(), next.talents);
  assert.deepEqual((await saved()).history, next.history);
  await p.tap('#action');
  await phase('spin');
  await swipe([0, 1, 2, 5, 4, 3]);
  await phase('collect');
  await p.tap('#skip');
  await phase('settled');
  next = draw(next);
  assert.deepEqual(await totals(), next.talents);
  await wait(400);
  await p.tap('#action');
  await phase('spin');
  for (const k of ['5', '2', '4', '1', '3', '6']) await p.keyboard.press(k);
  await phase('collect');
  await wait(540);
  await p.tap('#skip');
  next = draw(next);
  await wait(1300);
  assert.deepEqual(await totals(), next.talents);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height });
    await wait(240);
    await snap('size' + width);
    assert(
      await slots.evaluateAll((es) =>
        es.every((e) => e.clientHeight > 40 && e.querySelector('.badge').scrollWidth <= e.clientWidth + 1),
      ),
    );
  }
  await p.tap('#play [data-panel="status"]');
  await p.waitForSelector('.sixTotals');
  assert.equal(await p.locator('.growth-line').count(), 4);
  await snap('log');
  assert.equal(await p.evaluate(() => window.voiceAttempts), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(url + life + '?effects=1');
  await p.waitForSelector('#lab-six');
  const beforeLab = await saved();
  await p.tap('#lab-six');
  await phase('spin');
  await wait(1800);
  assert.match(await p.innerText('#mode'), /第 1 章/);
  assert.equal(await p.locator('#fever .on').count(), 5);
  assert.equal(await p.locator('.ability.rolling').count(), 6);
  await p.keyboard.down('Space');
  await p.waitForSelector('[data-charge="6"]');
  await snap('max');
  await p.keyboard.up('Space');
  await p.waitForSelector('.last-roll');
  await p.waitForSelector('[data-scene=reverse]');
  await wait(490);
  await snap('last');
  await phase('collect');
  await phase('settled');
  assert.deepEqual(await totals(), checkpoint.talents);
  assert.deepEqual(await saved(), beforeLab);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: six wheels, single button, charge, repeated taps, direct swipe, keyboard, skip, reload, no speech, 4 sizes',
    next.talents,
  );
} finally {
  await b.close();
  server.close();
}
