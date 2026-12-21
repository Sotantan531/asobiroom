// Real concurrent pages on one origin. The player may leave a tab open,
// then continue a different day or return to an outdated reset prompt.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { life, preview } from './serve.mjs';
import { bookmark } from './life-jackpot/bookmark.js';
import { JOBS } from './life-jackpot/catalog.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const mobile of [true, false]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 360, height: 640 } : { width: 1280, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
      locale: 'ja-JP',
      serviceWorkers: 'block',
    });
    context.setDefaultTimeout(8000);
    const errors = [];
    context.on('page', (p) => {
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push(String(r.status()) + ' ' + r.url());
      });
    });
    await context.route('**/*', (r) => {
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
    const load = async () => {
      const p = await context.newPage();
      await p.goto(url + life);
      await p.waitForFunction(
        () => !!document.querySelector('#start').onclick && !!document.documentElement.dataset.asobiRoom,
      );
      return p;
    };
    const [a, b] = await Promise.all([load(), load()]);
    const click = async (p, s) => {
      const button = p.locator(s).first();
      if (mobile) await button.tap();
      else await button.click();
    };
    const phase = (p) => p.evaluate(() => document.body.dataset.phase);
    const wait = (p, ...phases) =>
      p.waitForFunction((states) => states.includes(document.body.dataset.phase), phases);
    const raw = (name = 'continue') =>
      b.evaluate((k) => localStorage.getItem('asobiroom.life-jackpot.' + k + '.v1'), name);
    const saved = async (name) => JSON.parse(await raw(name));
    const lead = (p, word) =>
      p.waitForFunction(
        (t) => document.querySelector('#continueGame:not([hidden])')?.getAttribute('aria-label')?.includes(t),
        word,
      );
    const pause = async (p, paused) => {
      await p.keyboard.press('p');
      await p.waitForFunction((t) => window.AsobiRoom.clock.paused === t, paused);
    };
    // B was already showing a blank title before A began.
    await click(a, '#start');
    await wait(a, 'ready');
    const first = await raw();
    await lead(b, '1/12');
    await click(b, '#start');
    await b.locator('#dialogbody.confirm').waitFor();
    await click(b, '#dialogbody .secondary');
    assert.equal(await raw(), first);
    await click(a, '#spin');
    await wait(a, 'spin');
    await pause(a, true);
    const locked = await raw();
    const pending = JSON.parse(locked).reserved.round.pending;
    await lead(b, '回転のつづき');
    await click(b, '#continueGame');
    await wait(b, 'ready');
    assert.equal(await raw(), locked, 'viewing the run must not claim it');
    await click(b, '#spin');
    await wait(b, 'spin');
    await click(b, '#instant');
    await wait(b, 'result');
    const won = await raw();
    assert.deepEqual(JSON.parse(won).stats, pending);
    assert.equal(JSON.parse(won).log.length, 1);
    await pause(a, false);
    await wait(a, 'intro');
    await lead(a, '成長の記録');
    assert.equal(await raw(), won);
    await click(a, '#continueGame');
    await wait(a, 'result');
    assert.equal(await raw(), won);
    // Both ask to reset. The second (now stale) prompt must not erase the new run.
    for (const p of [a, b]) {
      await click(p, '#reset');
      await p.locator('#dialogbody.confirm').waitFor();
    }
    await click(b, '#dialogbody .primary');
    await wait(b, 'ready');
    const second = await raw();
    assert.notEqual(JSON.parse(second).key, JSON.parse(first).key);
    if (await a.locator('#dialog[open]').count()) await click(a, '#dialogbody .primary');
    await wait(a, 'intro');
    await lead(a, '次のスピン');
    assert.equal(await raw(), second);
    await click(b, '#pace');
    for (let turn = 0; turn < 99; turn++) {
      const state = await phase(b);
      if (state === 'jobReady') break;
      if (state === 'spin' || state.endsWith('Spin')) {
        await wait(b, 'result', 'battleResult', 'examResult');
      } else if (state === 'fork') await click(b, '#forkoptions button');
      else if (state === 'examSelect') await click(b, '#examChoices button');
      else await click(b, '#spin');
    }
    await wait(b, 'jobReady');
    await lead(a, '未来からの手紙');
    const unopened = await saved();
    assert.equal(unopened.log.length, 12);
    const clue = bookmark({ ...unopened, reserved: { job: 1 } });
    for (const job of JOBS) assert.deepEqual(bookmark({ ...unopened, reserved: { job: job.id } }), clue);
    await click(b, '#spin');
    await wait(b, 'jobResult');
    await lead(a, '人生カードへ');
    const read = await saved();
    for (const job of JOBS) assert.equal(bookmark({ ...read, life: { ...read.life, job } }).role.id, job.id);
    assert.equal((await saved('album')).length, 1);
    await click(b, '#spin');
    await wait(b, 'ending');
    await a.locator('#continueGame').waitFor({ state: 'hidden' });
    assert.equal(await raw(), null);
    assert.match(await a.locator('#lobby .lead').innerText(), /何者になる/);
    // B still shows a previous ticket. Again must not discard A's new run.
    await click(a, '#start');
    await wait(a, 'ready');
    const third = await raw();
    assert.notEqual(JSON.parse(third).key, JSON.parse(second).key);
    await click(b, '#again');
    await b.locator('#dialogbody.confirm').waitFor();
    await click(b, '#dialogbody .secondary');
    assert.equal(await raw(), third);
    assert.equal((await saved('album')).length, 1);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      mobile ? 'touch' : 'mouse',
      'two tabs · locked roll, resume, stale reset, 100 sealed/revealed portraits, ending, retry protected',
    );
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
