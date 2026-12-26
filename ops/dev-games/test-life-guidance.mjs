// Exercise the guide using real choices. Inspect a pre-drawn sealed result
// from storage in the test only, so either random outcome can test a match.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
import { JOBS } from './life-jackpot/catalog.js';
import { eligibleJobs } from './life-jackpot/rules.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const mobile of [true, false]) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'ja-JP',
      serviceWorkers: 'block',
      reducedMotion: mobile ? 'no-preference' : 'reduce',
    });
    p.setDefaultTimeout(11000);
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
    const go = async () => {
      await p.goto(url + life);
      await p.waitForFunction(
        () => !!document.querySelector('#start').onclick && !!document.documentElement.dataset.asobiRoom,
      );
    };
    const click = async (s) => {
      const b = p.locator(s).first();
      if (mobile) await b.tap();
      else await b.click();
    };
    const close = async () => {
      await click('#close');
      await p.waitForFunction(() => !AsobiRoom.clock.paused);
    };
    const current = () => p.evaluate(() => document.body.dataset.phase);
    const wait = (...states) => p.waitForFunction((ss) => ss.includes(document.body.dataset.phase), states);
    const currentSave = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('asobiroom.life-jackpot.continue.v1')));
    const pin = async (id, start = false) => {
      const before = await currentSave();
      await click(start ? '#bookStart' : '#bookGame');
      await click('.jobTile[data-num="' + id + '"]');
      const sheet = p.locator('#dialogbody.bio');
      assert(await sheet.isVisible());
      assert.equal(await sheet.locator('.fact h3').innerText(), '未発見の職業');
      if (id === 99) {
        assert.deepEqual(
          await sheet.locator('.studyLine b').allTextContents(),
          before?.life.edu === 'p' ? ['架空ルート'] : ['中学校', '高校', '大学', '卒業'],
        );
        assert.equal(await sheet.locator('.studyLine [data-station="pending"]').count(), 0);
        assert(!(await sheet.innerText()).includes(JOBS[98].name));
      }
      if ((await sheet.locator('.primary').innerText()).includes('目標にする')) await click('#dialogbody .primary');
      await close();
      assert.deepEqual(await currentSave(), before, 'pin must not edit or advance the draw');
    };
    const inspect = async (kind) => {
      assert.equal(await p.locator('#pinned').getAttribute('data-path'), kind);
      if (!mobile) {
        assert.equal(await p.locator('#goalLight').count(), 0);
        return;
      }
      await p.waitForFunction(() => !!document.getElementById('goalLight'));
      await p.keyboard.press('p');
      await p.waitForFunction(() => AsobiRoom.clock.paused);
      const photo = () =>
        p.evaluate(() => {
          const c = document.getElementById('goalLight');
          return [c.width * c.height, c.toDataURL()];
        });
      const [pixels, atPause] = await photo();
      assert(pixels > 0 && pixels < 222000);
      await p.waitForTimeout(180);
      assert.equal((await photo())[1], atPause);
      await p.keyboard.press('p');
      await p.waitForFunction(() => !AsobiRoom.clock.paused);
      await p.locator('#goalLight').waitFor({ state: 'detached' });
    };
    await go();
    await pin(99, true);
    await click('#start');
    await wait('ready');
    if (mobile) await click('#pace');
    const advance = async (term) => {
      for (let turn = 0; turn < 90; turn++) {
        const phase = await current();
        if (await term(phase)) return;
        if (phase === 'fork') await click('#forkoptions button');
        else if (phase === 'examSelect') await click('#examChoices button');
        else if (phase === 'spin' || phase.endsWith('Spin'))
          await wait('result', 'examResult', 'battleResult', 'jobResult');
        else await click('#spin');
      }
      assert.fail('did not reach target');
    };
    await advance(async (s) => s === 'fork' && (await currentSave()).index === 4);
    const marks = () => p.locator('#forkoptions [data-road=target] b').allTextContents();
    assert.deepEqual(await marks(), ['中学校へ進む']);
    assert.equal(await p.locator('#forkoptions .useful').count(), 2);
    assert.equal(await p.locator('#forkoptions [aria-label*="目標に合う進路"]').count(), 1);
    await p.reload();
    await click('#continueGame');
    await wait('fork');
    assert.deepEqual(await marks(), ['中学校へ進む']);
    // While the same two cards are on screen, switch to the other career.
    await pin(1);
    assert.deepEqual(await marks(), ['架空の学校を離れるルート']);
    if (mobile) {
      await click('#pace');
      await click('#pace');
      assert.equal(await p.locator('#pace').innerText(), '標準');
    }
    await click('#forkoptions [data-road=target]');
    await wait('ready');
    assert.equal((await currentSave()).life.edu, 'p');
    await inspect('earned');
    await p.reload();
    await click('#continueGame');
    await wait('ready');
    await p.waitForTimeout(125);
    assert.equal(await p.locator('#goalLight').count(), 0, 'plain reload should be quiet');
    await pin(99);
    assert.equal(await p.locator('#pinned').getAttribute('data-path'), 'out');
    await click('#pinned');
    assert.equal(await p.locator('.requirements').getAttribute('data-state'), 'out');
    await close();
    if (mobile) await click('#pace');
    await advance((s) => s === 'jobReady');
    const last = await currentSave();
    await click('#bookGame');
    const filter = p.locator('#dialogbody.jobbook select').last();
    await filter.selectOption('route');
    const actual = await p.locator('.jobTile').evaluateAll((cards) => cards.map((t) => Number(t.dataset.num)));
    const expected = eligibleJobs(last.life.edu, last.stats, last.log).map((i) => i.job.id);
    assert.deepEqual(actual, expected);
    await filter.selectOption('');
    await close();
    if (mobile) {
      await click('#pace');
      await click('#pace');
    }
    await click('#spin');
    await wait('jobSpin');
    await p.evaluate(() => AsobiRoom.pause());
    const sealed = await currentSave();
    const id = sealed.reserved.job;
    assert(expected.includes(id));
    await go();
    await pin(id, true);
    await click('#continueGame');
    await wait('jobReady');
    assert.equal(await p.locator('#pinned').getAttribute('data-path'), 'earned');
    assert.deepEqual(await currentSave(), sealed);
    assert(!(await p.locator('#jobPanel').innerText()).includes(JOBS[id - 1].name));
    await click('#spin');
    await wait('jobResult');
    await inspect('won');
    assert.equal((await currentSave()).life.job.id, id);
    await click('#spin');
    await wait('ending');
    assert.equal(await currentSave(), null);
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem('asobiroom.life-jackpot.album.v1')).length),
      1,
    );
    await click('#again');
    await wait('ready');
    assert.equal(await p.locator('#goalLight').count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      mobile ? 'touch' : 'reduced',
      'switch, route, reload, ' + expected.length + ' eligible jobs, sealed career, qualification, hit, retry',
    );
    await p.close();
  }
} finally {
  await browser?.close();
  server.close();
}
