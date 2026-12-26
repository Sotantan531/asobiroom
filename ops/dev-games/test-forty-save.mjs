import { createRequire } from 'node:module';
import { preview, life } from './serve.mjs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, url } = await preview();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const k = 'asobiroom.life-jackpot.forty.v1.';
const issues = [];
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 } });
  const p = await context.newPage();
  p.on('pageerror', (e) => issues.push(String(e)));
  p.on('response', (r) => {
    if (!r.ok()) issues.push(r.url());
  });
  await p.goto(url + life);
  const cdp = await p.context().newCDPSession(p);
  await p.click('#begin');
  await p.click('#action');
  await p.click('#skip');
  const other = await p.context().newPage();
  await other.goto(url + life);
  await other.click('#resume');
  await other.waitForTimeout(450);
  await other.click('#action');
  const snap = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k + 'run')), k);
  assert.equal((await snap()).history.length, 2);
  await p.bringToFront();
  await p.click('#action');
  await p.waitForSelector('#title');
  assert.equal((await snap()).history.length, 2);
  await other.close();
  await p.evaluate((k) => localStorage.setItem(k + 'settings', JSON.stringify({ skip: true, mute: true })), k);
  await p.reload();
  await p.click('#resume');
  await p.waitForTimeout(450);
  const samples = [];
  for (let i = 0; i < 30; i++) {
    // Advance only the shared clock used by the repeated-input guard. All spins
    // still go through the production click handlers and local storage writes.
    await p.evaluate(async (i) => {
      const press = (id) => document.getElementById(id).click();
      if (!i) {
        window.t0 = performance.now.bind(performance);
        let off = 0;
        performance.now = () => window.t0() + off;
        window.bump = () => (off += 500);
      }
      if (i) press('retry');
      for (let j = 0; j < 42 && !document.querySelector('#ending:not([hidden])'); j++) {
        window.bump();
        const option = document.querySelector('#options button');
        if (option) option.click();
        press('action');
      }
      if (!document.querySelector('#ending:not([hidden])')) throw Error('Did not reach 35');
    }, i);
    if ([0, 9, 19, 24, 29].includes(i)) {
      await p.waitForTimeout(240);
      await cdp.send('HeapProfiler.collectGarbage');
      const metrics = await cdp.send('Runtime.getHeapUsage');
      samples.push({ life: i + 1, heap: metrics.usedSize, nodes: await p.locator('*').count() });
    }
  }
  const report = await p.evaluate((k) => {
    const b = JSON.parse(localStorage.getItem(k + 'book'));
    return {
      runs: b.runs.length,
      count: b.count,
      effects: Object.keys(b.shows).length,
      bytes: new Blob([JSON.stringify(b)]).size,
    };
  }, k);
  assert.equal(report.runs, 20);
  assert.equal(report.count, 30);
  await p.click('#ending [data-panel=book]');
  await p.getByRole('button', { name: '確定演出', exact: true }).click();
  await p.locator('#shelf button:enabled').first().click();
  await p.click('#skip');
  await p.waitForSelector('#title');
  assert.equal(await p.evaluate((k) => JSON.parse(localStorage.getItem(k + 'book')).count, k), 30);
  assert.deepEqual(issues, []);
  console.log(JSON.stringify({ samples, report, issues }));
} finally {
  await browser.close();
  server.close();
}
