// Real button presses, real draws, local HTTP. No API calls or test scores.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { choices, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const game of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['baseball-jackpot', 'dungeon-jackpot']) {
    assert.ok(Object.hasOwn(choices, game));
    for (const [width, height] of [
      [390, 844],
      [1366, 768],
      [667, 375],
    ]) {
      const touch = width < 1000;
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: touch,
        hasTouch: touch,
        locale: 'ja-JP',
        reducedMotion: touch ? 'no-preference' : 'reduce',
        serviceWorkers: 'block',
      });
      p.setDefaultTimeout(8100);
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
      const press = async (sel) => {
        const b = p.locator(sel).first();
        if (touch) await b.tap();
        else await b.click();
      };
      const current = () => p.evaluate(() => document.body.dataset.phase);
      const saved = () =>
        p.evaluate((key) => JSON.parse(localStorage.getItem(key)), 'asobiroom.' + game + '.career.v1');
      const wait = (phase) => p.locator('body[data-phase="' + phase + '"]').waitFor();
      await p.goto(url + '/dev/refresh/labs/' + game + '/');
      await p.locator('asobi-controls nav').waitFor();
      assert.equal(await p.locator('asobi-controls [data-panel]').count(), 5);
      await press('#start');
      await press('.option');
      await wait('ready');
      if (touch) {
        await press('#spin');
        const v = (await saved()).backup.draw.pending;
        await press('asobi-controls nav [data-panel=pause]');
        const now = await p.evaluate(() => AsobiRoom.clock.performance.now());
        await p.waitForTimeout(152);
        assert.equal(await p.evaluate(() => AsobiRoom.clock.performance.now()), now);
        await p.reload();
        await press('#resume');
        await press('#skip');
        await wait('result');
        assert.deepEqual((await saved()).backup.log[0].v, v);
      }
      let replayed = false;
      for (let i = 0; i < 185; i++) {
        const phase = await current();
        if (phase === 'ending') break;
        if (phase === 'choose') {
          await press('.option');
          continue;
        }
        if (phase === 'spin') {
          await press('#skip');
          await wait('result');
          continue;
        }
        if (phase === 'verdict' && !replayed && (await p.locator('#watch').isVisible())) {
          const before = await saved();
          await press('#watch');
          await wait('replay');
          await press('#spin');
          await wait('verdict');
          assert.deepEqual(await saved(), before);
          replayed = true;
          continue;
        }
        await press('#spin');
        if (phase !== 'ready') await p.waitForTimeout(145);
      }
      await wait('ending');
      const { past, backup } = await saved();
      assert.equal(backup, null);
      if (game === 'baseball-jackpot') {
        assert.equal(past.log.length, 16);
        assert.equal(past.log.filter((e) => e.duel).length, 9);
        assert.equal(past.career.wins, past.log.filter((e) => e.duel && e.duel.outcome !== 'OUT').length);
        assert.ok(replayed);
      }
      await press('#endhistory');
      await press('#close');
      const [download] = await Promise.all([p.waitForEvent('download'), press('#save')]);
      assert.equal(await download.failure(), null);
      await press('#again');
      await wait('choose');
      assert.equal((await saved()).backup.log.length, 0);
      assert.deepEqual(errors, []);
      console.log(game, width, height, 'PASS · loop, records, image, retry');
      await p.close();
    }
  }
} finally {
  await browser?.close();
  server.close();
}
