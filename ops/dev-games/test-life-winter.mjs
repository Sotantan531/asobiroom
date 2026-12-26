import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview, classicLife as life } from './serve.mjs';
import { spotlight, fanfareBeat, lastBeat } from './life-jackpot/encore.js';
import { iceTime } from './life-jackpot/winter.js';
import { schedule } from './life-jackpot/spins.js';

const draw = {
  pending: [10, 12, 14, 16, 18, 20],
  carried: false,
  feverHits: Array(5).fill(''),
  feverActive: false,
  globalFreeze: true,
  styles: Array(6).fill('global'),
  revivalCounts: Array(6).fill(1),
  cuePlan: { duration: 2050 },
};
assert.equal(schedule(draw, false).holdMs, 2400);
assert.equal(schedule(draw, true).holdMs, 0);
let prior = iceTime(0);
for (let i = 0; i <= 24000; i++) {
  const m = iceTime(i / 24000);
  for (const key of Object.keys(m)) assert(Number.isFinite(m[key]));
  for (const key of ['lock', 'dots', 'impact', 'split', 'frost']) assert(m[key] >= prior[key]);
  if (m.split > 0) assert.equal(m.dots, 6);
  if (i > 6800) assert.equal(Math.abs(m.overshoot), 0);
  prior = m;
}
assert.equal(prior.fade, 0);
assert.equal(prior.split, 1);
for (const speed of [0.5, 1, 1.82, 2]) {
  const festival = spotlight({}, false, null);
  const span = 1550 / speed;
  assert(Math.abs(7 * festival.gap(span) - (lastBeat * span) / 1000) < 1e-9);
  let last = 0;
  for (let k = 0; k <= 1600; k++) {
    const q = fanfareBeat(k / 1600);
    for (const x of Object.values(q)) assert(Number.isFinite(x));
    assert(q.rise >= last && q.exit >= 0 && q.exit <= 1);
    last = q.rise;
  }
  assert.equal(last, 1);
  assert.equal(fanfareBeat(1).exit, 1);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const kind of ['touch', 'desktop', 'reduce']) {
    const mobile = kind !== 'desktop',
      reduced = kind === 'reduce';
    const p = await browser.newPage({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      deviceScaleFactor: mobile ? 2 : 1,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
      locale: 'ja-JP',
    });
    p.setDefaultTimeout(14000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    await p.route('**/*', (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(url + '/')
      )
        return r.continue();
      errors.push('external ' + r.request().url());
      return r.abort();
    });
    const click = (selector) => (mobile ? p.locator(selector).tap() : p.locator(selector).click());
    const when = (phase) => p.waitForFunction(phase);
    const data = () => p.evaluate(() => JSON.stringify(localStorage));
    const ready = () => p.waitForFunction(() => document.body.dataset.phase === 'result');
    await p.goto(url + life + '?effects=1');
    await p.locator('.effects-menu').waitFor();
    const before = await data();
    const play = async (name = '全リールフリーズ', speed = '1') => {
      if (!(await p.locator('.effects-menu').isVisible())) {
        // A single tap must work directly after a fast touch stroke.
        await click('#effectsMenu');
        await p.locator('#dialog[open] .effects-menu').waitFor();
      }
      const sel = p.locator('.effects-menu select');
      await sel.nth(1).selectOption({ label: name });
      await sel.nth(2).selectOption(speed);
      await click('.effects-menu .spin');
      await when(() => document.body.dataset.phase === 'spin');
    };
    const check = async (ice = true) => {
      await ready();
      assert.deepEqual(
        (await p.locator('#stats .stat b').allTextContents()).map(Number),
        ice ? draw.pending : [3, 4, 5, 6, 7, 8],
      );
      assert.equal(await p.locator('#machine').getAttribute('data-globalfreeze'), 'false');
      assert.equal(await p.locator('#fxlayer').isVisible(), false);
      assert.equal(await data(), before);
    };
    const iced = () =>
      p.waitForFunction(
        () =>
          document.getElementById('machine').dataset.globalfreeze === 'true' &&
          document.getElementById('fxlayer').dataset.kind === 'freeze',
      );
    const image = () => p.evaluate(() => document.getElementById('cinemaCanvas').toDataURL());
    const sweep = async () => {
      const box = await p.locator('#reels').boundingBox();
      const session = mobile ? await p.context().newCDPSession(p) : null;
      const xy = (x, y) => ({ x: box.x + (box.width * x) / 6, y: box.y + (box.height * y) / 4 });
      const pts = [
        [1, 1],
        [5, 1],
        [5, 3],
        [1, 3],
      ].map(([x, y]) => xy(x, y));
      if (session) {
        for (const [i, pt] of pts.entries())
          await session.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: [{ ...pt, id: 1 }],
          });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      } else {
        await p.mouse.move(pts[0].x, pts[0].y);
        await p.mouse.down();
        for (const pt of pts.slice(1)) await p.mouse.move(pt.x, pt.y);
        await p.mouse.up();
      }
    };
    await play();
    if (!reduced) {
      await iced();
      assert.equal(await p.locator('#spin').innerText(), '氷を割る');
      const first = await image();
      await p.waitForTimeout(287);
      assert.notEqual(await image(), first);
      await p.keyboard.press('p');
      await when(() => AsobiRoom.clock.paused);
      const paused = await image();
      await p.waitForTimeout(206);
      assert.equal(await image(), paused);
      if (mobile) await p.setViewportSize({ width: 844, height: 390 });
      await p.keyboard.press('p');
      await when(() => !AsobiRoom.clock.paused);
      await when(() => {
        const el = document.querySelector('#cinemaCanvas'),
          r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          Math.abs(r.width / r.height - el.width / el.height) < 0.01 &&
          el.width * el.height < 1082000
        );
      });
      await sweep();
      await check();
      assert.match(await p.textContent('#rarity'), /^6つの星/);
      // A very early swipe never adds the 2.4 second hold.
      await play();
      await sweep();
      await when(() => document.getElementById('fxlayer').dataset.kind === 'shards');
      await check();
      assert.equal(await p.locator('#machine').getAttribute('data-ice-prize'), 'true');
      await play('FEVER 突入');
      await sweep();
      const hot = () =>
        when(
          () =>
            document.getElementById('fxlayer').dataset.kind === 'fever' &&
            document.getElementById('fxlayer').dataset.show === 'true',
        );
      await hot();
      await check(false);
      assert.equal(await p.locator('#machine').getAttribute('data-ice-prize'), null);
      await play('FEVER 突入');
      await hot();
      const entry = await image();
      await p.waitForTimeout(210);
      assert.notEqual(await image(), entry);
      assert.equal(await p.locator('#feverstrip .hit').count(), 5);
      await check(false);
      assert.match(await p.textContent('#feverstatus'), /継続.*1連/);
      await play('FEVER 終了', '2');
      await check(false);
      assert.match(await p.textContent('#feverstatus'), /終了.*3連/);
      await play('全リールフリーズ', '2');
      await iced();
      await click('#instant');
      await check();
      await play('全リールフリーズ', '2');
      await iced();
    }
    await check();
    if (reduced) assert.equal(await p.locator('#fxlayer').getAttribute('data-kind'), null);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      kind,
      'timeline, outcomes, storage',
      reduced ? '' : ', live ice, pause, swipe break, early FEVER, instant skip',
    );
    await p.close();
  }
} finally {
  await browser?.close();
  server.close();
}
