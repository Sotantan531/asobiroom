import { preview, life } from './serve.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { atSchool, resume } from './test-forty-school.mjs';
import { create, draw, next } from './life-jackpot/forty/engine/index.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server, url } = await preview();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const dir = process.env.SNAP_DIR;
const sizes = [
  [320, 568],
  [360, 640],
  [844, 390],
  [568, 320],
  [1366, 768],
  [390, 844],
];
try {
  if (dir) await mkdir(dir, { recursive: true });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1.5,
  });
  p.setDefaultTimeout(13000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const snap = async (name) => {
    if (dir) await p.screenshot({ path: dir + '/' + name + '.png' });
  };
  async function inspect(name) {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(110);
      const warnings = await p.evaluate(() => {
        const warnings = [];
        for (const node of document.querySelectorAll(
          '#options,#options button,.badge,.subject strong,#caption,#cue,#action,#report,.subject small',
        )) {
          if (!node.offsetWidth) continue;
          const r = node.getBoundingClientRect();
          const x = r.x + r.width / 2,
            y = r.y + r.height / 2;
          const miss = !node.disabled && node.localName === 'button' && !node.contains(document.elementFromPoint(x, y));
          if (
            miss ||
            r.bottom > innerHeight + 1 ||
            r.right > innerWidth + 1 ||
            node.scrollWidth > node.clientWidth + 1 ||
            node.scrollHeight > node.clientHeight + 2
          )
            warnings.push([
              node.className || node.id || node.innerText.slice(0, 18),
              miss,
              node.clientWidth,
              node.scrollWidth,
              node.clientHeight,
              node.scrollHeight,
            ]);
        }
        return warnings;
      });
      if (warnings.length) errors.push([name, width, height, warnings]);
      if (warnings.length || [320, 844, 390].includes(width)) await snap(name + '-' + width);
    }
  }
  await p.goto(url + life + '?effects=1');
  await p.tap('#lab-high');
  await p.waitForSelector('#options button');
  await inspect('high');
  await p.tap('#lab-open');
  await p.tap('#lab-college');
  await p.tap('#options button');
  await p.waitForSelector('.college .reselect');
  await inspect('schools');
  await p.tap('.college button');
  await inspect('common');
  await p.tap('#action');
  await p.tap('#action');
  await p.waitForSelector('[data-phase=between]');
  await inspect('second');
  await p.tap('#action');
  await p.tap('#action');
  await p.waitForSelector('[data-beat=lost]');
  await p.waitForTimeout(420);
  await snap('defeat');
  await p.waitForSelector('[data-beat=break] .metal');
  await p.waitForTimeout(610);
  await snap('comeback');
  await p.waitForSelector('[data-phase=settled]');
  assert.equal(await p.innerText('.verdict'), '補欠合格');
  await inspect('result');
  assert.equal(await p.evaluate(() => localStorage.getItem('asobiroom.life-jackpot.forty.v1.run')), null);
  await p.goto(url + life);
  let s = create(1317);
  while (next(s)) s = draw(s, 0, true);
  await resume(p, s, true);
  await inspect('adult');
  await p.tap('#action');
  await p.tap('#skip');
  await p.waitForSelector('#ending:not([hidden])');
  await p.waitForTimeout(850);
  await snap('final');
  // Legacy in-progress lives used ages 32,34,36,39 for the last four chapters.
  delete s.goalAge;
  for (let i = 0; i < 4; i++) s.history[16 + i].age = [32, 34, 36, 39][i];
  await resume(p, s, true);
  assert.equal(await p.innerText('#age'), '34歳');
  const sample = atSchool(13, 0, 14);
  await resume(p, sample, true);
  await p.tap('#action');
  await p.tap('#options button');
  await p.tap('#action');
  await p.waitForSelector('[data-phase=spin]');
  await p.waitForTimeout(380);
  await snap('mission');
  await p.tap('#action');
  await p.waitForSelector('[data-phase=settled]');
  await snap('chapter');
  console.log(JSON.stringify({ layouts: sizes.length * 6, errors }));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
