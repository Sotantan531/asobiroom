// Use the exact ZIP, even on managed browsers which prohibit file: navigation.
// Only the initial document is served. Turn the browser offline after each load.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const html = execFileSync(
  'python3',
  [
    '-c',
    `
import runpy,sys,zipfile
build=runpy.run_path('build-life-preview.py')
with zipfile.ZipFile(build['DEST']) as z:
 assert z.namelist()==['life-jackpot-dev.html']
 data=z.read(z.namelist()[0])
 assert data==build['page']().encode(), 'rebuild the offline preview'
 sys.stdout.buffer.write(data)
`,
  ],
  { cwd: fileURLToPath(new URL('.', import.meta.url)), maxBuffer: 3 * 1024 * 1024 },
);
const path = '/life-jackpot-dev.html';
const server = createServer((req, res) => {
  if (req.method !== 'GET' || req.url.split('?')[0] !== path) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const game = 'http://127.0.0.1:' + server.address().port + path;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const phone of [true, false]) {
    const p = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      hasTouch: phone,
      isMobile: phone,
      locale: 'ja-JP',
      reducedMotion: phone ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
    });
    const errors = [];
    let visits = 0;
    p.setDefaultTimeout(11500);
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 250));
    });
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 250)));
    await p.route('**/*', (r) => {
      const src = r.request().url();
      if ([game, game + '?', game + '?effects=1'].includes(src) && r.request().resourceType() === 'document') {
        visits++;
        return r.continue();
      }
      errors.push('not a document ' + src.slice(0, 118));
      return r.abort();
    });
    const tap = (sel) => p.locator(sel).first()[phone ? 'tap' : 'click']();
    async function boot(go) {
      await p.context().setOffline(false);
      await Promise.all([p.waitForEvent('load'), go()]);
      await p.context().setOffline(true);
      await p.waitForFunction(
        () =>
          !!document.getElementById('start')?.onclick &&
          document.documentElement.dataset.asobiRoom === 'life-jackpot',
      );
      assert.equal(await p.locator('asobi-controls nav [data-panel]').count(), 5);
    }
    const phase = () => p.evaluate(() => document.body.dataset.phase);
    const wait = (next) => p.waitForFunction((s) => document.body.dataset.phase === s, next);
    const saved = (what) =>
      p.evaluate((n) => JSON.parse(localStorage.getItem('asobiroom.life-jackpot.' + n + '.v1')), what);
    await boot(() => p.goto(game));
    await tap('#start');
    await wait('ready');
    await tap('asobi-controls [data-panel=audio]');
    assert.equal(await p.locator('asobi-controls .hint').innerText(), 'この試遊版の音量を調整します。');
    await tap('asobi-controls [data-action=mute]');
    assert(await p.evaluate(() => AsobiRoom.levels.muted));
    await tap('asobi-controls [data-action=mute]');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !AsobiRoom.clock.paused);
    await tap('#spin');
    await wait('spin');
    await tap('#instant');
    await wait('result');
    const before = await saved('continue');
    await boot(() => p.reload());
    await tap('#continueGame');
    await wait('result');
    assert.deepEqual((await saved('continue')).log, before.log);
    const seen = new Set();
    for (let k = 0; k < 120; k++) {
      const now = await phase();
      seen.add(now);
      if (now === 'ending') break;
      if (now === 'fork') await tap('#forkoptions button');
      else if (now === 'examSelect') await tap('#examChoices button');
      else if (now === 'spin') await tap('#instant');
      else if (!now.endsWith('Spin')) await tap('#spin');
      if (now === 'spin' || now.endsWith('Spin'))
        await p.waitForFunction(() => /result$/i.test(document.body.dataset.phase));
      else await p.waitForFunction((s) => document.body.dataset.phase !== s, now);
    }
    for (const step of ['fork', 'examResult', 'battleResult', 'jobResult', 'ending']) assert(seen.has(step), step);
    const album = await saved('album');
    assert.equal(album.length, 1);
    assert.equal(album[0].log.length, 12);
    await tap('#melodyPlay');
    await p.locator('#cardMemory').waitFor();
    await p.waitForFunction(() => document.getElementById('melodyLine').value === '1');
    await tap('#melodyPlay');
    assert(await p.isHidden('#cardMemory'));
    await tap('#ticket');
    const age = p.locator('#memoryAge');
    assert.equal(await p.locator('#ageKeys i').count(), 13);
    await age.focus();
    await p.keyboard.press('End');
    assert.equal(await age.inputValue(), '12');
    await p.keyboard.press('Home');
    assert.equal(await age.inputValue(), '0');
    await tap('#toMovie');
    await p.waitForSelector('#previewFilm:enabled');
    const playLabel = await p.getAttribute('#previewFilm', 'aria-label');
    if (phone) assert.equal(playLabel, '再生');
    if (playLabel === '再生') await tap('#previewFilm');
    await p.waitForFunction(() => document.getElementById('filmTime').valueAsNumber > 2);
    await tap('#clipBack');
    await tap('#memoryBack');
    await tap('#again');
    await wait('ready');
    const run = await saved('continue');
    await tap('asobi-controls [data-panel=more]');
    await boot(() => tap('asobi-controls a[href="?effects=1"]'));
    for (const [name, kind] of [
      ['全リールフリーズ', 'freeze'],
      ['FEVER 突入', 'fever'],
    ]) {
      if (kind === 'fever') await tap('#effectsMenu');
      const controls = p.locator('.effects-menu select');
      await controls.nth(1).selectOption({ label: name });
      await controls.nth(2).selectOption('2');
      await tap('.effects-menu .spin');
      await wait('spin');
      if (!phone) {
        await p.waitForSelector('#fxlayer[data-show=true][data-kind=' + kind + ']');
        await tap('#instant');
      }
      await wait('result');
      if (phone) assert.equal(await p.locator('#fxlayer').getAttribute('data-kind'), null);
      const actual = (await p.locator('#stats .stat b').allTextContents()).map(Number);
      assert.deepEqual(actual, kind === 'fever' ? [3, 4, 5, 6, 7, 8] : [10, 12, 14, 16, 18, 20]);
    }
    assert.deepEqual(await saved('album'), album);
    assert.deepEqual(await saved('continue'), run);
    await tap('asobi-controls nav [data-panel=home]');
    await boot(() => tap('asobi-controls dialog a.primary'));
    assert.equal(await phase(), 'intro');
    assert(await p.isVisible('#continueGame'));
    assert.deepEqual(errors, []);
    assert.equal(visits, 4);
    console.log(
      'PASS',
      phone ? 'touch' : 'mouse',
      'offline from ZIP, save/reload, all 12 turns, film, viewer, title, only',
      visits,
      'local HTML requests',
    );
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
