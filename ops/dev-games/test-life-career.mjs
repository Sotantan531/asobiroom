// Final envelope, real input and checkpoint recovery. Never write test records outside localhost.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JOBS, EDU, labels } from './life-jackpot/catalog.js';
import { drawJob, eligibleJobs, jobChances } from './life-jackpot/rules.js';
import { forecast, percent } from './life-jackpot/prospects.js';
import { rowsAt } from './life-jackpot/career.js';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
let forecasts = 0;
for (const route of Object.keys(EDU)) {
  for (let turns = 1; turns <= 24; turns++) {
    const stats = labels.map((_, i) => 12 + ((turns * (15 + i * 11)) % 229));
    const log = Array.from({ length: 12 }, (_, i) => ({ battle: i < turns % 5 ? { win: true } : null }));
    const pool = eligibleJobs(route, stats, log),
      full = jobChances(pool);
    for (const rate of [0, 1, 2, 3]) {
      const done = (job) => rate !== 0 && job.id % rate === 0;
      const book = Object.fromEntries(full.filter((f) => done(f.job)).map((f) => [f.job.id, 1]));
      const chance = forecast(route, stats, log, book);
      assert.deepEqual(chance.items, full);
      assert.equal(chance.unseen, full.filter((f) => !done(f.job)).length);
      assert.equal(chance.wins, turns % 5);
      assert.equal(chance.slots, 1e6 - full.filter((f) => done(f.job)).reduce((s, f) => s + f.count, 0));
      assert.equal(Math.round(parseFloat(percent(chance.slots)) * 10000), chance.slots);
      forecasts++;
    }
  }
}
// A face can never disappear at a seam, including rolls that restart after a false stop.
let poses = 0;
for (let z = 0; z <= 23 * 1024; z++) {
  const p = z / 1024,
    faces = rowsAt(p, 24);
  assert(faces.length >= 1 && faces.length <= 3);
  assert.equal(new Set(faces.map((f) => (f.k + 3) % 3)).size, faces.length);
  for (const h of [42, 114, 322, 640]) {
    let y = 0;
    for (const face of [...faces].reverse()) {
      assert.equal(Math.max(0, Math.round(face.top * h)), y);
      y = Math.min(h, Math.round(face.bottom * h));
    }
    assert.equal(y, h);
    if (Number.isInteger(p)) assert.equal(faces.find((f) => f.top < 0.5 && f.bottom > 0.5).slot, p);
  }
  poses++;
}

const { url, server } = await preview();
const storage = 'asobiroom.life-jackpot.';
const game = url + life;
const errors = [];
let browser, career;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const [input, width, height] of [
    ['swipe', 390, 844],
    ['mouse', 1366, 768],
    ['tap', 320, 568],
    ['key', 844, 390],
  ]) {
    const touch = input !== 'mouse';
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: touch ? 2 : 1,
      locale: 'ja-JP',
      reducedMotion: input === 'key' ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(10000);
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(url + '/')
      )
        return r.continue();
      errors.push(r.request().url());
      return r.abort();
    });
    const phase = () => page.evaluate(() => document.body.dataset.phase);
    const wait = (name) => page.waitForFunction((s) => s === document.body.dataset.phase, name);
    const read = (name) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage + name + '.v1');
    const snapshot = () => read('continue');
    const click = (s) => page.locator(s).first().click();
    const load = async () => {
      await page.goto(game);
      await page.waitForFunction(() => !!document.querySelector('#start').onclick);
    };
    await load();
    if (!career) {
      await click('#start');
      await wait('ready');
      for (let i = 0; i < 120; i++) {
        const was = await phase();
        if (was === 'jobReady') break;
        const selector =
          { fork: '#forkoptions button', examSelect: '#examChoices button', spin: '#instant' }[was] || '#spin';
        await click(selector);
        if (was.toLowerCase().endsWith('spin'))
          await page.waitForFunction(() => /result$/i.test(document.body.dataset.phase));
        else await page.waitForFunction((s) => s !== document.body.dataset.phase, was);
      }
      await wait('jobReady');
      career = await snapshot();
      assert.equal(career.log.length, 12);
    } else {
      // Replay this real save in a fresh local profile. Vary the already collected jobs.
      await page.evaluate(
        ({ career, storage, input }) => {
          localStorage.setItem(storage + 'continue.v1', JSON.stringify(career));
          const book = Object.fromEntries(
            Array.from({ length: 100 }, (_, i) => [i + 1, 1]).filter(([id]) => input === 'key' || !(id % 3)),
          );
          localStorage.setItem(storage + 'jobs.v1', JSON.stringify(book));
        },
        { career, storage, input },
      );
      await load();
      await click('#continueGame');
      await wait('jobReady');
    }
    const first = await snapshot(),
      book = (await read('jobs')) || {};
    const forecasted = forecast(first.life.edu, first.stats, first.log, book);
    const strip = page.locator('#jobRarity');
    assert((await strip.innerText()).includes(forecasted.unseen ? percent(forecasted.slots) : 'すべて発見済み'));
    const box = page.locator('#envelope');
    await box.waitFor();
    await click('#offers');
    const odds = await page
      .locator('.jobOffer')
      .evaluateAll((rows) =>
        Object.fromEntries(rows.map((e) => [e.dataset.job, e.querySelector('b').textContent])),
      );
    await click('#close');
    await page.waitForFunction(() => !AsobiRoom.clock.paused);
    await page.evaluate(() => document.fonts.ready);
    const cdp = await page.context().newCDPSession(page);
    const act = async (verb, x = 0.5) => {
      const b = await box.boundingBox();
      const at = { x: b.x + b.width * x, y: b.y + b.height * 0.5 };
      if (touch)
        return cdp.send('Input.dispatchTouchEvent', {
          type: 'touch' + verb,
          touchPoints: ['Start', 'Move'].includes(verb) ? [{ ...at, id: 0 }] : [],
        });
      if (verb === 'Start') {
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
      }
      if (verb === 'Move') await page.mouse.move(at.x, at.y, { steps: 4 });
      if (verb === 'End') await page.mouse.up();
    };
    await act('Start', 0.26);
    await act('Move', 0.4);
    await act('End');
    await wait('jobReady');
    assert.deepEqual(await snapshot(), first);
    if (touch) {
      await act('Start', 0.1);
      await act('Move', 0.84);
      await act('Cancel');
      await wait('jobReady');
      assert.deepEqual(await snapshot(), first);
    }
    await act('Start', 0.3);
    await act('Move', 0.63);
    await page.keyboard.press('p');
    await page.waitForFunction(() => AsobiRoom.clock.paused);
    await act('End');
    await page.keyboard.press('p');
    await page.waitForFunction(() => !AsobiRoom.clock.paused);
    await wait('jobReady');
    assert.deepEqual(await snapshot(), first);
    if (input === 'swipe') {
      await act('Start', 0.25);
      await act('Move', 0.6);
      await page.setViewportSize({ width: height, height: width });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await act('End');
      await page.setViewportSize({ width, height });
      await wait('jobReady');
      assert.deepEqual(await snapshot(), first);
    }
    if (input === 'tap') await box.tap();
    else if (input === 'key') {
      await box.focus();
      await page.keyboard.press('Enter');
    } else {
      await act('Start', input === 'swipe' ? 0.79 : 0.27);
      await act('Move', input === 'swipe' ? 0.34 : 0.83);
      await act('End');
    }
    await wait('jobSpin');
    const draw = (await snapshot()).reserved;
    assert.equal(draw.job, drawJob(first.life.edu, first.stats, draw.draw / 1e6, first.log).id);
    if (input === 'swipe') {
      await page.reload();
      await click('#continueGame');
      await wait('jobReady');
      assert.deepEqual((await snapshot()).reserved, draw);
      await box.tap();
      await wait('jobSpin');
      assert.deepEqual((await snapshot()).reserved, draw);
      await click('#spin');
    }
    await wait('jobResult');
    const job = JOBS[draw.job - 1];
    const chosen = await snapshot();
    assert.equal(chosen.life.job.id, job.id);
    assert.equal((await read('jobs'))[job.id], (book[job.id] || 0) + 1);
    assert.equal(await page.locator('#jobCanvas').getAttribute('aria-label'), '就職先　' + job.name);
    assert((await strip.innerText()).endsWith(odds[job.id]));
    assert.deepEqual(
      await page.locator('#jobName b').allTextContents(),
      job.ids.map((i) => labels[i] + ' ' + first.stats[i]),
    );
    assert(await box.isHidden());
    await click('#spin');
    await wait('ending');
    assert.equal((await read('album')).length, 1);
    assert.equal(await snapshot(), null);
    await click('#again');
    await wait('ready');
    assert.equal((await snapshot()).log.length, 0);
    await page.close();
    console.log('PASS', input, 'cancel, pause, receipt, one award and replay');
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS',
    forecasts,
    'career forecasts,',
    poses,
    'drum positions × 4 heights, one real run + 3 resumed profiles',
  );
} finally {
  await browser?.close();
  server.close();
}
