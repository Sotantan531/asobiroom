// Use a normal saved game before the school choice. No developer hooks or forced results.
import { preview, life } from './serve.mjs';
import { create, draw, next, previewExam } from './life-jackpot/forty/engine/index.js';
import { rating, tiers } from './life-jackpot/forty/engine/growth.js';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const key = 'asobiroom.life-jackpot.forty.v1.';
export function atSchool(age = 18, track = 1, seed = 3, school = 0) {
  let s = { ...create(seed), runId: 'school-test' };
  while (next(s).age < age) {
    const a = next(s).age;
    s = draw(s, a === 16 ? track : a === 18 ? school : 0, true);
  }
  return s;
}
export async function resume(p, s, fast = false) {
  await p.evaluate(
    ({ key, s, fast }) => {
      localStorage.setItem(key + 'run', JSON.stringify(s));
      localStorage.setItem(key + 'settings', JSON.stringify({ fast }));
    },
    { key, s, fast },
  );
  await p.reload();
  await p.tap('#resume');
  await p.waitForTimeout(400);
}
async function schools() {
  const dir = process.env.SNAP_DIR;
  if (dir) await mkdir(dir, { recursive: true });
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { server, url } = await preview();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1.5,
    hasTouch: true,
    isMobile: true,
  });
  const faults = [],
    evidence = [];
  p.setDefaultTimeout(12500);
  p.on('pageerror', (e) => {
    faults.push(e.message);
    console.error(e);
  });
  p.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.url());
  });
  const snap = async (n) => {
    if (dir) await p.screenshot({ path: dir + '/' + n + '.png' });
  };
  const wait = (phase) => p.waitForSelector('[data-phase=' + phase + ']');
  const act = () => p.tap('#action');
  const pick = (i) => p.tap('[data-option="' + i + '"]');
  const checkpoint = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k + 'run')), key);
  async function layout(sel) {
    const warnings = await p.evaluate(
      (sel) =>
        [...document.querySelectorAll(sel)]
          .filter((e) => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2))
          .map((e) => [e.className, e.innerText, e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]),
      sel,
    );
    if (warnings.length) faults.push(warnings);
  }
  async function check(age, track, choice, seed, capture = '', stopAt = '') {
    const s = atSchool(age, track, seed);
    const expected = draw(s, choice),
      h = expected.history.at(-1),
      x = h.exam;
    assert.equal(previewExam(s, choice).border, x.border);
    await resume(p, s, !capture);
    await act();
    if (age === 18) {
      await pick(0);
      await p.waitForSelector('.college .reselect');
      if (capture) await snap(capture + '-choices');
      await layout('#options,#options button');
      await pick(4);
      await pick(0);
      await pick([0, 3, 4, 5].indexOf(choice));
    } else if (age !== 19) {
      if (capture) await snap(capture + '-choices');
      await pick(choice);
    }
    await wait('ready');
    await layout('.subject,.subject strong,#caption');
    assert.equal(await p.locator('#papers .subject').count(), x.papers[0].subjects.length);
    assert.doesNotMatch(await p.innerText('#caption'), /undefined|NaN/);
    if (capture) await snap(capture + '-ready');
    await p.evaluate(() => {
      window.beats = [];
      const el = document.getElementById('machine');
      new MutationObserver(() => {
        window.beats.push([el.dataset.beat, performance.now()]);
      }).observe(el, { attributes: true, attributeFilter: ['data-beat'] });
    });
    for (const [i, paper] of x.papers.entries()) {
      await act();
      await wait('spin');
      assert.equal(await p.locator('#drums').count(), 0);
      assert.equal(await p.isVisible('#bank'), false);
      assert.deepEqual(
        await p.locator('.subject strong').allTextContents(),
        paper.subjects.map((g) => g.label),
      );
      await p.waitForTimeout(capture ? 650 : 90);
      await act();
      await p.evaluate(() => {
        for (let j = 0; j < 12; j++) document.querySelector('#action').click();
      });
      if (x.papers[i + 1]) {
        await wait('between');
        assert.deepEqual(
          await p.locator('.subject b').allTextContents(),
          paper.subjects.map((g) => String(g.points)),
        );
        if (capture) await snap(capture + '-common');
        if (stopAt === 'break') {
          await p.tap('#skip');
          break;
        }
      }
    }
    if (capture && (!h.success || h.revival)) {
      await p.waitForSelector('[data-beat=lost]');
      await p.waitForTimeout(570);
      await snap(capture + '-lost');
      if (h.revival) {
        await p.waitForSelector('[data-beat=hush]');
        await p.waitForSelector('[data-beat=pulse]');
        await p.waitForSelector('[data-beat=break] .metal');
        await p.waitForTimeout(550);
        await snap(capture + '-revival');
      }
    }
    await p.waitForSelector('[data-phase=settled]', { timeout: 27000 });
    if (capture) await snap(capture + '-result');
    const verdict = await p.innerText('.verdict'),
      beats = await p.evaluate(() => window.beats);
    const delta = (n) => Math.round(beats.find((b) => b[0] === n)[1] - beats[0][1]);
    const delay = h.revival && capture ? delta('break') : null;
    if (delay) assert(delay >= 5100);
    assert.equal(verdict, x.waitlist ? '補欠合格' : x.extra ? '追試合格' : h.success ? '合格' : '不合格');
    if (!h.success) assert(!beats.some((b) => b[0] === 'break'));
    assert.deepEqual((await checkpoint()).history, expected.history);
    assert.deepEqual(
      await p.locator('#bank .tier').allTextContents(),
      expected.talents.map((n) => rating(n).rank),
    );
    await layout('.ability .badge,#caption');
    await p.tap('#report');
    assert.equal(await p.locator('.marks>div').count(), x.papers.flatMap((p) => p.subjects).length);
    if (capture) await snap(capture + '-marks');
    await p.tap('#back');
    await p.reload();
    await p.tap('#resume');
    assert.equal(await p.innerText('.verdict'), verdict);
    assert.deepEqual((await checkpoint()).history, expected.history);
    const observed = {
      seed,
      age,
      kind: x.kind,
      school: x.school,
      reels: x.papers.map((u) => u.subjects.length),
      score: x.total,
      line: x.border,
      verdict,
      delay,
    };
    evidence.push(observed);
    console.log(JSON.stringify(observed));
  }
  try {
    await p.goto(url + life);
    await p.waitForTimeout(550);
    for (const [i, [rank, n]] of tiers.entries()) {
      assert.equal(rating(n).rank, rank);
      if (i) assert.equal(rating(n - 1).rank, tiers[i - 1][0]);
    }
    await check(18, 1, 0, 3, 'science');
    await check(18, 0, 0, 1, 'arts');
    await check(15, 0, 2, 5, 'high');
    await check(15, 0, 0, 8);
    await check(15, 0, 1, 32);
    for (const track of [0, 1]) {
      await check(16, track, track, 4, track ? 'course' : '');
      for (const choice of [3, 4, 5]) await check(18, track, choice, 5);
      await check(19, track, 0, 5);
    }
    await check(18, 1, 0, 3, '', 'break');
    console.log({ faults });
    assert.deepEqual(faults, []);
    if (dir) await writeFile(dir + '/exams.json', JSON.stringify(evidence, null, 2) + '\n');
  } catch (e) {
    await snap('error');
    console.log(faults);
    throw e;
  } finally {
    await browser.close();
    server.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await schools();
