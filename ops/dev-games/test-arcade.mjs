// Local test pages use their actual DEV URLs and content policy. No scenario
// seed, localStorage access, audio or input instrumentation ships with a game.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview, enginePaths, spatial } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const tests = {
  async 'sector-04'({ p, touch, press, pause }) {
    // Fixed light cycle and near spawn, with normal input, rendering,
    // collision and capture logic. The DEV fixture has no network records.
    p.setDefaultTimeout(49000);
    await p.locator('#start:enabled').waitFor();
    await press('[data-difficulty=hard]');
    await press('#settings');
    await p.locator('input[name=sensitivity]').fill('135');
    await press('#options .primary');
    await p.waitForFunction(() => !document.getElementById('options').open);
    await p.evaluate(() => {
      Math.random = () => 0.001;
    });
    await press('#start');
    const stick = await p.locator('#stick').boundingBox();
    const x = stick.x + stick.width * 0.14;
    const y = stick.y + stick.height / 2;
    if (touch) {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await p.waitForFunction(() => document.getElementById('here').innerText.includes('廊下'));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    } else {
      await p.keyboard.down('a');
      await p.waitForFunction(() => document.getElementById('here').innerText.includes('廊下'));
      await p.keyboard.up('a');
    }
    await p.locator('#result').waitFor();
    assert.equal(await p.locator('#verdict').textContent(), '捕食された');
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem('asobiroom.sector04.escapes.v1')).hard.attempts),
      1,
    );
    await press('#retry');
    await pause();
    await press('#align');
    assert.match(await p.locator('#here').textContent(), /01.*安全室/);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('sector04-blackout')).sensitivity), 135);
  },
  async 'trick-shot-room'({ p, press, pause }) {
    const key = 'trick-shot-room-hanger-01-v1';
    const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    async function aim(strength) {
      if (!(await p.isVisible('#force'))) await press('#fineMode');
      await p.fill('#force', String(strength));
      await press('#cast');
    }
    await press('[data-level="1"]');
    await press('#trial');
    await aim(85);
    await press('#inspect:enabled');
    await press('#runFilm');
    await pause();
    await press('#freeze');
    await press('#side');
    await press('#dialIn');
    assert.equal(await p.inputValue('#force'), '85');
    await aim(139);
    await p.locator('#study.caught').waitFor();
    assert.equal(await p.textContent('#flightStatus'), '成功');
    assert.equal(await read(), null);
    await press('#compare:enabled');
    assert.equal(await p.getAttribute('#scope', 'aria-pressed'), 'false');
    await press('#past');
    assert.equal(await p.textContent('#flightStatus'), 'ミス');
    await press('#newer');
    await press('#leaveFilm');
    await press('[data-level="1"]');
    await press('#start');
    await aim(139);
    await press('#finishStudy');
    await press('#leaveFilm');
    await press('#retry');
    assert.equal((await read()).history.length, 1);
    assert.equal(await p.textContent('#throws'), '0');
  },
  async 'medal-pusher'({ p, press, pause }) {
    await p.locator('#start:enabled').waitFor();
    assert.equal(p.workers().length, 1);
    await press('#start');
    await p.locator('#aimL').fill('-22');
    await p.locator('#aimR').fill('18');
    assert.equal(await p.textContent('#angleL'), '-22°');
    assert.equal(await p.textContent('#angleR'), '+18°');
    await press('#dropL');
    await press('#dropR');
    await press('#view');
    assert.equal(await p.textContent('#angle'), '斜め');
    await pause();
    await press('#finish');
    await p.locator('#results:visible').waitFor();
    const stat = () => p.locator('#details > div:first-child dd').textContent();
    assert.equal(await stat(), '2枚');
    await press('#resume');
    await press('#finish');
    assert.equal(await stat(), '2枚');
    await press('#retry');
    await p.locator('#play:visible').waitFor();
    assert.equal(await p.inputValue('#aimL'), '0');
    await press('#finish');
    assert.equal(await stat(), '0枚');
    await press('#quit');
    await p.locator('#start:enabled').waitFor();
  },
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
  browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    executablePath: process.env.CHROMIUM || undefined,
  });
  const cache = process.env.ASOBI_CDN;
  const ids = process.argv.slice(2);
  if (!cache && !ids.length) console.log('SKIP 3D tests. Set ASOBI_CDN to the local engine cache.');
  if (!cache && ids.some((id) => spatial.has(id))) throw new Error('Set ASOBI_CDN to the engine cache.');
  for (const id of ids.length ? ids : Object.keys(tests).filter((id) => cache || !spatial.has(id)))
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
      p.setDefaultTimeout(spatial.has(id) ? 49000 : 6600);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await p.context().route('**/*', (r) => {
        const name = enginePaths.find((file) => r.request().url() === 'https://cdn.jsdelivr.net/npm/' + file);
        if (name && spatial.has(id))
          return r.fulfill({
            path: resolve(cache, name),
            contentType: 'text/javascript',
            headers: { 'Access-Control-Allow-Origin': '*' },
          });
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
