// CHROMIUM=/usr/bin/chromium node ops/dev-games/test-forty-lab.mjs
// --isolated swaps the cabinet bridge for a test double, for UI development
// before integration only. The default run uses the real game and timelines.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { life, preview } from './serve.mjs';
import { before } from './life-jackpot/forty/lab.js';
import { AGES, draw, EVENTS, ENDINGS, finish, MODES } from './life-jackpot/forty/engine/index.js';
import { previewEnding } from './life-jackpot/forty/engine/preview.js';
import { cuts, omens, freezes, seals, locations } from './life-jackpot/forty/direction.js';
import { symbols } from './life-jackpot/forty/reels/atlas.js';
import { musicList, soundList } from './life-jackpot/forty/audio/index.js';

for (const e of EVENTS) {
  const s = before(777, e.age, e);
  assert.equal(AGES[s.history.length], e.age);
  if (e.job) assert.equal(s.job, e.job, e.title);
  assert.equal(draw(s, 0, false, { event: e.id }).history.at(-1).id, e.id);
}
for (const e of ENDINGS) assert.equal(finish(previewEnding(e.name, 4294967295)).ending, e.name);
const isolated = process.argv.includes('--isolated');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const { server, url } = await preview();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const issues = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => issues.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text());
  });
  page.on('request', (req) => {
    if (req.method() !== 'GET' || !req.url().startsWith(url + '/')) issues.push(req.method() + ' ' + req.url());
  });
  if (isolated) {
    await page.route('**/forty/main.js', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: `
    import {draw} from './engine/index.js';
    import {createAudio} from './audio/index.js';
    let last;
    export const lab={busy:()=>false,speed(){},close(){},audio:createAudio(AsobiRoom),last:()=>last,
      start(s,f){last=draw(s,0,false,f);},result(s){last=s;}};
   `,
      }),
    );
  }
  const l = (k) => page.locator('#lab-' + k);
  const select = (k, value) => l(k).selectOption(String(value));
  const snap = async (k) => {
    if (process.env.LAB_SHOTS) await page.screenshot({ path: process.env.LAB_SHOTS + '/test-forty-lab-' + k + '.png' });
  };
  const assertFit = async () => {
    const [w, h, scrollWidth, scrollHeight, visible] = await l('panel').evaluate((e) => [
      e.clientWidth,
      e.clientHeight,
      e.scrollWidth,
      e.scrollHeight,
      e.open,
    ]);
    assert(
      visible && w >= 285 && h > 140 && w >= scrollWidth - 1,
      JSON.stringify({ w, h, scrollWidth, scrollHeight, visible }),
    );
  };
  await page.goto(url + life);
  await l('link').waitFor();
  assert.equal(await l('panel').count(), 0);
  await l('link').tap();
  await l('panel').waitFor();
  await assertFit();
  await snap('draw');
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  for (const [key, items] of Object.entries({
    age: AGES,
    event: EVENTS,
    freeze: freezes,
    mode: MODES,
    cut: cuts,
    omen: omens,
    seal: seals,
    symbol: Object.keys(symbols),
    ending: ENDINGS,
    music: Object.keys(musicList),
    se: Object.keys(soundList),
  })) {
    const offset = ['ending', 'music', 'se'].includes(key) ? 0 : 1;
    assert.equal(await l(key).locator('option').count(), items.length + offset, key);
  }
  assert.equal(await l('stats').locator('input').count(), 16);
  await l('monitor').check();
  await l('seed').fill('211');
  await select('event', '30-3');
  assert.equal(await l('age').inputValue(), '30');
  assert.match(await l('condition').innerText(), /起業/);
  await select('freeze', 10);
  await select('symbol', 'rainbow7');
  await select('cut', 4);
  await select('seal', 0);
  await select('omen', 2);
  await select('speed', 8);
  await page.locator('#lab-panel details summary').first().tap();
  await l('stat-1').fill('432');
  await snap('stats');
  const run = async (button) => {
    await l(button).tap();
    await l('panel').waitFor({ state: 'hidden' });
    await page.waitForFunction(async () => !(await import('./forty/main.js')).lab.busy(), null, { timeout: 18000 });
    await l('open').tap();
    await l('panel').waitFor();
    await l('tab-log').tap();
    return JSON.parse(await l('log').innerText());
  };
  const first = await run('run');
  assert.equal(first.実行シード, 211);
  assert.equal(first.抽選.id, '30-3');
  assert.equal(first.抽選.freeze, 10);
  assert.equal(first.抽選.mode, '運命再編');
  assert.equal(first.抽選.success, true);
  assert(first.能力.体力 >= 432);
  await snap('log');
  await l('tab-draw').tap();
  await l('reset').tap();
  await select('speed', 8);
  await select('mode', '内定RUSH');
  assert.equal(await l('age').inputValue(), '21');
  const second = await run('run');
  assert.equal(second.抽選.mode, '内定RUSH');
  await l('tab-final').tap();
  const ending = ENDINGS.at(-1).name;
  await select('ending', ending);
  await select('rank', 'GOD');
  const final = await run('result');
  assert.equal(final.評価.ending, ending);
  assert.equal(final.指定.ランク, 'GOD');
  await l('tab-art').tap();
  for (const [id, n] of Object.entries({
    hero: 9,
    people: 9,
    story: 9,
    suits: 9,
    bg: locations.length,
    cut: 24,
    symbols: Object.keys(symbols).length,
  })) {
    await select('atlas', id);
    assert.equal(await l('art').locator('button').count(), n);
    await assertFit();
    if (id === 'people') await snap('people');
  }
  await page.setViewportSize({ width: 780, height: 360 });
  await assertFit();
  await snap('land');
  await page.setViewportSize({ width: 320, height: 568 });
  await assertFit();
  await l('tab-sound').tap();
  await l('play-music').tap();
  await l('next-music').tap();
  assert.equal(await l('music').inputValue(), 'child');
  await l('play-se').tap();
  await l('next-se').tap();
  await l('stop').tap();
  assert.equal(await l('playing').innerText(), '停止中');
  await assertFit();
  await snap('sound');
  await l('close').tap();
  await page.keyboard.press('l');
  assert(await l('panel').isVisible());
  await page.keyboard.press('Escape');
  await l('panel').waitFor({ state: 'hidden' });
  if (!isolated) {
    await l('open').tap();
    await l('home').tap();
    await page.locator('#title [data-panel="settings"]').tap();
    assert(await page.evaluate(() => AsobiRoom.clock.paused));
    await l('open').tap();
    assert(await l('panel').isVisible());
    assert.equal(await page.evaluate(() => AsobiRoom.clock.paused), false);
    await l('close').tap();
  }
  if (!isolated && process.argv.includes('--sweep')) {
    await page.setViewportSize({ width: 390, height: 844 });
    // Use the actual selectors and run button. Do not alter the renderer
    // clock. Inspect DOM cue text as well as the history after each spin.
    await l('open').tap();
    await l('tab-draw').tap();
    for (const key of ['freeze', 'seal', 'mode', 'action', 'cut', 'omen']) {
      const count = await page.evaluate(async (key) => {
        const { lab } = await import('./forty/main.js');
        const el = (k) => document.getElementById('lab-' + k);
        const select = (name, i) => {
          el(name).selectedIndex = i;
          el(name).dispatchEvent(new Event('change', { bubbles: true }));
        };
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const list = el(key).options;
        const banner = document.getElementById('show');
        const visited = [];
        const spy = new MutationObserver(() => {
          visited.push(banner.textContent);
        });
        spy.observe(banner, { childList: true, subtree: true });
        el('reset').click();
        el('speed').value = '8';
        for (let i = 1; i < list.length; i++) {
          select(key, i);
          const id = list[i].value;
          const label = list[i].textContent.split('　').at(-1);
          visited.length = 0;
          el('run').click();
          const start = performance.now();
          do {
            await wait(45);
            if (performance.now() - start > 26000) throw Error(key + ' timed out ' + id);
          } while (lab.busy());
          const latest = lab.last()?.history?.at(-1);
          if (
            !latest ||
            (key === 'freeze' && latest.freeze !== Number(id)) ||
            (key === 'mode' && latest.mode !== id) ||
            (key === 'seal' && !latest.success) ||
            (key === 'action' && id !== 'bonus' && !latest[id])
          ) {
            throw Error('Unexpected result ' + key + ' ' + id + ' ' + JSON.stringify(latest));
          }
          if (['seal', 'cut', 'mode'].includes(key) && !visited.some((s) => s.includes(label)))
            throw Error(key + ' missing visual ' + label + ' ' + visited.join('/').slice(-220));
          el('open').click();
          if (!el('panel').open) throw Error('Panel did not reopen at ' + key + ' ' + id);
        }
        spy.disconnect();
        return list.length - 1;
      }, key);
      console.log('Completed', key, count);
      assert.deepEqual(issues, []);
    }
  }
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), storage);
  assert.deepEqual(issues, []);
  console.log({
    bridge: isolated ? 'test double' : 'game',
    events: EVENTS.length,
    endings: ENDINGS.length,
    storage: 'unchanged',
    errors: issues.length,
  });
} finally {
  server.close();
  await browser.close();
}
