// Local test pages use their actual DEV URLs and content policy. No scenario
// seed, localStorage access, audio or input instrumentation ships with a game.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const tests = {
  async 'sky-stack'({ p, press, pause, touch }) {
    const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('sky-stack-v1')));
    await p.evaluate(() =>
      localStorage.setItem(
        'sky-stack-v1',
        JSON.stringify({ best: 14, history: [{ score: 14, combo: 2, time: 1240 }], sound: true }),
      ),
    );
    await p.reload();
    assert.equal(await p.textContent('#menuBest'), '14');
    await press('#start');
    await p.waitForTimeout(760);
    if (touch) await p.touchscreen.tap(148, 185);
    else await p.keyboard.press('Space');
    await p.locator('#score:text-is("1")').waitFor();
    await pause();
    // Re-enter from the pause menu so the miss is at a known position.
    await press('asobi-controls nav [data-panel=pause]');
    await press('asobi-controls dialog button:has-text("記録せずタイトルへ")');
    assert.equal((await data()).history.length, 1);
    await press('#start');
    await p.keyboard.press('Space');
    await press('#review');
    assert.ok((await p.textContent('#verdict')).includes('早い'));
    await p.locator('#cursor').focus();
    await p.keyboard.press('Home');
    assert.equal(await p.inputValue('#cursor'), '0');
    await press('#hold');
    await p.waitForTimeout(146);
    assert.ok(Number(await p.inputValue('#cursor')) > 0);
    await press('#leave');
    await press('#reviews');
    assert.equal(await p.locator('#recordList>div').count(), 2);
    await press('#closeHistory');
    await press('#retry');
    await p.locator('#sky[data-mode=play]').waitFor();
    assert.equal((await data()).best, 14);
    assert.equal((await data()).history.length, 2);
  },
};
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const ids = process.argv.slice(2);
  for (const id of ids.length ? ids : Object.keys(tests))
    for (const [width, height] of [
      [390, 844],
      [1366, 768],
      [667, 375],
    ]) {
      const touch = width < 1000;
      const p = await browser.newPage({
        viewport: { width, height },
        locale: 'ja-JP',
        isMobile: touch,
        hasTouch: touch,
        reducedMotion: touch ? 'no-preference' : 'reduce',
        serviceWorkers: 'block',
      });
      p.setDefaultTimeout(6600);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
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
      const press = async (selector) => {
        const btn = p.locator(selector).first();
        if (touch) await btn.tap();
        else await btn.click();
      };
      const pause = async () => {
        await press('asobi-controls nav [data-panel=pause]');
        const time = await p.evaluate(() => AsobiRoom.clock.performance.now());
        await p.waitForTimeout(117);
        assert.equal(await p.evaluate(() => AsobiRoom.clock.performance.now()), time);
        await press('asobi-controls footer button.primary');
      };
      await p.goto(url + '/dev/refresh/labs/' + id + '/');
      await p.locator('asobi-controls nav').waitFor();
      assert.equal(await p.locator('asobi-controls nav [data-panel]').count(), 5);
      await tests[id]({ p, touch, press, pause });
      assert.deepEqual(errors, []);
      console.log('PASS', id, width, height);
      await p.close();
    }
} finally {
  await browser?.close();
  server.close();
}
