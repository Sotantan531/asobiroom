// Real concurrent pages on one origin. The player may leave a tab open,
// then continue a different day or return to an outdated reset prompt.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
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
      // Give Chrome the same focused surface as a real tab switch.
      // A background compositor can defer a tap until a spin is over.
      await p.bringToFront();
      const button = p.locator(s).first();
      if (mobile) await button.tap();
      else await button.click();
    };
    const phase = (p) => p.evaluate(() => document.body.dataset.phase);
    const wait = (p, ...phases) =>
      p.waitForFunction((states) => states.includes(document.body.dataset.phase), phases);
    // Read the expected value on the writing tab. A different renderer
    // can still have the previous value until the storage event arrives.
    const raw = (name = 'continue', page = b) =>
      page.evaluate((k) => localStorage.getItem('asobiroom.life-jackpot.' + k + '.v1'), name);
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
    const first = await raw('continue', a);
    await lead(b, '1/12');
    await click(b, '#start');
    await b.locator('#dialogbody.confirm').waitFor();
    await click(b, '#dialogbody .secondary');
    assert.equal(await raw(), first);
    await click(a, '#spin');
    await wait(a, 'spin');
    await pause(a, true);
    const locked = await raw('continue', a);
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
    // Closing the pause menu must abandon the stale spin straight away,
    // without waiting for an obsolete animation to award the result again.
    assert.equal(await phase(a), 'intro', 'changed save must be detected on resume');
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
    const third = await raw('continue', a);
    assert.notEqual(JSON.parse(third).key, JSON.parse(second).key);
    await click(b, '#again');
    await b.locator('#dialogbody.confirm').waitFor();
    await click(b, '#dialogbody .secondary');
    assert.equal(await raw(), third);
    // Returning from a partial replay must also give way to a newer life.
    await click(b, '#toTitle');
    await click(a, '#spin');
    await wait(a, 'spin');
    await click(a, '#instant');
    await wait(a, 'result');
    await lead(b, '成長の記録');
    await click(b, '#continueGame');
    await wait(b, 'result');
    await click(b, '#peek');
    await b.locator('#memories').waitFor();
    await click(a, '#reset');
    await click(a, '#dialogbody.confirm .primary');
    await wait(a, 'ready');
    const fourth = await raw('continue', a);
    assert.notEqual(JSON.parse(fourth).key, JSON.parse(third).key);
    await click(b, '#memoryBack');
    assert.equal(await phase(b), 'intro');
    await lead(b, '次のスピン');
    assert.equal(await raw(), fourth);
    // No shortcut from a stale shared menu may open the old history
    // on top of the new title, even in the same JS task.
    await click(b, '#continueGame');
    await wait(b, 'ready');
    await click(b, 'asobi-controls [data-panel=pause]');
    await b.locator('asobi-controls [data-click=history]').waitFor();
    await click(a, '#spin');
    await wait(a, 'spin');
    await click(a, '#instant');
    await wait(a, 'result');
    const latest = await raw('continue', a);
    assert.equal(JSON.parse(latest).phase, 'result');
    await click(b, 'asobi-controls [data-click=history]');
    assert.equal(await phase(b), 'intro');
    assert.equal(await b.locator('#dialog[open]').count(), 0);
    await lead(b, '成長の記録');
    assert.equal(await raw(), latest);
    assert.equal((await saved('album')).length, 1);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      mobile ? 'touch' : 'mouse',
      'two tabs · locked roll, resume, stale reset, 100 sealed/revealed portraits, ending, retry, paused shortcuts, partial replay protected',
    );
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
