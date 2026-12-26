// Local-only functional test. Uses the old device book as its sole fixture.
// Click through the public controls. Never expose hooks in the shipped game.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { address, locate, neighborhood, places } from './life-jackpot/districts.js';
import { locations } from './life-jackpot/postcard.js';
import { bulb } from './life-jackpot/seaside.js';
import { JOBS } from './life-jackpot/catalog.js';
import { preview, classicLife as life } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
assert.equal(places.length, 21);
assert.equal(new Set(places.map((p) => p.id)).size, 21);
assert.equal(places.flatMap((p) => p.jobs).length, JOBS.length);
for (const job of JOBS) {
  const p = places[address(job.id)];
  assert.equal(p.id, locations[job.id - 1]);
  assert.equal(p.jobs.filter((j) => j.id === job.id).length, 1);
  const list = neighborhood({ [job.id]: 48 });
  assert.equal(list.filter((q) => q.n).length, 1);
  assert.equal(list[p.index].n, 1);
  assert.equal(locate(p.x, p.y - 34), p.index);
  const i = p.jobs.findIndex((j) => j.id === job.id);
  const [x, y] = bulb(p, i);
  assert.ok(Number.isFinite(x) && Number.isFinite(y));
  assert.equal(locate(x, y), p.index);
}
assert.equal(locate(5, 5), -1);
assert.equal(address(null), -1);
const { url, server } = await preview();
const page = url + life;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const [w, h, n] of [
    [390, 844, 40],
    [1366, 768, 100],
    [568, 320, 0],
  ]) {
    const mobile = w < 1000;
    const context = await browser.newContext({
      viewport: { width: w, height: h },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'ja-JP',
      reducedMotion: n === 40 ? 'no-preference' : 'reduce',
      serviceWorkers: 'block',
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    await p.route('**/*', (r) => {
      const req = r.request();
      if (req.url().startsWith(url + '/') && req.method() === 'GET') return r.continue();
      errors.push(req.url());
      return r.abort();
    });
    const old = Object.fromEntries(Array.from({ length: n }, (_, i) => [((43 * i + 42) % 100) + 1, i + 1]));
    const key = 'asobiroom.life-jackpot.jobs.v1';
    await p.addInitScript(
      ({ old, key }) => {
        localStorage['asobiroom.life-jackpot.goal.v1'] = '36';
        if (!localStorage[key]) localStorage[key] = JSON.stringify(old);
      },
      { old, key },
    );
    await p.goto(page, { waitUntil: 'load' });
    const click = (sel) => (mobile ? p.locator(sel).first().tap() : p.locator(sel).first().click());
    await click('#bookStart');
    await click('#visit');
    assert.equal(await p.locator('#portWhere option').count(), 21);
    const view = p.locator('#portLight');
    assert.ok(await view.isVisible());
    // The pinned job is in the middle of a rail with seven cards.
    // Scroll snapping must keep its label, border and target visible.
    assert.ok(
      await p.locator('#portJobs [data-job="36"]').evaluate((el) => {
        const b = el.parentElement.getBoundingClientRect(),
          r = el.getBoundingClientRect();
        return (
          r.x >= b.x - 1 &&
          r.right <= b.right + 1 &&
          r.top >= b.top - 1 &&
          r.bottom <= b.bottom + 1 &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      }),
    );
    const rect = await view.boundingBox();
    const s = Math.min(rect.width / 1172, rect.height / 1094);
    // A tap on the current district zooms in. Begin on a different
    // district so all test taps use the full-map coordinate system.
    await p.locator('#portWhere').selectOption('10');
    const seen = [];
    for (const a of places) {
      const x = rect.x + rect.width / 2 + (a.x - 560) * s,
        y = rect.y + rect.height / 2 + (a.y - 34 - 548) * s;
      if (mobile) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      assert.equal(await p.locator('#portWhere').inputValue(), String(a.index));
      const cards = await p
        .locator('#portJobs')
        .evaluate((el) => Array.from(el.children, (b) => [+b.dataset.job, b.dataset.lit === 'true', b.innerText]));
      for (const [id, lit, text] of cards) {
        assert.equal(lit, !!old[id]);
        if (!lit) assert.ok(!text.includes(JOBS[id - 1].name));
        seen.push(id);
      }
    }
    assert.equal(new Set(seen).size, 100);
    assert.equal(seen.length, 100);
    if (n === 0) {
      // Visit every promenade light on the smallest test viewport.
      for (const job of JOBS) {
        const place = places[address(job.id)];
        const [bx, by] = bulb(
          place,
          place.jobs.findIndex((j) => j === job),
        );
        if ((await p.locator('#portWhere').inputValue()) === String(place.index)) {
          await p.locator('#portWhere').selectOption(String((place.index + 1) % places.length));
        }
        await p.touchscreen.tap(
          rect.x + rect.width / 2 + (bx - 560) * s,
          rect.y + rect.height / 2 + (by - 548) * s,
        );
        assert.equal(await p.locator('#portWhere').inputValue(), String(place.index), 'lamp ' + job.id);
      }
    }
    await click('#mapMove');
    assert.equal(await p.locator('#mapMove').getAttribute('aria-pressed'), 'true');
    await click('.portJob');
    assert.ok(await p.evaluate(() => window.AsobiRoom.clock.paused));
    await click('#dialogbody .secondary');
    assert.equal(await p.evaluate(() => window.AsobiRoom.clock.paused), false);
    if (n === 40) {
      const downloaded = p.waitForEvent('download');
      await click('#savePort');
      const file = await downloaded;
      assert.equal(file.suggestedFilename(), 'life-harbor-40.png');
      const bytes = await readFile(await file.path());
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
      assert.equal(bytes.readUInt32BE(16), 1680);
      assert.equal(bytes.readUInt32BE(20), 1770);
    }
    await click('#portBack');
    assert.ok(await p.locator('#visit').isVisible());
    await click('#close');
    assert.deepEqual(await p.evaluate((k) => JSON.parse(localStorage[k]), key), old);
    assert.ok(
      await p.evaluate(() =>
        ['portBase', 'portLight', 'portScenery'].every((k) => document.getElementById(k).width === 1),
      ),
    );
    assert.deepEqual(errors, []);
    await context.close();
    console.log('PASS', w, h, n, 'discoveries, 21 stops, 100 jobs, map, pause, return, book unchanged');
  }
} finally {
  await browser?.close();
  server.close();
}
