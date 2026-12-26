// Run without a browser connection to the site. Offline fixture uses the existing DEV routes.
import { preview, life } from './serve.mjs';
import { create, draw, next, finish } from './life-jackpot/forty/engine/index.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, url } = await preview();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const root = 'asobiroom.life-jackpot.forty.v1.',
  dir = process.env.SNAP_DIR;
if (dir) await mkdir(dir, { recursive: true });
const file = async (p, name) => {
  if (dir) {
    await p.screenshot({ path: dir + '/' + name + '.png' });
  }
};
async function walk(seed, skip, fast, manual = false) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1.5 });
  const faults = [];
  p.on('pageerror', (e) => {
    faults.push(e.message);
    console.error(e);
  });
  p.on('request', (r) => {
    if (!r.url().startsWith(url) || r.method() !== 'GET') faults.push(r.url());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.url());
  });
  await p.addInitScript(
    ({ root, seed, skip, fast }) => {
      const native = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) => (a.length === 1 && a instanceof Uint32Array ? ((a[0] = seed), a) : native(a));
      localStorage.setItem(root + 'settings', JSON.stringify({ skip, fast }));
      localStorage.setItem('asobiroom.life-jackpot.album.v1', 'classic-test');
    },
    { seed, skip, fast, root },
  );
  p.setDefaultTimeout(10000);
  await p.goto(url + life);
  await p.waitForTimeout(1050);
  if (!fast) await file(p, 'title');
  await p.tap('#begin');
  await p.waitForTimeout(600);
  if (!fast) await file(p, 'birth');
  let start = Date.now();
  const checkpoint = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), root + 'run');
  if (manual) {
    await p.evaluate(() => {
      for (let j = 0; j < 18; j++) document.getElementById('action').click();
    });
    let row = await checkpoint();
    assert.equal(row.history.length, 1);
    await p.reload();
    await p.tap('#resume');
    assert.deepEqual(await checkpoint(), row);
    await p.waitForTimeout(390);
    await p.keyboard.press('Space');
    await p.waitForSelector('[data-phase=spin]');
    await p.keyboard.press('3');
    await p.keyboard.press('3');
    await p.keyboard.press('p');
    assert.equal(await p.evaluate(() => AsobiRoom.clock.paused), true);
    await p.keyboard.press('p');
    await p.keyboard.press('1');
    await p.keyboard.press('2');
    await p.keyboard.press('s');
    await p.waitForSelector('[data-phase=settled]');
    assert.equal((await checkpoint()).history.length, 2);
  }
  await p.tap('#auto');
  if (!fast) {
    let done = new Set();
    for (let j = 0; j < 1280 && !(await p.isVisible('#ending')); j++) {
      const stage = await p.evaluate(() => [
        document.querySelector('#machine').dataset.phase,
        document.querySelector('#age').textContent,
        document.querySelector('#show').textContent,
        document.querySelector('#options').textContent,
      ]);
      const [phase, age, txt] = stage;
      let name =
        phase === 'choice'
          ? 'choice'
          : phase === 'spin' && age === '22歳'
            ? 'reels'
            : phase === 'settled' && age === '22歳'
              ? 'career'
              : txt.includes('確定')
                ? 'seal'
                : txt.includes('大逆転')
                  ? 'revival'
                  : txt.includes('RUSH')
                    ? 'rush'
                    : phase === 'film'
                      ? 'final-film'
                      : txt.includes('上乗せ')
                        ? 'bonus'
                        : phase === 'reveal' && txt.includes('！')
                          ? 'cutin'
                          : '';
      if (name && !done.has(name)) {
        done.add(name);
        await p.waitForTimeout(240);
        await file(p, name);
      }
      await p.waitForTimeout(415);
    }
  }
  await p.waitForSelector('#ending:not([hidden])', { timeout: fast ? 205000 : 5000 });
  const elapsed = (Date.now() - start) / 1000;
  let s = create(seed);
  while (next(s)) s = draw(s, 0, true);
  const actual = await checkpoint();
  assert.deepEqual(actual.history, s.history);
  assert.equal(actual.complete, true);
  const r = finish(s);
  assert.ok((await p.innerText('#ending')).includes(s.job));
  await p.waitForTimeout(810);
  if (!fast) await file(p, 'final');
  await p.tap('#ending [data-panel=status]');
  assert.equal((await p.locator('#content .record').count()) >= 20, true);
  await p.tap('#back');
  await p.tap('#ending [data-panel=book]');
  await p.getByRole('button', { name: '職業', exact: true }).click();
  assert.equal(await p.locator('#shelf .record').count(), 111);
  if (!fast) await file(p, 'book');
  await p.tap('#back');
  await p.tap('#retry');
  assert.equal((await checkpoint()).history.length, 0);
  assert.equal(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).count, root + 'book'), 1);
  assert.equal(await p.evaluate(() => localStorage.getItem('asobiroom.life-jackpot.album.v1')), 'classic-test');
  assert.deepEqual(faults, []);
  const report = {
    seed,
    skip,
    fast,
    manual,
    elapsed,
    job: s.job,
    rank: r.rank,
    score: r.score,
    draws: s.history.length,
    faults,
  };
  console.log(report);
  if (dir) await writeFile(dir + '/time-' + [seed, +fast, +skip].join('-') + '.json', JSON.stringify(report, null, 2));
  await p.close();
}
try {
  if (process.argv.includes('--normal')) await walk(1317, false, false);
  else {
    await walk(1317, true, true);
    await walk(1317, false, true, true);
  }
} finally {
  await browser.close();
  server.close();
}
